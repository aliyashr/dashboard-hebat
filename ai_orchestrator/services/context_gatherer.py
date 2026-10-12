from typing import Optional, Dict, Any, List
from database import execute_readonly_query
from schemas import UserRole, QueryRequest, DynamicContextData, ParsedQueryParameters

class ContextGatherer:
    """
    Service untuk mengumpulkan konteks data operasional dari PostgreSQL secara aman dan dinamis.
    Menerapkan RBAC (Role Based Access Control) serta eksekusi filter berdasarkan Semantic Query Parser.
    """

    @classmethod
    def gather_context(cls, req: QueryRequest, parsed_params: Optional[ParsedQueryParameters] = None) -> DynamicContextData:
        # 1. Bangun filter RBAC & Semantic Directorate
        dir_filter = None
        if req.user_role == UserRole.OPERATOR and req.operator_direktorat:
            dir_filter = req.operator_direktorat.upper()
        elif parsed_params and parsed_params.target_directorate:
            dir_filter = parsed_params.target_directorate.upper()

        # 2. Ambil data program (bisa difilter per direktorat atau program keyword)
        target_prog_kw = parsed_params.target_program_keyword if parsed_params else None
        target_prop_kw = parsed_params.target_proposal_keyword if parsed_params else None

        programs = cls._get_programs(dir_filter, req.program_id, target_prog_kw)
        
        # 3. Ambil jadwal tahapan & deteksi keterlambatan (SLA / Overdue)
        schedules = cls._get_stage_schedules(req.program_id, dir_filter)
        
        # 4. Ambil ringkasan proposal jika diminta
        proposals = []
        if req.include_proposals:
            proposals = cls._get_proposals(
                program_id=req.program_id, 
                proposal_id=req.proposal_id, 
                direktorat=dir_filter, 
                target_prog_kw=target_prog_kw,
                target_prop_kw=target_prop_kw,
                limit=req.limit_proposals
            )
            
        # 5. Ambil riwayat log tahapan / catatan terkini
        stage_logs = cls._get_stage_logs(req.program_id, dir_filter)

        # 6. Hitung agregasi statistik singkat
        stats = cls._calculate_summary_stats(programs, schedules, proposals)

        return DynamicContextData(
            programs=programs,
            schedules=schedules,
            proposals=proposals,
            stage_logs=stage_logs,
            stats=stats
        )

    @classmethod
    def _get_programs(cls, direktorat: Optional[str], program_id: Optional[str], target_prog_kw: Optional[str] = None) -> List[Dict[str, Any]]:
        query = """
            SELECT 
                p.id,
                p.name,
                p.direktorat,
                p."sumberDana",
                p."tahunAnggaran",
                p.fase,
                p.pagu::float as pagu,
                p.deskripsi,
                sm.name as current_stage_name,
                sm."order" as current_stage_order
            FROM programs p
            LEFT JOIN stage_masters sm ON p."currentStageId" = sm.id
            WHERE p."archivedAt" IS NULL
        """
        params = []
        if program_id:
            query += " AND p.id = %s"
            params.append(program_id)
        elif target_prog_kw:
            query += " AND (p.name ILIKE %s OR p.deskripsi ILIKE %s)"
            params.append(f"%{target_prog_kw}%")
            params.append(f"%{target_prog_kw}%")
        elif direktorat:
            query += " AND p.direktorat = %s"
            params.append(direktorat)
            
        query += " ORDER BY p.\"tahunAnggaran\" DESC, p.name ASC"
        return execute_readonly_query(query, tuple(params))

    @classmethod
    def _get_stage_schedules(cls, program_id: Optional[str], direktorat: Optional[str]) -> List[Dict[str, Any]]:
        query = """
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
            WHERE p."archivedAt" IS NULL
        """
        params = []
        if program_id:
            query += " AND p.id = %s"
            params.append(program_id)
        elif direktorat:
            query += " AND p.direktorat = %s"
            params.append(direktorat)

        query += " ORDER BY p.name ASC, sm.\"order\" ASC"
        return execute_readonly_query(query, tuple(params))

    @classmethod
    def _get_proposals(
        cls, 
        program_id: Optional[str], 
        proposal_id: Optional[str], 
        direktorat: Optional[str], 
        target_prog_kw: Optional[str] = None,
        target_prop_kw: Optional[str] = None,
        limit: int = 10
    ) -> List[Dict[str, Any]]:
        query = """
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
            WHERE prop."archivedAt" IS NULL
        """
        params = []
        if proposal_id:
            query += " AND prop.id = %s"
            params.append(proposal_id)
        else:
            if program_id:
                query += " AND p.id = %s"
                params.append(program_id)
            elif target_prog_kw:
                query += " AND (p.name ILIKE %s OR p.deskripsi ILIKE %s)"
                params.append(f"%{target_prog_kw}%")
                params.append(f"%{target_prog_kw}%")
            elif direktorat:
                query += " AND p.direktorat = %s"
                params.append(direktorat)

            if target_prop_kw:
                query += " AND (prop.\"judulRiset\" ILIKE %s OR prop.\"namaPeneliti\" ILIKE %s OR prop.abstrak ILIKE %s OR pt.name ILIKE %s)"
                kw = f"%{target_prop_kw}%"
                params.extend([kw, kw, kw, kw])

        query += " ORDER BY prop.\"danaDisetujui\" DESC LIMIT %s"
        params.append(limit)
        return execute_readonly_query(query, tuple(params))

    @classmethod
    def _get_stage_logs(cls, program_id: Optional[str], direktorat: Optional[str]) -> List[Dict[str, Any]]:
        query = """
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
            WHERE p."archivedAt" IS NULL
        """
        params = []
        if program_id:
            query += " AND p.id = %s"
            params.append(program_id)
        elif direktorat:
            query += " AND p.direktorat = %s"
            params.append(direktorat)

        query += " ORDER BY psh.\"enteredAt\" DESC LIMIT 15"
        return execute_readonly_query(query, tuple(params))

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

