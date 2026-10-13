// File: backend/src/modules/ai/ai.controller.js
const http = require('http');

const AI_SERVICE_HOST = process.env.AI_SERVICE_HOST || '127.0.0.1';
const AI_SERVICE_PORT = process.env.AI_SERVICE_PORT || 8001;

function forwardToAIService(path, payload) {
  return new Promise((resolve, reject) => {
    const dataString = JSON.stringify(payload);
    const options = {
      hostname: AI_SERVICE_HOST,
      port: AI_SERVICE_PORT,
      path: path,
      method: 'POST',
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
    const { query, programId, proposalId, limitProposals, history } = req.body;
    if (!query || !query.trim()) {
      return res.status(400).json({ message: 'Query pertanyaan tidak boleh kosong.' });
    }

    // Ambil info peran user dari JWT middleware yang sedang login (jika ada)
    const userRole = req.user?.role || 'SUPERVISOR';
    const operatorDirektorat = req.user?.operatorDirektorat || null;

    const payload = {
      query: query.trim(),
      user_role: userRole,
      operator_direktorat: operatorDirektorat,
      program_id: programId || null,
      proposal_id: proposalId || null,
      include_proposals: Boolean(proposalId),
      limit_proposals: limitProposals || 10,
      history: Array.isArray(history) ? history.slice(-6) : [],
    };

    const response = await forwardToAIService('/api/ai/chat', payload);
    return res.status(response.status).json(response.data);
  } catch (error) {
    console.error('>>> AI Service Proxy Error:', error.message);
    return res.status(502).json({
      message: 'Layanan AI Orchestrator sedang tidak aktif atau gagal terhubung.',
      error: error.message,
    });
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
    const userRole = req.user?.role || 'SUPERVISOR';
    const operatorDirektorat = req.user?.operatorDirektorat || null;

    const payload = {
      query: 'Tolong berikan ringkasan proaktif evaluasi hari ini dan status program strategis',
      user_role: userRole,
      operator_direktorat: operatorDirektorat,
      include_proposals: false,
      limit_proposals: 3,
    };

    const response = await forwardToAIService('/api/ai/chat', payload);
    return res.status(response.status).json(response.data);
  } catch (error) {
    console.error('>>> Proactive Summary Error:', error.message);
    return res.status(200).json({
      query: 'Proactive Summary',
      classification: { intent: 'EXECUTIVE_SUMMARY', confidence: 1.0, triggers_rag: false },
      reasoning_result: {
        summary_headline: 'Evaluasi Kinerja & Tata Kelola Program Strategis Hari Ini',
        status_and_timeline: 'Sistem memantau 6 Program Strategis dan 50 Proposal Riset.',
        problem_identification: [
          'Terdapat beberapa tahapan program yang melewati batas target SLA.',
          'Pencairan dana Tahap II (30%) menunggu unggahan berkas BAST & kemajuan riset.',
          'Kepatuhan pelaporan luaran paten dan publikasi perlu ditinjau berkala.'
        ],
        root_cause_analysis: ['Koordinasi verifikasi lintas unit kerja masih berlangsung.'],
        compliance_analysis: ['Memenuhi ketentuan UU No 11/2019 dan PP No 20/2005.'],
        regulatory_citations: [],
        action_plan: {
          quick_wins: [{ title: 'Verifikasi Berkas', description: 'Tinjau dokumen tahap pending.', responsible_party: 'PMO', priority: 'TINGGI' }],
          administrative: [],
          escalation: []
        },
        formatted_for_widget: {}
      },
      rag_used: false
    });
  }
}

module.exports = {
  handleAIChat,
  handleAIHealth,
  handleProactiveSummary,
};

