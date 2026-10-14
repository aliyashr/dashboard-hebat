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
      {/* 1. Floating Action Button (FAB) dengan Logo ASRI */}
      {!isOpen && (
        <button
          type="button"
          onClick={toggleOpen}
          className="group relative flex h-16 w-16 items-center justify-center rounded-2xl bg-white border-2 border-emerald-500/80 p-2 shadow-xl transition-all duration-300 hover:scale-105 hover:border-emerald-600 hover:shadow-2xl focus:outline-hidden focus:ring-4 focus:ring-emerald-200"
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
          className={`flex flex-col overflow-hidden rounded-[28px] sm:rounded-[32px] border border-gray-200/90 bg-white shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-6 ${
            isExpanded
              ? 'h-[94vh] w-[min(1160px,98vw)]'
              : isSidebarOpen
              ? 'h-[min(700px,90vh)] w-[min(920px,96vw)]'
              : 'h-[min(680px,88vh)] w-[min(620px,94vw)]'
          }`}
        >
          {/* Header ASRI */}
          <div className="flex items-center justify-between border-b border-gray-150 bg-white px-5 py-3.5 shrink-0">
            <div className="flex items-center gap-2">
              {/* Tombol Toggle Sidebar */}
              <button
                type="button"
                onClick={toggleSidebar}
                title={isSidebarOpen ? 'Sembunyikan Riwayat' : 'Buka Riwayat Sesi'}
                className="h-9 w-9 rounded-xl border border-gray-200/90 bg-white flex items-center justify-center text-gray-700 hover:bg-gray-50 shadow-2xs transition-colors"
              >
                <PanelLeft className="h-4 w-4" />
              </button>

              {/* Tombol Obrolan Baru */}
              <button
                type="button"
                onClick={startNewChat}
                title="Mulai Obrolan Baru"
                className="h-9 w-9 rounded-xl border border-gray-200/90 bg-white flex items-center justify-center text-gray-700 hover:bg-gray-50 shadow-2xs transition-colors"
              >
                <SquarePen className="h-4 w-4" />
              </button>

              <div className="h-5 w-px bg-gray-200 mx-1" />

              {/* Badge ASRI */}
              <div className="h-8 px-2.5 rounded-xl bg-indigo-50 border border-indigo-150 text-indigo-700 font-bold text-xs flex items-center justify-center">
                ASRI
              </div>

              {/* Info ASRI & Status Online */}
              <div className="ml-1">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-sm font-bold text-gray-900 tracking-tight">ASRI</h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                    Online
                  </span>
                </div>
                <p className="text-[11px] text-gray-500 leading-tight">
                  Asisten Riset Indonesia · Ditjen Risbang
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 text-gray-400">
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                title={isExpanded ? 'Kecilkan ukuran' : 'Perbesar ukuran'}
                className="rounded-lg p-2 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              >
                {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={toggleOpen}
                title="Tutup ASRI"
                className="rounded-lg p-2 hover:bg-gray-100 hover:text-gray-700 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Body Container: Sidebar + Chat Area */}
          <div className="flex flex-1 overflow-hidden relative">
            {/* Sidebar Riwayat Sesi */}
            {isSidebarOpen && (
              <div className="w-56 sm:w-64 border-r border-gray-150 bg-[#f8f9fa] flex flex-col shrink-0 animate-in slide-in-from-left duration-200">
                <div className="p-4 sm:p-5 flex flex-col h-full">
                  {/* Tombol Obrolan Baru (Warna Amber/Gold) */}
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="w-full rounded-full bg-[#f59e0b] hover:bg-[#d97706] active:scale-[0.99] text-gray-950 font-bold py-2.5 px-4 flex items-center justify-center gap-2 text-xs sm:text-sm shadow-xs transition-all"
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
                            className={`group flex items-center justify-between rounded-2xl px-3.5 py-3 text-xs cursor-pointer transition-all ${
                              isActive
                                ? 'bg-[#fef9e7] border border-amber-200/80 text-gray-900 font-bold shadow-2xs'
                                : 'text-gray-600 font-medium hover:bg-gray-100 hover:text-gray-900'
                            }`}
                          >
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
            <div className="flex-1 flex flex-col min-w-0 bg-[#fbfcfd] overflow-hidden">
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
                            onFollowUpClick={handleQuickPromptClick}
                          />
                        )}
                      </div>
                    ))}

                    {/* Indikator Loading ASRI */}
                    {isLoading && (
                      <div className="flex items-center gap-2.5 rounded-2xl border border-gray-200/80 bg-white p-3 w-fit shadow-xs">
                        <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-50 border border-indigo-150 text-indigo-700 font-bold text-xs">
                          A
                        </div>
                        <span className="text-xs text-gray-700 font-medium">ASRI sedang menganalisis</span>
                        <div className="flex gap-1 pl-1">
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-bounce"></span>
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]"></span>
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]"></span>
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
              <div className="border-t border-gray-150 bg-white px-5 sm:px-6 pt-3.5 pb-2.5 shrink-0">
                <div className="flex items-center gap-3 w-full">
                  <div className="flex-1 flex items-center rounded-full bg-[#f1f3f5] focus-within:bg-white focus-within:ring-2 focus-within:ring-amber-200/60 focus-within:border-amber-300 border border-transparent transition-all px-5 py-2.5">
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
                    className="h-10 w-10 sm:h-11 sm:w-11 rounded-full bg-[#f59e0b] hover:bg-[#d97706] active:scale-95 text-gray-950 flex items-center justify-center shrink-0 shadow-xs transition-all disabled:opacity-40 disabled:hover:scale-100"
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
