from typing import Dict, Any, List, Optional
from schemas import QueryRequest, IntentClassification, DynamicContextData
from services.rag_service import RAGService

class ContextBuilder:
    """
    Format data konteks operasional dari database + hasil RAG dokumen regulasi
    menjadi representasi teks terstruktur (Markdown) yang siap disisipkan ke LLM.
    """

    @classmethod
    def build_llm_prompt_context(
        cls, 
        req: QueryRequest, 
        classification: IntentClassification, 
        data: DynamicContextData,
        retrieved_regulations: Optional[List[Dict[str, Any]]] = None
    ) -> str:
        lines = []
        lines.append("=== KONTEKS OPERASIONAL SISTEM (DITJEN RISBANG x LPDP) ===")
        lines.append(f"Peran Pengguna: {req.user_role.value}")
        if req.operator_direktorat:
            lines.append(f"Direktorat: {req.operator_direktorat}")
        lines.append(f"Klasifikasi Permintaan: {classification.intent.value} (Confidence: {classification.confidence:.2f})")
        lines.append(f"Kebutuhan Regulasi / RAG: {'YA' if classification.triggers_rag else 'TIDAK'}")
        lines.append("")

        # 1. Ringkasan Statistik
        stats = data.stats
        lines.append("### 1. RINGKASAN EKSEKUTIF DATA:")
        lines.append(f"- Total Program Terdata: {stats.get('total_programs', 0)}")
        lines.append(f"- Total Pagu Anggaran Program: Rp {stats.get('total_pagu', 0):,.0f}")
        lines.append(f"- Status Fase Program: {stats.get('program_fase_breakdown', {})}")
        lines.append(f"- Tahapan Overdue/Terlambat: {stats.get('total_overdue_stages', 0)} tahapan")
        lines.append("")

        # 2. Detail Program Strategis
        lines.append("### 2. DAFTAR PROGRAM STRATEGIS:")
        if not data.programs:
            lines.append("*(Tidak ada data program ditemukan untuk filter ini)*")
        else:
            for p in data.programs:
                pagu_str = f"Rp {p.get('pagu', 0):,.0f}" if p.get('pagu') else "Belum diisi"
                lines.append(
                    f"- [{p.get('direktorat')}] **{p.get('name')}** (Tahun: {p.get('tahunAnggaran')}, Sumber Dana: {p.get('sumberDana')})\n"
                    f"  * Fase: {p.get('fase')} | Tahap Aktif: {p.get('current_stage_name', 'Belum mulai')} (Order: {p.get('current_stage_order', '-')})\n"
                    f"  * Pagu: {pagu_str}\n"
                    f"  * Deskripsi: {p.get('deskripsi') or '-'}"
                )
        lines.append("")

        # 3. Status Tahapan & Keterlambatan (SLA / Overdue)
        lines.append("### 3. JADWAL & KENDALA TAHAPAN (SLA & OVERDUE):")
        overdue_items = [s for s in data.schedules if s.get("is_overdue")]
        if overdue_items:
            lines.append("**⚠️ TAHAPAN YANG MENGALAMI KETERLAMBATAN (OVERDUE):**")
            for s in overdue_items:
                revised_str = f" [REVISI: {s.get('revisionReason')}]" if s.get('isRevised') else ""
                lines.append(
                    f"- **{s.get('program_name')}** -> Tahap {s.get('stage_order')}: *{s.get('stage_name')}*{revised_str}\n"
                    f"  Target Selesai: {s.get('plannedEnd')} | Terlambat: **{s.get('overdue_days')} hari**\n"
                    f"  Dokumen Terlampir: {s.get('attached_doc_name') or 'Belum ada dokumen'}"
                )
        else:
            lines.append("*(Semua tahapan yang sedang berjalan masih berada dalam rentang target jadwal)*")
        lines.append("")

        # 4. Ringkasan Proposal Kegiatan (Sampel Teratas)
        if data.proposals:
            lines.append(f"### 4. DAFTAR PROPOSAL KEGIATAN TERPILIH (Top {len(data.proposals)}):")
            for prop in data.proposals:
                pt_type = "PTNBH" if prop.get("isPTNBH") else "Non-PTNBH"
                lines.append(
                    f"- **{prop.get('judulRiset')}**\n"
                    f"  * Peneliti: {prop.get('namaPeneliti')} ({prop.get('nama_institusi')} - {pt_type}, {prop.get('provinsi')})\n"
                    f"  * Program: {prop.get('program_name')} ({prop.get('direktorat')})\n"
                    f"  * Dana Disetujui: Rp {prop.get('dana_disetujui', 0):,.0f} | Tahap: {prop.get('current_stage_name', '-')}"
                )
            lines.append("")

        # 5. Log Aktivitas & Perubahan Terakhir
        if data.stage_logs:
            lines.append("### 5. RIWAYAT LOG PERUBAHAN TAHAPAN TERAKHIR:")
            for log in data.stage_logs[:5]:
                lines.append(
                    f"- Program: {log.get('program_name')} -> Masuk Tahap: *{log.get('stage_name')}* "
                    f"pada {log.get('enteredAt')} (Oleh: {log.get('moved_by_user') or 'Sistem'} [{log.get('moved_by_role') or '-'}])"
                )
            lines.append("")

        # 6. RAG Context (Regulasi & Kepatuhan Hukum)
        if classification.triggers_rag and retrieved_regulations:
            lines.append(RAGService.format_rag_context_for_prompt(retrieved_regulations))
            lines.append("")

        lines.append("=== AKHIR KONTEKS OPERASIONAL ===")
        return "\n".join(lines)
