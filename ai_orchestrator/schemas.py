from enum import Enum
from typing import Optional, List, Dict, Any, Union
from pydantic import BaseModel, Field

class IntentType(str, Enum):
    PERTANYAAN_UMUM = "PERTANYAAN_UMUM"
    SALAM_KASUAL = "SALAM_KASUAL"
    ANALISIS_KENDALA = "ANALISIS_KENDALA"
    KONSULTASI_REGULASI = "KONSULTASI_REGULASI"
    EXECUTIVE_SUMMARY = "EXECUTIVE_SUMMARY"
    OUT_OF_SCOPE = "OUT_OF_SCOPE"

class UserRole(str, Enum):
    SUPERVISOR = "SUPERVISOR"
    UPDATER = "UPDATER"
    OPERATOR = "OPERATOR"

class PriorityLevel(str, Enum):
    TINGGI = "TINGGI"
    SEDANG = "SEDANG"
    RENDAH = "RENDAH"

class ChatTurn(BaseModel):
    role: str = Field(..., description="Peran dalam riwayat ('user' atau 'assistant')")
    content: str = Field(..., description="Isi pesan")

class AccessMembership(BaseModel):
    unit_id: str
    unit_name: str
    role: str


class AccessScope(BaseModel):
    """
    Cakupan akses pengguna, dihitung Node dari buildAccessContext() (satu sumber aturan akses aplikasi).
    FastAPI hanya menerima permintaan dari Node (bind 127.0.0.1), jadi nilai ini dipercaya apa adanya.
    Tanpa access_scope, data ruang kerja tertutup (fail closed).
    """
    user_id: str
    user_name: str = ""
    is_admin: bool = False
    main_unit_name: Optional[str] = None
    main_unit_direktorat: Optional[str] = None
    memberships: List[AccessMembership] = Field(default_factory=list, description="Tim tempat pengguna menjadi anggota (peran per tim)")
    visible_unit_ids: List[str] = Field(default_factory=list, description="Unit/tim yang ruang kerjanya boleh dilihat")
    member_unit_ids: List[str] = Field(default_factory=list, description="Unit/tim tempat pengguna menjadi anggota")
    workspace_direktorats: List[str] = Field(default_factory=list, description="Direktorat yang milestone program-nya boleh dilihat di ruang kerja")


class QueryRequest(BaseModel):
    query: str = Field(..., description="Pertanyaan atau instruksi dari user")
    user_id: Optional[str] = Field(default="default_user", description="ID unik pengguna untuk isolasi fisik memori agent-memory")
    user_role: Optional[UserRole] = Field(default=UserRole.SUPERVISOR, description="Peran user login (SUPERVISOR, UPDATER, OPERATOR)")
    operator_direktorat: Optional[str] = Field(default=None, description="Direktorat spesifik jika role adalah OPERATOR (DPPM, DHK, DBTPP)")
    program_id: Optional[str] = Field(default=None, description="ID spesifik program yang sedang dibuka (jika ada)")
    proposal_id: Optional[str] = Field(default=None, description="ID spesifik proposal yang sedang dibuka (jika ada)")
    include_proposals: bool = Field(default=True, description="Apakah ingin menyertakan detail proposal kegiatan")
    limit_proposals: int = Field(default=10, description="Maksimum proposal yang diambil untuk konteks prompt")
    history: List[ChatTurn] = Field(default_factory=list, description="Riwayat percakapan sebelumnya untuk menjaga konteks multi-turn")
    access_scope: Optional[AccessScope] = Field(default=None, description="Cakupan akses pengguna dari Node; wajib untuk data ruang kerja")

