// File: backend/src/modules/ai/ai.controller.js
const http = require('http');
const {
  getUserSessions,
  createChatSession,
  getSessionMessages,
  saveUserMessage,
  saveBotMessage,
  deleteChatSession,
  updateSessionTitle,
  getUserChatHistory,
  clearUserChatHistory,
} = require('./ai.services');
const { getAccessContext, scopeToFilter } = require('../access/access.services');
const { direktoratFilter } = require('../../utils/direktoratScope');
const { buildAiScope, loadSessionHistory } = require('./ai.scope');

/**
 * Cakupan akses untuk FastAPI, dihitung dari buildAccessContext() (model akses yang sama dengan aplikasi).
 * Program: semua pengguna melihat semua. Ruang kerja, pengguna, log aktivitas: disaring di FastAPI
 * (scoped_sql.py) memakai access_scope. user_role tetap SUPERVISOR agar FastAPI tidak memakai aturan role lama.
 */
async function resolveAiScope(req) {
  const access = req.access || (await getAccessContext(req.user?.id || req.user?.userId));
  return { user_role: 'SUPERVISOR', operator_direktorat: null, access_scope: buildAiScope(access), access };
}


const AI_SERVICE_HOST = process.env.AI_SERVICE_HOST || '127.0.0.1';
const AI_SERVICE_PORT = process.env.AI_SERVICE_PORT || 8001;

function forwardToAIService(path, payload = {}, method = 'POST') {
  return new Promise((resolve, reject) => {
    const dataString = JSON.stringify(payload);
    const options = {
      hostname: AI_SERVICE_HOST,
      port: AI_SERVICE_PORT,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(dataString),
      },
      timeout: 120000, // 120 detik agar CPU reasoning pada model 9B selesai sempurna
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data: { raw: body } });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('AI Orchestrator Service timeout'));
    });

    req.write(dataString);
    req.end();
  });
}

async function handleAIChat(req, res) {
  try {
    const { query, programId, proposalId, limitProposals, sessionId } = req.body;
    if (!query || !query.trim()) {
      return res.status(400).json({ message: 'Query pertanyaan tidak boleh kosong.' });
    }

    const userId = req.user?.id || req.user?.userId;
    const aiScope = await resolveAiScope(req);
    const userRole = aiScope.user_role;
    const operatorDirektorat = aiScope.operator_direktorat;

    let activeSessionId = sessionId || null;
    let savedMessageId = null;

    // [1] Simpan pesan pengguna ke DB (dan otomatis create session baru jika sessionId kosong)
    if (userId) {
      try {
        const saved = await saveUserMessage(userId, query.trim(), activeSessionId);
        if (saved?.sessionId) {
          activeSessionId = saved.sessionId;
        }
        savedMessageId = saved?.message?.id || null;
      } catch (e) {
        console.error('[AI] saveUserMessage failed:', e.message);
      }
    }

    // Memori sesi: riwayat diambil dari database (sesi milik pengguna), bukan dari klien. Klien hanya cadangan
    // bila sesi belum tersimpan.
    let history = [];
    try {
      history = await loadSessionHistory(userId, activeSessionId, { excludeId: savedMessageId });
    } catch (e) {
      console.error('[AI] loadSessionHistory failed:', e.message);
    }
    if (!history.length && Array.isArray(req.body.history)) history = req.body.history.slice(-6);

    const payload = {
      query: query.trim(),
      user_id: userId ? String(userId) : 'default_user',
      user_role: userRole,
      operator_direktorat: operatorDirektorat,
      program_id: programId || null,
      proposal_id: proposalId || null,
      include_proposals: Boolean(proposalId || req.body.include_proposals || req.body.includeProposals),
      limit_proposals: limitProposals || 15,
      history,
      access_scope: aiScope.access_scope,
    };

    const response = await forwardToAIService('/api/ai/chat', payload);

    // [2] Simpan jawaban bot ke DB pada activeSessionId
    if (userId && response.status === 200) {
      const result = response.data?.reasoning_result;
      const intent = response.data?.classification?.intent;
      const content = result?.conversational_answer || result?.summary_headline || '';
      saveBotMessage(userId, content, result, intent, activeSessionId).catch((e) =>
        console.error('[AI] saveBotMessage failed:', e.message)
      );
    }

    const responseData =
      typeof response.data === 'object' && response.data !== null
        ? { ...response.data, session_id: activeSessionId }
        : response.data;

    return res.status(response.status).json(responseData);
  } catch (error) {
    console.error('>>> AI Service Proxy Error:', error.message);
    return res.status(502).json({
      message: 'Layanan AI Orchestrator sedang tidak aktif atau gagal terhubung.',
      error: error.message,
    });
  }
}

