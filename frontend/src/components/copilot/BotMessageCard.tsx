import React, { useState } from 'react';
import {
  Info,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  FileText,
  Clock,
  Sparkles,
  ArrowRight,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Activity,
  Scale,
} from 'lucide-react';
import asriLogo from '../../assets/asri-logo.webp';
import type { AIReasoningOutput } from '../../services/ai';

export interface BotMessageCardProps {
  data?: AIReasoningOutput;
  rawText?: string;
  intent?: string;
  timestamp?: string;
  isWelcome?: boolean;
  isExpanded?: boolean;
  isError?: boolean;
  isLoadingState?: boolean;
  onFollowUpClick?: (prompt: string) => void;
  onRetryClick?: () => void;
}

// ============================================================================
// HELPER: PARSER MARKDOWN & TABEL GFM MANUAL (Ringan & Cepat Tanpa Library Tambahan)
// ============================================================================
export const renderMarkdownText = (text?: string) => {
  if (!text) return null;

  const lines = text.split('\n');
  const renderedElements: React.ReactNode[] = [];
  let tableBuffer: string[] = [];
  let listBuffer: { type: 'bullet' | 'number'; items: string[] } | null = null;

  const flushTable = (key: number) => {
    if (tableBuffer.length < 2) {
      tableBuffer.forEach((line, i) => {
        renderedElements.push(
          <div key={`tbl-raw-${key}-${i}`} className="leading-relaxed text-[#1F2937] text-[14px]">
            {renderInlineMarkdown(line)}
          </div>
        );
      });
      tableBuffer = [];
      return;
    }

    // Header baris 0
    const headerRow = tableBuffer[0]
      .split('|')
      .map((c) => c.trim())
      .filter((c, idx, arr) => idx > 0 && idx < arr.length - 1);

    // Skip baris 1 (garis separator |---|---|)
    const bodyRows = tableBuffer.slice(2).map((row) =>
      row
        .split('|')
        .map((c) => c.trim())
        .filter((c, idx, arr) => idx > 0 && idx < arr.length - 1)
    );

    renderedElements.push(
      <div key={`table-${key}`} className="my-2.5 overflow-x-auto rounded-2xl border border-white/80 bg-gradient-to-br from-[#fbbf24]/45 to-[#ffe7a9]/75 shadow-[0_8px_22px_rgba(161,98,7,0.10)] backdrop-blur-lg">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-amber-900/10 bg-[#fbbf24]/55 text-gray-950">
              {headerRow.map((h, i) => (
                <th key={i} className="px-3.5 py-2.5 font-bold tracking-tight">
                  {renderInlineMarkdown(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-amber-900/10 text-gray-950">
            {bodyRows.map((cols, rIdx) => (
              <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-[#ffe7a9]/65 hover:bg-[#ffe7a9]/90' : 'bg-[#fff8e6]/85 hover:bg-[#ffe7a9]/90'}>
                {cols.map((col, cIdx) => (
                  <td key={cIdx} className="px-3.5 py-2.5 leading-relaxed">
                    {renderInlineMarkdown(col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
    tableBuffer = [];
  };

  const flushList = (key: number) => {
    if (!listBuffer) return;
    if (listBuffer.type === 'bullet') {
      renderedElements.push(
        <ul key={`list-${key}`} className="my-1.5 space-y-1.5 pl-1 text-[14px]">
          {listBuffer.items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-relaxed text-[#1F2937]">
              <span className="select-none text-[#1D5FD1] font-bold leading-tight text-[15px]">•</span>
              <span className="flex-1">{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ul>
      );
    } else {
      renderedElements.push(
        <ol key={`list-${key}`} className="my-1.5 space-y-1.5 pl-1 text-[14px]">
          {listBuffer.items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-relaxed text-[#1F2937]">
              <span className="select-none text-[#1D5FD1] font-semibold text-[13px]">{idx + 1}.</span>
              <span className="flex-1">{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ol>
      );
    }
    listBuffer = null;
  };

  lines.forEach((line, lineIdx) => {
    const trimmed = line.trim();

    // 1. Cek apakah baris tabel Markdown
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      if (listBuffer) flushList(lineIdx);
      tableBuffer.push(trimmed);
      return;
    } else if (tableBuffer.length > 0) {
      flushTable(lineIdx);
    }

    // 2. Baris kosong
    if (!trimmed) {
      if (listBuffer) flushList(lineIdx);
      renderedElements.push(<div key={`sp-${lineIdx}`} className="h-1.5" />);
      return;
    }

    // 3. Cek Header Markdown (### / ##)
    const headerMatch = trimmed.match(/^(#{1,4})\s+(.+)/);
    if (headerMatch) {
      if (listBuffer) flushList(lineIdx);
      const title = headerMatch[2];
      renderedElements.push(
        <h4 key={`h-${lineIdx}`} className="mt-2 mb-1 text-[14px] font-bold text-[#1F2937] tracking-tight">
          {renderInlineMarkdown(title)}
        </h4>
      );
      return;
    }

    // 4. Cek Bullet list (•, -, *)
    const bulletMatch = trimmed.match(/^([•\-*]\s+)(.+)/);
    if (bulletMatch) {
      if (listBuffer && listBuffer.type !== 'bullet') flushList(lineIdx);
      if (!listBuffer) listBuffer = { type: 'bullet', items: [] };
      listBuffer.items.push(bulletMatch[2]);
      return;
    }

    // 5. Cek Numbered list (1. / 2.)
    const numberMatch = trimmed.match(/^(\d+\.\s+)(.+)/);
    if (numberMatch) {
      if (listBuffer && listBuffer.type !== 'number') flushList(lineIdx);
      if (!listBuffer) listBuffer = { type: 'number', items: [] };
      listBuffer.items.push(numberMatch[2]);
      return;
    }

    // Jika bukan list lagi, flush list jika ada
    if (listBuffer) flushList(lineIdx);

    // 6. Paragraf teks biasa
    renderedElements.push(
      <p key={`p-${lineIdx}`} className="leading-relaxed text-[#1F2937] text-[14px]">
        {renderInlineMarkdown(line)}
      </p>
    );
  });

  if (tableBuffer.length > 0) flushTable(lines.length);
  if (listBuffer) flushList(lines.length);

  return <div className="space-y-1">{renderedElements}</div>;
};

// Render inline bold, italic, code
const renderInlineMarkdown = (content: string) => {
  const parts = content.split(/(\*\*[^*]+?\*\*|`[^`]+?`|\*[^*]+?\*)/g);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={idx} className="font-bold text-[#1F2937]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code key={idx} className="rounded bg-gray-100 px-1 py-0.5 font-sans text-[12px] text-[#1D5FD1]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={idx} className="italic text-[#1F2937]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
};

// ============================================================================
// KOMPONEN UTAMA: MASTER LAYOUT KERANGKA BUBBLE JAWABAN (7 SLOT)
// ============================================================================
export const BotMessageCard: React.FC<BotMessageCardProps> = ({
  data,
  rawText,
  intent,
  timestamp,
  isWelcome = false,
  isExpanded = false,
  isError = false,
  isLoadingState = false,
  onFollowUpClick,
  onRetryClick,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);
  const [showAttachments, setShowAttachments] = useState<boolean>(false);

  const rawTextSource = rawText || data?.conversational_answer || data?.summary_headline || '';
  const fullText = rawTextSource
    .replace(/\*?Kueri SQL dieksekusi:\*?\s*`[^`]+`\s*/gi, '')
    .replace(/Data disajikan secara real-time langsung dari basis data PostgreSQL\.?\s*/gi, '')
    .trim();

  // --------------------------------------------------------------------------
  // Ekstraksi 1-2 Kalimat Pertama sebagai Slot 2 (Jawaban Inti)
  // --------------------------------------------------------------------------
  const paragraphs = fullText.split('\n\n').filter((p) => p.trim().length > 0);
  const coreAnswerText = paragraphs.length > 0 ? paragraphs[0] : fullText;
  const bodyContentText = paragraphs.length > 1 ? paragraphs.slice(1).join('\n\n') : '';

  // --------------------------------------------------------------------------
  // Penentuan Tipe Jawaban & Badge (Slot 1)
  // --------------------------------------------------------------------------
  const hasIssues = Boolean(data?.problem_identification && data.problem_identification.length > 0);
  const isOverdueQuery = intent === 'ANALISIS_KENDALA' || fullText.toLowerCase().includes('terlambat') || hasIssues;
  const isRecommendation = intent === 'KONSULTASI_REGULASI' || fullText.toLowerCase().includes('rekomendasi');

  let badgeLabel: string | null = null;
  let badgeStyle = 'bg-[#EAF2FF] text-[#1D5FD1] border-[#1D5FD1]/20';

  if (isError) {
    badgeLabel = 'Error / Gagal';
    badgeStyle = 'bg-[#FDECEC] text-[#991B1B] border-[#F87171]/30';
  } else if (isOverdueQuery) {
    badgeLabel = 'Peringatan / Overdue';
    badgeStyle = 'bg-[#FFF6E5] text-[#B45309] border-[#FBBF24]/30';
  } else if (isRecommendation) {
    badgeLabel = 'Rekomendasi & Regulasi';
    badgeStyle = 'bg-[#EAF2FF] text-[#1D5FD1] border-[#1D5FD1]/20';
  } else if (fullText.includes('|') || fullText.toLowerCase().includes('anggaran') || fullText.toLowerCase().includes('pagu')) {
    badgeLabel = 'Data / Angka';
    badgeStyle = 'bg-[#EAF2FF] text-[#1D5FD1] border-[#1D5FD1]/20';
  }

  // --------------------------------------------------------------------------
  // Slot 6: Chip Tindak Lanjut Otomatis (Di Luar Bubble)
  // --------------------------------------------------------------------------
  const generateFollowUpChips = (): string[] => {
    if (isError) return [];
    if (isWelcome) {
      return [
        'Analisis tahapan program yang terlambat',
        'Aturan pembagian royalti paten bagi peneliti',
        'Lihat aturan SOP revisi jadwal',
        'Rincian pagu program terkait',
      ];
    }
    if (isOverdueQuery) {
      return [
        'Akselerasi dokumen tahapan overdue',
        'Lihat aturan SOP revisi jadwal',
        'Rincian pagu program terkait',
      ];
    }
    if (fullText.toLowerCase().includes('direktorat')) {
      return [
        'Bandingkan anggaran antar direktorat',
        'Daftar proposal di bawah direktorat ini',
        'Tahapan program yang masih berjalan',
      ];
    }
    return [
      'Analisis tahapan yang terlambat (overdue)',
      'Bagaimana aturan pembagian royalti dan hak cipta?',
      'Rincian pagu program tahun berjalan',
    ];
  };

  const followUpChips = generateFollowUpChips();

  // Copy to clipboard handler
  const handleCopy = () => {
    if (!fullText) return;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="w-full min-w-0 font-sans select-text">
      {/* ==================================================================== */}
      {/* SLOT 0: META (Nama Pengirim, Jam, Avatar) - DI ATAS BUBBLE            */}
      {/* ==================================================================== */}
      <div className="flex items-center gap-2 mb-1.5 px-0.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-blue-100 bg-white p-0.5 shadow-sm">
          <img src={asriLogo} alt="ASRI" className="h-full w-full object-contain" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="font-bold text-[13px] text-gray-900 tracking-tight">ASRI</span>
          <span className="text-gray-400 text-xs">·</span>
          <span className="text-[11px] text-gray-500 font-normal">Ditjen Risbang</span>
        </div>
        {timestamp && <span className="ml-auto text-[11px] text-gray-400">{timestamp}</span>}
      </div>

      {/* ==================================================================== */}
      {/* BUBBLE UTAMA (Padding 20-24px, Radius 24-28px, Clean White Card)     */}
      {/* ==================================================================== */}
      <div className="space-y-4 rounded-3xl border border-gray-200 bg-white p-5 text-gray-950 shadow-sm sm:p-6">
        {/* ================================================================== */}
        {/* SLOT 1: BADGE TIPE JAWABAN & ENGINE SOURCE                         */}
        {/* ================================================================== */}
        {!isLoadingState && !isWelcome && (badgeLabel || data?.engine_source) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {badgeLabel && (
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${badgeStyle}`}>
                <Sparkles className="h-3 w-3" />
                {badgeLabel}
              </span>
            )}
            {data?.engine_source === 'gemma' && (
              <span 
                title="ASRI didukung Google Gemma 4 12B (vLLM Colab Aktif)"
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                ASRI (Online)
              </span>
            )}
            {data?.engine_source === 'heuristic_fallback' && (
              <span 
                title="ASRI berjalan dalam Mode Cadangan / Fail-Safe (vLLM Colab Terputus)"
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium bg-rose-50 text-rose-700 border border-rose-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                ASRI (Offline)
              </span>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* SLOT 2: JAWABAN INTI (1–2 Kalimat, 15px / 1.55, Nama & Angka Tebal)  */}
        {/* ================================================================== */}
        <div className="text-[14px] leading-[1.6] text-gray-950 sm:text-[15px]">
          {renderInlineMarkdown(
            isWelcome
              ? 'Halo! Saya **ASRI**, asisten AI untuk Dashboard Monitoring Program Strategis Ditjen Risbang (Kemdiktisaintek).'
              : coreAnswerText
          )}
        </div>

        {/* ================================================================== */}
        {/* SLOT 3: BLOK KONTEN (Tabel Kecil, Bullet Points, Angka Kunci, Cards)*/}
        {/* ================================================================== */}
        {isWelcome ? (
          <div className="space-y-4 pt-1">
            <p className="font-bold text-xs sm:text-sm text-gray-900">
              Saya siap mendampingi Anda dalam:
            </p>
            <div className={`grid gap-3 ${isExpanded ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
              {/* Card 1: Pemantauan Program */}
              <div className="flex min-w-0 flex-col justify-start rounded-2xl border border-gray-200/80 bg-white p-4 transition-shadow hover:shadow-xs">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                  <Activity className="h-5 w-5" />
                </div>
                <div className="min-w-0 break-words">
                  <h4 className="text-xs font-bold text-gray-900 sm:text-sm">Pemantauan Program</h4>
                  <p className="mt-1 text-[11px] leading-relaxed text-gray-500 sm:text-xs">
                    Tracking progres, capaian SLA, dan realisasi anggaran 6 Program Strategis.
                  </p>
                </div>
              </div>

              {/* Card 2: Analisis Kendala */}
              <div className="flex min-w-0 flex-col justify-start rounded-2xl border border-gray-200/80 bg-white p-4 transition-shadow hover:shadow-xs">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="min-w-0 break-words">
                  <h4 className="text-xs font-bold text-gray-900 sm:text-sm">Analisis Kendala</h4>
                  <p className="mt-1 text-[11px] leading-relaxed text-gray-500 sm:text-xs">
                    Mengidentifikasi bottleneck dan tahapan program yang mengalami keterlambatan (overdue).
                  </p>
                </div>
              </div>

              {/* Card 3: Konsultasi Regulasi */}
              <div className="flex min-w-0 flex-col justify-start rounded-2xl border border-gray-200/80 bg-white p-4 transition-shadow hover:shadow-xs">
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                  <Scale className="h-5 w-5" />
                </div>
                <div className="min-w-0 break-words">
                  <h4 className="text-xs font-bold text-gray-900 sm:text-sm">Konsultasi Regulasi</h4>
                  <p className="mt-1 text-[11px] leading-relaxed text-gray-500 sm:text-xs">
                    Menelaah dasar hukum, perizinan riset asing, tata kelola dana abadi, hingga pembagian royalti paten.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-700 leading-relaxed pt-1">
              Silakan ajukan pertanyaan seputar program dan regulasi, atau pilih salah satu topik cepat di bawah.
            </p>
          </div>
        ) : (
          bodyContentText && (
            <div className="min-w-0 break-words pt-0.5 text-[14px] leading-relaxed">
              {renderMarkdownText(bodyContentText)}
            </div>
          )
        )}


        {/* Lampiran Analisis Tambahan jika ada data terstruktur */}
        {data && (data.problem_identification.length > 0 || data.regulatory_citations.length > 0) && (
          <div className="mt-2 rounded-2xl border border-white/80 bg-gradient-to-br from-[#fbbf24]/35 to-[#ffe7a9]/65 p-3 text-[13px] text-amber-950 shadow-[0_8px_22px_rgba(161,98,7,0.09)] backdrop-blur-lg">
            <button
              type="button"
              onClick={() => setShowAttachments(!showAttachments)}
              className="flex w-full items-center justify-between font-semibold text-amber-950 transition-colors hover:text-amber-700"
            >
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-amber-700" />
                Rincian Analisis & Rujukan ({data.problem_identification.length + data.regulatory_citations.length})
              </span>
              {showAttachments ? <ChevronUp className="h-3.5 w-3.5 text-amber-700" /> : <ChevronDown className="h-3.5 w-3.5 text-amber-700" />}
            </button>

            {showAttachments && (
              <div className="mt-2.5 space-y-2 border-t border-amber-900/10 pt-2 text-[12px] text-slate-800">
                {data.problem_identification.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
                {data.regulatory_citations.map((cite, idx) => (
                  <div key={idx} className="rounded-xl border border-white/80 bg-gradient-to-br from-[#fbbf24]/45 to-[#ffe7a9]/75 p-3 text-amber-950 shadow-sm backdrop-blur-md">
                    <div className="font-bold text-[11px]">{cite.regulation_name} - {cite.article}</div>
                    <p className="text-[11px] text-gray-950">{cite.relevance_summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================== */}
        {/* SLOT 4: INSIGHT (Maksimal 2 Poin, 14px, Ikon Info) (Opsional)      */}
        {/* ================================================================== */}
        {data?.root_cause_analysis && data.root_cause_analysis.length > 0 && (
          <div className="space-y-1 rounded-2xl border border-white/80 bg-gradient-to-br from-[#fbbf24]/40 to-[#ffe7a9]/70 p-3 text-[14px] text-amber-950 shadow-sm backdrop-blur-lg">
            <div className="mb-1 flex items-center gap-1.5 text-[13px] font-bold text-amber-800">
              <Info className="h-4 w-4 shrink-0 text-amber-700" />
              <span>Insight Penting:</span>
            </div>
            {data.root_cause_analysis.slice(0, 2).map((point, idx) => (
              <p key={idx} className="pl-5 text-[13px] leading-relaxed text-gray-950">
                • {point}
              </p>
            ))}
          </div>
        )}

        {/* ================================================================== */}
        {/* SLOT 5: SUMBER DATA & AKSI (Salin, Suka/Tidak Suka) (Wajib)         */}
        {/* ================================================================== */}
        <div className="flex items-center justify-between border-t border-gray-100 pt-3 text-[12px] text-[#5F6B7A]">
          {/* Sumber Data di Kiri */}
          <div className="flex items-center gap-1 truncate max-w-[65%] text-[11px]">
            <span className="font-medium text-[#5F6B7A]">Sumber:</span>
            <span className="truncate text-gray-500">Database Ditjen Risbang</span>
          </div>

          {/* Tombol Aksi di Kanan (Salin, Suka, Tidak Suka) */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCopy}
              title={copied ? 'Tersalin!' : 'Salin jawaban'}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[#5F6B7A] hover:bg-gray-100 hover:text-[#1F2937] transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Disalin' : 'Salin'}</span>
            </button>

            <div className="h-3 w-px bg-gray-200 mx-0.5" />

            <button
              type="button"
              onClick={() => setFeedback(feedback === 'like' ? null : 'like')}
              title="Membantu (Suka)"
              className={`rounded-md p-1.5 transition-colors ${
                feedback === 'like' ? 'bg-[#E7F6EC] text-emerald-700' : 'text-[#5F6B7A] hover:bg-gray-100 hover:text-[#1F2937]'
              }`}
            >
              <ThumbsUp className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setFeedback(feedback === 'dislike' ? null : 'dislike')}
              title="Kurang membantu (Tidak Suka)"
              className={`rounded-md p-1.5 transition-colors ${
                feedback === 'dislike' ? 'bg-[#FDECEC] text-rose-700' : 'text-[#5F6B7A] hover:bg-gray-100 hover:text-[#1F2937]'
              }`}
            >
              <ThumbsDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* SLOT 6: CHIP TINDAK LANJUT (DI LUAR BUBBLE, Boleh Turun Baris / Wrap)  */}
      {/* ==================================================================== */}
      {!isError && followUpChips.length > 0 && onFollowUpClick && (
        <div className="mt-3.5 pl-0.5">
          {isWelcome && (
            <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2.5">
              TOPIK CEPAT
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {followUpChips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onFollowUpClick(chip)}
                className="group inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-[12px] font-semibold text-gray-800 shadow-2xs transition-all hover:border-blue-400 hover:text-blue-700 active:scale-95"
              >
                <span>{chip}</span>
                <ArrowRight className="h-3.5 w-3.5 text-gray-400 group-hover:text-blue-600 transition-colors" />
              </button>
            ))}
          </div>
        </div>
      )}


      {/* Tombol Coba Lagi untuk Kasus Error */}
      {isError && onRetryClick && (
        <div className="mt-2 pl-1">
          <button
            type="button"
            onClick={onRetryClick}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#1D5FD1] px-3.5 py-1.5 text-[12px] font-semibold text-white shadow-xs hover:bg-[#1D5FD1]/90 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Coba lagi</span>
          </button>
        </div>
      )}
    </div>
  );
};
