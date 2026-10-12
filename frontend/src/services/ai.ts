import { api } from '../lib/api';

export interface ActionItem {
  title: string;
  description: string;
  responsible_party: string;
  priority: 'TINGGI' | 'SEDANG' | 'RENDAH';
}

export interface ActionPlan {
  quick_wins: ActionItem[];
  administrative: ActionItem[];
  escalation: ActionItem[];
}

export interface RegulatoryCitation {
  regulation_name: string;
  article: string;
  relevance_summary: string;
  exact_quote?: string | null;
}

export interface AIReasoningOutput {
  conversational_answer?: string;
  summary_headline: string;
  status_and_timeline?: string;
  problem_identification: string[];
  root_cause_analysis: string[];
  compliance_analysis: string[];
  regulatory_citations: RegulatoryCitation[];
  action_plan: ActionPlan;
  has_attachments?: boolean;
  formatted_for_widget?: Record<string, any>;
}

export interface AIChatResponse {
  query: string;
  classification: {
    intent: string;
    confidence: number;
    triggers_rag: boolean;
    reasoning?: string;
  };
  reasoning_result: AIReasoningOutput;
  rag_used: boolean;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  timestamp: string;
  text?: string;
  structuredResponse?: AIReasoningOutput;
  intent?: string;
}

export interface HistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export async function askCopilot(query: string, programId?: string, history?: HistoryTurn[]): Promise<AIChatResponse> {
  const { data } = await api.post<AIChatResponse>('/ai/chat', {
    query,
    programId: programId || null,
    history: history || [],
  });
  return data;
}

export async function fetchProactiveSummary(): Promise<AIChatResponse> {
  const { data } = await api.get<AIChatResponse>('/ai/proactive-summary');
  return data;
}