/**
 * GET /api/ai/sessions
 * Mengambil daftar sesi chat pengguna saat ini.
 */
async function handleGetSessions(req, res) {
  try {
    const userId = req.user?.id || req.user?.userId;
    if (!userId) return res.status(401).json({ message: 'User tidak teridentifikasi.' });

    const sessions = await getUserSessions(userId);
    return res.status(200).json({ sessions });
  } catch (error) {
    console.error('[AI] handleGetSessions error:', error.message);
    return res.status(500).json({ message: 'Gagal mengambil sesi chat.', error: error.message });
  }
}

/**
 * POST /api/ai/sessions
 * Membuat sesi chat baru.
 */
async function handleCreateSession(req, res) {
  try {
    const userId = req.user?.id || req.user?.userId;
    if (!userId) return res.status(401).json({ message: 'User tidak teridentifikasi.' });

    const session = await createChatSession(userId, req.body?.title);
    return res.status(201).json({ session });
  } catch (error) {
    console.error('[AI] handleCreateSession error:', error.message);
    return res.status(500).json({ message: 'Gagal membuat sesi baru.', error: error.message });
  }
}

/**
 * GET /api/ai/sessions/:sessionId/messages
 * Mengambil seluruh pesan dalam satu sesi.
 */
async function handleGetSessionMessages(req, res) {
  try {
    const userId = req.user?.id || req.user?.userId;
    if (!userId) return res.status(401).json({ message: 'User tidak teridentifikasi.' });

    const messages = await getSessionMessages(userId, req.params.sessionId, 50);
    return res.status(200).json({ messages });
  } catch (error) {
    console.error('[AI] handleGetSessionMessages error:', error.message);
    return res.status(500).json({ message: 'Gagal mengambil pesan sesi.', error: error.message });
  }
}

/**
 * DELETE /api/ai/sessions/:sessionId
 * Menghapus satu sesi chat beserta isinya.
 */
async function handleDeleteSession(req, res) {
  try {
    const userId = req.user?.id || req.user?.userId;
    if (!userId) return res.status(401).json({ message: 'User tidak teridentifikasi.' });

    const result = await deleteChatSession(userId, req.params.sessionId);
    return res.status(200).json({ deleted: result.count, message: 'Sesi chat berhasil dihapus.' });
  } catch (error) {
    console.error('[AI] handleDeleteSession error:', error.message);
    return res.status(500).json({ message: 'Gagal menghapus sesi chat.', error: error.message });
  }
}

/**
 * PATCH /api/ai/sessions/:sessionId
 * Mengubah judul sesi chat.
 */
async function handleUpdateSessionTitle(req, res) {
  try {
    const userId = req.user?.id || req.user?.userId;
    if (!userId) return res.status(401).json({ message: 'User tidak teridentifikasi.' });

    const title = req.body?.title;
    if (!title || !title.trim()) return res.status(400).json({ message: 'Judul tidak boleh kosong.' });

    await updateSessionTitle(userId, req.params.sessionId, title);
    return res.status(200).json({ message: 'Judul sesi berhasil diperbarui.' });
  } catch (error) {
    console.error('[AI] handleUpdateSessionTitle error:', error.message);
    return res.status(500).json({ message: 'Gagal memperbarui judul sesi.', error: error.message });
  }
}

/**
 * GET /api/ai/history
 * Mengambil riwayat chat pengguna yang sedang login (maks 50 pesan).
 */
