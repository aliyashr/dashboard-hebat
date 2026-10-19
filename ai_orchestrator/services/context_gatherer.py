import json
import re
from typing import Dict, Any, List, Optional
from psycopg2 import sql
from database import execute_readonly_query
from schemas import QueryRequest, DynamicContextData, ParsedQueryParameters

CAMEL_COLS = [
    'sumberDana', 'tahunAnggaran', 'currentStageId', 'currentStageEnteredAt',
    'archivedAt', 'archivedById', 'createdAt', 'updatedAt', 'programId',
    'perguruanTinggiId', 'judulRiset', 'namaPeneliti', 'danaDisetujui',
    'stageMasterId', 'plannedStart', 'plannedEnd', 'actualStart', 'actualEnd',
    'isPTNBH', 'tanggalCair', 'stageScheduleId', 'importId', 'categoryId', 'proposalId', 'updatedById'
]

class ContextGatherer:
    """
    Dynamic SQL & Text-to-SQL Execution Engine (Lokal - Tanpa AI):
    Menerima 'generated_sql' atau dictionary 'sql_filters' dari LLM Planner
    dan mengeksekusi kueri SELECT PostgreSQL secara aman dan terisolasi.
    """

    @classmethod
    def sanitize_and_execute_custom_sql(cls, sql_query: str) -> Optional[List[Dict[str, Any]]]:
        """Validasi dan eksekusi query Text-to-SQL yang dibuat oleh Gemma."""
        if not sql_query or not isinstance(sql_query, str):
            return None
        cleaned = sql_query.strip().strip(";").strip()
        cleaned = re.sub(r"^```(?:sql)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned).strip()

        if not cleaned.upper().startswith("SELECT"):
            print(f">>> Query bukan SELECT, diabaikan: {cleaned[:40]}")
            return None

        for bad in ["INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "TRUNCATE", "EXEC"]:
            if re.search(r"\b" + bad + r"\b", cleaned, re.IGNORECASE):
                print(f">>> Query mengandung kata terlarang {bad}, diabaikan.")
                return None

        # Auto-quote camelCase kolom Prisma jika belum berkutip
        for col in CAMEL_COLS:
            cleaned = re.sub(r'(?<!")\b' + col + r'\b(?!")', f'"{col}"', cleaned)

        # Safeguard: jika query keliru memfilter currentStageId = X (urutan tahap 1-21), arahkan ke sm."order" = X
        if "stage_masters" in cleaned.lower():
            cleaned = re.sub(r'\b(?:p\.)?"currentStageId"\s*=\s*(\d{1,2})\b', r'sm."order" = \1', cleaned)
            cleaned = re.sub(r'\b(?:p\.)?currentStageId\s*=\s*(\d{1,2})\b', r'sm."order" = \1', cleaned)

        try:
            results = execute_readonly_query(cleaned)
            print(f">>> Dynamic Text-to-SQL Berhasil Dieksekusi ({len(results)} baris data)")
            return results
        except Exception as e:
            print(f">>> Gagal mengeksekusi Text-to-SQL ({cleaned}): {e}")
            return None

    @classmethod
    def gather_context(cls, req: QueryRequest, parsed_params_or_filters: Any = None) -> DynamicContextData:
        """
        Mengeksekusi pengambilan data dinamis berdasarkan generated_sql atau sql_filters dari LLM Planner.
        """
        # 0. Periksa apakah LLM Planner menghasilkan kueri SQL otomatis (Text-to-SQL)
        generated_sql = None
        if hasattr(parsed_params_or_filters, "planner_output") and parsed_params_or_filters.planner_output:
            generated_sql = getattr(parsed_params_or_filters.planner_output, "generated_sql", None)
        elif hasattr(parsed_params_or_filters, "generated_sql"):
            generated_sql = getattr(parsed_params_or_filters, "generated_sql", None)

        custom_sql_results = None
        if generated_sql:
            custom_sql_results = cls.sanitize_and_execute_custom_sql(generated_sql)

        # Ekstraksi dictionary filters sebagai pelengkap / fallback
        sql_filters: Dict[str, Any] = {}
        if isinstance(parsed_params_or_filters, dict):
            sql_filters = parsed_params_or_filters
        elif hasattr(parsed_params_or_filters, "sql_filters"):
            sql_filters = getattr(parsed_params_or_filters, "sql_filters") or {}

        # Jika objek adalah IntentClassification yang membawa parsed_params
        if hasattr(parsed_params_or_filters, "parsed_params") and parsed_params_or_filters.parsed_params:
            p = parsed_params_or_filters.parsed_params
            if p.target_directorate and "direktorat" not in sql_filters:
                sql_filters["direktorat"] = p.target_directorate
            if p.target_program_keyword and "program_name" not in sql_filters:
                sql_filters["program_name"] = p.target_program_keyword
            if p.target_proposal_keyword and "proposal_keyword" not in sql_filters:
                sql_filters["proposal_keyword"] = p.target_proposal_keyword
            if p.target_fase and "fase" not in sql_filters:
                sql_filters["fase"] = p.target_fase
            if p.requires_sla_analysis and "is_overdue" not in sql_filters:
                sql_filters["is_overdue"] = True
        elif isinstance(parsed_params_or_filters, ParsedQueryParameters):
            p = parsed_params_or_filters
            if p.target_directorate:
                sql_filters["direktorat"] = p.target_directorate
            if p.target_program_keyword:
                sql_filters["program_name"] = p.target_program_keyword
            if p.target_proposal_keyword:
                sql_filters["proposal_keyword"] = p.target_proposal_keyword
            if p.target_fase:
                sql_filters["fase"] = p.target_fase
            if p.requires_sla_analysis:
                sql_filters["is_overdue"] = True

        # Periksa juga planner_output jika membawa sql_filters
        if hasattr(parsed_params_or_filters, "planner_output") and parsed_params_or_filters.planner_output:
            po = parsed_params_or_filters.planner_output
            po_filters = getattr(po, "sql_filters", None)
            if po_filters and isinstance(po_filters, dict):
                sql_filters.update({k: v for k, v in po_filters.items() if v is not None})

        # Override dari session/request pengguna jika ada
        if req.operator_direktorat and "direktorat" not in sql_filters:
            sql_filters["direktorat"] = req.operator_direktorat
        if req.program_id:
            sql_filters["program_id"] = req.program_id
        if req.proposal_id:
            sql_filters["proposal_id"] = req.proposal_id

        limit = req.limit_proposals or int(sql_filters.get("limit", 10))

        # 1. Eksekusi Query Program Dinamis
        programs = cls._query_programs_dynamic(sql_filters)

        # 2. Eksekusi Query Jadwal & SLA Keterlambatan Dinamis
        schedules = cls._query_schedules_dynamic(sql_filters)

        # 3. Eksekusi Query Proposal Dinamis (hanya jika relevan)
        proposals = []
        q_lower = req.query.lower()
        mentions_proposals = any(w in q_lower for w in ["proposal", "riset", "penelitian", "peneliti", "judul"])
        should_query_proposals = (
            bool(sql_filters.get("proposal_keyword")) or 
            bool(sql_filters.get("proposal_id")) or 
            bool(req.proposal_id) or 
            sql_filters.get("target_table") == "proposals" or
            (mentions_proposals and bool(sql_filters.get("program_name") or sql_filters.get("program_id") or sql_filters.get("direktorat"))) or
            req.include_proposals
        )
        if should_query_proposals:
            proposals = cls._query_proposals_dynamic(sql_filters, limit=limit)

        # 3.5. Eksekusi Query Pencairan Dinamis
        pencairans = []
        is_pencairan_query = (
            bool(sql_filters.get("pencairan")) or 
            bool(sql_filters.get("tahap_pencairan")) or 
            sql_filters.get("target_table") == "pencairans" or 
            any(w in req.query.lower() for w in ["cair", "pencairan", "termin"])
        )
        if is_pencairan_query:
            pencairans = cls._query_pencairans_dynamic(sql_filters, limit=limit)

        # 4. Ambil Riwayat Perubahan Tahapan
        stage_logs = cls._query_stage_logs_dynamic(sql_filters)

        # 5. Hitung Statistik Agregasi Real-Time
        stats = cls._calculate_summary_stats(programs, schedules, proposals)

        return DynamicContextData(
            programs=programs,
            schedules=schedules,
            proposals=proposals,
            pencairans=pencairans,
            stage_logs=stage_logs,
            stats=stats,
            query_results=custom_sql_results,
            executed_sql=generated_sql if custom_sql_results is not None else None
        )

    @classmethod
    def _query_pencairans_dynamic(cls, filters: Dict[str, Any], limit: int = 20) -> List[Dict[str, Any]]:
        """Merakit parameterized dynamic query untuk tabel pencairans, proposals, dan programs."""
        base_query = sql.SQL("""
            SELECT 
                pen.id as pencairan_id,
                pen.tahap,
                pen.jumlah::float as nominal_pencairan,
                pen.status as status_pencairan,
                pen."tanggalCair" as tanggal_cair,
                pen.catatan as catatan_pencairan,
                prop.id as proposal_id,
                prop."judulRiset" as judul_riset,
                prop."namaPeneliti" as nama_peneliti,
                prop."danaDisetujui"::float as dana_disetujui,
                p.id as program_id,
                p.name as program_name,
                p.direktorat,
                pt.name as nama_institusi
            FROM pencairans pen
            JOIN proposals prop ON pen."proposalId" = prop.id
            JOIN programs p ON prop."programId" = p.id
            LEFT JOIN perguruan_tinggis pt ON prop."perguruanTinggiId" = pt.id
        """)

        where_conditions = [sql.SQL("p.\"archivedAt\" IS NULL"), sql.SQL("prop.\"archivedAt\" IS NULL")]
        params = []

        if filters.get("tahap_pencairan"):
            if isinstance(filters.get("tahap_pencairan"), (list, tuple)):
                where_conditions.append(sql.SQL("pen.tahap::text = ANY(%s)"))
                params.append(list(filters["tahap_pencairan"]))
            else:
                where_conditions.append(sql.SQL("pen.tahap::text = %s"))
                params.append(str(filters["tahap_pencairan"]))

        if filters.get("status_pencairan") == "SUDAH_CAIR":
            where_conditions.append(sql.SQL("pen.status IN ('CAIR_KE_PT', 'CAIR_KE_PENELITI')"))
        elif filters.get("status_pencairan") == "BELUM_CAIR":
            where_conditions.append(sql.SQL("pen.status NOT IN ('CAIR_KE_PT', 'CAIR_KE_PENELITI')"))
        elif isinstance(filters.get("status_pencairan"), (list, tuple)):
            where_conditions.append(sql.SQL("pen.status::text = ANY(%s)"))
            params.append(list(filters["status_pencairan"]))
        elif filters.get("status_pencairan"):
            where_conditions.append(sql.SQL("pen.status::text = %s"))
            params.append(str(filters["status_pencairan"]))

        if filters.get("direktorat"):
            where_conditions.append(sql.SQL("p.direktorat = %s"))
            params.append(filters["direktorat"].upper())

        if filters.get("program_id"):
            where_conditions.append(sql.SQL("p.id = %s"))
            params.append(filters["program_id"])
        elif filters.get("program_name"):
            where_conditions.append(sql.SQL("(p.name ILIKE %s OR p.deskripsi ILIKE %s)"))
            kw = f"%{filters['program_name']}%"
            params.extend([kw, kw])

        prop_kw = filters.get("proposal_keyword")
        if prop_kw:
            where_conditions.append(sql.SQL("""
                (prop.\"judulRiset\" ILIKE %s 
                 OR prop.\"namaPeneliti\" ILIKE %s 
                 OR pt.name ILIKE %s)
            """))
            kw = f"%{prop_kw}%"
            params.extend([kw, kw, kw])

        where_clause = sql.SQL(" WHERE ") + sql.SQL(" AND ").join(where_conditions)
        order_clause = sql.SQL(" ORDER BY pen.jumlah DESC LIMIT %s")
        params.append(limit)

        full_query = base_query + where_clause + order_clause
        return execute_readonly_query(full_query, tuple(params))

    @classmethod
    def _query_programs_dynamic(cls, filters: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Merakit parameterized dynamic query untuk tabel programs."""
        base_query = sql.SQL("""
            SELECT 
                p.id,
                p.name,
                p.direktorat,
                p."sumberDana",
                p."tahunAnggaran",
                p.fase,
                p.pagu::float as pagu,
                p.deskripsi,
                sm.id as current_stage_id,
                sm.name as current_stage_name,
                sm."order" as current_stage_order
            FROM programs p
            LEFT JOIN stage_masters sm ON p."currentStageId" = sm.id
        """)

        where_conditions = [sql.SQL("p.\"archivedAt\" IS NULL")]
        params = []

        if filters.get("program_id"):
            where_conditions.append(sql.SQL("p.id = %s"))
            params.append(filters["program_id"])
        elif filters.get("program_name"):
            where_conditions.append(sql.SQL("(p.name ILIKE %s OR p.deskripsi ILIKE %s)"))
            kw = f"%{filters['program_name']}%"
            params.extend([kw, kw])

        if filters.get("direktorat"):
            where_conditions.append(sql.SQL("p.direktorat = %s"))
            params.append(filters["direktorat"].upper())

        if filters.get("fase"):
            where_conditions.append(sql.SQL("p.fase = %s"))
            params.append(filters["fase"].upper())

        if filters.get("tahun_anggaran") or filters.get("tahunAnggaran"):
            th = filters.get("tahun_anggaran") or filters.get("tahunAnggaran")
            where_conditions.append(sql.SQL('p."tahunAnggaran" = %s'))
            params.append(int(th))

        if filters.get("stage_order"):
            where_conditions.append(sql.SQL('sm."order" = %s'))
            params.append(int(filters["stage_order"]))

        if filters.get("stage_name"):
            where_conditions.append(sql.SQL('sm.name ILIKE %s'))
            params.append(f"%{filters['stage_name']}%")

        where_clause = sql.SQL(" WHERE ") + sql.SQL(" AND ").join(where_conditions)
        order_clause = sql.SQL(' ORDER BY p."tahunAnggaran" DESC, p.name ASC')

        full_query = base_query + where_clause + order_clause
        return execute_readonly_query(full_query, tuple(params))

    @classmethod
    def _query_proposals_dynamic(cls, filters: Dict[str, Any], limit: int = 10) -> List[Dict[str, Any]]:
        """Merakit parameterized dynamic query untuk tabel proposals."""
        base_query = sql.SQL("""
            SELECT 
                prop.id,
                prop."judulRiset",
                prop."namaPeneliti",
                prop."danaDisetujui"::float as dana_disetujui,
                prop.abstrak,
                p.id as program_id,
                p.name as program_name,
                p.direktorat,
                pt.name as nama_institusi,
                pt.province as provinsi,
                pt."isPTNBH",
                sm.name as current_stage_name
            FROM proposals prop
            JOIN programs p ON prop."programId" = p.id
            LEFT JOIN perguruan_tinggis pt ON prop."perguruanTinggiId" = pt.id
            LEFT JOIN stage_masters sm ON prop."currentStageId" = sm.id
        """)

        where_conditions = [sql.SQL("prop.\"archivedAt\" IS NULL")]
        params = []

        if filters.get("proposal_id"):
            where_conditions.append(sql.SQL("prop.id = %s"))
            params.append(filters["proposal_id"])
        
        if filters.get("program_id"):
            where_conditions.append(sql.SQL("p.id = %s"))
            params.append(filters["program_id"])
        elif filters.get("program_name"):
            where_conditions.append(sql.SQL("(p.name ILIKE %s OR p.deskripsi ILIKE %s)"))
            kw = f"%{filters['program_name']}%"
            params.extend([kw, kw])

        if filters.get("direktorat"):
            where_conditions.append(sql.SQL("p.direktorat = %s"))
            params.append(filters["direktorat"].upper())

        # Filter kata kunci proposal (judul riset, peneliti, abstrak, institusi)
        prop_kw = filters.get("proposal_keyword") or filters.get("keyword")
        if prop_kw:
            where_conditions.append(sql.SQL("""
                (prop."judulRiset" ILIKE %s 
                 OR prop."namaPeneliti" ILIKE %s 
                 OR prop.abstrak ILIKE %s 
                 OR pt.name ILIKE %s)
            """))
            kw = f"%{prop_kw}%"
            params.extend([kw, kw, kw, kw])

        where_clause = sql.SQL(" WHERE ") + sql.SQL(" AND ").join(where_conditions)
        order_clause = sql.SQL(' ORDER BY prop."danaDisetujui" DESC LIMIT %s')
        params.append(limit)

        full_query = base_query + where_clause + order_clause
        return execute_readonly_query(full_query, tuple(params))

    @classmethod
    def _query_schedules_dynamic(cls, filters: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Merakit parameterized dynamic query untuk tabel program_stage_schedules."""
        base_query = sql.SQL("""
            SELECT 
                pss.id,
                p.name as program_name,
                p.direktorat,
                sm."order" as stage_order,
                sm.name as stage_name,
                sm.category as stage_category,
                pss."plannedStart",
                pss."plannedEnd",
                pss."actualStart",
                pss."actualEnd",
                pss."isRevised",
                pss."revisionReason",
                sd."fileName" as attached_doc_name,
                sd."fileUrl" as attached_doc_url,
                CASE 
                    WHEN pss."actualEnd" IS NULL AND pss."plannedEnd" < CURRENT_DATE THEN TRUE
                    ELSE FALSE
                END as is_overdue,
                CASE 
                    WHEN pss."actualEnd" IS NULL AND pss."plannedEnd" < CURRENT_DATE 
                    THEN (CURRENT_DATE - pss."plannedEnd"::date)
                    ELSE 0
                END as overdue_days
            FROM program_stage_schedules pss
            JOIN programs p ON pss."programId" = p.id
            JOIN stage_masters sm ON pss."stageMasterId" = sm.id
            LEFT JOIN stage_documents sd ON pss.id = sd."stageScheduleId"
        """)

        where_conditions = [sql.SQL("p.\"archivedAt\" IS NULL")]
        params = []

        if filters.get("program_id"):
            where_conditions.append(sql.SQL("p.id = %s"))
            params.append(filters["program_id"])
        elif filters.get("program_name"):
            where_conditions.append(sql.SQL("(p.name ILIKE %s OR p.deskripsi ILIKE %s)"))
            kw = f"%{filters['program_name']}%"
            params.extend([kw, kw])

        if filters.get("direktorat"):
            where_conditions.append(sql.SQL("p.direktorat = %s"))
            params.append(filters["direktorat"].upper())

        # Jika filter secara eksplisit meminta hanya tahapan yang overdue
        if filters.get("is_overdue") is True or str(filters.get("status", "")).lower() == "overdue":
            where_conditions.append(sql.SQL("pss.\"actualEnd\" IS NULL AND pss.\"plannedEnd\" < CURRENT_DATE"))

        where_clause = sql.SQL(" WHERE ") + sql.SQL(" AND ").join(where_conditions)
        order_clause = sql.SQL(' ORDER BY p.name ASC, sm."order" ASC')

        full_query = base_query + where_clause + order_clause
        return execute_readonly_query(full_query, tuple(params))

    @classmethod
    def _query_stage_logs_dynamic(cls, filters: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Mengambil riwayat log tahapan."""
        base_query = sql.SQL("""
            SELECT 
                psh.id,
                p.name as program_name,
                sm.name as stage_name,
                psh."enteredAt",
                psh."exitedAt",
                u.name as moved_by_user,
                u.role as moved_by_role
            FROM program_stage_histories psh
            JOIN programs p ON psh."programId" = p.id
            JOIN stage_masters sm ON psh."stageMasterId" = sm.id
            LEFT JOIN users u ON psh."movedById" = u.id
        """)

        where_conditions = [sql.SQL("p.\"archivedAt\" IS NULL")]
        params = []

        if filters.get("program_id"):
            where_conditions.append(sql.SQL("p.id = %s"))
            params.append(filters["program_id"])
        elif filters.get("direktorat"):
            where_conditions.append(sql.SQL("p.direktorat = %s"))
            params.append(filters["direktorat"].upper())

        where_clause = sql.SQL(" WHERE ") + sql.SQL(" AND ").join(where_conditions)
        order_clause = sql.SQL(' ORDER BY psh."enteredAt" DESC LIMIT 10')

        full_query = base_query + where_clause + order_clause
        return execute_readonly_query(full_query, tuple(params))

    @classmethod
    def _calculate_summary_stats(cls, programs: List[Dict], schedules: List[Dict], proposals: List[Dict]) -> Dict[str, Any]:
        total_pagu = sum(p.get("pagu") or 0 for p in programs)
        total_dana_proposal = sum(p.get("dana_disetujui") or 0 for p in proposals)
        overdue_stages = [s for s in schedules if s.get("is_overdue")]
        
        fase_counts = {}
        for p in programs:
            f = p.get("fase", "UNKNOWN")
            fase_counts[f] = fase_counts.get(f, 0) + 1

        return {
            "total_programs": len(programs),
            "total_pagu": total_pagu,
            "total_proposals_sampled": len(proposals),
            "total_dana_proposal_sampled": total_dana_proposal,
            "total_overdue_stages": len(overdue_stages),
            "program_fase_breakdown": fase_counts,
            "critical_overdue_items": [
                {
                    "program": s.get("program_name"),
                    "stage": s.get("stage_name"),
                    "overdue_days": s.get("overdue_days")
                }
                for s in overdue_stages[:5]
            ]
        }
