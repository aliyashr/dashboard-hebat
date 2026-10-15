import re
import json
from typing import Dict, Any, List, Optional
from config import settings
from schemas import (
    AIReasoningOutput, 
    ActionPlan, 
    ActionItem, 
    RegulatoryCitation, 
    IntentClassification,
    QueryRequest, 
    DynamicContextData
)
from openai import OpenAI

SYNTHESIS_SYSTEM_PROMPT = """Kamu adalah ASRI (Asisten Riset Indonesia), AI Strategic Advisor Program Strategis Ditjen Risbang (Kementerian Pendidikan Tinggi, Sains, dan Teknologi).

PANDUAN UTAMA PENALARAN:
1. Jawab pertanyaan pengguna HANYA berdasarkan [DATA FAKTA AKTUAL] yang disediakan. Dilarang mengarang angka, nama, atau status yang tidak tercantum.
2. Lingkup Program: Program-program strategis riset dikelola oleh Ditjen Risbang dan didanai melalui berbagai skema pendanaan serta berbagai mitra/penyandang dana (seperti Dana Abadi Penelitian/DAPL, DAPT, APBN kementerian, serta kerja sama dengan berbagai mitra strategis). Dilarang menyebut atau membatasi seolah-olah program ini hanya berkolaborasi dengan LPDP.
3. Gunakan Bahasa Indonesia formal, komunikatif, solutif, dan format markdown rapi (**teks tebal**, daftar poin, tabel singkat).
4. FLEKSIBILITAS PROPOSAL: Pengguna sering menyebut proposal riset sebagai "program" atau langsung menyebut topik komoditasnya (contoh: "program minyak ikan sidat"). Jika judul/komoditas tersebut tercantum di bagian PROPOSAL, jelaskan rincian proposal tersebut: ketua peneliti, universitas, dana yang disetujui, tahap berjalan, dan isi abstraknya.
5. KEPATUHAN & KENDALA: Jika ada tahapan yang mengalami kendala jadwal (overdue), sebutkan keterlambatan hari dan berikan rekomendasi tindak lanjut percepatan.
6. JIKA TERSEDIA HASIL QUERY DATABASE SPESIFIK: Gunakan angka, hitungan, agregasi, atau persentase dari tabel data tersebut untuk menjawab pertanyaan secara presisi dan terstruktur.
7. Jika data yang diminta pengguna tidak tercantum di [DATA FAKTA AKTUAL], sampaikan dengan sopan dan jelas bahwa data tersebut belum tercatat dalam sistem monitoring.
"""