async function handleGetChatHistory(req, res) {
  try {
    const userId = req.user?.id || req.user?.userId;
    if (!userId) {
      return res.status(401).json({ message: 'User tidak teridentifikasi.' });
    }
    const history = await getUserChatHistory(userId, 50);
    return res.status(200).json({ history });
  } catch (error) {
    console.error('[AI] handleGetChatHistory error:', error.message);
    return res.status(500).json({ message: 'Gagal mengambil riwayat chat.', error: error.message });
  }
}

/**
 * DELETE /api/ai/history
 * Menghapus seluruh riwayat chat pengguna yang sedang login.
 */
async function handleClearChatHistory(req, res) {
  try {
    const userId = req.user?.id || req.user?.userId;
    if (!userId) {
      return res.status(401).json({ message: 'User tidak teridentifikasi.' });
    }
    const result = await clearUserChatHistory(userId);

    // Sekaligus bersihkan physical memory store di FastAPI agent-memory (non-blocking)
    forwardToAIService(`/api/ai/chat/history/${encodeURIComponent(userId)}`, {}, 'DELETE').catch((err) => {
      console.warn('[AI] Clear physical memory store warning:', err.message);
    });

    return res.status(200).json({ deleted: result.count, message: 'Riwayat chat berhasil dihapus.' });
  } catch (error) {
    console.error('[AI] handleClearChatHistory error:', error.message);
    return res.status(500).json({ message: 'Gagal menghapus riwayat chat.', error: error.message });
  }
}



async function handleAIHealth(req, res) {
  try {
    const options = {
      hostname: AI_SERVICE_HOST,
      port: AI_SERVICE_PORT,
      path: '/api/ai/health',
      method: 'GET',
      timeout: 5000,
    };

    const request = http.request(options, (response) => {
      let body = '';
      response.on('data', (chunk) => (body += chunk));
      response.on('end', () => res.status(response.statusCode).json(JSON.parse(body)));
    });

    request.on('error', (err) => {
      res.status(503).json({ status: 'offline', message: err.message });
    });

    request.end();
  } catch (err) {
    res.status(503).json({ status: 'offline', message: err.message });
  }
}

