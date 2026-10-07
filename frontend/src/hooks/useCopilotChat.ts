import { useState, useEffect, useCallback } from 'react';
import { askCopilot, fetchProactiveSummary, ChatMessage, AIReasoningOutput } from '../services/ai';

export function useCopilotChat(programId?: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [proactiveSummary, setProactiveSummary] = useState<AIReasoningOutput | null>(null);
  const [error, setError] = useState<string | null>(null);

  // 1. On Mount: Muat Proactive Summary (Zero Local Storage Policy)
  useEffect(() => {
    let isMounted = true;
    async function loadSummary() {
      try {
        const response = await fetchProactiveSummary();
        if (isMounted && response?.reasoning_result) {
          setProactiveSummary(response.reasoning_result);
        }
      } catch (err) {
        console.warn('Gagal memuat proaktif summary copilot:', err);
      }
    }
    loadSummary();
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Kirim Pesan ke AI Copilot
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

    try {
      const response = await askCopilot(trimmed, programId);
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
      console.error('Copilot send error:', err);
      setError(err?.response?.data?.message || 'Maaf, gagal memproses permintaan ke AI Copilot.');
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'bot',
        text: 'Maaf, terjadi kendala saat menghubungkan ke AI Reasoning Engine. Silakan coba kembali sesaat lagi.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, programId]);

  const toggleOpen = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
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

