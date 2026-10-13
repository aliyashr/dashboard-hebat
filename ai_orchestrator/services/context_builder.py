from typing import Dict, Any, List, Optional
from schemas import QueryRequest, IntentClassification, IntentType, DynamicContextData
from services.rag_service import RAGService

class ContextBuilder:
    """
    Tahap 3: Context Builder (Perakitan Data Terarah)
    Menggabungkan hasil eksekusi data SQL dinamis (Tahap 2) dan teks rujukan hukum (RAG)
    secara adaptif sesuai intent untuk meminimalkan token dan memaksimalkan relevansi.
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
        lines.append("=== [DATA FAKTA AKTUAL DITJEN RISBANG x LPDP] ===")
        
        # 0. User & Session Metadata
        if req.operator_direktorat:
            lines.append(f"• Pengguna: Operator Direktorat {req.operator_direktorat}")
        
        # 1. Riwayat Percakapan Singkat (Multi-Turn Context)
        if req.history:
            lines.append("\n### RIWAYAT PERCAKAPAN SEBELUMNYA:")
            for turn in req.history[-3:]:
                lines.append(f"- {turn.role.capitalize()}: {turn.content}")

        # 2. JIKA INTENT ANALISIS KENDALA / OVERDUE -> Prioritaskan data keterlambatan di atas
        overdue_items = [s for s in data.schedules if s.get("is_overdue")]
        if classification.intent == IntentType.ANALISIS_KENDALA or overdue_items:
            lines.append("\n### DATA KENDALA KETERLAMBATAN & SLA OVERDUE (PRIORITAS UTAMA):")
            if overdue_items:
                for s in overdue_items[:8]:
                    lines.append(
                        f"⚠️ Program: **{s.get('program_name')}** (Direktorat {s.get('direktorat', '-')})\n"
                        f"   - Tahap: Urutan {s.get('stage_order')} ({s.get('stage_name')})\n"
                        f"   - Keterlambatan: Terlambat **{s.get('overdue_days')} hari** dari target penyelesaian.\n"
                        f"   - Dokumen Pendukung: {s.get('attached_doc_name') or 'Belum diunggah'}"
                    )
            else:
                lines.append("• Seluruh tahapan program saat ini berjalan sesuai jadwal (tidak ada tahapan yang overdue).")

        # 3. Rujukan Hukum & Regulasi (RAG) - Hanya sertakan jika benar-benar dipicu
        if retrieved_regulations and classification.triggers_rag:
            lines.append("\n" + RAGService.format_rag_context_for_prompt(retrieved_regulations[:3]))

        # 4. Data Operasional Program Strategis
        # Jika bukan kueri murni proposal, tampilkan ringkasan program yang relevan
        if data.programs:
            lines.append("\n### DATA PROGRAM STRATEGIS:")
            for p in data.programs[:5]:
                pagu_str = f"Rp {p.get('pagu', 0):,.0f}".replace(",", ".") if p.get('pagu') else "-"
                stage_str = f"Tahap: {p.get('current_stage_name', '-')} (Urutan ke-{p.get('current_stage_order', '-')})" if p.get('current_stage_name') else ""
                lines.append(
                    f"• **{p.get('name')}** [{p.get('direktorat')}] (TA {p.get('tahunAnggaran', 2026)})\n"
                    f"  - Fase: {p.get('fase')} | {stage_str} | Pagu: {pagu_str}\n"
                    f"  - Sumber Dana: {p.get('sumberDana', 'DAPT')}\n"
                    f"  - Fokus: {p.get('deskripsi') or '-'}"
                )

        # 5. Data Proposal Riset Terkait Dinamis
        if data.proposals:
            lines.append("\n### DATA PROPOSAL / PENELITIAN RISET:")
            for prop in data.proposals[:5]:
                dana_str = f"Rp {prop.get('dana_disetujui', 0):,.0f}".replace(",", ".") if prop.get('dana_disetujui') else "-"
                pt_str = f" ({prop.get('nama_institusi')})" if prop.get('nama_institusi') else ""
                abstrak_text = (prop.get("abstrak") or "").strip()
                if len(abstrak_text) > 200:
                    abstrak_text = abstrak_text[:200] + "..."
                lines.append(
                    f"• Judul Riset: **{prop.get('judulRiset')}**\n"
                    f"  - Ketua Peneliti: {prop.get('namaPeneliti')}{pt_str}\n"
                    f"  - Program Induk: {prop.get('program_name')} (Direktorat {prop.get('direktorat')})\n"
                    f"  - Alokasi Dana Disetujui: {dana_str} | Tahap Berjalan: {prop.get('current_stage_name', '-')}\n"
                    f"  - Ringkasan: \"{abstrak_text}\""
                )

        # 6. Agregasi Statistik Sistem
        stats = data.stats
        if stats:
            lines.append(f"\n### REKAPITULASI SISTEM:")
            lines.append(
                f"- Total Program: {stats.get('total_programs', 0)} | "
                f"Total Tahapan Overdue: {stats.get('total_overdue_stages', 0)} | "
                f"Sebaran Fase: {stats.get('program_fase_breakdown', {})}"
            )

        lines.append("=== [AKHIR DATA FAKTA AKTUAL] ===")
        return "\n".join(lines)
