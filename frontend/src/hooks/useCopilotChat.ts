import { useState, useCallback } from 'react';
import { askCopilot, ChatMessage, AIReasoningOutput } from '../services/ai';

const createInitialGreeting = (): ChatMessage => ({
  id: 'welcome-asri-init',
  sender: 'bot',
  structuredResponse: {
    conversational_answer: 'Halo! Saya **ASRI (Asisten Riset Indonesia)**, asisten AI cerdas untuk Dashboard Monitoring Program Strategis Ditjen Risbang (Kemdiktisaintek).\n\nSaya siap mendampingi Anda dalam:\n• **Pemantauan Program**: Tracking progres, capaian SLA, dan realisasi anggaran 6 Program Strategis.\n• **Analisis Kendala**: Mengidentifikasi bottleneck dan tahapan program yang mengalami keterlambatan (*overdue*).\n• **Konsultasi Regulasi**: Menelaah dasar hukum, perizinan riset asing, tata kelola dana abadi, hingga pembagian royalti paten.\n\nSilakan ajukan pertanyaan seputar program dan regulasi, atau pilih salah satu topik cepat di bawah untuk memulai!',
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

export function useCopilotChat(programId?: string) {
  // Langsung inisialisasi dengan pesan sambutan ASRI dari frontend (0ms latency, tanpa perlu tunggu LLM)
  const [messages, setMessages] = useState<ChatMessage[]>([createInitialGreeting()]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [proactiveSummary, setProactiveSummary] = useState<AIReasoningOutput | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Kirim Pesan ke AI Copilot
  const sendMessage = useCallback(async (queryText: string) => {
    if (!queryText || !queryText.trim() || isLoading) return;

    const trimmed = queryText.trim();
    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    // Optimistic update
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setError(null);

    // Siapkan riwayat percakapan sebelumnya (maksimum 6 turn terakhir)
    const historyPayload = messages
      .filter((m) => m.id !== 'greeting-1')
      .slice(-6)
      .map((m) => ({
        role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.text || m.structuredResponse?.conversational_answer || m.structuredResponse?.summary_headline || '',
      }))
      .filter((m) => Boolean(m.content));

    try {
      const response = await askCopilot(trimmed, programId, historyPayload);
      const botMsgId = `bot-${Date.now()}`;
      const botMsg: ChatMessage = {
        id: botMsgId,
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
  }, [isLoading, programId, messages]);

  const toggleOpen = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const clearChat = useCallback(() => {
    setMessages([createInitialGreeting()]);
    setError(null);
  }, []);

  return {
    messages,
    isLoading,
    isOpen,
    proactiveSummary,
    error,
    sendMessage,
    toggleOpen,
    clearChat,
  };
}

