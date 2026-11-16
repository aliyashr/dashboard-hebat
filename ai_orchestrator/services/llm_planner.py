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
     * Jika menanyakan PENCAIRAN DANA, TERMIN (Tahap 1 / Tahap 2), ATAU DANA YANG SUDAH CAIR: JOIN 'pencairans' dengan 'proposals' dan 'programs' menggunakan `pencairans pen JOIN proposals prop ON pen."proposalId" = prop.id JOIN programs p ON prop."programId" = p.id`. Filter `pen.tahap = 'TAHAP_1'` atau `'TAHAP_2'` dan gunakan `pen.status IN ('CAIR_KE_PT', 'CAIR_KE_PENELITI')` untuk dana yang sudah cair.
      * Jika menanyakan PROGRAM PADA NOMOR/URUTAN TAHAP TERTENTU (contoh: 'tahap 10', 'tahap 5', 'tahapan 2'): JOIN 'programs' p dengan 'stage_masters' sm MENGGUNAKAN `p."currentStageId" = sm.id`. Filter nomor urutan tahap MENGGUNAKAN `sm."order" = X` (DILARANG KERAS menggunakan `p."currentStageId" = X` karena kolom currentStageId adalah ID unik internal, bukan nomor urutan tahap. Sebagai contoh, program APBN seperti UKRI berada di tahap 10 dengan currentStageId = 157 dan sm."order" = 10).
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
    def plan(
        cls,
        query: str,
        history: Optional[List[ChatTurn]] = None,
        scope_direktorat: Optional[str] = None,
    ) -> IntentClassification:
        """
        Kirim kueri ke remote Gemma 4 vLLM server untuk mengekstrak PlannerOutput (generated_sql / sql_filters + rag_keywords).
        Jika remote server belum aktif / timeout, gunakan Local Fast Heuristic Router sebagai fail-safe.
        `scope_direktorat` diisi untuk akun OPERATOR: rencana kueri dibatasi ke direktorat tersebut.
        """
        # 1. Coba panggil remote Gemma via OpenAI-compatible endpoint
        remote_output = cls._call_remote_gemma_planner(query, history)
        if remote_output:
            print(f"[AI PLANNER: GEMMA 4] (SUCCESS) Query dipetakan oleh Gemma Planner (Colab vLLM: {settings.VLLM_BASE_URL})")
            remote_output = cls._apply_direktorat_scope(remote_output, scope_direktorat)
            return cls._build_classification_from_planner_output(remote_output, query, planner_source="gemma")

        # Jika user mengaktifkan STRICT_LLM_ONLY, cegah fallback diam-diam
        if getattr(settings, "STRICT_LLM_ONLY", False):
            from fastapi import HTTPException
            raise HTTPException(
                status_code=503,
                detail=f"STRICT_LLM_ONLY aktif: Remote Gemma Planner di Google Colab offline ({settings.VLLM_BASE_URL})."
            )

        # 2. Local Fallback Heuristic Router (Fail-Safe jika Colab/Ngrok offline)
        print(f"[AI PLANNER: FALLBACK] (OFFLINE) Colab vLLM tidak terjangkau ({settings.VLLM_BASE_URL}). Menggunakan Local Fast Heuristic Planner.")
        local_output = cls._local_fast_planner_fallback(query, history, scope_direktorat)
        local_output = cls._apply_direktorat_scope(local_output, scope_direktorat)
        return cls._build_classification_from_planner_output(local_output, query, planner_source="heuristic_fallback")

    @classmethod
    def _apply_direktorat_scope(cls, output: PlannerOutput, scope_direktorat: Optional[str]) -> PlannerOutput:
        """Paksa rencana kueri operator ke direktorat akunnya dan buang rujukan ke program di luar scope."""
        if not scope_direktorat:
            return output
        from services.metadata_catalog import DynamicMetadataCatalog

        filters = dict(output.sql_filters or {})
        filters["direktorat"] = scope_direktorat
        program_name = filters.get("program_name")
        if program_name:
            scoped_names = {p.get("name", "").lower() for p in DynamicMetadataCatalog.get_programs(scope_direktorat)}
            if str(program_name).lower() not in scoped_names:
                filters.pop("program_name", None)

        # SQL bebas tidak dapat dipagari per direktorat secara andal, jadi tidak dipakai untuk operator
        return output.model_copy(update={"sql_filters": filters, "generated_sql": None})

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
    def _local_fast_planner_fallback(
        cls,
        query: str,
        history: Optional[List[ChatTurn]] = None,
        scope_direktorat: Optional[str] = None,
    ) -> PlannerOutput:
        """Pencocokan aturan dinamis berbasis katalog database sebagai fail-safe bila remote Colab vLLM belum terhubung."""
        from services.metadata_catalog import DynamicMetadataCatalog

        q_lower = query.lower().strip()
        sql_filters: Dict[str, Any] = {}
        target_table = "programs"
        rag_keywords = None
        intent = IntentType.PERTANYAAN_UMUM

        # 1. Direktorat Dinamis dari Database
        matched_dir = DynamicMetadataCatalog.match_directorate(query)
        if matched_dir:
            sql_filters["direktorat"] = matched_dir

        # 2. Overdue / SLA
        if any(w in q_lower for w in ["overdue", "terlambat", "telat", "kendala", "sla", "jadwal"]):
            sql_filters["is_overdue"] = True
            intent = IntentType.ANALISIS_KENDALA
            target_table = "schedules"

        # 3. Deteksi Proposal Dinamis dari Database (Judul Riset atau Peneliti)
        matched_prop_kw = DynamicMetadataCatalog.find_matching_proposal_keyword(query, scope_direktorat)
        if matched_prop_kw:
            sql_filters["proposal_keyword"] = matched_prop_kw
            target_table = "proposals"

        # 4. Deteksi Program Dinamis dari Database
        matched_prog = DynamicMetadataCatalog.match_program(query, scope_direktorat)
        if matched_prog and not matched_prop_kw:
            sql_filters["program_name"] = matched_prog.get("name")
            if not matched_dir and matched_prog.get("direktorat"):
                sql_filters["direktorat"] = matched_prog.get("direktorat")
            target_table = "programs"

        # 4.5. Deteksi Pencairan Dana / Termin
        is_pencairan = any(w in q_lower for w in ["cair", "pencairan", "termin", "sudah dicairkan", "tahap 1", "tahap 2", "tahap i", "tahap ii"]) and any(w in q_lower for w in ["cair", "pencairan", "termin"])
        generated_sql = None
        if is_pencairan:
            target_table = "pencairans"
            sql_filters["pencairan"] = True
            
            tahap = None
            if any(w in q_lower for w in ["tahap 1", "tahap i", "tahap satu", "termin 1", "pertama"]):
                tahap = "TAHAP_1"
                sql_filters["tahap_pencairan"] = "TAHAP_1"
            elif any(w in q_lower for w in ["tahap 2", "tahap ii", "tahap dua", "termin 2", "kedua"]):
                tahap = "TAHAP_2"
                sql_filters["tahap_pencairan"] = "TAHAP_2"

            tahap_clause = f"AND pen.tahap = '{tahap}'" if tahap else ""
            
            # Jika menanyakan yang SUDAH cair / selesai
            if any(w in q_lower for w in ["sudah", "telah", "selesai", "berhasil"]):
                status_clause = "AND pen.status IN ('CAIR_KE_PT', 'CAIR_KE_PENELITI')"
                sql_filters["status_pencairan"] = "SUDAH_CAIR"
            elif any(w in q_lower for w in ["belum", "menunggu", "tertunda", "antre"]):
                status_clause = "AND pen.status NOT IN ('CAIR_KE_PT', 'CAIR_KE_PENELITI')"
                sql_filters["status_pencairan"] = "BELUM_CAIR"
            else:
                status_clause = ""

            dir_clause = f"AND p.direktorat = '{matched_dir}'" if matched_dir else ""
            prog_clause = f"AND p.name ILIKE '%{matched_prog['name']}%'" if matched_prog else ""
            prop_clause = f"AND (prop.\"judulRiset\" ILIKE '%{matched_prop_kw}%' OR prop.\"namaPeneliti\" ILIKE '%{matched_prop_kw}%')" if matched_prop_kw else ""

            if matched_prop_kw:
                generated_sql = f"""SELECT prop.\"judulRiset\", prop.\"namaPeneliti\", p.name AS program_name, p.direktorat, pen.tahap, pen.jumlah::float AS nominal_pencairan, pen.status AS status_pencairan, TO_CHAR(pen.\"tanggalCair\", 'YYYY-MM-DD') AS tanggal_cair FROM pencairans pen JOIN proposals prop ON pen.\"proposalId\" = prop.id JOIN programs p ON prop.\"programId\" = p.id WHERE p.\"archivedAt\" IS NULL {tahap_clause} {status_clause} {dir_clause} {prop_clause} ORDER BY pen.jumlah DESC;""".strip()
            else:
                generated_sql = f"""SELECT p.name AS program_name, p.direktorat, pen.tahap, COUNT(pen.id) AS total_proposal_cair, SUM(pen.jumlah)::float AS total_dana_cair, STRING_AGG(DISTINCT pen.status::text, ', ') AS status_pencairan FROM pencairans pen JOIN proposals prop ON pen.\"proposalId\" = prop.id JOIN programs p ON prop.\"programId\" = p.id WHERE p.\"archivedAt\" IS NULL {tahap_clause} {status_clause} {dir_clause} {prog_clause} GROUP BY p.name, p.direktorat, pen.tahap ORDER BY total_dana_cair DESC;""".strip()

        # 4.7. Deteksi Program Berdasarkan Nomor Urutan Tahapan (misal: "tahap 10", "tahapan 5")
        stage_match = re.search(r"\btahap(?:an)?\s*(\d+)\b", q_lower)
        if stage_match and not is_pencairan and not generated_sql:
            stage_num = int(stage_match.group(1))
            sql_filters["stage_order"] = stage_num
            target_table = "programs"
            generated_sql = f"""SELECT p.name AS nama_program, p.direktorat, p."sumberDana", sm."order" AS tahap_ke, sm.name AS nama_tahapan, p.fase FROM programs p JOIN stage_masters sm ON p."currentStageId" = sm.id WHERE p."archivedAt" IS NULL AND sm."order" = {stage_num} ORDER BY p.name ASC;""".strip()

        # 5. Deteksi RAG Regulasi
        reg_terms = ["hukum", "pasal", "uu", "undang-undang", "aturan", "royalti", "paten", "izin riset", "peneliti asing", "regulasi", "sop", "juknis"]
        if any(w in q_lower for w in reg_terms):
            intent = IntentType.KONSULTASI_REGULASI
            rag_keywords = query

        # 6. Salam / Out of scope
        if any(w in q_lower for w in ["halo", "hai", "selamat pagi", "selamat siang", "selamat sore", "tes", "siapa kamu", "bisa apa"]):
            intent = IntentType.SALAM_KASUAL
        elif any(w in q_lower for w in ["resep", "masak", "cuaca", "game", "film"]):
            intent = IntentType.OUT_OF_SCOPE

        return PlannerOutput(
            intent=intent,
            target_table=target_table,
            sql_filters=sql_filters,
            generated_sql=generated_sql,
            rag_keywords=rag_keywords,
            reasoning="Direncanakan secara dinamis oleh Dynamic Database-Driven Planner"
        )

    @classmethod
    def _build_classification_from_planner_output(
        cls, 
        planner_output: PlannerOutput, 
        query: str,
        planner_source: str = "gemma"
    ) -> IntentClassification:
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
            planner_output=planner_output,
            planner_source=planner_source
        )
