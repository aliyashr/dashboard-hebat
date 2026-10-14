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
} from 'lucide-react';
import asriLogo from '../../assets/asri-logo.webp';
import type { AIReasoningOutput } from '../../services/ai';

export interface BotMessageCardProps {
  data?: AIReasoningOutput;
  rawText?: string;
  intent?: string;
  timestamp?: string;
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
      <div key={`table-${key}`} className="my-2.5 overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-2xs">
        <table className="w-full border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-gray-200 bg-[#EAF2FF]/60 text-[#1F2937]">
              {headerRow.map((h, i) => (
                <th key={i} className="px-3.5 py-2.5 font-bold tracking-tight">
                  {renderInlineMarkdown(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-[#1F2937]">
            {bodyRows.map((cols, rIdx) => (
              <tr key={rIdx} className={rIdx % 2 === 0 ? 'bg-white hover:bg-gray-50/70' : 'bg-gray-50/40 hover:bg-gray-50/70'}>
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
        <code key={idx} className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[12px] text-[#1D5FD1]">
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
  isError = false,
  isLoadingState = false,
  onFollowUpClick,
  onRetryClick,
}) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<'like' | 'dislike' | null>(null);
  const [showAttachments, setShowAttachments] = useState<boolean>(false);

  const fullText = rawText || data?.conversational_answer || data?.summary_headline || '';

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
    if (isOverdueQuery) {
      return [
        'Akselerasi dokumen tahapan overdue',
        'Lihat aturan SOP revisi jadwal',
        'Rincian pagu program terkait',
      ];
    }
    if (fullText.toLowerCase().includes('direktorat') || fullText.toLowerCase().includes('dbtpp') || fullText.toLowerCase().includes('dppm')) {
      return [
        'Bandingkan anggaran dengan DPPM & DHK',
        'Daftar proposal di bawah direktorat ini',
        'Tahapan program yang masih berjalan',
      ];
    }
    return [
      'Analisis tahapan yang terlambat (overdue)',
      'Bagaimana aturan pembagian royalti paten?',
      'Rincian pagu program 2026',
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
    <div className="w-full font-sans select-text">
      {/* ==================================================================== */}
      {/* SLOT 0: META (Nama Pengirim, Jam, Avatar) - DI ATAS BUBBLE            */}
      {/* ==================================================================== */}
      <div className="flex items-center gap-2 mb-1.5 px-0.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white border border-gray-200 p-0.5 shadow-2xs">
          <img src={asriLogo} alt="ASRI" className="h-full w-full object-contain" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-bold text-[12px] text-[#1F2937] tracking-tight">ASRI</span>
          <span className="text-[10px] text-[#5F6B7A]">• Ditjen Risbang</span>
        </div>
        {timestamp && <span className="ml-auto text-[11px] text-[#5F6B7A]">{timestamp}</span>}
      </div>

      {/* ==================================================================== */}
      {/* BUBBLE UTAMA (Padding 16px, Jarak Antar Blok 14px, Radius 4/16/16/16)  */}
      {/* ==================================================================== */}
      <div className="rounded-2xl rounded-tl-[4px] border border-gray-200 bg-white p-4 shadow-xs space-y-3.5 text-[#1F2937]">
        {/* ================================================================== */}
        {/* SLOT 1: BADGE TIPE JAWABAN (Opsional)                              */}
        {/* ================================================================== */}
        {badgeLabel && !isLoadingState && (
          <div>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${badgeStyle}`}>
              <Sparkles className="h-3 w-3" />
              {badgeLabel}
            </span>
          </div>
        )}

        {/* ================================================================== */}
        {/* SLOT 2: JAWABAN INTI (1–2 Kalimat, 15px / 1.55, Nama & Angka Tebal)  */}
        {/* ================================================================== */}
        <div className="text-[15px] leading-[1.55] text-[#1F2937]">
          {renderInlineMarkdown(coreAnswerText)}
        </div>

        {/* ================================================================== */}
        {/* SLOT 3: BLOK KONTEN (Tabel Kecil, Bullet Points, Angka Kunci)      */}
        {/* ================================================================== */}
        {bodyContentText && (
          <div className="pt-0.5 text-[14px] leading-relaxed">
            {renderMarkdownText(bodyContentText)}
          </div>
        )}

        {/* Lampiran Analisis Tambahan jika ada data terstruktur */}
        {data && (data.problem_identification.length > 0 || data.regulatory_citations.length > 0) && (
          <div className="mt-2 rounded-xl border border-gray-200/80 bg-gray-50/60 p-3 text-[13px]">
            <button
              type="button"
              onClick={() => setShowAttachments(!showAttachments)}
              className="flex w-full items-center justify-between font-semibold text-[#1F2937] hover:text-[#1D5FD1] transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <FileText className="h-3.5 w-3.5 text-[#1D5FD1]" />
                Rincian Analisis & Rujukan ({data.problem_identification.length + data.regulatory_citations.length})
              </span>
              {showAttachments ? <ChevronUp className="h-3.5 w-3.5 text-gray-400" /> : <ChevronDown className="h-3.5 w-3.5 text-gray-400" />}
            </button>

            {showAttachments && (
              <div className="mt-2.5 space-y-2 border-t border-gray-200/60 pt-2 text-[12px] text-[#5F6B7A]">
                {data.problem_identification.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-amber-900">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
                {data.regulatory_citations.map((cite, idx) => (
                  <div key={idx} className="rounded-lg bg-blue-50/60 p-2 border border-blue-100 text-blue-900">
                    <div className="font-bold text-[11px]">{cite.regulation_name} - {cite.article}</div>
                    <p className="text-[11px] text-blue-800/80">{cite.relevance_summary}</p>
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
          <div className="rounded-xl border border-blue-100 bg-[#EAF2FF]/50 p-3 text-[14px] text-[#1F2937] space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-[13px] text-[#1D5FD1] mb-1">
              <Info className="h-4 w-4 shrink-0 text-[#1D5FD1]" />
              <span>Insight Penting:</span>
            </div>
            {data.root_cause_analysis.slice(0, 2).map((point, idx) => (
              <p key={idx} className="leading-relaxed pl-5 text-[13px] text-[#1F2937]">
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
            <span className="truncate text-gray-500">Database Ditjen Risbang & LPDP</span>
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
        <div className="mt-2.5 flex flex-wrap gap-1.5 pl-1">
          {followUpChips.map((chip, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onFollowUpClick(chip)}
              className="group inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-[12px] font-medium text-[#1F2937] shadow-2xs transition-all hover:border-[#1D5FD1] hover:bg-[#EAF2FF]/50 hover:text-[#1D5FD1] active:scale-95"
            >
              <span>{chip}</span>
              <ArrowRight className="h-3 w-3 text-gray-400 group-hover:text-[#1D5FD1] transition-colors" />
            </button>
          ))}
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
