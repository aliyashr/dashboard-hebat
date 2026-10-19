import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import {
  askCopilot,
  getChatSessions,
  getSessionMessages,
  deleteChatSession,
  clearChatHistory,
  ChatMessage,
  ChatSession,
  AIReasoningOutput,
} from '../services/ai';
import { useAuth } from '../context/AuthContext';

const createInitialGreeting = (): ChatMessage => ({
  id: 'welcome-asri-init',
  sender: 'bot',
  structuredResponse: {
    conversational_answer: 'Halo! Saya **ASRI (Asisten Riset Indonesia)**, asisten AI cerdas untuk Dashboard Monitoring Program Strategis Ditjen Risbang (Kemdiktisaintek).\n\nSaya siap mendampingi Anda dalam:\n• **Pemantauan Program**: Tracking progres, capaian SLA, dan realisasi anggaran seluruh Program Strategis aktif.\n• **Analisis Kendala**: Mengidentifikasi bottleneck dan tahapan program yang mengalami keterlambatan (*overdue*).\n• **Konsultasi Regulasi**: Menelaah dasar hukum, perizinan riset asing, tata kelola dana abadi, hingga pembagian royalti paten.\n\nSilakan ajukan pertanyaan seputar program dan regulasi, atau pilih salah satu topik cepat di bawah untuk memulai!',
    summary_headline: 'ASRI siap membantu pemantauan program strategis dan konsultasi regulasi.',
    status_and_timeline: 'Monitoring aktif Program Strategis Ditjen Risbang.',
    problem_identification: [],
    root_cause_analysis: [],
    compliance_analysis: [],
    regulatory_citations: [],
    action_plan: { quick_wins: [], administrative: [], escalation: [] },
    has_attachments: false,
    formatted_for_widget: {},
  },
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
});

