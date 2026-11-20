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
    ChatTurn,
    AccessScope,
)
from openai import OpenAI

# 1. Baca Kamus Database (db_schema.json) saat inisialisasi modul
SCHEMA_PATH = Path(__file__).resolve().parent.parent / "knowledge_base" / "db_schema.json"
DB_SCHEMA_TEXT = "{}"


def compact_schema(schema: Dict[str, Any]) -> str:
    """
    Ringkas db_schema.json menjadi satu baris per tabel: nama(kolom, kolom[enum], ...): deskripsi singkat.
    Model planner hanya punya konteks 4096 token, jadi JSON lengkap (deskripsi per kolom) tidak muat.
    Kolom camelCase dan kata kunci SQL ditulis berkutip sesuai cara menuliskannya di query.
    """
    lines = [schema.get("description", "")]
    for name, table in schema.get("tables", {}).items():
        cols = []
        for col, info in table.get("columns", {}).items():
            if info.get("derived"):
                continue
            label = f'"{col}"' if (any(ch.isupper() for ch in col) or col in ("order",)) else col
            if info.get("type") == "enum" and info.get("values"):
                label += "[" + "|".join(info["values"]) + "]"
            cols.append(label)
        desc = table.get("description", "")
        desc = desc if len(desc) <= 220 else desc[:217] + "..."
        lines.append(f"- {name}({', '.join(cols)}): {desc}")
    return "\n".join(lines)


