import React, { useState, useRef, useEffect } from 'react';
import {
  Bot,
  X,
  Send,
  Sparkles,
  AlertTriangle,
  RotateCcw,
  Minimize2,
  Maximize2,
  ChevronRight,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { useCopilotChat } from '../../hooks/useCopilotChat';
import { BotMessageCard } from './BotMessageCard';

const QUICK_PROMPTS = [
  'Analisis tahapan program yang terlambat (overdue)',
  'Bagaimana aturan pembentukan dana abadi penelitian?',
  'Apa syarat perizinan penelitian asing dan paten?',
  'Berikan ringkasan eksekutif dan total pagu 2026',
  'Bagaimana aturan royalti dan alih teknologi perguruan tinggi?',
];

export const FloatingCopilot: React.FC = () => {
  const {
    messages,
    isLoading,
    isOpen,
    proactiveSummary,
    error,
    sendMessage,
    toggleOpen,
    clearChat,
  } = useCopilotChat();

  const [inputQuery, setInputQuery] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Auto-scroll to bottom whenever messages update or loading changes
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  const handleSend = () => {
    if (!inputQuery.trim() || isLoading) return;
    sendMessage(inputQuery);
    setInputQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickPromptClick = (prompt: string) => {
    sendMessage(prompt);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 font-sans">
      {/* 1. Floating Action Button (FAB) */}
      {!isOpen && (
        <button
          type="button"
          onClick={toggleOpen}
          className="group relative flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xl transition-all duration-300 hover:scale-105 hover:bg-emerald-700 hover:shadow-2xl focus:outline-hidden focus:ring-4 focus:ring-emerald-300"
          aria-label="Buka AI Copilot"
        >
          <Bot className="h-7 w-7 transition-transform duration-200 group-hover:rotate-6" />
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex h-4 w-4 rounded-full bg-emerald-500 border-2 border-white"></span>
          </span>
        </button>
      )}

      {/* 2. Slide-Out Chat Window */}
      {isOpen && (
        <div
          className={`flex flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-6 ${
            isExpanded
              ? 'h-[92vh] w-[min(820px,96vw)]'
              : 'h-[min(640px,88vh)] w-[min(480px,94vw)]'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 bg-white px-5 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-gray-900">Copilot</h3>
                  <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Qwen3.5 Reasoning
                  </span>
                </div>
                <p className="text-[11px] text-gray-500">Ditjen Risbang x LPDP Policy Assistant</p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-gray-400">
              <button
                type="button"
                onClick={clearChat}
                title="Bersihkan percakapan"
                className="rounded-lg p-1.5 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? 'Kecilkan ukuran' : 'Perbesar ukuran'}
                className="hidden sm:block rounded-lg p-1.5 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              >
                {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleOpen}
                title="Tutup Copilot"
                className="rounded-lg p-1.5 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Area Konten Obrolan (Scrollable) */}
          <div className="flex-1 overflow-y-auto bg-gray-50/70 p-4 space-y-4">
            {/* Proactive Summary Card (Muncul saat pertama kali dibuka) */}
            <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-2 font-bold text-xs text-emerald-800 mb-2">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                <span>Evaluasi Hari Ini (3 Bullet Points):</span>
              </div>

              {proactiveSummary ? (
                <div className="space-y-2 text-xs text-gray-700">
                  <p className="font-semibold text-gray-900 leading-snug">
                    {proactiveSummary.summary_headline}
                  </p>
                  <ul className="space-y-1.5 list-disc pl-4 text-gray-600">
                    {proactiveSummary.problem_identification.slice(0, 3).map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="space-y-1.5 text-xs text-gray-600">
                  <p className="font-semibold text-gray-900">1. Evaluasi Kinerja & Timeline Hari Ini:</p>
                  <ul className="space-y-1 list-disc pl-4 text-gray-600">
                    <li>Semua data 6 Program Strategis & 50 Proposal tersinkronisasi ke PostgreSQL.</li>
                    <li>RAG Knowledge Base aktif dengan 11 regulasi hukum dan 130 pasal terindeks.</li>
                    <li>Siap membantu analisis kendala, SLA overdue, dan formulasi action plan.</li>
                  </ul>
                </div>
              )}
            </div>

            {/* Riwayat Pesan Obrolan */}
            {messages.map((msg) => (
              <div key={msg.id} className="w-full">
                {msg.sender === 'user' ? (
                  <div className="flex justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-tr-none bg-emerald-600 px-4 py-2.5 text-xs text-white shadow-xs">
                      <p className="leading-relaxed">{msg.text}</p>
                      <span className="mt-1 block text-right text-[10px] text-emerald-200">
                        {msg.timestamp}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <div className="flex-1">
                      {msg.structuredResponse ? (
                        <BotMessageCard
                          data={msg.structuredResponse}
                          timestamp={msg.timestamp}
                        />
                      ) : (
                        <div className="rounded-2xl rounded-tl-none border border-gray-200 bg-white p-3.5 text-xs text-gray-800 shadow-2xs">
                          <p>{msg.text}</p>
                          <span className="mt-1 block text-right text-[10px] text-gray-400">
                            {msg.timestamp}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}

            {/* Indikator Loading (3 Titik Berkedip) */}
            {isLoading && (
              <div className="flex items-center gap-2 rounded-2xl rounded-tl-none border border-gray-200 bg-white p-3.5 w-fit shadow-2xs">
                <Bot className="h-4 w-4 text-emerald-600 animate-spin" />
                <span className="text-xs text-gray-500 font-medium">Qwen sedang melakukan reasoning</span>
                <div className="flex gap-1 pl-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-bounce"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-bounce [animation-delay:0.2s]"></span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-bounce [animation-delay:0.4s]"></span>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 p-2.5 text-xs text-rose-700 border border-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Action Chips (Scrollable Horizontal) */}
          <div className="border-t border-gray-100 bg-white px-3 py-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {QUICK_PROMPTS.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleQuickPromptClick(prompt)}
                  disabled={isLoading}
                  className="shrink-0 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-[11px] font-medium text-gray-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Input Area */}
          <div className="border-t border-gray-100 bg-white p-3">
            <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-gray-50 px-3 py-1.5 focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-100 transition-all">
              <input
                ref={inputRef}
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                disabled={isLoading}
                className="flex-1 bg-transparent text-xs text-gray-900 placeholder:text-gray-400 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={handleSend}
                disabled={!inputQuery.trim() || isLoading}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white transition-all hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                aria-label="Kirim Pesan"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

