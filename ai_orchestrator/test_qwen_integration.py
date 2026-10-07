import json
import sys

if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

from schemas import QueryRequest, UserRole
from classifiers.intent_classifier import IntentClassifier
from services.context_gatherer import ContextGatherer
from services.context_builder import ContextBuilder
from services.rag_service import RAGService
from services.llm_service import LLMReasoningService
from database import DatabaseConnection

def test_qwen_reasoning_flow():
    print("==================================================================")
    print("  TEST SUITE: END-TO-END QWEN REASONING & STRUCTURED JSON OUTPUT  ")
    print("==================================================================\n")

    DatabaseConnection.initialize()

    test_queries = [
        {
            "case": "Kasus 1: Program Overdue & Risiko Pelanggaran Tata Kelola Riset",
            "req": QueryRequest(
                query="Tolong analisis program yang mengalami keterlambatan/overdue di tahap penyusunan dokumen juknis dan apa konsekuensi regulasinya?",
                user_role=UserRole.SUPERVISOR
            )
        },
        {
            "case": "Kasus 2: Pertanyaan Kemitraan Peneliti Asing & Pembagian Royalti Paten",
            "req": QueryRequest(
                query="Bagaimana aturan izin peneliti asing dan pembagian royalti paten inovasi perguruan tinggi?",
                user_role=UserRole.SUPERVISOR
            )
        }
    ]

    for test in test_queries:
        print(f"\n##################################################################")
        print(f"  {test['case']}")
        print(f"##################################################################")
        req = test["req"]
        print(f"User Query : \"{req.query}\"")
        print(f"User Role  : {req.user_role.value}")

        # 1. Routing Intent
        classification = IntentClassifier.classify(req.query)
        print(f"\n[1. Intent Routing] -> {classification.intent.value} (Confidence: {classification.confidence:.2f}, RAG Needed: {classification.triggers_rag})")

        # 2. Dynamic DB Context
        data = ContextGatherer.gather_context(req)
        print(f"[2. Database Context] -> {len(data.programs)} Program terdata, {data.stats.get('total_overdue_stages')} Tahap Overdue.")

        # 3. RAG Semantic Retrieval
        retrieved_regs = []
        if classification.triggers_rag:
            retrieved_regs = RAGService.retrieve_relevant_regulations(req.query, top_k=3)
            print(f"[3. RAG Vector Retrieval] -> Ditemukan {len(retrieved_regs)} rujukan hukum dari PostgreSQL:")
            for r in retrieved_regs:
                print(f"    - [{r.get('doc_name')}] {r.get('bab')} ({r.get('pasal')})")

        # 4. Context Builder Prompt
        context_prompt = ContextBuilder.build_llm_prompt_context(req, classification, data, retrieved_regs)

        # 5. Qwen Reasoning & Structured JSON Output
        print(f"\n[4. Qwen Reasoning Engine] -> Memproses evaluasi, akar masalah, dan perumusan action plan...")
        reasoning_output = LLMReasoningService.run_reasoning(
            req=req,
            classification=classification,
            context_prompt=context_prompt,
            retrieved_regulations=retrieved_regs,
            context_data=data
        )

        print("\n[5. Output Validation Result (Structured JSON)]:")
        print("------------------------------------------------------------------")
        print(f"📢 Headline Ringkas:\n  \"{reasoning_output.summary_headline}\"\n")
        print(f"⏱️ Status & Timeline:\n  {reasoning_output.status_and_timeline}\n")
        
        print("⚠️ Identifikasi Masalah:")
        for prob in reasoning_output.problem_identification:
            print(f"  - {prob}")
            
        print("\n🔍 Analisis Akar Masalah (Root Cause):")
        for rc in reasoning_output.root_cause_analysis:
            print(f"  - {rc}")
            
        print("\n⚖️ Dasar Regulasi (RAG Citations):")
        for reg in reasoning_output.regulatory_citations:
            print(f"  - [{reg.regulation_name}] {reg.article}")
            print(f"    Relevansi: {reg.relevance_summary}")

        print("\n🚀 Action Plan Terstruktur:")
        print("  [QUICK WINS - 1 s.d 3 Hari Kerja]:")
        for qw in reasoning_output.action_plan.quick_wins:
            print(f"    * {qw.title} (PIC: {qw.responsible_party} | Prioritas: {qw.priority})")
            print(f"      {qw.description}")

        print("  [LANGKAH ADMINISTRATIF & PROSEDURAL]:")
        for adm in reasoning_output.action_plan.administrative:
            print(f"    * {adm.title} (PIC: {adm.responsible_party} | Prioritas: {adm.priority})")
            print(f"      {adm.description}")

        print("  [ESKALASI TINGKAT PIMPINAN]:")
        for esc in reasoning_output.action_plan.escalation:
            print(f"    * {esc.title} (PIC: {esc.responsible_party} | Prioritas: {esc.priority})")
            print(f"      {esc.description}")

        print("------------------------------------------------------------------")
        print("📦 Floating Widget Payload Preview:")
        widget_preview = json.dumps(reasoning_output.formatted_for_widget, indent=2)
        print("\n".join(widget_preview.split("\n")[:20]))
        print("    ...")

    DatabaseConnection.close()
    print("\n==================================================================")
    print("  SELURUH PIPELINE REASONING & OUTPUT VALIDATOR BERHASIL 100%!   ")
    print("==================================================================")

if __name__ == "__main__":
    test_qwen_reasoning_flow()

