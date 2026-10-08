import re
from typing import List, Optional
from schemas import IntentType, IntentClassification, ParsedQueryParameters

class IntentClassifier:
    """
    Modul Klasifikasi Intent Cerdas:
    1. SALAM_KASUAL -> Sapaan, meta pertanyaan, tes/ping, ucapan terima kasih
    2. OUT_OF_SCOPE -> Pertanyaan di luar ranah program strategis & regulasi Ditjen Risbang
    3. KONSULTASI_REGULASI -> Pertanyaan hukum, paten, royalti, alih teknologi, peneliti asing, dll. (Triggers RAG)
    4. ANALISIS_KENDALA -> Masalah jadwal, SLA overdue, bottleneck, audit APIP (Triggers RAG)
    5. EXECUTIVE_SUMMARY -> Rekapitulasi pagu, statistik pimpinan, performa keseluruhan
    6. PERTANYAAN_UMUM -> Pertanyaan operasional program & proposal
    """

    SALAM_KEYWORDS = [
        r"\bhalo\b", r"\bhai\b", r"\bhi\b", r"\bhey\b", r"\bpagi\b", r"\bsiang\b", r"\bsore\b", r"\bmalam\b",
        r"\btes\b", r"\btest\b", r"\btesting\b", r"\bping\b", r"\bapa kabar\b", r"\bsiapa kamu\b", 
        r"\bkamu siapa\b", r"\bbisa apa\b", r"\bkemampuan kamu\b", r"\bfitur apa\b", r"\bbisa bantu apa\b",
        r"\bterima kasih\b", r"\btengkyu\b", r"\bthanks\b", r"\bmakasih\b", r"\bok\b", r"\bsiap\b",
        r"\bkenapa jawabanmu\b", r"\bkenapa jawabannya\b", r"\bkok aneh\b", r"\bkamu salah\b", 
        r"\bbukan itu\b", r"\bkenapa begini\b", r"\bgak nyambung\b", r"\bkurang tepat\b"
    ]

    OUT_OF_SCOPE_KEYWORDS = [
        r"\bresep\b", r"\bmasak\b", r"\bmakanan\b", r"\bminuman\b", r"\bkue\b", r"\bnasi goreng\b",
        r"\bcuaca\b", r"\bramalan cuaca\b", r"\bhujan\b", r"\bsuhu\b", r"\bgempa\b",
        r"\bfilm\b", r"\bbioskop\b", r"\baktor\b", r"\baktris\b", r"\blirik lagu\b", r"\bchord\b",
        r"\bgame\b", r"\bgaming\b", r"\bps5\b", r"\bmobile legends\b", r"\bfree fire\b",
        r"\bmobil\b", r"\bmotor\b", r"\botomotif\b", r"\bbensin\b",
        r"\bsepak bola\b", r"\bklasemen\b", r"\bliga\b", r"\bjuara dunia\b",
        r"\bzodiak\b", r"\bhoroskop\b", r"\bramalan\b", r"\bcerpen\b", r"\bpuisi\b", r"\blelucon\b", r"\bpantun\b",
        r"\bskincare\b", r"\bmakeup\b", r"\bfashion\b", r"\bbaju\b", r"\bcelana\b",
        r"\bcrypto\b", r"\bbitcoin\b", r"\bsaham luar negeri\b", r"\btrading forex\b"
    ]

    REGULASI_KEYWORDS = [
        r"\bperaturan\b", r"\bregulasi\b", r"\bjuknis\b", r"\bsbm\b", r"\bsop\b",
        r"\baturan\b", r"\bpaten\b", r"\broyalti\b", r"\bhak cipta\b", r"\bperizinan\b",
        r"\blegal\b", r"\bhukum\b", r"\bdana abadi\b", r"\balih teknologi\b",
        r"\bkekayaan intelektual\b", r"\bpeneliti asing\b", r"\bizin riset\b",
        r"\buu sisnas\b", r"\buu dikti\b", r"\buu paten\b", r"\bpp \d+\b", r"\bpermen\b",
        r"\bpasal\b", r"\bayat\b", r"\bsanksi\b", r"\bkomersialisasi\b", r"\binvensi\b",
        r"\binventor\b", r"\bhak kekayaan intelektual\b", r"\bhki\b"
    ]

    KENDALA_KEYWORDS = [
        r"\bkendala\b", r"\bhambatan\b", r"\boverdue\b", r"\bterlambat\b", r"\btelat\b",
        r"\bbottleneck\b", r"\bmasalah\b", r"\brevisi\b", r"\bmacet\b", r"\bresiko\b",
        r"\brisk\b", r"\baudit\b", r"\bapip\b", r"\bitjen\b", r"\bkepatuhan\b",
        r"\bkenapa belum\b", r"\bmengapa belum\b", r"\bsla\b", r"\bterhambat\b",
        r"\bgagal\b", r"\bproblem\b"
    ]

    EXECUTIVE_KEYWORDS = [
        r"\bringkasan\b", r"\brangkum\b", r"\bsummary\b", r"\brekap\b", r"\brekapitulasi\b",
        r"\btotal pagu\b", r"\btotal anggaran\b", r"\blaporan pimpinan\b", r"\beksekutif\b",
        r"\boverview\b", r"\bstatistik\b", r"\bkinerja\b", r"\bpersentase\b",
        r"\bsebaran\b", r"\bpencairan total\b", r"\blaporan akhir\b", r"\bstatus keseluruhan\b",
        r"\bdashboard overview\b"
    ]

    @classmethod
    def classify(cls, query: str) -> IntentClassification:
        normalized_query = query.lower().strip()
        
        # 1. Cek Sapaan Kasual Murni
        salam_matches = [
            kw.replace(r"\b", "") for kw in cls.SALAM_KEYWORDS 
            if re.search(kw, normalized_query)
        ]
        is_greeting = (len(normalized_query.split()) <= 4 and bool(salam_matches)) or any(
            w in normalized_query for w in ["siapa kamu", "bisa apa", "fitur apa", "kenapa jawabanmu", "kok aneh"]
        )

        # 2. Cek Out of Scope
        out_matches = [
            kw.replace(r"\b", "") for kw in cls.OUT_OF_SCOPE_KEYWORDS 
            if re.search(kw, normalized_query)
        ]
        is_out_of_scope = bool(out_matches)

        # 3. Cek Regulasi & Dasar Hukum
        regulasi_matches = [
            kw.replace(r"\b", "") for kw in cls.REGULASI_KEYWORDS 
            if re.search(kw, normalized_query)
        ]

        # 4. Cek Kendala & Hambatan SLA
        kendala_matches = [
            kw.replace(r"\b", "") for kw in cls.KENDALA_KEYWORDS 
            if re.search(kw, normalized_query)
        ]

        # 5. Cek Executive Summary
        executive_matches = [
            kw.replace(r"\b", "") for kw in cls.EXECUTIVE_KEYWORDS 
            if re.search(kw, normalized_query)
        ]

        # 6. Ekstraksi Parameter Semantik Kueri untuk Backend Data Gathering
        target_dir = None
        if any(w in normalized_query for w in ["dppm", "penelitian dan pengabdian", "pengabdian masyarakat"]):
            target_dir = "DPPM"
        elif any(w in normalized_query for w in ["dbtpp", "sumber daya", "peneliti unggulan", "talenta", "peneliti pemula"]):
            target_dir = "DBTPP"
        elif any(w in normalized_query for w in ["dhk", "hilirisasi dan komersialisasi", "komersialisasi riset", "hilirisasi"]):
            target_dir = "DHK"

        # Ekstraksi Program Keyword
        target_prog = None
        if "asean" in normalized_query or "kolaborasi riset" in normalized_query:
            target_prog = "Kolaborasi Riset Internasional ASEAN"
        elif "pangan" in normalized_query or "teknologi pangan" in normalized_query:
            target_prog = "Riset Inovasi Teknologi Pangan Nasional"
        elif "alat medis" in normalized_query or "farmasi" in normalized_query or "medis cerdas" in normalized_query:
            target_prog = "Program Hilirisasi Alat Medis & Farmasi Cerdas"
        elif "kdmp" in normalized_query:
            target_prog = "Riset Inovasi KDMP"
        elif "sdm" in normalized_query or "peneliti unggulan" in normalized_query:
            target_prog = "Pengembangan SDM Peneliti Unggulan"
        elif "hilirisasi produk" in normalized_query or "hilirisasi riset" in normalized_query:
            target_prog = "Hilirisasi Produk Riset ke Industri"

        # Ekstraksi Fase
        target_fase = None
        if "selesai" in normalized_query:
            target_fase = "SELESAI"
        elif "perumusan" in normalized_query:
            target_fase = "PERUMUSAN"
        elif "berjalan" in normalized_query:
            target_fase = "BERJALAN"

        requires_rag = bool(regulasi_matches) or bool(kendala_matches) or any(w in normalized_query for w in ["hukum", "pasal", "uu", "aturan", "royalti", "paten", "izin riset", "peneliti asing", "dana abadi"])
        requires_sla = bool(kendala_matches) or any(w in normalized_query for w in ["overdue", "terlambat", "telat", "kendala", "sla", "jadwal"])

        parsed_params = ParsedQueryParameters(
            intent=IntentType.PERTANYAAN_UMUM,
            target_directorate=target_dir,
            target_program_keyword=target_prog,
            target_proposal_keyword=None,
            target_fase=target_fase,
            requires_rag=requires_rag,
            requires_sla_analysis=requires_sla,
            is_out_of_scope=is_out_of_scope,
            is_greeting_only=is_greeting
        )

        if is_greeting and not target_dir and not target_prog and not requires_rag:
            parsed_params.intent = IntentType.SALAM_KASUAL
            return IntentClassification(
                intent=IntentType.SALAM_KASUAL,
                confidence=0.95,
                reasoning="Sapaan kasual, klarifikasi jawaban, atau pertanyaan kemampuan ASRI.",
                triggers_rag=False,
                detected_keywords=salam_matches,
                parsed_params=parsed_params
            )

        if is_out_of_scope and not target_dir and not target_prog:
            parsed_params.intent = IntentType.OUT_OF_SCOPE
            return IntentClassification(
                intent=IntentType.OUT_OF_SCOPE,
                confidence=0.95,
                reasoning="Pertanyaan berada di luar domain sistem monitoring riset dan regulasi.",
                triggers_rag=False,
                detected_keywords=out_matches,
                parsed_params=parsed_params
            )

        if regulasi_matches:
            confidence = min(0.75 + (len(regulasi_matches) * 0.08), 0.98)
            parsed_params.intent = IntentType.KONSULTASI_REGULASI
            return IntentClassification(
                intent=IntentType.KONSULTASI_REGULASI,
                confidence=confidence,
                reasoning=f"Permintaan informasi/konsultasi regulasi hukum riset: {', '.join(regulasi_matches)}",
                triggers_rag=True,
                detected_keywords=regulasi_matches,
                parsed_params=parsed_params
            )

        elif kendala_matches:
            confidence = min(0.70 + (len(kendala_matches) * 0.10), 0.98)
            parsed_params.intent = IntentType.ANALISIS_KENDALA
            return IntentClassification(
                intent=IntentType.ANALISIS_KENDALA,
                confidence=confidence,
                reasoning=f"Analisis kendala/hambatan/keterlambatan jadwal program: {', '.join(kendala_matches)}",
                triggers_rag=True,
                detected_keywords=kendala_matches,
                parsed_params=parsed_params
            )

        elif executive_matches:
            confidence = min(0.70 + (len(executive_matches) * 0.10), 0.95)
            parsed_params.intent = IntentType.EXECUTIVE_SUMMARY
            return IntentClassification(
                intent=IntentType.EXECUTIVE_SUMMARY,
                confidence=confidence,
                reasoning=f"Permintaan ringkasan eksekutif dan statistik: {', '.join(executive_matches)}",
                triggers_rag=requires_rag,
                detected_keywords=executive_matches,
                parsed_params=parsed_params
            )

        else:
            parsed_params.intent = IntentType.PERTANYAAN_UMUM
            return IntentClassification(
                intent=IntentType.PERTANYAAN_UMUM,
                confidence=0.88,
                reasoning="Pertanyaan operasional data program, direktorat, proposal, atau status capaian.",
                triggers_rag=requires_rag,
                detected_keywords=[],
                parsed_params=parsed_params
            )
