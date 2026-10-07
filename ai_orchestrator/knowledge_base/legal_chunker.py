import re
from pathlib import Path
from typing import List, Dict, Any

class LegalChunk:
    def __init__(
        self,
        doc_name: str,
        category: str,
        bab: str,
        pasal: str,
        ayat: str,
        content: str,
        token_count: int
    ):
        self.doc_name = doc_name
        self.category = category
        self.bab = bab
        self.pasal = pasal
        self.ayat = ayat
        self.content = content
        self.token_count = token_count

    def to_dict(self) -> Dict[str, Any]:
        return {
            "doc_name": self.doc_name,
            "category": self.category,
            "bab": self.bab,
            "pasal": self.pasal,
            "ayat": self.ayat,
            "content": self.content,
            "token_count": self.token_count
        }

class LegalChunker:
    """
    Multi-Step Legal Chunker untuk dokumen peraturan perundang-undangan:
    1. Parse hierarki dokumen (Nama Regulasi -> BAB -> Pasal -> Ayat).
    2. Batasi ukuran setiap chunk maksimal 300 token (rata-rata 1 token ≈ 4 karakter / 1 kata).
    3. Pertahankan metadata hukum lengkap untuk pengutipan (Strict Legal Citation).
    """
    MAX_TOKENS_PER_CHUNK = 300

    @classmethod
    def estimate_tokens(cls, text: str) -> int:
        """Estimasi jumlah token secara akurat berdasarkan kata dan karakter."""
        words = len(text.split())
        return int(words * 1.3)

    @classmethod
    def chunk_document_text(cls, doc_name: str, raw_text: str, category: str = "Regulasi") -> List[LegalChunk]:
        chunks: List[LegalChunk] = []
        
        # 1. Pisahkan berdasarkan BAB
        bab_sections = re.split(r"(BAB\s+[IVXLCDM]+\s+[^\n]+)", raw_text)
        current_bab = "KETENTUAN UMUM"
        
        i = 0
        while i < len(bab_sections):
            part = bab_sections[i].strip()
            if not part:
                i += 1
                continue
                
            if part.startswith("BAB "):
                current_bab = part
                content_text = bab_sections[i+1] if i+1 < len(bab_sections) else ""
                i += 2
            else:
                content_text = part
                i += 1

            # 2. Pisahkan per Pasal / Lampiran
            pasal_items = re.split(r"(Pasal\s+\d+|LAMPIRAN[^\n]*)", content_text)
            
            p_idx = 0
            while p_idx < len(pasal_items):
                p_part = pasal_items[p_idx].strip()
                if not p_part:
                    p_idx += 1
                    continue
                    
                if p_part.startswith("Pasal ") or p_part.startswith("LAMPIRAN"):
                    pasal_name = p_part
                    pasal_body = pasal_items[p_idx+1].strip() if p_idx+1 < len(pasal_items) else ""
                    p_idx += 2
                else:
                    pasal_name = "Umum"
                    pasal_body = p_part
                    p_idx += 1

                if not pasal_body:
                    continue

                # 3. Cek ukuran token (maks 300 token)
                tokens = cls.estimate_tokens(pasal_body)
                if tokens <= cls.MAX_TOKENS_PER_CHUNK:
                    chunks.append(LegalChunk(
                        doc_name=doc_name,
                        category=category,
                        bab=current_bab,
                        pasal=pasal_name,
                        ayat="Seluruh Pasal",
                        content=f"[{doc_name}] {current_bab} - {pasal_name}: {pasal_body}",
                        token_count=tokens
                    ))
                else:
                    # Pecah per ayat jika terlalu panjang
                    ayat_items = re.split(r"(\(\d+\)|\n\s*[a-z]\.\s+)", pasal_body)
                    if len(ayat_items) > 1:
                        current_sub = ""
                        for sub in ayat_items:
                            if cls.estimate_tokens(current_sub + sub) > cls.MAX_TOKENS_PER_CHUNK:
                                if current_sub.strip():
                                    chunks.append(LegalChunk(
                                        doc_name=doc_name,
                                        category=category,
                                        bab=current_bab,
                                        pasal=pasal_name,
                                        ayat="Bagian",
                                        content=f"[{doc_name}] {current_bab} - {pasal_name}: {current_sub.strip()}",
                                        token_count=cls.estimate_tokens(current_sub)
                                    ))
                                current_sub = sub
                            else:
                                current_sub += sub
                        if current_sub.strip():
                            chunks.append(LegalChunk(
                                doc_name=doc_name,
                                category=category,
                                bab=current_bab,
                                pasal=pasal_name,
                                ayat="Bagian",
                                content=f"[{doc_name}] {current_bab} - {pasal_name}: {current_sub.strip()}",
                                token_count=cls.estimate_tokens(current_sub)
                            ))
                    else:
                        # Fallback chunking per kalimat
                        sentences = pasal_body.split(". ")
                        temp_chunk = ""
                        for sent in sentences:
                            if cls.estimate_tokens(temp_chunk + ". " + sent) > cls.MAX_TOKENS_PER_CHUNK:
                                chunks.append(LegalChunk(
                                    doc_name=doc_name,
                                    category=category,
                                    bab=current_bab,
                                    pasal=pasal_name,
                                    ayat="Bagian",
                                    content=f"[{doc_name}] {current_bab} - {pasal_name}: {temp_chunk.strip()}",
                                    token_count=cls.estimate_tokens(temp_chunk)
                                ))
                                temp_chunk = sent
                            else:
                                temp_chunk += ". " + sent if temp_chunk else sent
                        if temp_chunk.strip():
                            chunks.append(LegalChunk(
                                doc_name=doc_name,
                                category=category,
                                bab=current_bab,
                                pasal=pasal_name,
                                ayat="Bagian",
                                content=f"[{doc_name}] {current_bab} - {pasal_name}: {temp_chunk.strip()}",
                                token_count=cls.estimate_tokens(temp_chunk)
                            ))

        return chunks

