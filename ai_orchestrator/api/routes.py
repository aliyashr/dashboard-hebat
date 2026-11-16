from typing import List, Dict, Any, Optional
from fastapi import APIRouter, HTTPException, BackgroundTasks
from schemas import (
    UserRole,
    QueryRequest, 
    IntentClassification, 
    DynamicContextData, 
    OrchestratedContextResponse,
    AIChatResponse
)
from services.llm_planner import LLMQueryPlanner
from services.context_gatherer import ContextGatherer
from services.context_builder import ContextBuilder
from services.rag_service import RAGService
from services.llm_service import LLMReasoningService
from services.memory_service import MemoryService

router = APIRouter(prefix="/api/ai", tags=["AI Orchestrator"])

def _operator_scope(req: QueryRequest) -> Optional[str]:
    """Direktorat akun OPERATOR untuk membatasi planner; None untuk role lain."""
    if req.user_role == UserRole.OPERATOR:
        return req.operator_direktorat or "__TANPA_DIREKTORAT__"
    return None

@router.get("/health")
def health_check():
    """Cek status kesehatan service AI Orchestrator."""
    return {"status": "ok", "service": "FastAPI AI Orchestrator Sidecar"}

@router.post("/classify", response_model=IntentClassification)
def classify_intent(req: QueryRequest):
    """
    LLM Query Understanding & Intent Planning:
    - PERTANYAAN_UMUM
    - ANALISIS_KENDALA (Membutuhkan RAG Regulasi/SOP)
    - EXECUTIVE_SUMMARY
    - KONSULTASI_REGULASI
    - SALAM_KASUAL
    - OUT_OF_SCOPE
    """
    try:
        return LLMQueryPlanner.plan(req.query, history=req.history, scope_direktorat=_operator_scope(req))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal merencanakan kueri AI: {str(e)}")

@router.post("/context", response_model=DynamicContextData)
def get_dynamic_context(req: QueryRequest):
    """
    Mengambil data operasional real-time dari PostgreSQL dengan keamanan read-only & RBAC.
    """
    try:
        classification = LLMQueryPlanner.plan(req.query, history=req.history, scope_direktorat=_operator_scope(req))
        return ContextGatherer.gather_context(req, classification.parsed_params)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal mengambil konteks database: {str(e)}")

@router.post("/regulations/search")
def search_regulations(req: QueryRequest):
    """
    Mencari dasar hukum dan regulasi terkait menggunakan RAG Vector Search di PostgreSQL.
    """
    try:
        return RAGService.retrieve_relevant_regulations(req.query, top_k=4)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal mencari regulasi: {str(e)}")

