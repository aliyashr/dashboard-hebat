from fastapi import APIRouter, HTTPException
from schemas import (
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

router = APIRouter(prefix="/api/ai", tags=["AI Orchestrator"])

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
        return LLMQueryPlanner.plan(req.query, history=req.history)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal merencanakan kueri AI: {str(e)}")

@router.post("/context", response_model=DynamicContextData)
def get_dynamic_context(req: QueryRequest):
    """
    Mengambil data operasional real-time dari PostgreSQL dengan keamanan read-only & RBAC.
    """
    try:
        classification = LLMQueryPlanner.plan(req.query, history=req.history)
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
        classification = LLMQueryPlanner.plan(req.query, history=req.history)
        context_data = ContextGatherer.gather_context(req, classification.parsed_params)
        
        retrieved_regulations = []
        if classification.triggers_rag:
            search_target = (classification.parsed_params.search_query 
                             if classification.parsed_params and classification.parsed_params.search_query 
                             else req.query)
            retrieved_regulations = RAGService.retrieve_relevant_regulations(search_target, top_k=4)

        formatted_context = ContextBuilder.build_llm_prompt_context(
            req=req,
            classification=classification,
            data=context_data,
            retrieved_regulations=retrieved_regulations
        )

        user_context_info = {
            "role": req.user_role.value,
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
def chat_with_qwen(req: QueryRequest):
    """
    Endpoint End-to-End AI Assistant (3-Stage Agentic Architecture):
    1. LLM Query Understanding & Parameter Extraction (AI Planner)
    2. Dynamic Backend Retrieval & Vector RAG (PostgreSQL)
    3. AI Reasoning, Synthesis, & Polishing
    """
    try:
        # 1. LLM Semantic Query Planning & Parameter Dispatch
        classification = LLMQueryPlanner.plan(req.query, history=req.history)

        # 2. Eksekusi Kueri Data Dinamis PostgreSQL berdasarkan Perintah LLM
        context_data = ContextGatherer.gather_context(req, classification.parsed_params)

        # 3. Ambil RAG Regulasi Otomatis via Semantic Dense Vector Search
        # Hanya picu RAG jika kueri membutuhkan konsultasi regulasi, hukum, atau analisis kendala/SOP
        retrieved_regulations = []
        if classification.triggers_rag:
            search_target = (classification.parsed_params.search_query 
                             if classification.parsed_params and classification.parsed_params.search_query 
                             else req.query)
            retrieved_regulations = RAGService.retrieve_relevant_regulations(search_target, top_k=3, min_similarity=0.35)

        # 4. Susun Context Prompt
        context_prompt = ContextBuilder.build_llm_prompt_context(
            req=req,
            classification=classification,
            data=context_data,
            retrieved_regulations=retrieved_regulations
        )

        # 5. Reasoning & Output Generation oleh LLM
        reasoning_result = LLMReasoningService.run_reasoning(
            req=req,
            classification=classification,
            context_prompt=context_prompt,
            retrieved_regulations=retrieved_regulations,
            context_data=context_data
        )

        return AIChatResponse(
            query=req.query,
            classification=classification,
            reasoning_result=reasoning_result,
            rag_used=bool(retrieved_regulations)
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal memproses AI Reasoning: {str(e)}")
