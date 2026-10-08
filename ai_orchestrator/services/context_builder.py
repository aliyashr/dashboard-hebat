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
        
        # 1. Rujukan Regulasi RAG (Jika ada hasil pencarian semantik dari .md)
        if retrieved_regulations:
            lines.append(RAGService.format_rag_context_for_prompt(retrieved_regulations[:3]))
            lines.append("")

        # 2. Ringkasan Program Singkat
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

        # Sertakan daftar program hanya jika query menanyakan tentang daftar program / status
        if any(w in req.query.lower() for w in ["program", "progres", "status", "fase", "daftar", "pagu", "dppm", "dbtpp", "dhk"]):
            if data.programs:
                lines.append("- Daftar Program:")
                for p in data.programs[:5]:
                    pagu_str = f"Rp {p.get('pagu', 0):,.0f}" if p.get('pagu') else "-"
                    lines.append(f"  * [{p.get('direktorat')}] {p.get('name')} (Fase: {p.get('fase')}, Pagu: {pagu_str})")
            lines.append("")

        lines.append("=== AKHIR KONTEKS ===")
        return "\n".join(lines)
