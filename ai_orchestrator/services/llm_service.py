import json
import re
import urllib.request
import urllib.error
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

SYSTEM_PROMPT_TEMPLATE = """Anda adalah Senior AI Governance & Policy Advisor untuk Dashboard Monitoring Program Strategis Ditjen Risbang (Kemdiktisaintek) x LPDP.

TUGAS UTAMA:
Jawablah pertanyaan pengguna dengan gaya bahasa percakapan profesional, lugas, solutif, dan berbasis data/regulasi.

ATURAN STRUKTUR OUTPUT (WAJIB JSON VALID):
Kembalikan respons HANYA dalam format JSON valid tanpa teks pengantar di luar JSON, mengikuti struktur berikut:
{
  "conversational_answer": "Jawaban naratif percakapan alami yang langsung menjawab pertanyaan user secara lengkap, ramah, dan solutif.",
  "summary_headline": "Ringkasan inti jawaban dalam 1 kalimat padat.",
  "status_and_timeline": "Ringkasan status program atau timeline relevan (opsional, kosongkan jika pertanyaan umum).",
  "problem_identification": ["Poin kendala 1", "Poin kendala 2"],
  "root_cause_analysis": ["Akar penyebab 1"],
  "compliance_analysis": ["Analisis kepatuhan aturan/SOP"],
  "regulatory_citations": [
    {
      "regulation_name": "Nama Peraturan Resmi",
      "article": "Pasal X",
      "relevance_summary": "Relevansi pasal",
      "exact_quote": "Kutipan pasal"
    }
  ],
  "action_plan": {
    "quick_wins": [
      {
        "title": "Aksi Cepat",
        "description": "Deskripsi aksi 1-3 hari",
        "responsible_party": "PMO / Ditjen Risbang / LPDP",
        "priority": "TINGGI"
      }
    ],
    "administrative": [],
    "escalation": []
  },
  "has_attachments": true
}
"""

