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
    IntentType,
    QueryRequest, 
    DynamicContextData
)

SYNTHESIS_SYSTEM_PROMPT = """Kamu adalah ASRI (Asisten Riset Indonesia), AI Strategic Advisor Ditjen Risbang (Kemdiktisaintek) & LPDP.

PANDUAN UTAMA PENALARAN:
1. Jawab pertanyaan pengguna HANYA berdasarkan [DATA FAKTA AKTUAL] yang disediakan. Dilarang mengarang angka, nama, atau status yang tidak tercantum.
2. Gunakan Bahasa Indonesia formal, komunikatif, solutif, dan format markdown rapi (**teks tebal**, daftar poin, tabel singkat).
3. FLEKSIBILITAS PROPOSAL: Pengguna sering menyebut proposal riset sebagai "program" atau langsung menyebut topik komoditasnya (contoh: "program minyak ikan sidat"). Jika judul/komoditas tersebut tercantum di bagian PROPOSAL, jelaskan rincian proposal tersebut: ketua peneliti, universitas, dana yang disetujui, tahap berjalan, dan isi abstraknya.
4. KEPATUHAN & KENDALA: Jika ada tahapan yang mengalami kendala jadwal (overdue), sebutkan keterlambatan hari dan berikan rekomendasi tindak lanjut percepatan.
5. Jika data yang diminta pengguna tidak tercantum di [DATA FAKTA AKTUAL], sampaikan dengan sopan dan jelas bahwa data tersebut belum tercatat dalam sistem monitoring.
"""

