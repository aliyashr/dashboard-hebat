from typing import List, Dict, Any
from knowledge_base.vector_db import VectorDBManager
from knowledge_base.embedder import EmbeddingService

class RAGService:
    """
    RAG Service terintegrasi dengan PostgreSQL Vector Database:
    1. Mengubah query pengguna menjadi representasi vektor (dense embedding).
    2. Menjalankan pencarian semantik (Semantic Vector Search) via Cosine Similarity di PostgreSQL.
    3. Mengambil 3 - 5 pasal paling relevan (<300 token/pasal) untuk menjaga batas context window LLM.
    4. Menyusun format kutipan hukum terstruktur (Strict Legal Citations).
    """

    @classmethod
    def retrieve_relevant_regulations(cls, query: str, top_k: int = 4, min_similarity: float = 0.35) -> List[Dict[str, Any]]:
        """
        Melakukan semantic retrieval terhadap basis data regulasi di PostgreSQL.
        Hanya mengembalikan chunk yang memiliki skor similaritas kosinus >= min_similarity.
        """
        try:
            # 1. Ubah query menjadi vektor embedding
            query_vector = EmbeddingService.embed_text(query)
            
            # 2. Cari dokumen paling mirip di database PostgreSQL
            results = VectorDBManager.search_similar_regulations(query_vector, top_k=top_k)
            # Filter berdasarkan threshold relevansi
            filtered = [r for r in results if r.get("similarity_score", 0.0) >= min_similarity]
            return filtered
        except Exception as e:
            print(f"⚠️ Error saat semantic vector search di PostgreSQL: {e}")
            return []

    @classmethod
    def format_rag_context_for_prompt(cls, retrieved_docs: List[Dict[str, Any]]) -> str:
        """
        Format hasil retrieval menjadi rujukan hukum resmi yang ringkas (<300 token per item).
        """
        if not retrieved_docs:
            return "*(Tidak ada pasal regulasi spesifik yang relevan ditemukan di basis data)*"

        lines = ["### DASAR REGULASI & KEPATUHAN HUKUM TERKAIT:"]
        for idx, doc in enumerate(retrieved_docs, 1):
            score = doc.get("similarity_score", 0.0)
            score_str = f" [Skor Relevansi: {score:.2f}]" if score else ""
            content_snippet = doc.get("content", "").strip()
            if len(content_snippet) > 400:
                content_snippet = content_snippet[:400] + "..."
            lines.append(
                f"{idx}. **[{doc.get('doc_name')}]** - *{doc.get('bab', '')} ({doc.get('pasal', '')})*{score_str}\n"
                f"   > \"{content_snippet}\""
            )
        return "\n".join(lines)
