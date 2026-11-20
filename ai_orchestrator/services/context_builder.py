from typing import Dict, Any, List, Optional
from schemas import QueryRequest, IntentClassification, DynamicContextData
from services.rag_service import RAGService

class ContextBuilder:
    """
    Tahap 3: Context Builder (Perakitan Data)
    Menggabungkan hasil eksekusi data SQL dinamis (Tahap 2) dan teks rujukan hukum (RAG)
    menjadi satu format Markdown string yang padat dan objektif sebagai [DATA FAKTA AKTUAL].
    """

    @classmethod
    def build_llm_prompt_context(
        cls, 
        req: QueryRequest, 
        classification: IntentClassification, 
        data: DynamicContextData,
        retrieved_regulations: Optional[List[Dict[str, Any]]] = None,
        memory_context: Optional[str] = None
    ) -> str:
        lines = []
        lines.append("=== [DATA FAKTA AKTUAL DITJEN RISBANG KEMDIKTISAINTEK] ===")
        
        # 0. Siapa yang bertanya (unit utama, tim, peran) agar jawaban "saya"/"tim saya" tepat.
        from services.llm_planner import LLMQueryPlanner
        lines.append(f"• {LLMQueryPlanner.describe_user(req.access_scope)}")

        # 0.5. Memori Jangka Panjang (agent-memory by tigerless-labs)
        if memory_context and memory_context.strip():
            lines.append(f"\n{memory_context.strip()}")
        
        # 1. Riwayat Percakapan Singkat (Multi-Turn Context)
        if req.history:
            lines.append("\n### RIWAYAT PERCAKAPAN SEBELUMNYA:")
            for turn in req.history[-4:]:
                lines.append(f"- {turn.role.capitalize()}: {turn.content}")

        # 2. Rujukan Hukum & Regulasi (RAG pgvector)
        if retrieved_regulations:
            lines.append("\n" + RAGService.format_rag_context_for_prompt(retrieved_regulations[:3]))

        # 3. Hasil Kueri SQL Dinamis (Text-to-SQL yang dieksekusi)
        if data.query_results is not None:
            lines.append("\n### HASIL PENELUSURAN DATABASE SPESIFIK (sudah dibatasi sesuai hak akses penanya):")
            if not data.query_results:
                lines.append("Tidak ada baris yang dapat diakses penanya untuk pertanyaan ini.")
            import json
            lines.append("Data Tabel Hasil Eksekusi:")
            rows = data.query_results[:25]  # konteks model 4096 token: batasi baris yang dikirim
            lines.append(json.dumps(rows, default=str, ensure_ascii=False, separators=(",", ":")))
            if len(data.query_results) > len(rows):
                lines.append(f"(menampilkan {len(rows)} dari {len(data.query_results)} baris)")

        # 4. Data Operasional Program Strategis Dinamis
        if data.programs:
            lines.append("\n### DATA PROGRAM STRATEGIS:")
            for p in data.programs[:6]:
                pagu_str = f"Rp {p.get('pagu', 0):,.0f}".replace(",", ".") if p.get('pagu') else "-"
                stage_str = f"Tahap: {p.get('current_stage_name', '-')} (Urutan ke-{p.get('current_stage_order', '-')})" if p.get('current_stage_name') else ""
                ta_val = f" (TA {p.get('tahunAnggaran')})" if p.get('tahunAnggaran') else ""
                sd_val = p.get('sumberDana') or '-'
                lines.append(
                    f"• **{p.get('name')}** [{p.get('direktorat')}]{ta_val}\n"
                    f"  - Fase: {p.get('fase')} | {stage_str} | Pagu: {pagu_str}\n"
                    f"  - Sumber Dana: {sd_val}\n"
                    f"  - Fokus: {p.get('deskripsi') or '-'}"
                )

        # 4. Data Proposal Riset Terkait Dinamis (termasuk dana, peneliti, abstrak)
        if data.proposals:
            lines.append("\n### DATA PROPOSAL / PENELITIAN RISET:")
            for prop in data.proposals[:15]:
                dana_str = f"Rp {prop.get('dana_disetujui', 0):,.0f}".replace(",", ".") if prop.get('dana_disetujui') else "-"
                pt_str = f" ({prop.get('nama_institusi')})" if prop.get('nama_institusi') else ""
                abstrak_text = prop.get("abstrak", "").strip()
                lines.append(
                    f"• Judul Riset: **{prop.get('judulRiset')}**\n"
                    f"  - Ketua Peneliti: {prop.get('namaPeneliti')}{pt_str}\n"
                    f"  - Program Induk: {prop.get('program_name')} (Direktorat {prop.get('direktorat')})\n"
                    f"  - Alokasi Dana Disetujui: {dana_str} | Tahap Berjalan: {prop.get('current_stage_name', '-')}\n"
                    f"  - Isi Deskripsi/Abstrak: \"{abstrak_text}\""
                )

        # 4.7. Data Pencairan Anggaran Dinamis (Tahap 1 / Tahap 2)
        if data.pencairans:
            lines.append("\n### DATA PENCAIRAN ANGGARAN (TAHAP 1 / TAHAP 2):")
            for pen in data.pencairans[:10]:
                nominal_str = f"Rp {pen.get('nominal_pencairan', 0):,.0f}".replace(",", ".")
                tgl_str = f" per {str(pen.get('tanggal_cair'))[:10]}" if pen.get('tanggal_cair') else ""
                lines.append(
                    f"• Program: **{pen.get('program_name')}** [{pen.get('direktorat')}]\n"
                    f"  - Riset: {pen.get('judul_riset')} (Ketua: {pen.get('nama_peneliti')})\n"
                    f"  - Termin: {pen.get('tahap')} | Status: {pen.get('status_pencairan')}{tgl_str}\n"
                    f"  - Nominal Dicairkan: {nominal_str}"
                )

        # 5. Kendala Keterlambatan / SLA (Overdue)
        overdue_items = [s for s in data.schedules if s.get("is_overdue")]
        if overdue_items:
            lines.append("\n### DATA KENDALA KETERLAMBATAN (SLA OVERDUE):")
            for s in overdue_items[:5]:
                lines.append(
                    f"⚠️ Program '{s.get('program_name')}': Tahap {s.get('stage_order')} ({s.get('stage_name')}) "
                    f"terlambat {s.get('overdue_days')} hari dari target."
                )

        # 6. Agregasi Statistik Sistem
        stats = data.stats
        if stats:
            lines.append(f"\n### REKAPITULASI:")
            lines.append(
                f"- Total Program Terpantau: {stats.get('total_programs', 0)} | "
                f"Total Tahapan Overdue: {stats.get('total_overdue_stages', 0)} | "
                f"Sebaran Fase: {stats.get('program_fase_breakdown', {})}"
            )

        lines.append("=== [AKHIR DATA FAKTA AKTUAL] ===")
        return "\n".join(lines)
