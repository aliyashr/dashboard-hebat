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
  engine_source?: 'gemma' | 'heuristic_fallback';
}

export interface AIChatResponse {
  query: string;
  classification: {
    intent: string;
    confidence: number;
    triggers_rag: boolean;
    reasoning?: string;
    planner_source?: 'gemma' | 'heuristic_fallback';
  };
  reasoning_result: AIReasoningOutput;
  rag_used: boolean;
  session_id?: string;
  engine_source?: 'gemma' | 'heuristic_fallback';
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface ChatMessage {
  id: string;
  sessionId?: string;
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

export async function askCopilot(
  query: string,
  programId?: string,
  history?: HistoryTurn[],
  sessionId?: string | null
): Promise<AIChatResponse> {
  const { data } = await api.post<AIChatResponse>('/ai/chat', {
    query,
    programId: programId || null,
    history: history || [],
    sessionId: sessionId || null,
  });
  return data;
}

export async function fetchProactiveSummary(): Promise<AIChatResponse> {
  const { data } = await api.get<AIChatResponse>('/ai/proactive-summary');
  return data;
}

/**
 * Mengambil daftar seluruh sesi chat pengguna (mirip sidebar ChatGPT).
 */
export async function getChatSessions(): Promise<ChatSession[]> {
  const { data } = await api.get<{ sessions: ChatSession[] }>('/ai/sessions');
  return data.sessions ?? [];
}

/**
 * Mengambil pesan-pesan dari satu sesi percakapan tertentu.
 */
export async function getSessionMessages(sessionId: string): Promise<ChatMessage[]> {
  const { data } = await api.get<{ messages: ChatMessage[] }>(`/ai/sessions/${sessionId}/messages`);
  return data.messages ?? [];
}

/**
 * Membuat sesi obrolan baru.
 */
export async function createChatSession(title?: string): Promise<ChatSession> {
  const { data } = await api.post<{ session: ChatSession }>('/ai/sessions', { title });
  return data.session;
}

/**
 * Menghapus satu sesi percakapan.
 */
export async function deleteChatSession(sessionId: string): Promise<void> {
  await api.delete(`/ai/sessions/${sessionId}`);
}

/**
 * Mengubah judul sesi percakapan.
 */
export async function updateChatSessionTitle(sessionId: string, title: string): Promise<void> {
  await api.patch(`/ai/sessions/${sessionId}`, { title });
}

/**
 * Mengambil riwayat percakapan pengguna yang tersimpan di database (maks 50 pesan).
 * Fallback jika tanpa sesi.
 */
export async function getChatHistory(): Promise<ChatMessage[]> {
  const { data } = await api.get<{ history: ChatMessage[] }>('/ai/history');
  return data.history ?? [];
}

/**
 * Menghapus seluruh riwayat percakapan pengguna yang sedang login dari database.
 */
export async function clearChatHistory(): Promise<void> {
  await api.delete('/ai/history');
}