function useCopilotChatInternal(programId?: string) {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const userEmail = user?.email;

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState<boolean>(true);
  const [isSessionsLoading, setIsSessionsLoading] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(() => sessionStorage.getItem('asri-open') === 'true');
  const [isDocked, setIsDocked] = useState<boolean>(() => {
    const saved = sessionStorage.getItem('asri-docked');
    return saved !== null ? saved === 'true' : true;
  });
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(false);
  const [proactiveSummary, setProactiveSummary] = useState<AIReasoningOutput | null>(null);
  const [error, setError] = useState<string | null>(null);

  // ── 1. Muat seluruh sesi milik user saat login ─────────────────────────────
  const loadSessions = useCallback(async () => {
    if (!isAuthenticated || !userEmail) return;
    setIsSessionsLoading(true);
    try {
      const sessionList = await getChatSessions();
      setSessions(sessionList);
      return sessionList;
    } catch (err) {
      console.warn('[ASRI] Gagal memuat daftar sesi chat:', err);
      return [];
    } finally {
      setIsSessionsLoading(false);
    }
  }, [isAuthenticated, userEmail]);

  // ── 2. Muat sesi pertama / pesan saat login ────────────────────────────────
  useEffect(() => {
    if (isAuthLoading) return;

    if (!isAuthenticated || !userEmail) {
      setMessages([createInitialGreeting()]);
      setSessions([]);
      setCurrentSessionId(null);
      setIsHistoryLoading(false);
      return;
    }

    let cancelled = false;

    async function initChat() {
      setIsHistoryLoading(true);
      try {
        const sessionList = await getChatSessions();
        if (cancelled) return;
        setSessions(sessionList);

        if (sessionList.length > 0) {
          // Buka sesi paling terakhir diupdate
          const latestSession = sessionList[0];
          setCurrentSessionId(latestSession.id);
          const history = await getSessionMessages(latestSession.id);
          if (cancelled) return;
          if (history && history.length > 0) {
            setMessages(history);
          } else {
            setMessages([createInitialGreeting()]);
          }
        } else {
          // Belum ada sesi -> obrolan baru
          setCurrentSessionId(null);
          setMessages([createInitialGreeting()]);
        }
      } catch (err) {
        if (cancelled) return;
        console.warn('[ASRI] Gagal inisialisasi chat:', err);
        setMessages([createInitialGreeting()]);
      } finally {
        if (!cancelled) setIsHistoryLoading(false);
      }
    }

    initChat();

    return () => {
      cancelled = true;
    };
  }, [isAuthLoading, isAuthenticated, userEmail]);

  // ── 3. Pilih sesi tertentu dari sidebar ───────────────────────────────────
  const selectSession = useCallback(
    async (sessionId: string) => {
      if (sessionId === currentSessionId) return;

      setCurrentSessionId(sessionId);
      setIsHistoryLoading(true);
      setError(null);
      try {
        const msgs = await getSessionMessages(sessionId);
        if (msgs && msgs.length > 0) {
          setMessages(msgs);
        } else {
          setMessages([createInitialGreeting()]);
        }
      } catch (err) {
        console.warn('[ASRI] Gagal memuat pesan sesi:', err);
        setMessages([createInitialGreeting()]);
      } finally {
        setIsHistoryLoading(false);
      }
    },
    [currentSessionId]
  );

  // ── 4. Mulai Obrolan Baru (New Chat) ──────────────────────────────────────
  const startNewChat = useCallback(() => {
    setCurrentSessionId(null);
    setMessages([createInitialGreeting()]);
    setError(null);
  }, []);

  // ── 5. Hapus satu sesi dari sidebar ───────────────────────────────────────
  const removeSession = useCallback(
    async (sessionId: string) => {
      try {
        await deleteChatSession(sessionId);
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (currentSessionId === sessionId) {
          startNewChat();
        }
      } catch (err) {
        console.warn('[ASRI] Gagal menghapus sesi:', err);
      }
    },
    [currentSessionId, startNewChat]
  );

  // ── 6. Kirim Pesan ke AI Copilot ──────────────────────────────────────────
  const sendMessage = useCallback(
    async (queryText: string) => {
      if (!queryText || !queryText.trim() || isLoading) return;

      const trimmed = queryText.trim();
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        sessionId: currentSessionId || undefined,
        sender: 'user',
        text: trimmed,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, userMsg]);
      setIsLoading(true);
      setError(null);

      const historyPayload = messages
        .filter((m) => m.id !== 'welcome-asri-init')
        .slice(-6)
        .map((m) => ({
          role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.text || m.structuredResponse?.conversational_answer || m.structuredResponse?.summary_headline || '',
        }))
        .filter((m) => Boolean(m.content));

      try {
        const response = await askCopilot(trimmed, programId, historyPayload, currentSessionId);

        // Jika response menghasilkan session_id baru atau berganti, sync ke state
        if (response.session_id && response.session_id !== currentSessionId) {
          setCurrentSessionId(response.session_id);
          loadSessions();
        } else {
          // Tetap reload sessions agar waktu updatedAt / urutan terupdate
          loadSessions();
        }

        const botMsg: ChatMessage = {
          id: `bot-${Date.now()}`,
          sessionId: response.session_id || currentSessionId || undefined,
          sender: 'bot',
          structuredResponse: response.reasoning_result,
          intent: response.classification?.intent,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, botMsg]);
      } catch (err: any) {
        console.error('ASRI send error:', err);
        setError(err?.response?.data?.message || 'Maaf, gagal memproses permintaan ke ASRI.');
        const errorMsg: ChatMessage = {
          id: `err-${Date.now()}`,
          sender: 'bot',
          text: 'Maaf, terjadi kendala saat menghubungkan ke ASRI. Silakan coba kembali sesaat lagi.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, errorMsg]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, programId, messages, currentSessionId, loadSessions]
  );

  const toggleOpen = useCallback(() => {
    setIsOpen((prev) => {
      const next = !prev;
      sessionStorage.setItem('asri-open', String(next));
      return next;
    });
  }, []);

  const toggleDocked = useCallback(() => {
    setIsDocked((prev) => {
      const next = !prev;
      sessionStorage.setItem('asri-docked', String(next));
      return next;
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const clearChat = useCallback(async () => {
    try {
      await clearChatHistory();
      setSessions([]);
      startNewChat();
    } catch (err) {
      console.warn('[ASRI] Gagal menghapus riwayat di server:', err);
    }
  }, [startNewChat]);

  return {
    messages,
    sessions,
    currentSessionId,
    isLoading,
    isHistoryLoading,
    isSessionsLoading,
    isOpen,
    isDocked,
    isSidebarOpen,
    proactiveSummary,
    error,
    sendMessage,
    toggleOpen,
    toggleDocked,
    toggleSidebar,
    selectSession,
    startNewChat,
    removeSession,
    clearChat,
  };
}

export type CopilotChatContextType = ReturnType<typeof useCopilotChatInternal>;

const CopilotChatContext = createContext<CopilotChatContextType | null>(null);

/**
 * Provider untuk mempertahankan state obrolan ASRI di tingkat global aplikasi,
 * sehingga obrolan TIDAK hilang atau ter-reset saat pengguna berpindah menu/halaman/panel.
 */
export const CopilotChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const chatValue = useCopilotChatInternal();
  return React.createElement(CopilotChatContext.Provider, { value: chatValue }, children);
};

/**
 * Hook utama Copilot Chat: Mengambil singleton state dari CopilotChatProvider
 * jika tersedia, atau fallback ke instance lokal jika di luar provider.
 */
export function useCopilotChat(programId?: string): CopilotChatContextType {
  const context = useContext(CopilotChatContext);
  if (context) {
    return context;
  }
  return useCopilotChatInternal(programId);
}

