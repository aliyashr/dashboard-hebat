from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

class IntentType(str, Enum):
    PERTANYAAN_UMUM = "PERTANYAAN_UMUM"
    ANALISIS_KENDALA = "ANALISIS_KENDALA"
    EXECUTIVE_SUMMARY = "EXECUTIVE_SUMMARY"

class UserRole(str, Enum):
    SUPERVISOR = "SUPERVISOR"
    UPDATER = "UPDATER"
    OPERATOR = "OPERATOR"

class PriorityLevel(str, Enum):
    TINGGI = "TINGGI"
    SEDANG = "SEDANG"
    RENDAH = "RENDAH"

class QueryRequest(BaseModel):
    query: str = Field(..., description="Pertanyaan atau instruksi dari user")
    user_role: Optional[UserRole] = Field(default=UserRole.SUPERVISOR, description="Peran user login (SUPERVISOR, UPDATER, OPERATOR)")
    operator_direktorat: Optional[str] = Field(default=None, description="Direktorat spesifik jika role adalah OPERATOR (DPPM, DHK, DBTPP)")
    program_id: Optional[str] = Field(default=None, description="ID spesifik program yang sedang dibuka (jika ada)")
    proposal_id: Optional[str] = Field(default=None, description="ID spesifik proposal yang sedang dibuka (jika ada)")
    include_proposals: bool = Field(default=True, description="Apakah ingin menyertakan detail proposal kegiatan")
    limit_proposals: int = Field(default=10, description="Maksimum proposal yang diambil untuk konteks prompt")

class IntentClassification(BaseModel):
    intent: IntentType
    confidence: float = Field(..., ge=0.0, le=1.0)
    reasoning: str
    triggers_rag: bool = Field(..., description="True jika membutuhkan pencarian regulasi/SOP (misal untuk Analisis Kendala)")
    detected_keywords: List[str] = Field(default_factory=list)

class DynamicContextData(BaseModel):
    programs: List[Dict[str, Any]] = Field(default_factory=list)
    schedules: List[Dict[str, Any]] = Field(default_factory=list)
    proposals: List[Dict[str, Any]] = Field(default_factory=list)
    stage_logs: List[Dict[str, Any]] = Field(default_factory=list)
    stats: Dict[str, Any] = Field(default_factory=dict)

class ActionItem(BaseModel):
    title: str = Field(..., description="Judul aksi konkret")
    description: str = Field(..., description="Uraian langkah operasional")
    responsible_party: str = Field(..., description="Pihak penanggung jawab (e.g. PMO, Ditjen Risbang, LPDP, Peneliti, APIP)")
    priority: str = Field(default="SEDANG", description="Tingkat prioritas (TINGGI / SEDANG / RENDAH)")

class ActionPlan(BaseModel):
    quick_wins: List[ActionItem] = Field(default_factory=list, description="Langkah cepat yang bisa segera dieksekusi 1-3 hari")
    administrative: List[ActionItem] = Field(default_factory=list, description="Langkah prosedural, revisi jadwal, surat-menyurat, koordinasi APIP")
    escalation: List[ActionItem] = Field(default_factory=list, description="Isu strategis yang butuh eskalasi/keputusan Direktur Jenderal / Direksi LPDP")

class RegulatoryCitation(BaseModel):
    regulation_name: str = Field(..., description="Nama resmi peraturan (e.g. UU No 11 Tahun 2019)")
    article: str = Field(..., description="Pasal dan ayat terkait (e.g. Pasal 22 Ayat 2)")
    relevance_summary: str = Field(..., description="Ringkasan kaitan pasal dengan masalah yang dihadapi")
    exact_quote: Optional[str] = Field(default=None, description="Kutipan langsung jika tersedia")

class AIReasoningOutput(BaseModel):
    conversational_answer: str = Field(default="", description="Jawaban percakapan teks alami dari AI yang langsung menjawab pertanyaan user")
    summary_headline: str = Field(..., description="Ringkasan eksekutif 1-2 kalimat bahasa manusia")
    status_and_timeline: str = Field(default="", description="Ringkasan status tahapan & progress timeline")
    problem_identification: List[str] = Field(default_factory=list, description="Poin-poin identifikasi masalah/kendala")
    root_cause_analysis: List[str] = Field(default_factory=list, description="Analisis akar penyebab (Root Cause)")
    compliance_analysis: List[str] = Field(default_factory=list, description="Analisis kepatuhan terhadap aturan/SOP")
    regulatory_citations: List[RegulatoryCitation] = Field(default_factory=list, description="Dasar regulasi dari RAG")
    action_plan: ActionPlan = Field(default_factory=ActionPlan, description="Rekomendasi langkah terbagi menjadi Quick Win, Administratif, dan Eskalasi")
    has_attachments: bool = Field(default=True, description="Apakah terdapat lampiran analisis terstruktur")
    formatted_for_widget: Dict[str, Any] = Field(default_factory=dict, description="Payload yang siap langsung dirender oleh Floating Widget UI")

class OrchestratedContextResponse(BaseModel):
    classification: IntentClassification
    user_context: Dict[str, Any]
    raw_data: DynamicContextData
    formatted_prompt_context: str
    triggers_rag: bool
    retrieved_regulations: List[Dict[str, Any]] = Field(default_factory=list)

class AIChatResponse(BaseModel):
    query: str
    classification: IntentClassification
    reasoning_result: AIReasoningOutput
    rag_used: bool
