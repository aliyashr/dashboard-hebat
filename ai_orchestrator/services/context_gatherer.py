import json
import time
from typing import Dict, Any, List, Optional
from psycopg2 import sql
from database import execute_readonly_query
from schemas import QueryRequest, DynamicContextData, ParsedQueryParameters

# In-Memory Cache untuk ringkasan statistik (TTL: 300 detik / 5 menit)
_STATS_CACHE: Dict[str, Any] = {"data": None, "timestamp": 0}
STATS_CACHE_TTL = 300

class ContextGatherer:
    """
    Dynamic SQL Execution Engine (Lokal - Tanpa AI):
    Menerima dictionary 'sql_filters' dari LLM Planner dan merakit query SELECT
    secara dinamis, aman, parameterized, dan efisien dengan caching cerdas.
    """

    @classmethod
    def gather_context(cls, req: QueryRequest, parsed_params_or_filters: Any = None) -> DynamicContextData:
        """
        Mengeksekusi pengambilan data dinamis berdasarkan sql_filters dari LLM Planner.
        Mendukung dictionary sql_filters maupun ParsedQueryParameters legacy.
        """
        # Ekstraksi dictionary filters
        sql_filters: Dict[str, Any] = {}
        if isinstance(parsed_params_or_filters, dict):
            sql_filters = parsed_params_or_filters
        elif hasattr(parsed_params_or_filters, "sql_filters"):
            sql_filters = getattr(parsed_params_or_filters, "sql_filters") or {}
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

        # 3. Eksekusi Query Proposal Dinamis (termasuk abstrak dan dana)
        proposals = []
        if req.include_proposals or sql_filters.get("proposal_keyword") or sql_filters.get("target_table") in ["proposals", "all"]:
            proposals = cls._query_proposals_dynamic(sql_filters, limit=limit)

        # 4. Ambil Riwayat Perubahan Tahapan (hanya jika spesifik program/direktorat)
        stage_logs = []
        if sql_filters.get("program_id") or sql_filters.get("direktorat"):
            stage_logs = cls._query_stage_logs_dynamic(sql_filters)

        # 5. Hitung Statistik Agregasi Real-Time dengan Caching
        stats = cls._get_cached_or_calculate_stats(programs, schedules, proposals)

        return DynamicContextData(
            programs=programs,
            schedules=schedules,
            proposals=proposals,
            stage_logs=stage_logs,
            stats=stats
        )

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
    def _get_cached_or_calculate_stats(cls, programs: List[Dict], schedules: List[Dict], proposals: List[Dict]) -> Dict[str, Any]:
        """Mengembalikan statistik dari cache jika masih valid, atau menghitung ulang."""
        now = time.time()
        # Jika query adalah filter spesifik, hitung langsung sesuai subset data
        is_filtered = len(programs) < 3 or len(schedules) < 5
        if not is_filtered and _STATS_CACHE["data"] and (now - _STATS_CACHE["timestamp"] < STATS_CACHE_TTL):
            return _STATS_CACHE["data"]

        stats = cls._calculate_summary_stats(programs, schedules, proposals)
        if not is_filtered:
            _STATS_CACHE["data"] = stats
            _STATS_CACHE["timestamp"] = now
        return stats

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
