import json
import re
import os
from pathlib import Path
from typing import Optional, List, Dict, Any
from config import settings
from schemas import (
    IntentClassification, 
    IntentType, 
    ParsedQueryParameters, 
    PlannerOutput, 
    ChatTurn
)
from openai import OpenAI

# 1. Baca Kamus Database (db_schema.json) saat inisialisasi modul
SCHEMA_PATH = Path(__file__).resolve().parent.parent / "knowledge_base" / "db_schema.json"
DB_SCHEMA_TEXT = "{}"
if SCHEMA_PATH.exists():
    try:
        with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
            DB_SCHEMA_TEXT = f.read()
    except Exception as e:
        print(f"⚠️ Gagal membaca db_schema.json: {e}")

PLANNER_SYSTEM_PROMPT = f"""Kamu adalah AI Query Planner & Dynamic Text-to-SQL Generator untuk sistem ASRI (Ditjen Risbang Kemdiktisaintek).
Tugasmu: Analisis pertanyaan pengguna dan buat rencana kueri dalam format STRICT JSON.

=== KAMUS SKEMA DATABASE POSTGRESQL (db_schema.json) ===
{DB_SCHEMA_TEXT}
========================================================

PANDUAN PEMBUATAN QUERY:
1. Jika pertanyaan menanyakan DATA OPERASIONAL, ANGGARAN, REALISASI, HITUNGAN, PERSENTASE, DAFTAR PROGRAM, NAMA PENELITI, STATUS, ATAU TAHAPAN:
   - Buatkan SATU query SQL SELECT PostgreSQL yang valid pada field "generated_sql".
   - Aturan SQL:
     * HANYA query SELECT.
     * Gunakan nama kolom sesuai skema (kolom camelCase seperti "danaDisetujui", "programId", "sumberDana", "tahunAnggaran", "currentStageId" boleh ditulis langsung atau diberi tanda kutip).
     * Jika melibatkan realisasi anggaran program & proposal, JOIN 'programs' dan 'proposals' menggunakan `programs.id = proposals."programId"`.
     * Jika menghitung persentase, gunakan `NULLIF(pembagi, 0)` untuk mencegah division by zero. Contoh: `ROUND((SUM(pr."danaDisetujui") / NULLIF(SUM(p.pagu), 0)) * 100, 2) AS persentase_realisasi`.
     * Gunakan agregasi (SUM, COUNT, AVG, ROUND) dan GROUP BY jika menanyakan perbandingan direktorat atau statistik.
2. Jika pertanyaan menanyakan DASAR HUKUM, REGULASI, PASAL UU, ATURAN ROYALTI PATEN, ATAU SOP:
   - Set "generated_sql": null
   - Isi "rag_keywords" dengan kata kunci pencarian dokumen regulasi.
   - Set "intent": "KONSULTASI_REGULASI".
3. Jika pertanyaan sekadar sapaan (halo, tes, dsb):
   - Set "generated_sql": null, "rag_keywords": null, "intent": "SALAM_KASUAL".

FORMAT OUTPUT WAJIB STRICT JSON TANPA TEKS LAIN:
{{
  "intent": "PERTANYAAN_UMUM",
  "target_table": "programs",
  "generated_sql": "SELECT p.direktorat, COUNT(p.id) AS total_program, SUM(p.pagu) AS total_pagu, SUM(pr.\\"danaDisetujui\\") AS total_realisasi, ROUND((SUM(pr.\\"danaDisetujui\\") / NULLIF(SUM(p.pagu), 0)) * 100, 2) AS persentase_realisasi FROM programs p LEFT JOIN proposals pr ON p.id = pr.\\"programId\\" WHERE p.direktorat IN ('DPPM', 'DHK') GROUP BY p.direktorat;",
  "sql_filters": {{}},
  "rag_keywords": null,
  "reasoning": "Menghitung agregasi pagu dan realisasi dana proposal untuk DPPM dan DHK"
}}"""

