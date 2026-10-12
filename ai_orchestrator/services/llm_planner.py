import json
import re
import urllib.request
from typing import Optional, List
from config import settings
from schemas import IntentType, IntentClassification, ParsedQueryParameters, ChatTurn

PLANNER_SYSTEM_PROMPT = """Anda adalah LLM Query Planner & Tool Dispatcher untuk Dashboard Monitoring Program Strategis Ditjen Risbang (Kemdiktisaintek).
Tugas Anda adalah memahami maksud pertanyaan pengguna (termasuk kaitan dengan riwayat percakapan sebelumnya) dan menyusun perintah kueri backend yang tepat dalam format JSON:

{
  "intent": "PERTANYAAN_UMUM" | "KONSULTASI_REGULASI" | "ANALISIS_KENDALA" | "EXECUTIVE_SUMMARY" | "SALAM_KASUAL" | "OUT_OF_SCOPE",
  "target_directorate": "DPPM" | "DBTPP" | "DHK" | null,
  "target_program_keyword": "string kata kunci nama program" | null,
  "target_proposal_keyword": "string nama peneliti atau topik riset" | null,
  "target_fase": "BERJALAN" | "PERUMUSAN" | "SELESAI" | null,
  "search_query": "kata kunci pencarian regulasi yang lengkap dan kontekstual" | null,
  "requires_rag": true | false,
  "requires_sla_analysis": true | false,
  "reasoning": "penjelasan singkat alasan pemilihan perintah backend"
}

PANDUAN PEMILIHAN PARAMETER:
1. Direktorat:
   - DPPM: Jika terkait riset/pengabdian masyarakat, riset internasional ASEAN, inovasi pangan, atau alat medis.
   - DBTPP: Jika terkait pembinaan talenta, post-doctoral, SDM peneliti unggulan, atau periset pemula.
   - DHK: Jika terkait hilirisasi produk riset, alih teknologi paten ke industri, atau komersialisasi.
2. Multi-turn / Pertanyaan Lanjutan:
   - Jika pengguna bertanya singkat seperti "bagaimana syaratnya?", "siapa anggotanya?", kaitkan dengan topik sebelumnya di riwayat ke dalam search_query (misal: "persyaratan konsorsium riset").
3. requires_rag = true: Jika menanyakan dasar hukum, pasal UU, aturan royalti, izin peneliti asing, definisi, atau tata kelola.
4. requires_sla_analysis = true: Jika menanyakan keterlambatan, jadwal, tahapan overdue, hambatan, atau kendala.

Kembalikan HANYA JSON valid tanpa teks lain."""