class LLMReasoningService:
    """
    Service untuk memanggil model Qwen (via Ollama) dan memvalidasi output JSON terstruktur.
    """

    @classmethod
    def run_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        context_prompt: str,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        
        user_prompt = f"Pertanyaan/Instruksi User: \"{req.query}\"\n\n{context_prompt}"

        # 1. Coba panggil Ollama secara lokal
        raw_llm_response = cls._call_ollama(user_prompt)

        # 2. Parse & Validasi JSON Output
        if raw_llm_response:
            parsed_output = cls._parse_and_validate_json(raw_llm_response)
            if parsed_output and parsed_output.conversational_answer:
                parsed_output.formatted_for_widget = cls._build_widget_payload(parsed_output)
                return parsed_output

        # 3. Fallback Heuristic Generator jika Ollama timeout / offline
        print(">>> Menjalankan Contextual Dynamic Reasoning Engine...")
        fallback_output = cls._generate_heuristic_reasoning(req, classification, retrieved_regulations, context_data)
        fallback_output.formatted_for_widget = cls._build_widget_payload(fallback_output)
        return fallback_output

    @classmethod
    def _call_ollama(cls, prompt: str) -> Optional[str]:
        """Panggil API Ollama dengan timeout responsif (25 detik) dan format JSON."""
        url = f"{settings.OLLAMA_BASE_URL}/api/generate"
        payload = {
            "model": settings.OLLAMA_MODEL,
            "system": SYSTEM_PROMPT_TEMPLATE,
            "prompt": prompt,
            "stream": False,
            "format": "json",
            "options": {
                "temperature": 0.2,
                "top_p": 0.9,
                "num_predict": 600,
            }
        }
        
        data_bytes = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            url, 
            data=data_bytes, 
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        
        try:
            with urllib.request.urlopen(req, timeout=25) as response:
                result = json.loads(response.read().decode("utf-8"))
                return result.get("response")
        except Exception as e:
            print(f">>> Ollama notice ({settings.OLLAMA_BASE_URL} / {settings.OLLAMA_MODEL}): {e}")
            return None

    @classmethod
    def _parse_and_validate_json(cls, raw_text: str) -> Optional[AIReasoningOutput]:
        """Ekstraksi dan validasi schema Pydantic dari respon LLM."""
        try:
            json_text = raw_text.strip()
            if json_text.startswith("```json"):
                json_text = json_text[7:]
            if json_text.startswith("```"):
                json_text = json_text[3:]
            if json_text.endswith("```"):
                json_text = json_text[:-3]
            json_text = json_text.strip()

            parsed_dict = json.loads(json_text)
            return AIReasoningOutput.model_validate(parsed_dict)
        except Exception as err:
            print(f">>> JSON Parsing Warning: {err}")
            return None

    @classmethod
    def _generate_heuristic_reasoning(
        cls, 
        req: QueryRequest,
        classification: IntentClassification,
        retrieved_regulations: List[Dict[str, Any]],
        context_data: DynamicContextData
    ) -> AIReasoningOutput:
        """
        Mesin reasoning kontekstual: Menjawab secara cerdas dan manusiawi sesuai isi pertanyaan spesifik.
        """
        query_lower = req.query.lower()
        stats = context_data.stats
        overdue_stages = [s for s in context_data.schedules if s.get("is_overdue")]

        # SKENARIO A: Pertanyaan Umum / Greeting / Kemampuan AI
        if any(w in query_lower for w in ["halo", "hai", "bisa menjawab", "siapa kamu", "apa fungsi", "bisa bantu", "fitur apa"]):
            conversational_answer = (
                "Tentu saja! Saya adalah **AI Copilot Dashboard Program Strategis Ditjen Risbang x LPDP**. "
                "Saya dapat membantu Anda memantau status program secara real-time, mendeteksi jadwal yang terlambat (SLA overdue), "
                "menganalisis kepatuhan tata kelola terhadap 11 regulasi hukum (UU Sisnas Iptek, UU Dikti, UU Paten, PP Alih Teknologi), "
                "serta merumuskan rekomendasi tindakan (Action Plan). "
                "Silakan tanyakan hal spesifik mengenai program strategis, proposal riset, atau aturan hukum yang ingin Anda tinjau!"
            )
            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline="AI Copilot siap membantu analisis program strategis dan kepatuhan regulasi.",
                status_and_timeline=f"Sistem saat ini memonitor {stats.get('total_programs', 0)} Program Strategis dan {stats.get('total_proposals_sampled', 0)} Proposal Kegiatan aktif.",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[],
                regulatory_citations=[],
                action_plan=ActionPlan(),
                has_attachments=False
            )

        # SKENARIO B: Analisis Overdue & Kendala Program
        if any(w in query_lower for w in ["overdue", "terlambat", "telat", "kendala", "hambatan", "macet", "bottleneck"]):
            top_overdue_names = list(set([s.get('program_name') for s in overdue_stages[:3]]))
            conversational_answer = (
                f"Berdasarkan pemantauan data operasional terkini, terdeteksi **{len(overdue_stages)} tahapan** pada program strategis yang telah melampaui target tanggal penyelesaian (SLA overdue). "
                f"Program yang membutuhkan atensi mendesak antara lain: **{', '.join(top_overdue_names)}**. "
                f"Keterlambatan ini umumnya terjadi pada fase penyelarasan dokumen KAK/RAB, review APIP, dan proses penetapan No Objection Letter (NOL). "
                "Di bawah ini saya lampirkan rincian kendala, analisis akar masalah, rujukan hukum, serta rekomendasi action plan tindak lanjut."
            )
            
            problem_id = [
                f"Keterlambatan {s.get('overdue_days')} hari pada program '{s.get('program_name')}' (Tahap {s.get('stage_order')}: {s.get('stage_name')})."
                for s in overdue_stages[:4]
            ]

            citations = [
                RegulatoryCitation(
                    regulation_name=reg.get("doc_name", "Regulasi Terkait"),
                    article=f"{reg.get('bab', '')} - {reg.get('pasal', '')}",
                    relevance_summary="Landasan hukum tata kelola waktu dan akuntabilitas pelaksanaan program riset.",
                    exact_quote=reg.get("content", "")[:180] + "..." if len(reg.get("content", "")) > 180 else reg.get("content", "")
                )
                for reg in retrieved_regulations[:3]
            ]

            action_plan = ActionPlan(
                quick_wins=[
                    ActionItem(
                        title="Notifikasi Kelengkapan Dokumen",
                        description="Kirimkan pemberitahuan segera kepada PIC/Updater untuk mengunggah dokumen bukti tahapan yang tertunda.",
                        responsible_party="PMO & Admin Updater",
                        priority="TINGGI"
                    ),
                    ActionItem(
                        title="Akselerasi Verifikasi NOL",
                        description="Koordinasikan review dokumen juknis dengan pihak LPDP untuk percepatan persetujuan.",
                        responsible_party="Tim Teknis Ditjen Risbang",
                        priority="SEDANG"
                    )
                ],
                administrative=[
                    ActionItem(
                        title="Penyesuaian Jadwal Resmi",
                        description="Lakukan revisi target tanggal tahapan melalui modul jadwal dengan mencantumkan justifikasi tertulis.",
                        responsible_party="Supervisor & Perencanaan",
                        priority="SEDANG"
                    )
                ],
                escalation=[
                    ActionItem(
                        title="Rapat Koordinasi Tingkat Pimpinan",
                        description="Jadwalkan rapat pimpinan bersama Direksi LPDP untuk menyelesaikan bottleneck program tertunda >30 hari.",
                        responsible_party="Direktur Jenderal Risbang & Direktur LPDP",
                        priority="TINGGI"
                    )
                ]
            )

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Ditemukan {len(overdue_stages)} tahapan program strategis yang mengalami keterlambatan (overdue).",
                status_and_timeline=f"Total {stats.get('total_programs', 0)} Program Terdata ({len(overdue_stages)} tahapan melewati target SLA).",
                problem_identification=problem_id,
                root_cause_analysis=[
                    "Proses review substansi dan penyelarasan dokumen KAK/Juknis memerlukan sinkronisasi lintas unit (APIP Itjen & LPDP).",
                    "Pengunggahan dokumen bukti pertanggungjawaban tahapan belum lengkap dari pelaksana kegiatan."
                ],
                compliance_analysis=[
                    "Pelaksanaan program dan pencairan dana wajib mematuhi ketentuan Standar Nasional Dikti serta persetujuan resmi sebelum melangkah ke tahap berikutnya."
                ],
                regulatory_citations=citations,
                action_plan=action_plan,
                has_attachments=True
            )

        # SKENARIO C: Pertanyaan Regulasi / Paten / Royalti / Peneliti Asing / Dana Abadi
        if retrieved_regulations:
            conversational_answer = (
                f"Terkait pertanyaan Anda mengenai **\"{req.query}\"**, ketentuan hukum di Indonesia telah diatur secara rinci melalui peraturan perundang-undangan. "
                "Berdasarkan penelusuran basis data hukum nasional (pgvector RAG), seluruh kegiatan riset dan inovasi yang didanai pemerintah wajib mematuhi prinsip akuntabilitas, pembagian royalti yang adil, serta perlindungan hak kekayaan intelektual (KI). "
                "Berikut adalah rujukan pasal resmi dan ringkasan implementasinya di bawah ini:"
            )

            citations = [
                RegulatoryCitation(
                    regulation_name=reg.get("doc_name", "Peraturan Terkait"),
                    article=f"{reg.get('bab', '')} - {reg.get('pasal', '')}",
                    relevance_summary="Kutipan rujukan hukum resmi yang relevan dengan pertanyaan Anda.",
                    exact_quote=reg.get("content", "")[:220] + "..." if len(reg.get("content", "")) > 220 else reg.get("content", "")
                )
                for reg in retrieved_regulations[:3]
            ]

            return AIReasoningOutput(
                conversational_answer=conversational_answer,
                summary_headline=f"Dasar regulasi dan ketentuan hukum terkait {req.query[:45]}...",
                status_and_timeline="Kepatuhan terhadap regulasi hukum merupakan syarat mutlak dalam tata kelola program riset.",
                problem_identification=[],
                root_cause_analysis=[],
                compliance_analysis=[
                    "Setiap kerja sama, pemanfaatan paten, dan perizinan harus didukung oleh dokumen perjanjian tertulis (MOU/MTA/Lisensi).",
                    "Inventor/peneliti berhak atas imbalan royalti dari hasil komersialisasi riset sesuai regulasi perundang-undangan."
                ],
                regulatory_citations=citations,
                action_plan=ActionPlan(
                    quick_wins=[
                        ActionItem(
                            title="Tinjau Klausul Perjanjian",
                            description="Pastikan draf kontrak riset telah mencantumkan pasal hak royalti dan kepemilikan KI sesuai aturan.",
                            responsible_party="Biro Hukum & Kerja Sama",
                            priority="SEDANG"
                        )
                    ]
                ),
                has_attachments=True
            )

        # SKENARIO D: Rekapitulasi / Executive Summary
        conversational_answer = (
            f"Berikut adalah ringkasan eksekutif Dashboard Program Strategis: Saat ini tercatat **{stats.get('total_programs', 0)} program strategis** dengan total pagu anggaran sebesar **Rp {stats.get('total_pagu', 0):,.0f}**. "
            f"Dari total program, {stats.get('program_fase_breakdown', {}).get('BERJALAN', 0)} program berstatus Berjalan, {stats.get('program_fase_breakdown', {}).get('PERUMUSAN', 0)} program berstatus Perumusan, dan {stats.get('program_fase_breakdown', {}).get('SELESAI', 0)} program telah Selesai."
        )

        return AIReasoningOutput(
            conversational_answer=conversational_answer,
            summary_headline=f"Rekapitulasi {stats.get('total_programs', 0)} Program Strategis Tahun 2026 (Total Pagu: Rp {stats.get('total_pagu', 0):,.0f}).",
            status_and_timeline=f"Status Fase: {stats.get('program_fase_breakdown', {})}",
            problem_identification=[],
            root_cause_analysis=[],
            compliance_analysis=[],
            regulatory_citations=[],
            action_plan=ActionPlan(),
            has_attachments=False
        )

    @classmethod
    def _build_widget_payload(cls, output: AIReasoningOutput) -> Dict[str, Any]:
        """Membentuk payload siap konsumsi untuk komponen UI Floating Widget React."""
        return {
            "conversational_answer": output.conversational_answer,
            "headline": output.summary_headline,
            "has_attachments": output.has_attachments,
            "status_badge": "PERLU_PERHATIAN" if output.problem_identification else "NORMAL",
            "timeline_summary": output.status_and_timeline,
            "key_issues": output.problem_identification,
            "legal_basis": [
                {
                    "title": f"{c.regulation_name} ({c.article})",
                    "summary": c.relevance_summary,
                    "quote": c.exact_quote
                }
                for c in output.regulatory_citations
            ],
            "action_matrix": {
                "quick_wins_count": len(output.action_plan.quick_wins),
                "administrative_count": len(output.action_plan.administrative),
                "escalation_count": len(output.action_plan.escalation),
                "items": [
                    {"type": "QUICK_WIN", "item": item.model_dump()} for item in output.action_plan.quick_wins
                ] + [
                    {"type": "ADMINISTRATIF", "item": item.model_dump()} for item in output.action_plan.administrative
                ] + [
                    {"type": "ESKALASI", "item": item.model_dump()} for item in output.action_plan.escalation
                ]
            }
        }