class LLMQueryPlanner:
    """
    Tahap 1: Dynamic LLM Planner (Panggilan API Pertama ke Gemma via vLLM / OpenAI-compatible API).
    """

    @classmethod
    def get_client(cls) -> OpenAI:
        """Inisialisasi klien OpenAI yang mengarah ke vLLM di Colab."""
        return OpenAI(
            base_url=settings.VLLM_BASE_URL,
            api_key=settings.OPENAI_API_KEY,
            timeout=35.0,
            default_headers={"ngrok-skip-browser-warning": "true"}
        )

    @classmethod
    def plan(cls, query: str, history: Optional[List[ChatTurn]] = None) -> IntentClassification:
        """
        Kirim kueri ke remote Gemma 4 vLLM server untuk mengekstrak PlannerOutput (generated_sql / sql_filters + rag_keywords).
        Jika remote server belum aktif / timeout, gunakan Local Fast Heuristic Router sebagai fail-safe.
        """
        # 1. Coba panggil remote Gemma via OpenAI-compatible endpoint
        remote_output = cls._call_remote_gemma_planner(query, history)
        if remote_output:
            return cls._build_classification_from_planner_output(remote_output, query)

        # 2. Local Fallback Heuristic Router (Fail-Safe jika Colab/Ngrok offline)
        local_output = cls._local_fast_planner_fallback(query, history)
        return cls._build_classification_from_planner_output(local_output, query)

    @classmethod
    def _call_remote_gemma_planner(cls, query: str, history: Optional[List[ChatTurn]] = None) -> Optional[PlannerOutput]:
        """Tembak API OpenAI-compatible ke remote vLLM endpoint."""
        try:
            client = cls.get_client()

            messages = [{"role": "system", "content": PLANNER_SYSTEM_PROMPT}]
            if history:
                for turn in history[-3:]:
                    messages.append({"role": turn.role, "content": turn.content[:200]})
            messages.append({"role": "user", "content": f'Pertanyaan Pengguna: "{query}"'})

            response = client.chat.completions.create(
                model=settings.LLM_MODEL,
                messages=messages,
                temperature=0.0,
                max_tokens=512,
                response_format={"type": "json_object"} if "gemma" not in settings.LLM_MODEL.lower() else None
            )

            raw_content = response.choices[0].message.content.strip()
            # Bersihkan blok markdown ```json ... ``` jika ada
            json_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", raw_content, flags=re.DOTALL)
            json_str = json_match.group(1).strip() if json_match else raw_content

            parsed_data = json.loads(json_str)
            intent_val = parsed_data.get("intent", "PERTANYAAN_UMUM")
            try:
                intent_enum = IntentType(intent_val)
            except ValueError:
                intent_enum = IntentType.PERTANYAAN_UMUM

            return PlannerOutput(
                intent=intent_enum,
                target_table=parsed_data.get("target_table", "programs"),
                sql_filters=parsed_data.get("sql_filters") or {},
                generated_sql=parsed_data.get("generated_sql"),
                rag_keywords=parsed_data.get("rag_keywords"),
                reasoning=parsed_data.get("reasoning", "Direncanakan oleh Remote Gemma Planner")
            )
        except Exception as e:
            print(f">>> Info Remote vLLM Planner ({settings.VLLM_BASE_URL}): {e}. Mengaktifkan Local Fast Heuristic Planner.")
            return None

    @classmethod
    def _local_fast_planner_fallback(cls, query: str, history: Optional[List[ChatTurn]] = None) -> PlannerOutput:
        """Pencocokan aturan heuristik instan sebagai fail-safe bila remote Colab vLLM belum terhubung."""
        q_lower = query.lower().strip()
        sql_filters: Dict[str, Any] = {}
        target_table = "programs"
        rag_keywords = None
        intent = IntentType.PERTANYAAN_UMUM

        # Direktorat
        if "dppm" in q_lower:
            sql_filters["direktorat"] = "DPPM"
        elif "dbtpp" in q_lower:
            sql_filters["direktorat"] = "DBTPP"
        elif "dhk" in q_lower:
            sql_filters["direktorat"] = "DHK"

        # Overdue / SLA
        if any(w in q_lower for w in ["overdue", "terlambat", "telat", "kendala", "sla", "jadwal"]):
            sql_filters["is_overdue"] = True
            intent = IntentType.ANALISIS_KENDALA
            target_table = "schedules"

        # Deteksi komoditas / proposal
        prop_keywords = [
            "sidat", "minyak ikan", "stroke", "padi gogo", "padi", "pestisida", "biosensor", 
            "drone", "stent", "magnesium", "ventilator", "anestesi", "maya sinaga", "achmad subagio", 
            "tri mulyono", "rina wulandari"
        ]
        matched_prop = next((kw for kw in prop_keywords if kw in q_lower), None)
        if matched_prop:
            sql_filters["proposal_keyword"] = matched_prop
            target_table = "proposals"

        # Deteksi Program
        prog_keywords = {
            "pangan": "Riset Inovasi Teknologi Pangan Nasional",
            "alat medis": "Program Hilirisasi Alat Medis & Farmasi Cerdas",
            "medis": "Program Hilirisasi Alat Medis & Farmasi Cerdas",
            "sdm": "Pengembangan SDM Peneliti Unggulan",
            "asean": "Kolaborasi Riset Internasional ASEAN",
            "hilirisasi": "Hilirisasi Produk Riset ke Industri"
        }
        for k, v in prog_keywords.items():
            if k in q_lower and not matched_prop:
                sql_filters["program_name"] = v
                break

        # Deteksi RAG Regulasi
        reg_terms = ["hukum", "pasal", "uu", "undang-undang", "aturan", "royalti", "paten", "izin riset", "peneliti asing", "regulasi", "sop"]
        if any(w in q_lower for w in reg_terms):
            intent = IntentType.KONSULTASI_REGULASI
            rag_keywords = query

        # Salam / Out of scope
        if any(w in q_lower for w in ["halo", "hai", "selamat pagi", "tes", "siapa kamu"]):
            intent = IntentType.SALAM_KASUAL
        elif any(w in q_lower for w in ["resep", "masak", "cuaca", "game", "film"]):
            intent = IntentType.OUT_OF_SCOPE

        return PlannerOutput(
            intent=intent,
            target_table=target_table,
            sql_filters=sql_filters,
            rag_keywords=rag_keywords,
            reasoning="Direncanakan oleh Local Heuristic Fail-Safe Router"
        )

    @classmethod
    def _build_classification_from_planner_output(cls, planner_output: PlannerOutput, query: str) -> IntentClassification:
        """Memetakan PlannerOutput ke kontrak IntentClassification."""
        filters = planner_output.sql_filters
        parsed_params = ParsedQueryParameters(
            intent=planner_output.intent,
            target_directorate=filters.get("direktorat"),
            target_program_keyword=filters.get("program_name"),
            target_proposal_keyword=filters.get("proposal_keyword"),
            target_fase=filters.get("fase"),
            search_query=planner_output.rag_keywords or query,
            requires_rag=bool(planner_output.rag_keywords),
            requires_sla_analysis=bool(filters.get("is_overdue")),
            is_out_of_scope=(planner_output.intent == IntentType.OUT_OF_SCOPE),
            is_greeting_only=(planner_output.intent == IntentType.SALAM_KASUAL)
        )

        return IntentClassification(
            intent=planner_output.intent,
            confidence=0.95,
            reasoning=planner_output.reasoning or "Diproses oleh Dynamic LLM Planner",
            triggers_rag=bool(planner_output.rag_keywords),
            detected_keywords=[str(v) for v in filters.values() if v],
            parsed_params=parsed_params,
            planner_output=planner_output
        )