class LLMQueryPlanner:
    """
    Modul LLM Query Planner:
    Menggunakan AI untuk membaca dan memahami pertanyaan pengguna,
    lalu mentransformasikannya menjadi perintah kueri backend & RAG.
    """

    @classmethod
    def plan(cls, query: str, history: Optional[List[ChatTurn]] = None) -> IntentClassification:
        normalized = query.lower().strip()

        # 1. Fast Semantic Intent & Entity Parser (0ms latency, zero GPU/CPU cost)
        fast_plan = cls._fast_semantic_plan(query, normalized, history=history)
        if fast_plan:
            return fast_plan

        # 2. Coba pemanggilan LLM Planning via Ollama jika kueri sangat ambigu
        llm_plan = cls._call_llm_planner(query, history=history)
        if llm_plan:
            return llm_plan

        # 3. Default fallback
        return cls._create_default_plan(query)

    @classmethod
    def _create_default_plan(cls, query: str) -> IntentClassification:
        params = ParsedQueryParameters(
            intent=IntentType.PERTANYAAN_UMUM,
            requires_rag=True,
            search_query=query
        )
        return IntentClassification(
            intent=IntentType.PERTANYAAN_UMUM,
            confidence=0.85,
            reasoning="Default planner fallback.",
            triggers_rag=True,
            detected_keywords=[],
            parsed_params=params
        )

    @classmethod
    def _fast_semantic_plan(cls, query: str, normalized: str, history: Optional[List[ChatTurn]] = None) -> Optional[IntentClassification]:
        """Parser semantik cerdas instan (0ms) untuk pemetaan intent, entitas, dan konteks riwayat."""
        words = normalized.split()
        is_greeting = len(words) <= 4 and any(w in normalized for w in ["halo", "hai", "pagi", "siang", "sore", "malam", "tes", "ping", "assalamualaikum"])
        is_out = any(w in normalized for w in ["resep", "masak", "cuaca", "film", "game", "mobil", "motor", "bola", "zodiak", "crypto", "pacar", "lagu"])

        # Ekstraksi Direktorat
        target_dir = None
        if any(w in normalized for w in ["dppm", "penelitian dan pengabdian", "pengabdian masyarakat"]):
            target_dir = "DPPM"
        elif any(w in normalized for w in ["dbtpp", "sumber daya", "peneliti unggulan", "talenta", "peneliti pemula", "postdoc"]):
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

        # Ekstraksi Kata Kunci Proposal (Nama Peneliti atau Topik Komoditas/Riset/Produk)
        target_prop = None
        prop_keywords = [
            "achmad subagio", "tri mulyono", "rina wulandari", "hendra gunawan", "bagus prasetyo",
            "yudi pranoto", "bambang hermanto", "dedi supriyadi", "fitriani dewi", "siti nurjanah",
            "asep ridwan", "syarif hidayat", "taufik nur", "erlina burhan", "antonius suwanto",
            "anto satriyo", "sukardiman", "harry soekardi", "maya sinaga", "andi faisal",
            "budi hartono", "maya indrawati",
            "ikan sidat", "minyak ikan", "sidat", "stroke", "nano", "kapsul", "kapsil",
            "padi gogo", "padi", "pestisida", "biosensor", "drone", "silo", "jagung", "singkong", 
            "edible coating", "sari buah", "mikroalga", "kedelai", "stent", "magnesium", "ventilator", 
            "anestesi", "tuberkulosis", "tb", "vaksin", "hepatitis", "kanker payudara", "kanker paru", "kanker", 
            "sirsak", "glukometer", "triase", "grafena", "fuel cell", "perovskit", 
            "superkomputer", "kelapa sawit", "sawit", "komposit", "dirgantara", "enzim", "nlp", "bahasa daerah"
        ]
        for kw in prop_keywords:
            if kw in normalized:
                target_prop = kw
                break

        # Cek apakah kueri berkaitan dengan proposal operasional (atau menyebutkan riset/komoditas spesifik)
        is_prop_query = (
            target_prop is not None or
            any(w in normalized for w in [
                "proposal", "peneliti", "judul riset", "judul", "abstrak", "dana disetujui", 
                "daftar riset", "riset yang", "siapa penelitinya", "isi proposal", "deskripsi proposal", "proposol"
            ])
        )

        # Cek apakah pertanyaan regulasi / panduan / konsep / glosarium
        reg_keywords = [
            "hukum", "pasal", "uu", "aturan", "royalti", "paten", "izin riset", "peneliti asing", 
            "dana abadi", "regulasi", "peraturan", "hak cipta", "merek", "invensi", "inventor", 
            "konsorsium", "syarat", "persyaratan", "ketentuan", "definisi", "apa itu", "bagaimana", 
            "mekanisme", "prosedur", "tahapan", "dokumen", "sp2h", "dapt", "dapl", "apbn", "lpdp", 
            "kak", "juknis", "rab", "bap", "bast", "ptnbh", "blu", "satker", "apip", "kontrak", 
            "tkt", "luaran", "sinta", "scopus"
        ]
        # Jika kueri eksplisit tentang proposal/program operasional dan tidak menyebut hukum/pasal, prioritas operasional (bukan RAG regulasi)
        explicit_law = any(w in normalized for w in ["hukum", "pasal", "uu", "undang-undang", "peraturan", "permen", "regulasi"])
        requires_rag = any(w in normalized for w in reg_keywords) if not (is_prop_query and not explicit_law) else False
        requires_sla = any(w in normalized for w in ["overdue", "terlambat", "telat", "kendala", "sla", "jadwal", "hambatan", "masalah", "stuck"])

        # Resolusi Riwayat Percakapan (Contextual Follow-Up)
        search_query = query
        if history and len(words) <= 7:
            # Pertanyaan lanjutan pendek seperti "bagaimana persyaratannya?", "siapa saja anggotanya?"
            # Ambil topik dari percakapan pengguna sebelumnya
            prev_user_msgs = [turn.content for turn in history if turn.role == "user"]
            if prev_user_msgs:
                last_user_topic = prev_user_msgs[-1].strip()
                search_query = f"{query} {last_user_topic}"
                if not is_prop_query:
                    requires_rag = True

        intent = IntentType.PERTANYAAN_UMUM
        if is_greeting and not target_dir and not target_prog:
            intent = IntentType.SALAM_KASUAL
        elif is_out and not target_dir and not target_prog:
            intent = IntentType.OUT_OF_SCOPE
        elif is_prop_query:
            intent = IntentType.PERTANYAAN_UMUM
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
            target_proposal_keyword=target_prop,
            target_fase=target_fase,
            search_query=search_query,
            requires_rag=requires_rag,
            requires_sla_analysis=requires_sla,
            is_out_of_scope=is_out,
            is_greeting_only=is_greeting
        )

        return IntentClassification(
            intent=intent,
            confidence=0.95,
            reasoning="Direncanakan secara instan oleh Fast Semantic Query Planner.",
            triggers_rag=requires_rag,
            detected_keywords=[k for k in [target_dir, target_prog] if k],
            parsed_params=parsed_params
        )

    @classmethod
    def _call_llm_planner(cls, query: str, history: Optional[List[ChatTurn]] = None) -> Optional[IntentClassification]:
        url = f"{settings.OLLAMA_BASE_URL}/api/generate"

        prompt_parts = []
        if history:
            prompt_parts.append("Riwayat Percakapan Sebelumnya:")
            for turn in history[-4:]:
                prompt_parts.append(f"- {turn.role.capitalize()}: {turn.content[:150]}")
            prompt_parts.append("")
        prompt_parts.append(f'Pertanyaan Pengguna Sekarang: "{query}"')
        prompt_text = "\n".join(prompt_parts)

        payload = {
            "model": settings.OLLAMA_MODEL,
            "system": PLANNER_SYSTEM_PROMPT,
            "prompt": prompt_text,
            "stream": False,
            "think": False,
            "format": "json",
            "options": {
                "num_ctx": 1024,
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
            with urllib.request.urlopen(req, timeout=10) as response:
                result = json.loads(response.read().decode("utf-8"))
                raw_text = result.get("response", "").strip()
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
                        search_query=parsed.get("search_query"),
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
        except Exception:
            pass

        return None