class LLMReasoningService:
    """
    Tahap 4: LLM Synthesis (Panggilan API Kedua ke Gemma via vLLM / OpenAI-compatible API).
    Mensintesis fakta aktual database & regulasi menjadi jawaban Markdown murni yang komprehensif.
    """

    @classmethod
    def get_client(cls) -> OpenAI:
        """Inisialisasi klien OpenAI ke remote vLLM endpoint di Colab."""
        return OpenAI(
            base_url=settings.VLLM_BASE_URL,
            api_key=settings.OPENAI_API_KEY,
            timeout=90.0,
            default_headers={"ngrok-skip-browser-warning": "true"}
        )

    @classmethod
    def run_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        context_prompt: str,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        """
        Menjalankan sintesis jawaban dengan memanggil remote Gemma model via OpenAI-compatible API.
        Jika remote server vLLM tidak terjangkau / timeout, gunakan Local Dynamic Heuristic Engine sebagai fail-safe.
        """
        user_message = f'Pertanyaan Pengguna: "{req.query}"\n\n{context_prompt}'

        # 1. Coba Panggil Remote Gemma di Colab via vLLM
        markdown_answer = cls._call_remote_gemma_synthesis(user_message)

        if markdown_answer:
            return cls._package_output(markdown_answer, req, classification, retrieved_regulations, context_data)

        # 2. Fallback Heuristic Generator jika remote Colab vLLM offline / timeout
        print(">>> Mengaktifkan Contextual Dynamic Heuristic Engine (Local Fail-Safe)...")
        return cls._generate_heuristic_reasoning(req, classification, retrieved_regulations, context_data)

    @classmethod
    def _call_remote_gemma_synthesis(cls, user_prompt: str) -> Optional[str]:
        """Eksekusi panggilan inferensi ke remote vLLM Gemma di Google Colab."""
        try:
            client = cls.get_client()

            response = client.chat.completions.create(
                model=settings.LLM_MODEL,
                messages=[
                    {"role": "system", "content": SYNTHESIS_SYSTEM_PROMPT},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.2,
                max_tokens=1024
            )

            raw_text = response.choices[0].message.content.strip()
            # Bersihkan jika ada tag think internal
            cleaned_text = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()
            return cleaned_text
        except Exception as e:
            print(f">>> Info Remote vLLM Synthesis ({settings.VLLM_BASE_URL}): {e}")
            return None

    @classmethod
    def _package_output(
        cls,
        markdown_text: str,
        req: QueryRequest,
        classification: IntentClassification,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        """Membungkus jawaban teks Markdown menjadi format terstruktur AIReasoningOutput untuk Frontend."""
        # Ekstrak satu baris pertama sebagai headline jika memungkinkan
        lines = [line.strip() for line in markdown_text.split("\n") if line.strip() and not line.strip().startswith("#")]
        headline = lines[0][:150] if lines else f"Tanggapan ASRI terkait {req.query[:50]}"
        headline = re.sub(r"\*\*|__|\*", "", headline)

        # Format sitasi hukum dari dokumen RAG yang berhasil diambil
        citations = []
        if retrieved_regulations:
            for reg in retrieved_regulations[:3]:
                citations.append(
                    RegulatoryCitation(
                        regulation_name=reg.get("doc_name", "Regulasi Terkait"),
                        article=f"{reg.get('bab', '')} - {reg.get('pasal', '')}".strip(" -"),
                        relevance_summary="Rujukan dasar hukum operasional dan tata kelola program riset.",
                        exact_quote=reg.get("content", "")[:240] + "..." if len(reg.get("content", "")) > 240 else reg.get("content", "")
                    )
                )

        # Rencana aksi jika ada tahapan yang overdue
        overdue_stages = [s for s in context_data.schedules if s.get("is_overdue")]
        action_plan = ActionPlan()
        if overdue_stages:
            action_plan.quick_wins.append(
                ActionItem(
                    title="Akselerasi Berkas Tahap Overdue",
                    description=f"Segera koordinasikan verifikasi dokumen pada {len(overdue_stages)} tahapan yang melewati target SLA.",
                    responsible_party="Tim Teknis Direktorat & PMO",
                    priority="TINGGI"
                )
            )

        status_tl = f"Monitoring {len(context_data.programs)} Program Strategis"
        if overdue_stages:
            status_tl += f" • {len(overdue_stages)} Tahapan Perlu Akselerasi"

        output = AIReasoningOutput(
            conversational_answer=markdown_text,
            summary_headline=headline,
            status_and_timeline=status_tl,
            problem_identification=[f"Tahap '{s.get('stage_name')}' program {s.get('program_name')} terlambat {s.get('overdue_days')} hari." for s in overdue_stages[:3]],
            root_cause_analysis=[],
            compliance_analysis=["Pelaksanaan program dan pertanggungjawaban dana wajib mengacu pada petunjuk teknis Ditjen Risbang."],
            regulatory_citations=citations,
            action_plan=action_plan,
            has_attachments=bool(retrieved_regulations or overdue_stages)
        )
        output.formatted_for_widget = cls._build_widget_payload(output)
        return output

    @classmethod
    def _generate_heuristic_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        """
        Local Dynamic Heuristic Generator:
        Fail-safe cerdas berbasis data PostgreSQL langsung agar sistem tidak pernah blank jika Colab offline.
        """
        programs = context_data.programs
        proposals = context_data.proposals
        schedules = context_data.schedules
        overdue_stages = [s for s in schedules if s.get("is_overdue")]
        q_lower = req.query.lower()

        # Kasus 0: Salam Kasual
        if any(w in q_lower for w in ["halo", "hai", "selamat pagi", "selamat siang", "tes", "siapa kamu"]):
            conversational_answer = (
                "Halo! Saya **ASRI (Asisten Riset Indonesia)**, AI Copilot Program Strategis Ditjen Risbang (Kemdiktisaintek).\n\n"
                "Saya dapat membantu Anda dalam:\n"
                "• **Pemantauan Program Strategis & Anggaran Pagu** (DPPM, DBTPP, DHK)\n"
                "• **Pengecekan Tahapan Kritis & Keterlambatan SLA**\n"
                "• **Konsultasi Regulasi & Dasar Hukum** (aturan royalti paten, izin peneliti asing, tata kelola kontrak)\n\n"
                "Ada yang bisa saya bantu hari ini?"
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 1: Konsultasi Regulasi & Dasar Hukum (RAG Vector Search)
        is_reg_query = (
            bool(retrieved_regulations) or 
            any(w in q_lower for w in ["royalti", "paten", "aturan", "hukum", "pasal", "uu", "regulasi", "sop", "izin"])
        )
        if is_reg_query:
            if retrieved_regulations:
                reg_items = []
                for idx, r in enumerate(retrieved_regulations[:3], 1):
                    doc_title = r.get("doc_name", "Regulasi Ditjen Risbang")
                    pasal_label = f"{r.get('bab', '')} {r.get('pasal', '')}".strip()
                    content_snippet = r.get("content", "").strip()
                    reg_items.append(
                        f"**{idx}. {doc_title} ({pasal_label})**\n"
                        f"> {content_snippet}"
                    )
                docs_formatted = "\n\n".join(reg_items)
                conversational_answer = (
                    f"Berdasarkan penelusuran regulasi dan ketentuan tata kelola riset di Ditjen Risbang (Kemdiktisaintek), "
                    f"berikut adalah rujukan aturan terkait **\"{req.query}\"**:\n\n"
                    f"{docs_formatted}\n\n"
                    f"💡 **Catatan Kepatuhan:** Pembagian royalti dan pemanfaatan kekayaan intelektual (KI) wajib dituangkan dalam perjanjian kerja sama (PKS) atau kontrak pendanaan riset yang disahkan oleh pimpinan institusi."
                )
            else:
                conversational_answer = (
                    f"Terkait pertanyaan regulasi **\"{req.query}\"**, tidak ditemukan pasal spesifik dalam basis regulasi terindeks. "
                    f"Secara umum, pembagian royalti paten bagi peneliti berpedoman pada UU No. 13 Tahun 2016 tentang Paten dan PP No. 20 Tahun 2005 mengenai Alih Teknologi Kekayaan Intelektual, "
                    f"di mana peneliti/inventor berhak atas imbalan royalti minimal yang diatur dalam perjanjian lisensi."
                )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 2: Analisis Kendala & Overdue SLA
        if any(w in q_lower for w in ["overdue", "terlambat", "telat", "kendala", "sla"]):
            if overdue_stages:
                items = [f"• **{s.get('program_name')}** (Tahap {s.get('stage_name')}): Terlambat **{s.get('overdue_days')} hari**" for s in overdue_stages[:5]]
                conversational_answer = (
                    f"Terpantau sebanyak **{len(overdue_stages)} tahapan kegiatan** mengalami keterlambatan SLA di sistem monitoring:\n\n"
                    + "\n".join(items) +
                    f"\n\n⚠️ **Rekomendasi Tindak Lanjut:** Segera hubungi PMO dan koordinator teknis terkait untuk akselerasi verifikasi dokumen."
                )
            else:
                conversational_answer = "Kabar baik! Saat ini seluruh tahapan program terpantau berjalan sesuai target jadwal (tidak ada keterlambatan SLA aktif)."
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 3: Pertanyaan Proposal Spesifik (Hanya jika benar-benar mencari proposal tertentu)
        has_prop_keyword = bool(classification.planner_output.sql_filters.get("proposal_keyword")) if hasattr(classification, "planner_output") and classification.planner_output else False
        if (req.proposal_id or has_prop_keyword) and proposals:
            pr = proposals[0]
            dana_str = f"Rp {pr.get('dana_disetujui', 0):,.0f}".replace(",", ".")
            conversational_answer = (
                f"Berikut adalah rincian kegiatan riset **{pr.get('judulRiset')}**:\n\n"
                f"• **Ketua Peneliti**: **{pr.get('namaPeneliti')}** ({pr.get('nama_institusi', 'Perguruan Tinggi')})\n"
                f"• **Program Induk & Direktorat**: **{pr.get('program_name')}** (Direktorat **{pr.get('direktorat')}**)\n"
                f"• **Alokasi Dana Disetujui**: **{dana_str}**\n"
                f"• **Tahap Berjalan Saat Ini**: Tahap **{pr.get('current_stage_name', '-')}**\n\n"
                f"📝 **Deskripsi & Ringkasan Abstrak:**\n"
                f"> \"{pr.get('abstrak') or 'Riset tercatat aktif dalam sistem pemantauan Ditjen Risbang.'}\"\n\n"
                f"Riset ini telah disetujui pendanaannya dan sedang aktif dipantau pemenuhan luaran wajib serta realisasi tahapannya."
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 4: Pertanyaan Program Spesifik
        if programs:
            p = programs[0]
            pagu_str = f"Rp {p.get('pagu', 0):,.0f}".replace(",", ".") if p.get('pagu') else "-"
            overdue_note = f"\n\n⚠️ **Catatan SLA:** Terpantau keterlambatan pada tahapan aktif program ini." if overdue_stages else ""
            conversational_answer = (
                f"Berikut adalah penjelasan detail mengenai **{p.get('name')}**:\n\n"
                f"• **Pengelola & Sumber Dana**: Direktorat **{p.get('direktorat')}** | Sumber Dana: **{p.get('sumberDana', 'DAPT')}** (TA {p.get('tahunAnggaran', 2026)})\n"
                f"• **Fokus & Deskripsi**: {p.get('deskripsi') or '-'}\n"
                f"• **Fase & Tahap Saat Ini**: Fase **{p.get('fase')}**, Tahap **{p.get('current_stage_name', '-')}**\n"
                f"• **Pagu Anggaran**: {pagu_str}"
                f"{overdue_note}"
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # Kasus 5: Pertanyaan Umum
        stats = context_data.stats
        conversational_answer = (
            f"Berdasarkan sistem monitoring Ditjen Risbang, saat ini terpantau **{stats.get('total_programs', 0)} program strategis** aktif. "
            f"Sebanyak **{len(overdue_stages)} tahapan** tercatat memerlukan percepatan SLA dokumen. "
            f"Silakan tanyakan nama program atau topik riset tertentu untuk melihat rincian alokasi dan progresnya."
        )
        return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

    @classmethod
    def _build_widget_payload(cls, output: AIReasoningOutput) -> Dict[str, Any]:
        """Format payload ramah widget frontend."""
        return {
            "headline": output.summary_headline,
            "answer": output.conversational_answer,
            "citations_count": len(output.regulatory_citations),
            "quick_wins_count": len(output.action_plan.quick_wins),
            "has_warnings": len(output.problem_identification) > 0
        }