@router.post("/orchestrate", response_model=OrchestratedContextResponse)
def orchestrate_query(req: QueryRequest):
    """
    Endpoint perantara: Mengklasifikasi query dengan LLM Planner, mengumpulkan konteks DB dinamis,
    mencari regulasi via RAG jika ada kendala, dan memformat prompt terstruktur.
    """
    try:
        user_id = req.user_id or "default_user"
        classification = LLMQueryPlanner.plan(req.query, history=req.history, scope_direktorat=_operator_scope(req))
        context_data = ContextGatherer.gather_context(req, classification)
        
        retrieved_regulations = []
        if classification.triggers_rag:
            search_target = (classification.parsed_params.search_query 
                             if classification.parsed_params and classification.parsed_params.search_query 
                             else req.query)
            retrieved_regulations = RAGService.retrieve_relevant_regulations(search_target, top_k=4)

        # Recall long-term memory khusus user
        recalled_memory = MemoryService.recall_user_memory(req.query, user_id=user_id)

        formatted_context = ContextBuilder.build_llm_prompt_context(
            req=req,
            classification=classification,
            data=context_data,
            retrieved_regulations=retrieved_regulations,
            memory_context=recalled_memory
        )

        user_context_info = {
            "role": req.user_role.value if req.user_role else "SUPERVISOR",
            "directorate": req.operator_direktorat,
            "target_program_id": req.program_id,
            "target_proposal_id": req.proposal_id,
        }

        return OrchestratedContextResponse(
            classification=classification,
            user_context=user_context_info,
            raw_data=context_data,
            formatted_prompt_context=formatted_context,
            triggers_rag=classification.triggers_rag,
            retrieved_regulations=retrieved_regulations
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal menjalankan orkestrasi AI: {str(e)}")

@router.post("/chat", response_model=AIChatResponse)
def chat_with_qwen(req: QueryRequest, background_tasks: BackgroundTasks):
    """
    Endpoint End-to-End AI Assistant (ASRI Hybrid Architecture):
    1. LLM Query Understanding & Intent Planning
    2. Dynamic Backend Retrieval & Vector RAG (PostgreSQL)
    3. Long-Term Memory Recall (agent-memory by tigerless-labs)
    4. AI Reasoning & Synthesis
    5. Non-Blocking Memory Record via BackgroundTasks
    """
    try:
        user_id = req.user_id or "default_user"

        # 1. LLM Semantic Query Planning & Parameter Dispatch
        classification = LLMQueryPlanner.plan(req.query, history=req.history, scope_direktorat=_operator_scope(req))

        # 2. Eksekusi Kueri Data Dinamis PostgreSQL berdasarkan Perintah LLM
        context_data = ContextGatherer.gather_context(req, classification)

        # 3. Ambil RAG Regulasi Otomatis via Semantic Dense Vector Search jika relevan
        retrieved_regulations = []
        if classification.triggers_rag:
            search_target = (classification.parsed_params.search_query 
                             if classification.parsed_params and classification.parsed_params.search_query 
                             else req.query)
            retrieved_regulations = RAGService.retrieve_relevant_regulations(search_target, top_k=3, min_similarity=0.35)

        # 4. Ambil Long-Term Memory (agent-memory) terisolasi untuk user_id
        recalled_memory = MemoryService.recall_user_memory(req.query, user_id=user_id)

        # 5. Susun Context Prompt dengan Memory Context
        context_prompt = ContextBuilder.build_llm_prompt_context(
            req=req,
            classification=classification,
            data=context_data,
            retrieved_regulations=retrieved_regulations,
            memory_context=recalled_memory
        )

        # 6. Reasoning & Output Generation oleh LLM
        reasoning_result = LLMReasoningService.run_reasoning(
            req=req,
            classification=classification,
            context_prompt=context_prompt,
            retrieved_regulations=retrieved_regulations,
            context_data=context_data
        )

        # 7. The Write Path (Non-Blocking Record via BackgroundTasks)
        # Menghindari latensi respon API untuk pengguna saat file disimpan ke disk
        ai_response_text = reasoning_result.conversational_answer or reasoning_result.summary_headline
        background_tasks.add_task(
            MemoryService.record_user_interaction,
            req.query,
            ai_response_text,
            user_id
        )

        return AIChatResponse(
            query=req.query,
            classification=classification,
            reasoning_result=reasoning_result,
            rag_used=bool(retrieved_regulations),
            engine_source=reasoning_result.engine_source
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal memproses AI Reasoning: {str(e)}")

@router.get("/chat/history/{user_id}")
def get_user_chat_history(user_id: str, limit: int = 50):
    """
    Mengambil seluruh riwayat percakapan masa lalu user secara eksklusif dari AGENT_MEMORY_STORE
    milik user_id tersebut untuk ditampilkan pada UI floating widget / chat history.
    Mengembalikan array terurut: [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]
    """
    try:
        history = MemoryService.get_user_chat_history(user_id=user_id, limit=limit)
        return history
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal mengambil riwayat chat user: {str(e)}")

@router.post("/chat/history/{user_id}/sleep")
def trigger_user_sleep_consolidation(user_id: str):
    """
    Menjalankan proses offline consolidation ('mem sleep') untuk user_id tertentu.
    Dapat dipanggil oleh cron job malam hari.
    """
    try:
        result = MemoryService.run_user_sleep(user_id=user_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal menjalankan sleep consolidation: {str(e)}")

@router.delete("/chat/history/{user_id}")
def clear_user_memory_history(user_id: str):
    """
    Menghapus seluruh file memori fisik dan indeks SQLite lokal milik user_id.
    """
    try:
        result = MemoryService.clear_user_memory(user_id=user_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal membersihkan memori user: {str(e)}")


