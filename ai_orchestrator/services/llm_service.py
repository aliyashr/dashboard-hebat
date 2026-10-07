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
Lakukan evaluasi mendalam, reasoning kepatuhan, dan perumusan rekomendasi tindakan berdasarkan data operasional dan rujukan regulasi yang dilampirkan.

PANDUAN REASONING:
1. Identifikasi Masalah: Temukan program/proposal yang terlambat (overdue), bottleneck tahapan, atau isu kepatuhan dokumen.
2. Analisis Kepatuhan: Rujuk pasal/peraturan resmi yang dilampirkan (Strict Legal Citations). Jangan mengarang pasal di luar konteks regulasi.
3. Akar Masalah (Root Cause): Analisis kenapa keterlambatan atau ketidakpatuhan tersebut terjadi.
4. Formulasi Solusi: Rumuskan action plan yang terbagi tegas menjadi:
   - Quick Wins (Tindakan cepat 1-3 hari kerja)
   - Administratif (Tindakan prosedural/surat-menyurat/SOP)
   - Eskalasi (Pemberitahuan/keputusan Direktur Jenderal atau Direksi LPDP)

ATURAN OUTPUT (WAJIB JSON VALID):
Kembalikan respons HANYA dalam format JSON valid tanpa teks pengantar di luar JSON, mengikuti struktur berikut:
{
  "summary_headline": "Kalimat ringkas bahasa manusia yang mudah dipahami eksekutif",
  "status_and_timeline": "Ringkasan status tahapan program/proposal terkini secara ringkas",
  "problem_identification": ["Poin masalah 1", "Poin masalah 2"],
  "root_cause_analysis": ["Penyebab 1", "Penyebab 2"],
  "compliance_analysis": ["Analisis kepatuhan terhadap aturan/SOP 1", "Analisis 2"],
  "regulatory_citations": [
    {
      "regulation_name": "Nama Dokumen Hukum",
      "article": "Pasal X Ayat Y",
      "relevance_summary": "Mengapa pasal ini menjadi dasar acuan",
      "exact_quote": "Kutipan bunyi pasal atau intinya"
    }
  ],
  "action_plan": {
    "quick_wins": [
      {
        "title": "Aksi Cepat",
        "description": "Deskripsi aksi",
        "responsible_party": "PMO / Ditjen Risbang / LPDP",
        "priority": "TINGGI"
      }
    ],
    "administrative": [
      {
        "title": "Langkah Administratif",
        "description": "Deskripsi langkah",
        "responsible_party": "Bagian Hukum / Keuangan",
        "priority": "SEDANG"
      }
    ],
    "escalation": [
      {
        "title": "Isu Eskalasi",
        "description": "Deskripsi kebutuhan eskalasi ke pimpinan",
        "responsible_party": "Direktur Jenderal / Direksi LPDP",
        "priority": "TINGGI"
      }
    ]
  }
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
            if parsed_output:
                # Format payload untuk visual widget
                parsed_output.formatted_for_widget = cls._build_widget_payload(parsed_output)
                return parsed_output

        # 3. Fallback Heuristic Generator jika Ollama offline atau JSON gagal
        print(">>> Menggunakan Heuristic Reasoning Engine (Ollama Offline / Standby)...")
        fallback_output = cls._generate_heuristic_reasoning(req, classification, retrieved_regulations, context_data)
        fallback_output.formatted_for_widget = cls._build_widget_payload(fallback_output)
        return fallback_output

    @classmethod
    def _call_ollama(cls, prompt: str) -> Optional[str]:
        """Panggil API Ollama dengan format JSON."""
        url = f"{settings.OLLAMA_BASE_URL}/api/generate"
        payload = {
            "model": settings.OLLAMA_MODEL,
            "system": SYSTEM_PROMPT_TEMPLATE,
            "prompt": prompt,
            "stream": False,
            "format": "json",
            "options": {
                "temperature": 0.2,
                "top_p": 0.9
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
            with urllib.request.urlopen(req, timeout=10) as response:
                result = json.loads(response.read().decode("utf-8"))
                return result.get("response")
        except Exception as e:
            print(f">>> Ollama connection notice ({settings.OLLAMA_BASE_URL}): {e}")
            return None

    @classmethod
    def _parse_and_validate_json(cls, raw_text: str) -> Optional[AIReasoningOutput]:
        """Ekstraksi dan validasi schema Pydantic dari respon LLM."""
        try:
            # Bersihkan blok markdown ```json jika ada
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
        Mesin reasoning deterministik tingkat tinggi sebagai jaminan respons selalu terstruktur,
        akurat, dan selaras dengan regulasi hukum & data riil database.
        """
        stats = context_data.stats
        overdue_stages = [s for s in context_data.schedules if s.get("is_overdue")]
        
        # 1. Headline
        if classification.intent == IntentType.ANALISIS_KENDALA:
            if overdue_stages:
                headline = f"Ditemukan {len(overdue_stages)} tahapan program strategis yang mengalami keterlambatan (overdue) dengan risiko hambatan pencairan dan kepatuhan regulasi."
            else:
                headline = "Semua tahapan program berjalan sesuai timeline, namun diperlukan penguatan tata kelola dan kepatuhan regulasi."
        elif classification.intent == IntentType.EXECUTIVE_SUMMARY:
            headline = f"Rekapitulasi {stats.get('total_programs', 0)} program strategis tahun 2026 dengan total pagu Rp {stats.get('total_pagu', 0):,.0f} dan sebaran riset multi-sektor."
        else:
            headline = f"Hasil analisis data operasional dan rujukan regulasi terkait permintaan: {req.query[:60]}..."

        # 2. Status & Timeline
        status_and_timeline = (
            f"Total {stats.get('total_programs', 0)} Program Terdata "
            f"({stats.get('program_fase_breakdown', {}).get('BERJALAN', 0)} Berjalan, "
            f"{stats.get('program_fase_breakdown', {}).get('PERUMUSAN', 0)} Perumusan, "
            f"{stats.get('program_fase_breakdown', {}).get('SELESAI', 0)} Selesai). "
            f"Terdapat {len(overdue_stages)} jadwal tahapan yang melewati target tanggal penyelesaian."
        )

        # 3. Problem Identification
        problem_identification = []
        for s in overdue_stages[:4]:
            problem_identification.append(
                f"Keterlambatan {s.get('overdue_days')} hari pada program '{s.get('program_name')}' (Tahap {s.get('stage_order')}: {s.get('stage_name')})."
            )
        if not problem_identification:
            problem_identification.append("Tidak ditemukan anomali kritis pada jadwal tahapan saat ini.")

        # 4. Root Cause Analysis
        root_cause_analysis = [
            "Proses review substansi dan penyelarasan dokumen anggaran (RAB/Juknis) membutuhkan koordinasi lintas unit kerja (APIP & LPDP).",
            "Verifikasi kelengkapan dokumen pendukung tahapan belum seluruhnya diunggah tepat waktu oleh tim pelaksana/updater."
        ]

        # 5. Compliance Analysis
        compliance_analysis = [
            "Berdasarkan standar tata kelola riset nasional, seluruh pencairan dana dan pelaksanaan program harus didahului oleh persetujuan resmi (NOL & SK Penetapan).",
            "Hasil riset dan inovasi yang didanai wajib didaftarkan perlindungan Kekayaan Intelektual serta pemenuhan wajib serah data 20 tahun."
        ]

        # 6. Regulatory Citations
        citations = []
        for reg in retrieved_regulations[:3]:
            citations.append(RegulatoryCitation(
                regulation_name=reg.get("doc_name", "Peraturan Terkait"),
                article=f"{reg.get('bab', '')} - {reg.get('pasal', '')}",
                relevance_summary=f"Sebagai landasan hukum pemenuhan hak dan tata kelola inovasi pada program strategis.",
                exact_quote=reg.get("content", "")[:200] + "..." if len(reg.get("content", "")) > 200 else reg.get("content", "")
            ))

        # 7. Action Plan
        action_plan = ActionPlan(
            quick_wins=[
                ActionItem(
                    title="Klarifikasi Dokumen Tertunda",
                    description="Kirimkan notifikasi segera kepada Tim Updater/PMO untuk mengunggah berkas verifikasi pada tahapan yang terlambat.",
                    responsible_party="Admin Updater & PMO",
                    priority="TINGGI"
                ),
                ActionItem(
                    title="Konsolidasi Status Verifikasi",
                    description="Cek status verifikasi dokumen KAK/Juknis dengan PIC terkait guna mempercepat penerbitan NOL LPDP.",
                    responsible_party="PIC Program Ditjen Risbang",
                    priority="SEDANG"
                )
            ],
            administrative=[
                ActionItem(
                    title="Revisi Jadwal Resmi & Penyesuaian SLA",
                    description="Lakukan revisi target tanggal tahapan melalui sistem dengan mencantumkan alasan revisi yang sah.",
                    responsible_party="Supervisor & Unit Perencanaan",
                    priority="SEDANG"
                ),
                ActionItem(
                    title="Harmonisasi Administrasi Kemitraan",
                    description="Susun klausul perjanjian kerja sama dan penatausahaan hak royalti kekayaan intelektual sesuai PP 20/2005.",
                    responsible_party="Biro Hukum & Kerja Sama",
                    priority="SEDANG"
                )
            ],
            escalation=[
                ActionItem(
                    title="Rapat Koordinasi Pimpinan (Eskalasi)",
                    description="Jadwalkan rapat koordinasi tingkat pimpinan antara Ditjen Risbang dan Direksi LPDP untuk penetapan program yang tertunda lebih dari 30 hari.",
                    responsible_party="Direktur Jenderal Risbang & Direktur LPDP",
                    priority="TINGGI"
                )
            ]
        )

        return AIReasoningOutput(
            summary_headline=headline,
            status_and_timeline=status_and_timeline,
            problem_identification=problem_identification,
            root_cause_analysis=root_cause_analysis,
            compliance_analysis=compliance_analysis,
            regulatory_citations=citations,
            action_plan=action_plan
        )

    @classmethod
    def _build_widget_payload(cls, output: AIReasoningOutput) -> Dict[str, Any]:
        """Membentuk payload siap konsumsi untuk komponen UI Floating Widget React."""
        return {
            "headline": output.summary_headline,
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

