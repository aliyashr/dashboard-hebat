import os
import sys
from pathlib import Path

# Set UTF-8 encoding untuk stdout di Windows
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

PARENT_DIR = Path(__file__).resolve().parent.parent
if str(PARENT_DIR) not in sys.path:
    sys.path.insert(0, str(PARENT_DIR))

from knowledge_base.vector_db import VectorDBManager
from knowledge_base.legal_chunker import LegalChunker
from knowledge_base.embedder import EmbeddingService

DOCS_DIR = Path(__file__).resolve().parent / "docs"

def run_ingestion():
    print("==================================================================")
    print("  INGESTION PIPELINE: PDF REGULASI -> MULTI-STEP CHUNKS -> PGVECTOR")
    print("==================================================================\n")

    # 1. Setup Database Schema di PostgreSQL
    print("1. Menyiapkan Skema Database Vektor di PostgreSQL...")
    VectorDBManager.setup_database_schema(embedding_dim=EmbeddingService.DIMENSION)
    VectorDBManager.clear_all()

    # 2. Parsing dan Chunking Semua Dokumen Regulasi
    print(f"\n2. Memindai Dokumen di Folder: {DOCS_DIR}...")
    doc_files = list(DOCS_DIR.glob("*.txt"))
    if not doc_files:
        print("Tidak ada file dokumen (.txt / .pdf) ditemukan di folder docs.")
        return

    all_chunks = []
    for file_path in doc_files:
        doc_name = file_path.stem.replace("_", " ")
        category = "Undang-Undang" if "UU" in file_path.stem else ("Peraturan Pemerintah" if "PP" in file_path.stem else "Peraturan Menteri")
        
        with open(file_path, "r", encoding="utf-8") as f:
            raw_text = f.read()

        chunks = LegalChunker.chunk_document_text(doc_name, raw_text, category)
        all_chunks.extend(chunks)
        print(f" -> [{category}] {doc_name}: {len(chunks)} chunks terbagi (Maks 300 token/chunk)")

    print(f"\nTotal Chunk Hukum yang Siap Diverifikasi: {len(all_chunks)} chunks.")

    # 3. Generate Embeddings Vektor
    print("\n3. Menghasilkan Vektor Embedding (Sentence-Transformers 384-dim)...")
    chunk_texts = [c.content for c in all_chunks]
    embeddings = EmbeddingService.embed_batch(chunk_texts)

    # 4. Simpan ke PostgreSQL
    print("\n4. Menyimpan Vektor dan Metadata Hukum ke Tabel PostgreSQL 'regulation_embeddings'...")
    for chunk, emb in zip(all_chunks, embeddings):
        VectorDBManager.insert_chunk(
            doc_name=chunk.doc_name,
            category=chunk.category,
            bab=chunk.bab,
            pasal=chunk.pasal,
            ayat=chunk.ayat,
            content=chunk.content,
            token_count=chunk.token_count,
            embedding=emb
        )

    total_stored = VectorDBManager.count_embeddings()
    print(f"\n[SUKSES] {total_stored} chunk regulasi berhasil disimpan ke Database PostgreSQL!")
    print("==================================================================")

if __name__ == "__main__":
    run_ingestion()

