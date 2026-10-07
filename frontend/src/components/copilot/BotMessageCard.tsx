import React, { useState } from 'react';
import {
  AlertCircle,
  Clock,
  BookOpen,
  Zap,
  FileCheck,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Paperclip,
} from 'lucide-react';
import type { AIReasoningOutput } from '../../services/ai';

interface BotMessageCardProps {
  data: AIReasoningOutput;
  timestamp?: string;
}

export const BotMessageCard: React.FC<BotMessageCardProps> = ({ data, timestamp }) => {
  const [showAttachments, setShowAttachments] = useState<boolean>(true);
  const [showDetails, setShowDetails] = useState<boolean>(true);
  const [showLegal, setShowLegal] = useState<boolean>(true);

  const conversationalText = data.conversational_answer || data.summary_headline;
  const hasIssues = data.problem_identification && data.problem_identification.length > 0;
  const hasLegal = data.regulatory_citations && data.regulatory_citations.length > 0;
  const actionPlan = data.action_plan;
  const hasActionPlan =
    (actionPlan?.quick_wins && actionPlan.quick_wins.length > 0) ||
    (actionPlan?.administrative && actionPlan.administrative.length > 0) ||
    (actionPlan?.escalation && actionPlan.escalation.length > 0);

  const shouldShowAttachments = data.has_attachments !== false && (hasIssues || hasLegal || hasActionPlan);

  return (
    <div className="w-full space-y-2.5 text-gray-800 font-sans">
      {/* 1. Respons Teks Utama dari AI (Conversational Text First) */}
      <div className="rounded-2xl rounded-tl-none border border-gray-200 bg-white p-4 text-xs leading-relaxed shadow-xs">
        <div className="whitespace-pre-line text-gray-800">
          {conversationalText}
        </div>

        {timestamp && (
          <div className="mt-2 text-right text-[10px] text-gray-400">
            {timestamp}
          </div>
        )}
      </div>

      {/* 2. Lampiran Terstruktur (Attachment Card di bawah teks) */}
      {shouldShowAttachments && (
        <div className="rounded-2xl border border-emerald-200/80 bg-white p-3.5 shadow-xs space-y-3 transition-all">
          {/* Header Lampiran dengan Toggle Collapse */}
          <div className="flex items-center justify-between border-b border-gray-100 pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-800">
              <Paperclip className="h-3.5 w-3.5 text-emerald-600" />
              <span>Lampiran Analisis & Rekomendasi Terstruktur</span>
            </div>
            
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  hasIssues
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                }`}
              >
                <Clock className="h-2.5 w-2.5" />
                {hasIssues ? 'Perlu Perhatian' : 'Sesuai Timeline'}
              </span>

              <button
                type="button"
                onClick={() => setShowAttachments(!showAttachments)}
                className="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                title={showAttachments ? 'Sembunyikan lampiran' : 'Tampilkan lampiran'}
              >
                {showAttachments ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {showAttachments && (
            <div className="space-y-3 pt-1">
              {/* Status & Timeline Singkat */}
              {data.status_and_timeline && (
                <div className="rounded-xl bg-gray-50 p-2.5 text-[11px] text-gray-600 border border-gray-100">
                  <span className="font-semibold text-gray-700">Status & Timeline: </span>
                  {data.status_and_timeline}
                </div>
              )}

              {/* Identifikasi Kendala & Akar Masalah */}
              {hasIssues && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowDetails(!showDetails)}
                    className="flex w-full items-center justify-between text-xs font-semibold text-gray-700 hover:text-emerald-700"
                  >
                    <span className="flex items-center gap-1.5 text-rose-700">
                      <AlertCircle className="h-3.5 w-3.5" />
                      Identifikasi Kendala ({data.problem_identification.length})
                    </span>
                    {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  {showDetails && (
                    <div className="space-y-2 rounded-xl bg-rose-50/60 p-3 border border-rose-100 text-xs">
                      <ul className="space-y-1.5 list-disc pl-4 text-gray-700">
                        {data.problem_identification.map((item, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>

                      {data.root_cause_analysis && data.root_cause_analysis.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-rose-200/60">
                          <p className="font-semibold text-gray-800 mb-1 text-[11px]">Akar Masalah (Root Cause):</p>
                          <ul className="space-y-1 list-disc pl-4 text-gray-600 text-[11px]">
                            {data.root_cause_analysis.map((rc, idx) => (
                              <li key={idx}>{rc}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Dasar Regulasi (RAG Citations) */}
              {hasLegal && (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setShowLegal(!showLegal)}
                    className="flex w-full items-center justify-between text-xs font-semibold text-emerald-800 hover:text-emerald-900"
                  >
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                      Dasar Regulasi & Rujukan Hukum ({data.regulatory_citations.length})
                    </span>
                    {showLegal ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  {showLegal && (
                    <div className="space-y-2">
                      {data.regulatory_citations.map((cite, idx) => (
                        <blockquote
                          key={idx}
                          className="rounded-r-xl border-l-4 border-emerald-500 bg-emerald-50/80 p-2.5 text-xs italic text-gray-700 shadow-2xs"
                        >
                          <div className="font-bold text-emerald-900 not-italic text-[11px] mb-0.5">
                            {cite.regulation_name} - {cite.article}
                          </div>
                          <p className="not-italic text-gray-600 mb-1 text-[11px]">
                            {cite.relevance_summary}
                          </p>
                          {cite.exact_quote && (
                            <p className="text-gray-800 text-[11px] font-serif">
                              "{cite.exact_quote}"
                            </p>
                          )}
                        </blockquote>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Action Plan Matrix */}
              {hasActionPlan && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                    Rekomendasi Tindakan (Action Plan)
                  </p>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {/* Quick Wins */}
                    {actionPlan.quick_wins && actionPlan.quick_wins.length > 0 && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5 text-xs">
                        <div className="flex items-center gap-1 font-bold text-emerald-800 mb-1 text-[11px]">
                          <Zap className="h-3 w-3 text-emerald-600" />
                          <span>Quick Win (1-3 Hari)</span>
                        </div>
                        <div className="space-y-1.5">
                          {actionPlan.quick_wins.map((item, idx) => (
                            <div key={idx} className="rounded-lg bg-white p-2 border border-emerald-100 shadow-2xs">
                              <p className="font-semibold text-gray-900 text-[11px]">{item.title}</p>
                              <p className="text-[10px] text-gray-600 mt-0.5">{item.description}</p>
                              <div className="mt-1 flex items-center justify-between text-[9px] text-emerald-700">
                                <span>PIC: {item.responsible_party}</span>
                                <span className="font-bold">{item.priority}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Administratif */}
                    {actionPlan.administrative && actionPlan.administrative.length > 0 && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-2.5 text-xs">
                        <div className="flex items-center gap-1 font-bold text-blue-800 mb-1 text-[11px]">
                          <FileCheck className="h-3 w-3 text-blue-600" />
                          <span>Administratif / SOP</span>
                        </div>
                        <div className="space-y-1.5">
                          {actionPlan.administrative.map((item, idx) => (
                            <div key={idx} className="rounded-lg bg-white p-2 border border-blue-100 shadow-2xs">
                              <p className="font-semibold text-gray-900 text-[11px]">{item.title}</p>
                              <p className="text-[10px] text-gray-600 mt-0.5">{item.description}</p>
                              <div className="mt-1 flex items-center justify-between text-[9px] text-blue-700">
                                <span>PIC: {item.responsible_party}</span>
                                <span className="font-bold">{item.priority}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Eskalasi */}
                    {actionPlan.escalation && actionPlan.escalation.length > 0 && (
                      <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-2.5 text-xs">
                        <div className="flex items-center gap-1 font-bold text-purple-800 mb-1 text-[11px]">
                          <ShieldAlert className="h-3 w-3 text-purple-600" />
                          <span>Eskalasi Pimpinan</span>
                        </div>
                        <div className="space-y-1.5">
                          {actionPlan.escalation.map((item, idx) => (
                            <div key={idx} className="rounded-lg bg-white p-2 border border-purple-100 shadow-2xs">
                              <p className="font-semibold text-gray-900 text-[11px]">{item.title}</p>
                              <p className="text-[10px] text-gray-600 mt-0.5">{item.description}</p>
                              <div className="mt-1 flex items-center justify-between text-[9px] text-purple-700">
                                <span>PIC: {item.responsible_party}</span>
                                <span className="font-bold">{item.priority}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
