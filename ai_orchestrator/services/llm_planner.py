import json
import re
import urllib.request
from typing import Optional
from config import settings
from schemas import IntentType, IntentClassification, ParsedQueryParameters

PLANNER_SYSTEM_PROMPT = """Anda adalah LLM Query Planner & Tool Dispatcher untuk Dashboard Monitoring Program Strategis Ditjen Risbang (Kemdiktisaintek).
Tugas Anda adalah memahami maksud pertanyaan pengguna dan menyusun perintah kueri backend yang tepat dalam format JSON:

{
  "intent": "PERTANYAAN_UMUM" | "KONSULTASI_REGULASI" | "ANALISIS_KENDALA" | "EXECUTIVE_SUMMARY" | "SALAM_KASUAL" | "OUT_OF_SCOPE",
  "target_directorate": "DPPM" | "DBTPP" | "DHK" | null,
  "target_program_keyword": "string kata kunci nama program" | null,
  "target_proposal_keyword": "string nama peneliti atau topik riset" | null,
  "target_fase": "BERJALAN" | "PERUMUSAN" | "SELESAI" | null,
  "requires_rag": true | false,
  "requires_sla_analysis": true | false,
  "reasoning": "penjelasan singkat alasan pemilihan perintah backend"
}

PANDUAN PEMILIHAN PARAMETER:
1. Direktorat:
   - DPPM: Jika terkait riset/pengabdian masyarakat, riset internasional ASEAN, inovasi pangan, atau alat medis.
   - DBTPP: Jika terkait pembinaan talenta, post-doctoral, SDM peneliti unggulan, atau periset pemula.
   - DHK: Jika terkait hilirisasi produk riset, alih teknologi paten ke industri, atau komersialisasi.
2. requires_rag = true: Jika menanyakan dasar hukum, pasal UU, aturan royalti, izin peneliti asing, atau tata kelola dana abadi.
3. requires_sla_analysis = true: Jika menanyakan keterlambatan, jadwal, tahapan overdue, hambatan, atau kendala.
4. target_fase: Jika pengguna secara spesifik menanyakan program yang berjalan, perumusan, atau selesai.

Kembalikan HANYA JSON valid tanpa teks lain."""

