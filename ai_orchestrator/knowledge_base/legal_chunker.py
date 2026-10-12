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
    def clean_text(cls, text: str) -> str:
        """Membersihkan penomoran halaman, tag HTML, OCR gambar, dan format yang mengganggu."""
        # 1. Hapus seluruh blok gambar/OCR scanning: <!-- Start of picture text --> ... <!-- End of picture text -->
        text = re.sub(r"<!--\s*Start of picture text\s*-->.*?<!--\s*End of picture text\s*-->", "", text, flags=re.DOTALL | re.IGNORECASE)
        # 2. Hapus sisa komentar HTML apapun
        text = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
        # 3. Hapus tag HTML <br>, <img>, dll
        text = re.sub(r"<[^>]+>", " ", text)
        # 4. Hapus penomoran halaman seperti -1-, - 2 -, PRESIDEN REPUBLIK INDONESIA -2-
        text = re.sub(r"(?:PRESIDEN\s+REPUBLIK\s+INDONESIA\s+)?-\s*\d+\s*-", "", text, flags=re.IGNORECASE)
        # 5. Hapus titik-titik OCR yang berserakan (. . . . . atau .....)
        text = re.sub(r"(?:\.\s*){4,}", " ", text)
        # 6. Hapus garis strip berturut-turut
        text = re.sub(r"[-_=]{4,}", " ", text)
        return text

    @classmethod
    def chunk_document_text(cls, doc_name: str, raw_text: str, category: str = "Regulasi") -> List[LegalChunk]:
        chunks: List[LegalChunk] = []
        cleaned_text = cls.clean_text(raw_text)
        
        # Cek apakah dokumen adalah format hukum resmi (memiliki BAB / Pasal)
        has_legal_structure = bool(re.search(r"(?:^|\n)\s*(?:#+\s*)?(?:BAB\s+[IVXLCDM]+|Pasal\s+\d+)", cleaned_text, flags=re.IGNORECASE))
        
        if has_legal_structure:
            # 1. Dokumen Berstruktur Hukum (UU, PP, Permen)
            bab_pattern = r"(?:\n|^)\s*(?:#+\s*)?(BAB\s+[IVXLCDM]+(?:\s+[^\n]+)?)"
            bab_sections = re.split(bab_pattern, cleaned_text, flags=re.IGNORECASE)
            current_bab = "KETENTUAN UMUM"
            
            i = 0
            while i < len(bab_sections):
                part = bab_sections[i].strip()
                if not part:
                    i += 1
                    continue
                    
                if re.match(r"^BAB\s+[IVXLCDM]+", part, flags=re.IGNORECASE):
                    current_bab = re.sub(r"^#+\s*", "", part).strip()
                    content_text = bab_sections[i+1] if i+1 < len(bab_sections) else ""
                    i += 2
                else:
                    content_text = part
                    i += 1

                pasal_pattern = r"(?:\n|^)\s*(?:#+\s*|\*\*\s*)?(Pasal\s+\d+|LAMPIRAN[^\n]*)"
                pasal_items = re.split(pasal_pattern, content_text, flags=re.IGNORECASE)
                
                p_idx = 0
                while p_idx < len(pasal_items):
                    p_part = pasal_items[p_idx].strip()
                    if not p_part:
                        p_idx += 1
                        continue
                        
                    clean_p_part = re.sub(r"^#+\s*|\*+", "", p_part).strip()
                    if re.match(r"^(Pasal\s+\d+|LAMPIRAN)", clean_p_part, flags=re.IGNORECASE):
                        pasal_name = clean_p_part
                        pasal_body = pasal_items[p_idx+1].strip() if p_idx+1 < len(pasal_items) else ""
                        pasal_body = re.sub(r"^\*+\s*", "", pasal_body).strip()
                        p_idx += 2
                    else:
                        pasal_name = "Umum"
                        pasal_body = p_part
                        p_idx += 1

                    if not pasal_body:
                        continue

                    cls._add_subchunks(chunks, doc_name, category, current_bab, pasal_name, pasal_body)
        else:
            # 2. Dokumen Pengetahuan & Glosarium Markdown (berdasarkan Heading ## dan ###)
            sections = re.split(r"(?:\n|^)\s*(##+\s+[^\n]+)", cleaned_text)
            current_section = doc_name
            
            s_idx = 0
            while s_idx < len(sections):
                s_part = sections[s_idx].strip()
                if not s_part:
                    s_idx += 1
                    continue
                
                if re.match(r"^##+\s+", s_part):
                    current_section = re.sub(r"^##+\s*", "", s_part).strip()
                    s_body = sections[s_idx+1].strip() if s_idx+1 < len(sections) else ""
                    s_idx += 2
                else:
                    s_body = s_part
                    s_idx += 1
                
                if not s_body:
                    continue
                
                # Split per sub-heading atau pertanyaan / paragraf
                sub_items = re.split(r"(?:\n|^)\s*(\*\*[^\n]+\*\*|\#\#\#\s+[^\n]+)", s_body)
                if len(sub_items) > 1:
                    sub_idx = 0
                    current_sub_title = current_section
                    while sub_idx < len(sub_items):
                        sub_p = sub_items[sub_idx].strip()
                        if not sub_p:
                            sub_idx += 1
                            continue
                        if re.match(r"^(\*\*|\#\#\#)", sub_p):
                            current_sub_title = re.sub(r"^(\*\*|\#\#\#\s*)|(\*\*)$", "", sub_p).strip()
                            sub_text = sub_items[sub_idx+1].strip() if sub_idx+1 < len(sub_items) else ""
                            sub_idx += 2
                        else:
                            sub_text = sub_p
                            sub_idx += 1
                        
                        if sub_text:
                            cls._add_subchunks(chunks, doc_name, category, current_section, current_sub_title, sub_text)
                else:
                    cls._add_subchunks(chunks, doc_name, category, doc_name, current_section, s_body)

        return chunks

    @classmethod
    def _add_subchunks(cls, chunks: List[LegalChunk], doc_name: str, category: str, bab: str, pasal: str, body: str):
        # Abaikan potongan teks sampah/OCR yang tidak memiliki kata bermakna cukup
        meaningful = re.findall(r"\b[a-zA-Z0-9]{3,}\b", body)
        if len(meaningful) < 6:
            return

        tokens = cls.estimate_tokens(body)
        if tokens <= cls.MAX_TOKENS_PER_CHUNK:
            chunks.append(LegalChunk(
                doc_name=doc_name,
                category=category,
                bab=bab,
                pasal=pasal,
                ayat="Lengkap",
                content=f"[{doc_name}] {bab} - {pasal}: {body}",
                token_count=tokens
            ))
        else:
            # Pecah per poin atau ayat jika terlalu panjang
            items = re.split(r"(\n\s*(?:[0-9]+\.|\-|\*|\([0-9]+\))\s+)", body)
            if len(items) > 1:
                curr = ""
                for part in items:
                    if cls.estimate_tokens(curr + part) > cls.MAX_TOKENS_PER_CHUNK:
                        if curr.strip():
                            chunks.append(LegalChunk(
                                doc_name=doc_name,
                                category=category,
                                bab=bab,
                                pasal=pasal,
                                ayat="Bagian",
                                content=f"[{doc_name}] {bab} - {pasal}: {curr.strip()}",
                                token_count=cls.estimate_tokens(curr)
                            ))
                        curr = part
                    else:
                        curr += part
                if curr.strip():
                    chunks.append(LegalChunk(
                        doc_name=doc_name,
                        category=category,
                        bab=bab,
                        pasal=pasal,
                        ayat="Bagian",
                        content=f"[{doc_name}] {bab} - {pasal}: {curr.strip()}",
                        token_count=cls.estimate_tokens(curr)
                    ))
            else:
                # Fallback per kalimat
                sentences = body.split(". ")
                curr = ""
                for sent in sentences:
                    if cls.estimate_tokens(curr + ". " + sent) > cls.MAX_TOKENS_PER_CHUNK:
                        chunks.append(LegalChunk(
                            doc_name=doc_name,
                            category=category,
                            bab=bab,
                            pasal=pasal,
                            ayat="Bagian",
                            content=f"[{doc_name}] {bab} - {pasal}: {curr.strip()}",
                            token_count=cls.estimate_tokens(curr)
                        ))
                        curr = sent
                    else:
                        curr += ". " + sent if curr else sent
                if curr.strip():
                    chunks.append(LegalChunk(
                        doc_name=doc_name,
                        category=category,
                        bab=bab,
                        pasal=pasal,
                        ayat="Bagian",
                        content=f"[{doc_name}] {bab} - {pasal}: {curr.strip()}",
                        token_count=cls.estimate_tokens(curr)
                    ))