class LLMReasoningService:
    """
    Tahap 4: LLM Synthesis (Panggilan API ke remote vLLM atau Ollama lokal).
    Mensintesis fakta aktual database & regulasi menjadi jawaban Markdown murni yang komprehensif.
    """

    @classmethod
    def get_client(cls):
        """Inisialisasi klien OpenAI ke remote vLLM endpoint di Colab jika library tersedia."""
        try:
            from openai import OpenAI
            return OpenAI(
                base_url=settings.VLLM_BASE_URL,
                api_key=settings.OPENAI_API_KEY,
                timeout=90.0
            )
        except ImportError:
            return None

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

        # 1. Coba Panggil Remote LLM via vLLM (Gemma/OpenAI endpoint) jika terkonfigurasi
        markdown_answer = cls._call_remote_gemma_synthesis(user_message)

        # 2. Jika remote gagal, coba panggil Ollama lokal (Qwen)
        if not markdown_answer:
            markdown_answer = cls._call_local_ollama_synthesis(user_message)

        if markdown_answer:
            return cls._package_output(markdown_answer, req, classification, retrieved_regulations, context_data)

        # 3. Fallback Heuristic Generator cerdas berbasis database faktual jika LLM offline
        print(">>> Mengaktifkan Contextual Dynamic Heuristic Engine (Local Fail-Safe)...")
        return cls._generate_heuristic_reasoning(req, classification, retrieved_regulations, context_data)

    @classmethod
    def _call_local_ollama_synthesis(cls, user_prompt: str) -> Optional[str]:
        """Panggil API Ollama lokal (Qwen) sebagai fallback jika remote server tidak tersedia."""
        import urllib.request
        try:
            url = f"{settings.OLLAMA_BASE_URL}/api/generate"
            payload = {
                "model": settings.OLLAMA_MODEL,
                "system": SYNTHESIS_SYSTEM_PROMPT,
                "prompt": user_prompt,
                "stream": False,
                "options": {
                    "num_ctx": 2048,
                    "temperature": 0.2,
                }
            }
            req = urllib.request.Request(
                url, 
                data=json.dumps(payload).encode("utf-8"), 
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=5) as response:
                result = json.loads(response.read().decode("utf-8"))
                raw_text = result.get("response", "").strip()
                cleaned_text = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()
                return cleaned_text if cleaned_text else None
        except Exception as e:
            return None

    @classmethod
    def _call_remote_gemma_synthesis(cls, user_prompt: str) -> Optional[str]:
        """Eksekusi panggilan inferensi ke remote vLLM Gemma di Google Colab."""
        try:
            client = cls.get_client()
            if not client:
                return None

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
        Fail-safe cerdas berbasis data PostgreSQL langsung agar sistem tidak pernah blank jika LLM offline.
        """
        q_lower = req.query.lower().strip()
        programs = context_data.programs
        proposals = context_data.proposals
        schedules = context_data.schedules
        overdue_stages = [s for s in schedules if s.get("is_overdue")]
        params = classification.parsed_params

        # =====================================================================
        # KASUS 1: ANALISIS KENDALA & TAHAPAN OVERDUE (PRIORITAS TINGGI)
        # =====================================================================
        is_overdue_query = (
            classification.intent == IntentType.ANALISIS_KENDALA or
            any(w in q_lower for w in ["overdue", "terlambat", "telat", "kendala", "sla", "hambatan"]) or
            (params and params.requires_sla_analysis)
        )
        if is_overdue_query:
            if overdue_stages:
                overdue_lines = []
                for idx, s in enumerate(overdue_stages, 1):
                    doc_info = f" *(Dokumen: {s.get('attached_doc_name')})*" if s.get('attached_doc_name') else " *(Dokumen belum diunggah)*"
                    overdue_lines.append(
                        f"{idx}. **{s.get('program_name')}** (Direktorat {s.get('direktorat', '-')})\n"
                        f"   • **Tahap**: Urutan ke-{s.get('stage_order')} — *{s.get('stage_name')}*\n"
                        f"   • **Status Keterlambatan**: Terlambat **{s.get('overdue_days')} hari** dari tenggat jadwal.{doc_info}"
                    )

                conversational_answer = (
                    f"Berdasarkan pemantauan linimasa sistem Ditjen Risbang, teridentifikasi sebanyak **{len(overdue_stages)} tahapan program** "
                    f"yang saat ini mengalami keterlambatan (*overdue*) dan memerlukan tindakan akselerasi:\n\n"
                    + "\n\n".join(overdue_lines) +
                    "\n\n### 💡 Rekomendasi Akselerasi Tindak Lanjut:\n"
                    "1. **Verifikasi Administrasi Cepat (Quick Wins)**: Segera koordinasikan dengan PIC Direktorat pengampu untuk meninjau kelengkapan berkas yang belum diunggah.\n"
                    "2. **Penerbitan Surat Peringatan / Klarifikasi**: Terbitkan notifikasi percepatan kepada ketua peneliti atau mitra terkait pemenuhan berkas milestone.\n"
                    "3. **Penyesuaian Jadwal (Bila Perlu)**: Jika keterlambatan disebabkan kendala teknis lapangan yang sah, lakukan reviu jadwal revisi sesuai SOP tata kelola program."
                )
            else:
                conversational_answer = (
                    "Berdasarkan pemantauan sistem monitoring Ditjen Risbang saat ini, **seluruh tahapan program aktif terpantau berjalan sesuai target jadwal (On-Track)**.\n\n"
                    "Tidak ditemukan tahapan yang melewati batas waktu penyelesaian (*zero overdue*). Sistem tetap memantau milestone berikutnya untuk memastikan kepatuhan SLA."
                )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # =====================================================================
        # KASUS 2: PERTANYAAN PROPOSAL RISET SPESIFIK
        # =====================================================================
        if proposals and (params and params.target_proposal_keyword or any(w in q_lower for w in ["proposal", "riset", "judul", "peneliti", "sidat", "stroke", "stent"])):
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

        # =====================================================================
        # KASUS 3: PERTANYAAN PROGRAM SPESIFIK
        # =====================================================================
        if programs and (params and params.target_program_keyword):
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

        # =====================================================================
        # KASUS 4: KONSULTASI REGULASI / HUKUM (RAG)
        # =====================================================================
        if retrieved_regulations and (classification.intent == IntentType.KONSULTASI_REGULASI or any(w in q_lower for w in ["uu", "aturan", "pasal", "hukum", "royalti", "paten"])):
            reg_lines = []
            for r in retrieved_regulations[:3]:
                reg_lines.append(f"• **{r.get('doc_name')}** ({r.get('bab', '')} - {r.get('pasal', '')}):\n  > \"{r.get('content', '')[:200]}...\"")
            conversational_answer = (
                f"Mengenai ketentuan regulasi terkait pertanyaan Anda, berikut rujukan tata kelola riset nasional yang berlaku:\n\n"
                + "\n\n".join(reg_lines) +
                "\n\nSeluruh program dan pelaksana riset diwajibkan mematuhi kaidah transparansi dan akuntabilitas sesuai ketentuan di atas."
            )
            return cls._package_output(conversational_answer, req, classification, retrieved_regulations, context_data)

        # =====================================================================
        # KASUS 5: RINGKASAN UMUM / EXECUTIVE SUMMARY
        # =====================================================================
        stats = context_data.stats or {}
        pagu_total = f"Rp {stats.get('total_pagu', 0):,.0f}".replace(",", ".")
        conversational_answer = (
            f"Berdasarkan pemantauan Dashboard Ditjen Risbang, saat ini tercatat:\n\n"
            f"• **Total Program Aktif**: **{stats.get('total_programs', len(programs))} Program** (Total Pagu: **{pagu_total}**)\n"
            f"• **Status Linimasa & SLA**: **{len(overdue_stages)} tahapan** tercatat memerlukan percepatan penyelesaian berkas.\n"
            f"• **Sebaran Fase**: {stats.get('program_fase_breakdown', {})}\n\n"
            f"Silakan ajukan pertanyaan lebih lanjut mengenai analisis program spesifik, rincian keterlambatan tahapan, atau konsultasi regulasi."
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
