from typing import Dict, Any, List, Optional
from schemas import QueryRequest, IntentClassification, DynamicContextData, IntentType
from services.rag_service import RAGService

class ContextBuilder:
    """
    Format data konteks operasional dari database + hasil RAG dokumen regulasi
    menjadi representasi teks terstruktur yang ringkas & efisien untuk LLM.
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
        lines.append("=== KONTEKS MONITORING DITJEN RISBANG ===")
        if req.operator_direktorat:
            lines.append(f"Direktorat Pengguna: {req.operator_direktorat}")
        
        # 0. Riwayat Percakapan Sebelumnya (Multi-Turn Context)
        if req.history:
            lines.append("### RIWAYAT PERCAKAPAN SEBELUMNYA:")
            for turn in req.history[-4:]:
                lines.append(f"- {turn.role.capitalize()}: {turn.content}")
            lines.append("")

        # 1. Rujukan Regulasi RAG (Jika ada hasil pencarian semantik dari .md)
        if retrieved_regulations:
            lines.append(RAGService.format_rag_context_for_prompt(retrieved_regulations[:4]))
            lines.append("")

        # 2. Ringkasan Program Singkat (Hanya jika relevan dengan pemantauan operasional)
        is_pure_concept_or_regulation = classification.intent == IntentType.KONSULTASI_REGULASI and not any(
            w in req.query.lower() for w in ["program", "kegiatan", "anggaran", "pagu", "progres", "status", "kendala", "sla", "proposal", "peneliti", "judul", "abstrak", "deskripsi"]
        )

        if not is_pure_concept_or_regulation:
            stats = data.stats
            lines.append("### DATA OPERASIONAL SINGKAT:")
            lines.append(f"- Program Terpantau: {stats.get('total_programs', 0)} program strategis (Total Pagu: Rp {stats.get('total_pagu', 0):,.0f})")
            
            # Sertakan kendala hanya jika ada overdue atau query menanyakan kendala/jadwal
            overdue_items = [s for s in data.schedules if s.get("is_overdue")]
            if overdue_items and (classification.intent == IntentType.ANALISIS_KENDALA or any(w in req.query.lower() for w in ["kendala", "overdue", "telat", "jadwal", "sla"])):
                lines.append("- Kendala Tahapan Overdue:")
                for s in overdue_items[:4]:
                    lines.append(f"  * {s.get('program_name')} -> Tahap {s.get('stage_name')} (Terlambat {s.get('overdue_days')} hari)")
                lines.append("")

            # Sertakan daftar program hanya jika query menanyakan tentang daftar program / status / deskripsi
            if any(w in req.query.lower() for w in ["program", "progres", "status", "fase", "daftar", "pagu", "dppm", "dbtpp", "dhk", "deskripsi"]):
                if data.programs:
                    lines.append("- Daftar Program:")
                    for p in data.programs[:5]:
                        pagu_str = f"Rp {p.get('pagu', 0):,.0f}" if p.get('pagu') else "-"
                        desk_str = f" | Deskripsi: {p.get('deskripsi')}" if p.get('deskripsi') else ""
                        lines.append(f"  * [{p.get('direktorat')}] **{p.get('name')}** (Fase: {p.get('fase')}, Pagu: {pagu_str}){desk_str}")
                lines.append("")

            # Sertakan detail proposal riset jika query berkaitan dengan proposal / peneliti / judul / abstrak
            is_prop_query = (
                any(w in req.query.lower() for w in ["proposal", "peneliti", "judul", "abstrak", "riset", "dana", "penerima", "kampus", "universitas", "isi"])
                or bool(req.proposal_id)
                or bool(classification.parsed_params and classification.parsed_params.target_proposal_keyword)
            )
            if data.proposals and is_prop_query:
                lines.append("### DATA PROPOSAL KEGIATAN TERKAIT:")
                for prop in data.proposals[:6]:
                    dana_str = f"Rp {prop.get('dana_disetujui', 0):,.0f}" if prop.get('dana_disetujui') else "-"
                    pt_str = f" ({prop.get('nama_institusi')})" if prop.get('nama_institusi') else ""
                    abstrak_str = f"\n    * Deskripsi/Abstrak: \"{prop.get('abstrak')}\"" if prop.get('abstrak') else ""
                    lines.append(
                        f"  - Judul: **{prop.get('judulRiset')}**\n"
                        f"    * Peneliti: {prop.get('namaPeneliti')}{pt_str}\n"
                        f"    * Program: {prop.get('program_name')} [{prop.get('direktorat')}]\n"
                        f"    * Dana Disetujui: {dana_str} | Tahap Saat Ini: {prop.get('current_stage_name', '-')}"
                        f"{abstrak_str}"
                    )
                lines.append("")

        lines.append("=== AKHIR KONTEKS ===")
        return "\n".join(lines)