class ParsedQueryParameters(BaseModel):
    intent: IntentType = IntentType.PERTANYAAN_UMUM
    target_directorate: Optional[Union[str, List[str]]] = Field(default=None, description="DPPM, DBTPP, DHK atau list direktorat")
    target_program_keyword: Optional[str] = Field(default=None, description="Kata kunci nama program spesifik")
    target_proposal_keyword: Optional[str] = Field(default=None, description="Nama peneliti atau kata kunci judul riset")
    target_fase: Optional[str] = Field(default=None, description="BERJALAN, PERUMUSAN, SELESAI")
    search_query: Optional[str] = Field(default=None, description="Kata kunci kontekstual untuk pencarian RAG regulasi")
    requires_rag: bool = Field(default=False, description="True jika butuh referensi undang-undang/hukum/SOP")
    requires_sla_analysis: bool = Field(default=False, description="True jika menanyakan keterlambatan/overdue/kendala")
    is_out_of_scope: bool = Field(default=False, description="True jika pertanyaan di luar domain")
    is_greeting_only: bool = Field(default=False, description="True jika sapaan murni")

class PlannerOutput(BaseModel):
    intent: IntentType = Field(default=IntentType.PERTANYAAN_UMUM, description="Tipe intent pengguna")
    target_table: str = Field(default="programs", description="Tabel target utama ('programs', 'proposals', 'schedules', 'pencairans', atau 'all')")
    sql_filters: Dict[str, Any] = Field(default_factory=dict, description="Dictionary parameter database dinamis")
    generated_sql: Optional[str] = Field(default=None, description="Query SQL SELECT dinamis yang dirakit oleh AI Text-to-SQL")
    rag_keywords: Optional[str] = Field(default=None, description="Kata kunci pencarian dokumen regulasi (jika butuh RAG)")
    reasoning: Optional[str] = Field(default=None, description="Alasan singkat routing query")

class IntentClassification(BaseModel):
    intent: IntentType
    confidence: float = Field(..., ge=0.0, le=1.0)
    reasoning: str
    triggers_rag: bool = Field(..., description="True jika membutuhkan pencarian regulasi/SOP (misal untuk Analisis Kendala)")
    detected_keywords: List[str] = Field(default_factory=list)
    parsed_params: Optional[ParsedQueryParameters] = Field(default=None, description="Ekstraksi parameter kueri cerdas untuk backend")
    planner_output: Optional[PlannerOutput] = Field(default=None, description="Output Planner Gemma Dinamis")
    planner_source: str = Field(default="gemma", description="'gemma' | 'heuristic_fallback'")

class DynamicContextData(BaseModel):
    programs: List[Dict[str, Any]] = Field(default_factory=list)
    schedules: List[Dict[str, Any]] = Field(default_factory=list)
    proposals: List[Dict[str, Any]] = Field(default_factory=list)
    pencairans: List[Dict[str, Any]] = Field(default_factory=list, description="Data pencairan dana proposal riset (Tahap 1 / Tahap 2)")
    stage_logs: List[Dict[str, Any]] = Field(default_factory=list)
    stats: Dict[str, Any] = Field(default_factory=dict)
    query_results: Optional[List[Dict[str, Any]]] = Field(default=None, description="Hasil eksekusi SQL kueri dinamis jika Text-to-SQL digunakan")
    executed_sql: Optional[str] = Field(default=None, description="String SQL query yang berhasil dieksekusi")

class ActionItem(BaseModel):
    title: str = Field(..., description="Judul aksi konkret")
    description: str = Field(..., description="Uraian langkah operasional")
    responsible_party: str = Field(..., description="Pihak penanggung jawab (e.g. PMO, Ditjen Risbang, Mitra/Penyandang Dana, Peneliti, APIP)")
    priority: str = Field(default="SEDANG", description="Tingkat prioritas (TINGGI / SEDANG / RENDAH)")

class ActionPlan(BaseModel):
    quick_wins: List[ActionItem] = Field(default_factory=list, description="Langkah cepat yang bisa segera dieksekusi 1-3 hari")
    administrative: List[ActionItem] = Field(default_factory=list, description="Langkah prosedural, revisi jadwal, surat-menyurat, koordinasi APIP")
    escalation: List[ActionItem] = Field(default_factory=list, description="Isu strategis yang butuh eskalasi/keputusan Direktur Jenderal / Pimpinan Mitra")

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
    engine_source: str = Field(default="gemma", description="'gemma' | 'heuristic_fallback'")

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
    engine_source: str = Field(default="gemma", description="'gemma' | 'heuristic_fallback'")
