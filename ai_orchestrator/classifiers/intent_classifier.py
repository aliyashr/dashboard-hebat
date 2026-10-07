import re
from typing import List
from schemas import IntentType, IntentClassification

class IntentClassifier:
    """
    Modul Klasifikasi Intent untuk membedakan kebutuhan pengguna:
    1. ANALISIS_KENDALA / REGULASI -> Membutuhkan RAG (Regulasi, SOP, Hukum)
    2. EXECUTIVE_SUMMARY -> Menghasilkan rekapitulasi data pimpinan
    3. PERTANYAAN_UMUM -> Informasi umum operasional program & proposal
    """

    KENDALA_KEYWORDS = [
        r"\bkendala\b", r"\bhambatan\b", r"\boverdue\b", r"\bterlambat\b", r"\btelat\b",
        r"\bbottleneck\b", r"\bmasalah\b", r"\brevisi\b", r"\bmacet\b", r"\bresiko\b",
        r"\brisk\b", r"\baudit\b", r"\bapip\b", r"\bitjen\b", r"\bkepatuhan\b",
        r"\bkenapa belum\b", r"\bmengapa belum\b", r"\bsla\b", r"\bterhambat\b",
        r"\bperaturan\b", r"\bregulasi\b", r"\bjuknis\b", r"\bsbm\b", r"\bsop\b",
        r"\baturan\b", r"\bpaten\b", r"\broyalti\b", r"\bhak cipta\b", r"\bperizinan\b",
        r"\blegal\b", r"\bhukum\b", r"\bdana abadi\b", r"\balih teknologi\b"
    ]

    EXECUTIVE_KEYWORDS = [
        r"\bringkasan\b", r"\brangkum\b", r"\bsummary\b", r"\brekap\b", r"\brekapitulasi\b",
        r"\btotal pagu\b", r"\btotal anggaran\b", r"\blaporan pimpinan\b", r"\beksekutif\b",
        r"\boverview\b", r"\bstatistik\b", r"\bkinerja\b", r"\bpersentase\b",
        r"\bsebaran\b", r"\bpencairan total\b", r"\blaporan akhir\b", r"\bstatus keseluruhan\b"
    ]

    @classmethod
    def classify(cls, query: str) -> IntentClassification:
        normalized_query = query.lower()
        
        # 1. Cek Kata Kunci Kendala & Regulasi
        kendala_matches = [
            kw.replace(r"\b", "") for kw in cls.KENDALA_KEYWORDS 
            if re.search(kw, normalized_query)
        ]
        
        # 2. Cek Kata Kunci Executive Summary
        executive_matches = [
            kw.replace(r"\b", "") for kw in cls.EXECUTIVE_KEYWORDS 
            if re.search(kw, normalized_query)
        ]

        if kendala_matches:
            confidence = min(0.70 + (len(kendala_matches) * 0.10), 0.98)
            return IntentClassification(
                intent=IntentType.ANALISIS_KENDALA,
                confidence=confidence,
                reasoning=f"Ditemukan indikasi analisis kendala/hambatan/regulasi hukum berdasarkan kata kunci: {', '.join(kendala_matches)}",
                triggers_rag=True,
                detected_keywords=kendala_matches
            )
            
        elif executive_matches:
            confidence = min(0.70 + (len(executive_matches) * 0.10), 0.95)
            return IntentClassification(
                intent=IntentType.EXECUTIVE_SUMMARY,
                confidence=confidence,
                reasoning=f"Ditemukan indikasi permintaan ringkasan eksekutif berdasarkan kata kunci: {', '.join(executive_matches)}",
                triggers_rag=False,
                detected_keywords=executive_matches
            )
            
        else:
            return IntentClassification(
                intent=IntentType.PERTANYAAN_UMUM,
                confidence=0.85,
                reasoning="Pertanyaan umum seputar data operasional, program, atau proposal.",
                triggers_rag=False,
                detected_keywords=[]
            )