class LLMQueryPlanner:
    """
    Modul LLM Query Planner:
    Menggunakan AI untuk membaca dan memahami pertanyaan pengguna,
    lalu mentransformasikannya menjadi perintah kueri backend & RAG.
    """

    @classmethod
    def plan(cls, query: str) -> IntentClassification:
        normalized = query.lower().strip()

        # 1. Coba pemanggilan LLM Planning via Ollama
        llm_plan = cls._call_llm_planner(query)
        if llm_plan:
            return llm_plan

        # 2. Resilient Rule-Based Semantic Mapping jika LLM Planner cold-start
        return cls._fallback_semantic_plan(query, normalized)

    @classmethod
    def _call_llm_planner(cls, query: str) -> Optional[IntentClassification]:
        url = f"{settings.OLLAMA_BASE_URL}/api/generate"
        payload = {
            "model": settings.OLLAMA_MODEL,
            "system": PLANNER_SYSTEM_PROMPT,
            "prompt": f'Pertanyaan Pengguna: "{query}"',
            "stream": False,
            "format": "json",
            "options": {
                "num_ctx": 512,
                "num_predict": 120,
                "temperature": 0.1,
            }
        }

        try:
            data_bytes = json.dumps(payload).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=data_bytes,
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=25) as response:
                result = json.loads(response.read().decode("utf-8"))
                raw_text = result.get("response", "").strip()
                # Bersihkan think tags jika ada
                cleaned = re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()
                json_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, flags=re.DOTALL)
                json_str = json_match.group(1).strip() if json_match else cleaned
                if json_str:
                    parsed = json.loads(json_str)
                    intent_str = parsed.get("intent", "PERTANYAAN_UMUM")
                    try:
                        intent_enum = IntentType(intent_str)
                    except ValueError:
                        intent_enum = IntentType.PERTANYAAN_UMUM

                    parsed_params = ParsedQueryParameters(
                        intent=intent_enum,
                        target_directorate=parsed.get("target_directorate"),
                        target_program_keyword=parsed.get("target_program_keyword"),
                        target_proposal_keyword=parsed.get("target_proposal_keyword"),
                        target_fase=parsed.get("target_fase"),
                        requires_rag=bool(parsed.get("requires_rag")),
                        requires_sla_analysis=bool(parsed.get("requires_sla_analysis")),
                        is_out_of_scope=(intent_enum == IntentType.OUT_OF_SCOPE),
                        is_greeting_only=(intent_enum == IntentType.SALAM_KASUAL)
                    )

                    return IntentClassification(
                        intent=intent_enum,
                        confidence=0.92,
                        reasoning=parsed.get("reasoning", "Direncanakan oleh LLM Query Planner."),
                        triggers_rag=parsed_params.requires_rag,
                        detected_keywords=[k for k in [parsed_params.target_directorate, parsed_params.target_program_keyword] if k],
                        parsed_params=parsed_params
                    )
        except Exception as e:
            # Fallback jika Ollama timeout pada planning
            pass

        return None

    @classmethod
    def _fallback_semantic_plan(cls, query: str, normalized: str) -> IntentClassification:
        """Cadangan parser semantik jika LLM Planner offline."""
        is_greeting = len(normalized.split()) <= 4 and any(w in normalized for w in ["halo", "hai", "pagi", "siang", "sore", "malam", "tes", "ping"])
        
        # Ekstraksi Direktorat
        target_dir = None
        if any(w in normalized for w in ["dppm", "penelitian dan pengabdian", "pengabdian masyarakat"]):
            target_dir = "DPPM"
        elif any(w in normalized for w in ["dbtpp", "sumber daya", "peneliti unggulan", "talenta", "peneliti pemula"]):
            target_dir = "DBTPP"
        elif any(w in normalized for w in ["dhk", "hilirisasi dan komersialisasi", "komersialisasi riset", "hilirisasi"]):
            target_dir = "DHK"

        # Ekstraksi Program Keyword
        target_prog = None
        if "asean" in normalized or "kolaborasi riset" in normalized:
            target_prog = "Kolaborasi Riset Internasional ASEAN"
        elif "pangan" in normalized or "teknologi pangan" in normalized:
            target_prog = "Riset Inovasi Teknologi Pangan Nasional"
        elif "alat medis" in normalized or "farmasi" in normalized or "medis cerdas" in normalized:
            target_prog = "Program Hilirisasi Alat Medis & Farmasi Cerdas"
        elif "kdmp" in normalized:
            target_prog = "Riset Inovasi KDMP"
        elif "sdm" in normalized or "peneliti unggulan" in normalized:
            target_prog = "Pengembangan SDM Peneliti Unggulan"
        elif "hilirisasi produk" in normalized or "hilirisasi riset" in normalized:
            target_prog = "Hilirisasi Produk Riset ke Industri"

        # Ekstraksi Fase
        target_fase = None
        if "selesai" in normalized:
            target_fase = "SELESAI"
        elif "perumusan" in normalized:
            target_fase = "PERUMUSAN"
        elif "berjalan" in normalized:
            target_fase = "BERJALAN"

        requires_rag = any(w in normalized for w in [
            "hukum", "pasal", "uu", "aturan", "royalti", "paten", "izin riset", "peneliti asing", "dana abadi", "regulasi", "peraturan"
        ])
        requires_sla = any(w in normalized for w in ["overdue", "terlambat", "telat", "kendala", "sla", "jadwal", "hambatan"])

        is_out = any(w in normalized for w in ["resep", "masak", "cuaca", "film", "game", "mobil", "motor", "bola", "zodiak", "crypto"])

        intent = IntentType.PERTANYAAN_UMUM
        if is_greeting and not target_dir and not target_prog:
            intent = IntentType.SALAM_KASUAL
        elif is_out and not target_dir and not target_prog:
            intent = IntentType.OUT_OF_SCOPE
        elif requires_rag:
            intent = IntentType.KONSULTASI_REGULASI
        elif requires_sla:
            intent = IntentType.ANALISIS_KENDALA
        elif any(w in normalized for w in ["ringkasan", "summary", "rekap", "total pagu", "eksekutif"]):
            intent = IntentType.EXECUTIVE_SUMMARY

        parsed_params = ParsedQueryParameters(
            intent=intent,
            target_directorate=target_dir,
            target_program_keyword=target_prog,
            target_proposal_keyword=None,
            target_fase=target_fase,
            requires_rag=requires_rag,
            requires_sla_analysis=requires_sla,
            is_out_of_scope=is_out,
            is_greeting_only=is_greeting
        )

        return IntentClassification(
            intent=intent,
            confidence=0.88,
            reasoning="Direncanakan oleh Semantic Query Parser.",
            triggers_rag=requires_rag,
            detected_keywords=[k for k in [target_dir, target_prog] if k],
            parsed_params=parsed_params
        )

