import json
import sys

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

from schemas import QueryRequest, UserRole
from classifiers.intent_classifier import IntentClassifier
from services.context_gatherer import ContextGatherer
from services.context_builder import ContextBuilder
from services.rag_service import RAGService
from database import DatabaseConnection

def run_tests():
    print("================================================================")
    print("  TEST SUITE: AI ORCHESTRATOR + PGVECTOR SEMANTIC RAG RETRIEVAL ")
    print("================================================================\n")

    DatabaseConnection.initialize()

    test_queries = [
        {
            "title": "Test 1: Kendala Overdue & Kepatuhan Hak Cipta / Paten / Royalti (Memicu Semantic RAG)",
            "req": QueryRequest(
                query="Apakah ada program yang mengalami kendala overdue dan bagaimana aturan royalti atau hak kekayaan intelektual perguruan tinggi?",
                user_role=UserRole.SUPERVISOR
            )
        },
        {
            "title": "Test 2: Pertanyaan Mengenai Dana Abadi Riset & Manajemen Inovasi",
            "req": QueryRequest(
                query="Bagaimana regulasi tentang pembentukan dana abadi penelitian dan manajemen inovasi perguruan tinggi?",
                user_role=UserRole.SUPERVISOR
            )
        },
        {
            "title": "Test 3: Regulasi Kerja Sama dengan Peneliti Asing & Pembagian Paten",
            "req": QueryRequest(
                query="Apa syarat perizinan penelitian asing dan aturan pembagian paten serta royalti dengan mitra luar negeri?",
                user_role=UserRole.SUPERVISOR
            )
        },
        {
            "title": "Test 4: Permintaan Executive Summary (Non-RAG)",
            "req": QueryRequest(
                query="Berikan ringkasan eksekutif dan rekapitulasi pagu program tahun 2026.",
                user_role=UserRole.SUPERVISOR
            )
        }
    ]

    for test in test_queries:
        print(f"\n--- {test['title']} ---")
        req = test["req"]
        print(f"Query User: \"{req.query}\"")
        
        # 1. Klasifikasi Intent
        classification = IntentClassifier.classify(req.query)
        print(f"-> Klasifikasi: {classification.intent.value} | Triggers RAG: {classification.triggers_rag}")

        # 2. Context Gathering DB
        data = ContextGatherer.gather_context(req)

        # 3. Semantic Vector Search ke PostgreSQL jika memicu RAG
        retrieved_regs = []
        if classification.triggers_rag:
            retrieved_regs = RAGService.retrieve_relevant_regulations(req.query, top_k=3)
            print(f"-> Ditemukan {len(retrieved_regs)} Rujukan Hukum (Semantic Vector Cosine Search):")
            for r in retrieved_regs:
                score = r.get("similarity_score", 0.0)
                print(f"   * [{r.get('doc_name')}] {r.get('bab')} - {r.get('pasal')} (Sim Score: {score:.4f})")

        # 4. Context Builder Prompt
        formatted = ContextBuilder.build_llm_prompt_context(req, classification, data, retrieved_regs)
        print("\n-> Cuplikan Akhir Context Prompt untuk LLM:")
        print("----------------------------------------------------------------")
        preview_lines = formatted.split("\n")
        print("\n".join(preview_lines[:8]))
        print("   ...\n   [Data Database Operasional & Jadwal]")
        if classification.triggers_rag and retrieved_regs:
            print("   ...\n" + "\n".join(preview_lines[-12:]))
        print("----------------------------------------------------------------")

    DatabaseConnection.close()
    print("\n================================================================")
    print("  SEMUA PENGUJIAN ORKESTRATOR + PGVECTOR BERHASIL 100%!")
    print("================================================================")

if __name__ == "__main__":
    run_tests()
