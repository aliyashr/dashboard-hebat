import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  AlertTriangle,
  RotateCcw,
  Minimize2,
  Maximize2,
  PanelLeft,
  SquarePen,
  MessageSquare,
  Trash2,
  Plus,
} from 'lucide-react';
import asriLogo from '../../assets/asri-logo.webp';
import { useCopilotChat } from '../../hooks/useCopilotChat';
import { BotMessageCard } from './BotMessageCard';

export const FloatingCopilot: React.FC = () => {
  const {
    messages,
    sessions,
    currentSessionId,
    isLoading,
    isHistoryLoading,
    isSessionsLoading,
    isOpen,
    isSidebarOpen,
    error,
    sendMessage,
    toggleOpen,
    toggleSidebar,
    selectSession,
    startNewChat,
    removeSession,
    clearChat,
  } = useCopilotChat();

  const [inputQuery, setInputQuery] = useState<string>('');
  const [isExpanded, setIsExpanded] = useState<boolean>(() => sessionStorage.getItem('asri-expanded') === 'true');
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

  const handleExpandedChange = () => {
    setIsExpanded((previous) => {
      const next = !previous;
      sessionStorage.setItem('asri-expanded', String(next));
      return next;
    });
  };

  return (
    <div className={`fixed z-50 font-sans ${
      isOpen
        ? `copilot-shell ${isExpanded ? 'copilot-split' : 'copilot-minimized'}`
        : 'bottom-6 right-6'
    }`}>
      {/* 1. Floating Action Button (FAB) dengan Logo ASRI */}
      {!isOpen && (
        <button
          type="button"
          onClick={toggleOpen}
          className="group relative flex h-16 w-16 items-center justify-center rounded-2xl border border-white/80 bg-white p-2 shadow-[0_12px_36px_rgba(15,23,42,0.24)] transition-all duration-300 hover:scale-105 hover:shadow-2xl focus:outline-hidden focus:ring-4 focus:ring-blue-200"
          aria-label="Buka ASRI - Asisten Riset Indonesia"
        >
          <img
            src={asriLogo}
            alt="ASRI - Asisten Riset Indonesia"
            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-110"
          />
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex h-4 w-4 rounded-full bg-emerald-500 border-2 border-white"></span>
          </span>
        </button>
      )}

      {/* 2. Slide-Out Chat Window */}
      {isOpen && (
        <div
          className="copilot-window flex h-full w-full flex-col overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-[0_24px_80px_rgba(15,23,42,0.3)] sm:rounded-[32px]"
        >
          {/* Header ASRI */}
          <div className="relative flex min-h-[88px] shrink-0 items-center justify-between overflow-hidden bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] px-4 py-5 text-white sm:px-5">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {/* Tombol Toggle Sidebar */}
              <button
                type="button"
                onClick={toggleSidebar}
                title={isSidebarOpen ? 'Sembunyikan Riwayat' : 'Buka Riwayat Sesi'}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white/90 shadow-sm transition-colors hover:bg-white/20"
              >
                <PanelLeft className="h-4 w-4" />
              </button>

              {/* Tombol Obrolan Baru */}
              <button
                type="button"
                onClick={startNewChat}
                title="Mulai Obrolan Baru"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white/90 shadow-sm transition-colors hover:bg-white/20"
              >
                <SquarePen className="h-4 w-4" />
              </button>

              <div className="mx-1 h-5 w-px bg-white/20" />

              {/* Badge ASRI */}
              <div className="flex h-9 w-[4.75rem] shrink-0 items-center justify-center rounded-xl bg-white px-1.5 shadow-sm">
                <img src={asriLogo} alt="Logo ASRI" className="h-full w-full object-contain" />
              </div>

              {/* Info ASRI & Status Online */}
              <div className="ml-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold tracking-tight text-white sm:text-sm">ASRI</h3>
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300"></span>
                    Online
                  </span>
                </div>
                <p className="truncate text-[11px] leading-tight text-blue-100">
                  Asisten Riset Indonesia · Ditjen Risbang
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 text-white/85">
              <button
                type="button"
                onClick={handleExpandedChange}
                title={isExpanded ? 'Kecilkan ukuran' : 'Perbesar ukuran'}
                className="rounded-lg p-2 transition-colors hover:bg-white/15 hover:text-white"
              >
                {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleOpen}
                title="Tutup ASRI"
                className="rounded-lg p-2 transition-colors hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Body Container: Sidebar + Chat Area */}
          <div className="flex flex-1 overflow-hidden relative">
            {/* Sidebar Riwayat Sesi */}
            {isSidebarOpen && (
              <div className="absolute bottom-2 left-2 top-2 z-20 flex w-72 max-w-[calc(100%-1rem)] flex-col rounded-2xl border border-gray-200 bg-[#f8f9fa] shadow-xl animate-in fade-in slide-in-from-left duration-200">
                <div className="p-4 sm:p-5 flex flex-col h-full">
                  {/* Tombol Obrolan Baru (Warna Amber/Gold) */}
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-[#fbbf24] px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm transition-all hover:bg-amber-300 active:scale-[0.99] sm:text-sm"
                  >
                    <Plus className="h-4 w-4 stroke-[2.5]" />
                    <span>Obrolan Baru</span>
                  </button>

                  {/* Subheader */}
                  <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-5 mb-2.5 px-1">
                    RIWAYAT SESI OBROLAN
                  </div>

                  {/* Daftar Sesi */}
                  <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                    {isSessionsLoading ? (
                      <div className="space-y-2 animate-pulse pt-2">
                        <div className="h-9 bg-gray-200 rounded-xl" />
                        <div className="h-9 bg-gray-200 rounded-xl" />
                      </div>
                    ) : sessions.length === 0 ? (
                      <div className="py-8 text-center text-xs text-gray-400">
                        <MessageSquare className="h-7 w-7 text-gray-300 stroke-[1.5] mx-auto mb-2" />
                        <p className="leading-relaxed whitespace-pre-line">
                          Belum ada sesi tersimpan.
                          {'\n'}
                          Mulai obrolan pertama Anda!
                        </p>
                      </div>
                    ) : (
                      sessions.map((s) => {
                        const isActive = s.id === currentSessionId;
                        return (
                          <div
                            key={s.id}
                            onClick={() => selectSession(s.id)}
                            className={`group flex items-center justify-between rounded-2xl border px-3.5 py-3 text-xs cursor-pointer transition-all ${
                              isActive
                                ? 'border-amber-300 bg-amber-100/80 font-bold text-gray-900 shadow-2xs'
                                : 'border-transparent font-medium text-gray-600 hover:border-amber-200 hover:bg-amber-50 hover:text-gray-900'
                            }`}
                          >
                            <span className="mr-2 h-2 w-2 shrink-0 rounded-full bg-[#fbbf24] shadow-[0_0_0_3px_rgba(251,191,36,0.18)]" aria-hidden="true" />
                            <span className="truncate flex-1">{s.title || 'Obrolan Baru'}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeSession(s.id);
                              }}
                              title="Hapus sesi ini"
                              className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-rose-600 p-1 rounded-md transition-opacity shrink-0 ml-1"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Tombol Hapus Semua Riwayat */}
                  {sessions.length > 0 && (
                    <div className="pt-2 border-t border-gray-200/60 mt-auto">
                      <button
                        type="button"
                        onClick={clearChat}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl py-2 px-3 text-[11px] text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Hapus Semua Riwayat</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Main Chat Panel */}
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-gradient-to-b from-[#dceaff] via-[#eff5ff] to-white">
              {/* Area Konten Obrolan (Scrollable) */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                {/* Skeleton loader saat riwayat chat sedang dimuat */}
                {isHistoryLoading ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="flex items-start gap-2">
                      <div className="h-6 w-6 rounded-md bg-gray-200 shrink-0" />
                      <div className="flex-1 space-y-2 max-w-[85%]">
                        <div className="h-3 w-24 rounded bg-gray-200" />
                        <div className="h-16 rounded-2xl bg-gray-200" />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div className="h-10 w-44 rounded-3xl rounded-tr-xs bg-blue-100" />
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Daftar Balon Pesan */}
                    {messages.map((msg) => (
                      <div key={msg.id} className="w-full">
                        {msg.sender === 'user' ? (
                          <div className="flex flex-col items-end">
                            <div className="rounded-3xl rounded-tr-xs bg-blue-600 text-white px-5 py-3 text-xs sm:text-sm font-medium shadow-xs max-w-[80%] leading-relaxed">
                              <p className="whitespace-pre-line">{msg.text}</p>
                            </div>
                            <span className="mt-1 mr-1 block text-[11px] text-gray-400 font-normal">
                              {msg.timestamp}
                            </span>
                          </div>
                        ) : (
                          <BotMessageCard
                            data={msg.structuredResponse}
                            rawText={msg.text}
                            intent={msg.intent}
                            timestamp={msg.timestamp}
                            isWelcome={msg.id === 'welcome-asri-init'}
                            isExpanded={isExpanded}
                            onFollowUpClick={handleQuickPromptClick}
                          />
                        )}
                      </div>
                    ))}

                    {/* Indikator Loading ASRI */}
                    {isLoading && (
                      <div className="flex items-center gap-2.5 rounded-2xl border border-gray-200/80 bg-white p-3 w-fit shadow-xs">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-blue-100 bg-white p-0.5 shadow-sm">
                          <img src={asriLogo} alt="ASRI" className="h-full w-full object-contain" />
                        </div>
                        <span className="text-xs text-gray-700 font-medium">ASRI sedang menganalisis</span>
                        <div className="flex gap-1 pl-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1d48be] animate-bounce"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1d48be] animate-bounce [animation-delay:0.2s]"></span>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#1d48be] animate-bounce [animation-delay:0.4s]"></span>
                        </div>
                      </div>
                    )}

                    {error && (
                      <div className="flex items-center gap-2 rounded-2xl bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>

              {/* Area Input & Disclaimer */}
              <div className="shrink-0 bg-gradient-to-r from-white via-blue-50/80 to-white px-4 pb-3 pt-3.5 shadow-[0_-8px_24px_rgba(29,72,190,0.08)] sm:px-6">
                <div className="flex items-center gap-3 w-full">
                  <div className="flex flex-1 items-center rounded-2xl border border-blue-100 bg-white/90 px-4 py-2.5 shadow-sm transition-all focus-within:border-blue-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-100">
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputQuery}
                      onChange={(e) => setInputQuery(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder="Tanyakan analisis program atau regulasi ke ASRI..."
                      disabled={isLoading}
                      className="flex-1 bg-transparent text-xs sm:text-sm text-gray-900 placeholder:text-gray-500 outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleSend}
                    disabled={!inputQuery.trim() || isLoading}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#17389a] via-[#1d48be] to-[#2557ce] text-white shadow-lg shadow-blue-300/40 transition-all hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:hover:scale-100 sm:h-11 sm:w-11"
                    aria-label="Kirim Pesan"
                  >
                    <Send className="h-4 w-4 -rotate-45 ml-0.5" />
                  </button>
                </div>

                <p className="text-[11px] text-gray-400 text-center mt-2 font-normal">
                  ASRI dapat keliru. Periksa kembali data yang penting.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