if SCHEMA_PATH.exists():
    try:
        with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
            DB_SCHEMA_TEXT = compact_schema(json.load(f))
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
   - RUANG KERJA (to-do, milestone, tim, tautan, log aktivitas): pakai tabel work_tasks, milestones, org_units,
     unit_memberships, users, work_links, activity_logs. Tabel-tabel ini SUDAH disaring sesuai hak akses penanya,
     jadi JANGAN menambah filter hak akses sendiri dan JANGAN menulis prefix schema (public.).
     * "saya" / "tugas saya" / "to-do saya": JOIN pengguna_saya me ON t."picUserId" = me.id.
     * "tim saya": t."unitId" IN (SELECT unit_id FROM tim_saya).
     * Nama PIC: LEFT JOIN users u ON u.id = t."picUserId" (users hanya punya id dan name).
     * To-do terlambat: t."dueDate" < CURRENT_DATE AND t.status <> 'SELESAI'.
     * Deadline milestone: SELALU tampilkan COALESCE(m."targetDate", pss."plannedEnd"::date) AS deadline dengan
       LEFT JOIN program_stage_schedules pss ON pss.id = m."stageScheduleId" (targetDate kosong untuk tahap program).
     * Milestone terlambat: deadline < CURRENT_DATE AND pss."actualEnd" IS NULL (tahap yang sudah selesai bukan terlambat);
       tampilkan juga (CURRENT_DATE - deadline) AS hari_terlambat.
     * Progres milestone: persentase to-do berstatus SELESAI dari to-do milestone itu.
   - Hanya SATU pernyataan SELECT (boleh WITH biasa), tanpa komentar, tanpa titik koma di tengah.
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

    @staticmethod
    def describe_user(access_scope: Optional[AccessScope]) -> str:
        """Ringkasan penanya untuk prompt (siapa, unit utama, tim, peran). Bukan pengaman akses."""
        if access_scope is None:
            return "Penanya: tidak dikenal (data ruang kerja tidak tersedia)."
        if access_scope.is_admin:
            return f"Penanya: {access_scope.user_name or '-'} (Administrator, akses penuh)."
        unit = access_scope.main_unit_name or "belum punya unit"
        teams = ", ".join(f"{m.unit_name} ({m.role.title()})" for m in access_scope.memberships) or "belum tergabung di tim"
        return f"Penanya: {access_scope.user_name or '-'}; unit utama: {unit}; tim: {teams}."

    @classmethod
    def plan(
        cls,
        query: str,
        history: Optional[List[ChatTurn]] = None,
        access_scope: Optional[AccessScope] = None,
        scope_direktorat: Optional[str] = None,  # tidak dipakai lagi; semua pengguna melihat semua program
    ) -> IntentClassification:
        """
        Kirim kueri ke remote Gemma 4 vLLM server untuk mengekstrak PlannerOutput (generated_sql / sql_filters + rag_keywords).
        Jika remote server belum aktif / timeout, gunakan Local Fast Heuristic Router sebagai fail-safe.
        Hak akses tidak ditegakkan di sini: SQL apa pun dijalankan berbatas akses oleh services/scoped_sql.py.
        """
        # 1. Coba panggil remote Gemma via OpenAI-compatible endpoint
        remote_output = cls._call_remote_gemma_planner(query, history, access_scope)
        if remote_output:
            print(f"[AI PLANNER: GEMMA 4] (SUCCESS) Query dipetakan oleh Gemma Planner (Colab vLLM: {settings.VLLM_BASE_URL})")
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
        local_output = cls._local_fast_planner_fallback(query, history)
        return cls._build_classification_from_planner_output(local_output, query, planner_source="heuristic_fallback")

    @classmethod
    def _call_remote_gemma_planner(
        cls, query: str, history: Optional[List[ChatTurn]] = None, access_scope: Optional[AccessScope] = None
    ) -> Optional[PlannerOutput]:
        """Tembak API OpenAI-compatible ke remote vLLM endpoint."""
        try:
            client = cls.get_client()

            messages = [{"role": "system", "content": PLANNER_SYSTEM_PROMPT}]
            # Memori sesi: beberapa giliran terakhir dari riwayat sesi di database (dimuat Node).
            if history:
                for turn in history[-4:]:
                    messages.append({"role": turn.role, "content": turn.content[:300]})
            messages.append({
                "role": "user",
                "content": f'{cls.describe_user(access_scope)}\nPertanyaan Pengguna: "{query}"',
            })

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
    ) -> PlannerOutput:
        """Pencocokan aturan dinamis berbasis katalog database sebagai fail-safe bila remote Colab vLLM belum terhubung."""
        from services.metadata_catalog import DynamicMetadataCatalog

        q_lower = query.lower().strip()
        scope_direktorat = None

        workspace = cls._workspace_fallback(q_lower)
        if workspace:
            return workspace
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
    def _workspace_fallback(cls, q: str) -> Optional[PlannerOutput]:
        """
        Aturan cadangan (LLM offline) untuk pertanyaan ruang kerja. SQL di sini juga dijalankan berbatas akses,
        jadi cukup menulis query biasa terhadap tabel ruang kerja.
        """
        mine = any(w in q for w in ["saya", "aku", "ku "]) or q.endswith("ku")
        late = any(w in q for w in ["terlambat", "telat", "lewat deadline", "overdue"])
        my_team = "tim saya" in q or "timku" in q or "tim aku" in q
        todo = any(w in q for w in ["to-do", "todo", "to do", "tugas"])
        milestone = "milestone" in q
        member = any(w in q for w in ["anggota", "koordinator", "siapa saja di tim"])
        activity = any(w in q for w in ["aktivitas", "log "]) or q.endswith("log")

        if todo:
            where = ["t.status <> 'SELESAI'"]
            joins = ""
            if mine and not my_team:
                joins = " JOIN pengguna_saya me ON t.\"picUserId\" = me.id"
            elif my_team or mine:
                where.append("t.\"unitId\" IN (SELECT unit_id FROM tim_saya)")
            if late:
                where.append("t.\"dueDate\" < CURRENT_DATE")
            if any(w in q for w in ["selesai", "sudah beres"]) and not late:
                where[0] = "t.status = 'SELESAI'"
            sql = (
                "SELECT t.title AS judul_todo, t.status, t.\"dueDate\" AS deadline, m.title AS milestone, "
                "ou.name AS tim, u.name AS pic FROM work_tasks t" + joins +
                " JOIN milestones m ON m.id = t.\"milestoneId\" LEFT JOIN org_units ou ON ou.id = t.\"unitId\" "
                "LEFT JOIN users u ON u.id = t.\"picUserId\" WHERE " + " AND ".join(where) +
                " ORDER BY t.\"dueDate\" NULLS LAST, t.title"
            )
            return PlannerOutput(intent=IntentType.PERTANYAAN_UMUM, target_table="work_tasks", sql_filters={"workspace": True},
                                 generated_sql=sql, reasoning="Aturan cadangan: daftar to-do berbatas akses")

        if milestone:
            where = ["NOT (COALESCE(pss.\"actualEnd\" IS NOT NULL, FALSE))"]
            if late:
                where.append("COALESCE(m.\"targetDate\", pss.\"plannedEnd\"::date) < CURRENT_DATE")
            if my_team or mine:
                where.append("(m.\"unitId\" IN (SELECT unit_id FROM tim_saya) OR m.id IN "
                             "(SELECT \"milestoneId\" FROM work_tasks WHERE \"unitId\" IN (SELECT unit_id FROM tim_saya)))")
            sql = (
                "SELECT m.title AS milestone, m.kind AS jenis, COALESCE(p.name, ou.name) AS program_atau_tim, "
                "COALESCE(m.\"targetDate\", pss.\"plannedEnd\"::date) AS deadline, "
                "COUNT(t.id) AS jumlah_todo, COUNT(t.id) FILTER (WHERE t.status = 'SELESAI') AS todo_selesai "
                "FROM milestones m LEFT JOIN program_stage_schedules pss ON pss.id = m.\"stageScheduleId\" "
                "LEFT JOIN programs p ON p.id = m.\"programId\" LEFT JOIN org_units ou ON ou.id = m.\"unitId\" "
                "LEFT JOIN work_tasks t ON t.\"milestoneId\" = m.id WHERE " + " AND ".join(where) +
                " GROUP BY m.id, m.title, m.kind, p.name, ou.name, m.\"targetDate\", pss.\"plannedEnd\" "
                "ORDER BY deadline NULLS LAST LIMIT 30"
            )
            return PlannerOutput(intent=IntentType.PERTANYAAN_UMUM, target_table="milestones", sql_filters={"workspace": True},
                                 generated_sql=sql, reasoning="Aturan cadangan: milestone berbatas akses")

        if member or my_team:
            sql = (
                "SELECT ou.name AS tim, u.name AS anggota, um.role AS peran FROM unit_memberships um "
                "JOIN org_units ou ON ou.id = um.\"unitId\" JOIN users u ON u.id = um.\"userId\" "
                "WHERE um.\"unitId\" IN (SELECT unit_id FROM tim_saya) ORDER BY ou.name, um.role DESC, u.name"
            )
            return PlannerOutput(intent=IntentType.PERTANYAAN_UMUM, target_table="unit_memberships", sql_filters={"workspace": True},
                                 generated_sql=sql, reasoning="Aturan cadangan: anggota tim penanya")

        if activity:
            sql = (
                "SELECT a.\"createdAt\" AS waktu, u.name AS pelaku, a.summary AS aktivitas FROM activity_logs a "
                "LEFT JOIN users u ON u.id = a.\"actorId\" ORDER BY a.\"createdAt\" DESC LIMIT 20"
            )
            return PlannerOutput(intent=IntentType.PERTANYAAN_UMUM, target_table="activity_logs", sql_filters={"workspace": True},
                                 generated_sql=sql, reasoning="Aturan cadangan: log aktivitas (khusus admin)")
        return None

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
