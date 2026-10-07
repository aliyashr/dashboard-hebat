from fastapi import APIRouter, HTTPException
from schemas import (
    QueryRequest, 
    IntentClassification, 
    DynamicContextData, 
    OrchestratedContextResponse,
    AIChatResponse
)
from classifiers.intent_classifier import IntentClassifier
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
    Klasifikasi jenis permintaan:
    - PERTANYAAN_UMUM
    - ANALISIS_KENDALA (Membutuhkan RAG Regulasi/SOP)
    - EXECUTIVE_SUMMARY
    """
    try:
        return IntentClassifier.classify(req.query)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal mengklasifikasikan intent: {str(e)}")

@router.post("/context", response_model=DynamicContextData)
def get_dynamic_context(req: QueryRequest):
    """
    Mengambil data operasional real-time dari PostgreSQL dengan keamanan read-only & RBAC.
    """
    try:
        return ContextGatherer.gather_context(req)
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
    Endpoint perantara: Mengklasifikasi query, mengumpulkan konteks DB dinamis,
    mencari regulasi via RAG jika ada kendala, dan memformat prompt terstruktur.
    """
    try:
        classification = IntentClassifier.classify(req.query)
        context_data = ContextGatherer.gather_context(req)
        
        retrieved_regulations = []
        if classification.triggers_rag:
            retrieved_regulations = RAGService.retrieve_relevant_regulations(req.query, top_k=4)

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
    Endpoint End-to-End AI Assistant:
    1. Routing & Intent Classification
    2. Context Gathering Dinamis (PostgreSQL)
    3. RAG Semantic Retrieval (Regulasi & Hukum)
    4. Reasoning & Solusi oleh Qwen Model (via Ollama)
    5. Validasi Output JSON Terstruktur & Pembuatan Payload Floating Widget
    """
    try:
        # 1. Klasifikasi Intent
        classification = IntentClassifier.classify(req.query)

        # 2. Ambil data DB
        context_data = ContextGatherer.gather_context(req)

        # 3. Ambil RAG Regulasi jika relevan
        retrieved_regulations = []
        if classification.triggers_rag:
            retrieved_regulations = RAGService.retrieve_relevant_regulations(req.query, top_k=4)

        # 4. Susun Context Prompt
        context_prompt = ContextBuilder.build_llm_prompt_context(
            req=req,
            classification=classification,
            data=context_data,
            retrieved_regulations=retrieved_regulations
        )

        # 5. Reasoning & JSON Output Generation oleh Qwen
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
            rag_used=classification.triggers_rag
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal memproses AI Reasoning: {str(e)}")