async function handleProactiveSummary(req, res) {
  try {
    const aiScope = await resolveAiScope(req);
    const userRole = aiScope.user_role;
    const operatorDirektorat = aiScope.operator_direktorat;

    const userId = req.user?.id || req.user?.userId;
    const payload = {
      query: 'Tolong berikan ringkasan proaktif evaluasi hari ini dan status program strategis',
      user_id: userId ? String(userId) : 'default_user',
      user_role: userRole,
      operator_direktorat: operatorDirektorat,
      include_proposals: false,
      limit_proposals: 3,
      access_scope: aiScope.access_scope,
    };

    const response = await forwardToAIService('/api/ai/chat', payload);
    return res.status(response.status).json(response.data);
  } catch (error) {
    console.error('>>> Proactive Summary Error, fallback to live database aggregation:', error.message);
    const prisma = require('../../config/prisma');
    let totalPrograms = 0;
    let totalProposals = 0;
    let overdueStages = 0;
    let overdueList = [];
    let aggregationFailed = false;
    try {
      // Operator hanya melihat program direktoratnya sendiri; program arsip tidak dihitung.
      const programWhere = { archivedAt: null };
      // Akun lama OPERATOR: identik dengan sebelumnya. Akun baru: sesuai cakupan lihat program.
      const access = req.access || (await getAccessContext(req.user?.id || req.user?.userId));
      const scope = access ? scopeToFilter(access.programViewScope) : [];
      if (scope) programWhere.direktorat = direktoratFilter(scope);

      totalPrograms = await prisma.program.count({ where: programWhere });
      totalProposals = await prisma.proposal.count({ where: { archivedAt: null, program: programWhere } });

      const overdueWhere = {
        actualEnd: null,
        plannedEnd: { lt: new Date() },
        program: programWhere,
      };
      overdueStages = await prisma.programStageSchedule.count({ where: overdueWhere });
      const overdueSchedules = await prisma.programStageSchedule.findMany({
        where: overdueWhere,
        include: {
          program: { select: { name: true } },
          stageMaster: { select: { name: true } },
        },
        orderBy: { plannedEnd: 'asc' },
        take: 3,
      });
      overdueList = overdueSchedules.map(
        (s) => `Tahap '${s.stageMaster?.name || s.customName || '-'}' pada program '${s.program?.name || '-'}' melewati batas target SLA.`
      );
    } catch (dbErr) {
      aggregationFailed = true;
      console.warn('[AI] Fallback DB aggregation error:', dbErr.message);
    }

    if (aggregationFailed) {
      return res.status(503).json({ message: 'Ringkasan proaktif sedang tidak tersedia.' });
    }

    const problems = overdueList.length > 0
      ? overdueList
      : ['Seluruh tahapan kegiatan program terpantau berjalan sesuai target jadwal.'];

    return res.status(200).json({
      query: 'Proactive Summary',
      classification: { intent: 'EXECUTIVE_SUMMARY', confidence: 1.0, triggers_rag: false },
      reasoning_result: {
        summary_headline: 'Evaluasi Kinerja & Tata Kelola Program Strategis Terkini',
        status_and_timeline: `Sistem memantau ${totalPrograms} Program Strategis dan ${totalProposals} Proposal Riset.` +
          (overdueStages > 0 ? ` Terpantau ${overdueStages} tahapan kegiatan memerlukan akselerasi.` : ' Seluruh program terpantau lancar.'),
        problem_identification: problems,
        root_cause_analysis: overdueStages > 0 ? ['Koordinasi verifikasi berkas dan unggahan laporan kemajuan sedang berlangsung.'] : [],
        compliance_analysis: ['Pelaksanaan program mengacu pada pedoman tata kelola dan juknis Ditjen Risbang.'],
        regulatory_citations: [],
        action_plan: {
          quick_wins: overdueStages > 0
            ? [{ title: 'Verifikasi Berkas', description: 'Tinjau dokumen tahap pending dan koordinasi dengan PMO.', responsible_party: 'PMO & Tim Teknis', priority: 'TINGGI' }]
            : [{ title: 'Pemantauan Berkala', description: 'Lanjutkan monitoring jadwal dan capaian luaran.', responsible_party: 'PMO', priority: 'SEDANG' }],
          administrative: [],
          escalation: [],
        },
        formatted_for_widget: {},
      },
      rag_used: false,
    });
  }
}

/**
 * GET /api/ai/chat/history
 * Mengambil riwayat percakapan dari sistem Long-term agent-memory di FastAPI.
 * Selalu memakai akun yang sedang login agar riwayat pengguna lain tidak bisa dibaca.
 */
async function handleGetMemoryChatHistory(req, res) {
  try {
    const targetUserId = req.user?.id || req.user?.userId;
    if (!targetUserId) return res.status(401).json({ message: 'User tidak teridentifikasi.' });

    const options = {
      hostname: AI_SERVICE_HOST,
      port: AI_SERVICE_PORT,
      path: `/api/ai/chat/history/${encodeURIComponent(targetUserId)}`,
      method: 'GET',
      timeout: 10000,
    };

    const request = http.request(options, (response) => {
      let body = '';
      response.on('data', (chunk) => (body += chunk));
      response.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          res.status(response.statusCode).json(parsed);
        } catch (e) {
          res.status(response.statusCode).json({ raw: body });
        }
      });
    });

    request.on('error', (err) => {
      res.status(502).json({ message: 'Gagal terhubung ke AI Long-Term Memory Service.', error: err.message });
    });

    request.end();
  } catch (err) {
    res.status(500).json({ message: 'Internal server error', error: err.message });
  }
}

module.exports = {
  handleAIChat,
  handleAIHealth,
  handleProactiveSummary,
  handleGetChatHistory,
  handleClearChatHistory,
  handleGetSessions,
  handleCreateSession,
  handleGetSessionMessages,
  handleDeleteSession,
  handleUpdateSessionTitle,
  handleGetMemoryChatHistory,
};



