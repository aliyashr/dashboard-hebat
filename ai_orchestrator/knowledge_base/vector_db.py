import psycopg2
from psycopg2.extras import RealDictCursor
from config import settings
from database import DatabaseConnection
from typing import List, Dict, Any, Optional

class VectorDBManager:
    """
    Manajer database vektor PostgreSQL untuk dokumen regulasi & hukum.
    Menggunakan pgvector jika ekstensi terpasang, atau fungsi kosinus vektor SQL di PostgreSQL.
    """

    @classmethod
    def setup_database_schema(cls, embedding_dim: int = 384):
        """Membuat tabel regulasi vektor dan fungsi cosine similarity di PostgreSQL."""
        with psycopg2.connect(settings.DATABASE_URL) as conn:
            with conn.cursor() as cur:
                # 1. Cek & coba aktifkan ekstensi vector jika tersedia
                has_pgvector = False
                try:
                    cur.execute("CREATE EXTENSION IF NOT EXISTS vector;")
                    has_pgvector = True
                    print(">>> pgvector extension is AVAILABLE and ACTIVE in PostgreSQL.")
                except Exception:
                    conn.rollback()
                    print(">>> pgvector extension not found. Using PostgreSQL Native Vector Cosine Similarity Function.")

                # 2. Buat fungsi cosine similarity SQL native di PostgreSQL jika belum ada
                cur.execute("""
                    CREATE OR REPLACE FUNCTION cosine_similarity(a float8[], b float8[])
                    RETURNS float8 AS $$
                    DECLARE
                        dot_product float8 := 0;
                        norm_a float8 := 0;
                        norm_b float8 := 0;
                        i int;
                        len int;
                    BEGIN
                        len := array_length(a, 1);
                        IF len IS NULL OR len != array_length(b, 1) THEN
                            RETURN 0;
                        END IF;
                        FOR i IN 1..len LOOP
                            dot_product := dot_product + (a[i] * b[i]);
                            norm_a := norm_a + (a[i] * a[i]);
                            norm_b := norm_b + (b[i] * b[i]);
                        END LOOP;
                        IF norm_a = 0 OR norm_b = 0 THEN
                            RETURN 0;
                        END IF;
                        RETURN dot_product / (sqrt(norm_a) * sqrt(norm_b));
                    END;
                    $$ LANGUAGE plpgsql IMMUTABLE;
                """)

                # 3. Buat tabel regulation_embeddings
                cur.execute("""
                    CREATE TABLE IF NOT EXISTS regulation_embeddings (
                        id SERIAL PRIMARY KEY,
                        doc_name TEXT NOT NULL,
                        category TEXT,
                        bab TEXT,
                        pasal TEXT NOT NULL,
                        ayat TEXT,
                        content TEXT NOT NULL,
                        token_count INT DEFAULT 0,
                        embedding float8[] NOT NULL,
                        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    );
                    -- Pastikan tipe kolom fleksibel jika tabel lama sudah ada
                    ALTER TABLE regulation_embeddings ALTER COLUMN doc_name TYPE TEXT;
                    ALTER TABLE regulation_embeddings ALTER COLUMN category TYPE TEXT;
                    ALTER TABLE regulation_embeddings ALTER COLUMN bab TYPE TEXT;
                    ALTER TABLE regulation_embeddings ALTER COLUMN pasal TYPE TEXT;
                    ALTER TABLE regulation_embeddings ALTER COLUMN ayat TYPE TEXT;
                """)

                # 4. Buat index metadata untuk pencarian cepat
                cur.execute("""
                    CREATE INDEX IF NOT EXISTS idx_reg_embeddings_doc ON regulation_embeddings (doc_name);
                """)
                conn.commit()
                print(">>> Tabel 'regulation_embeddings' siap digunakan di PostgreSQL.")

    @classmethod
    def insert_chunk(
        cls, 
        doc_name: str, 
        category: str, 
        bab: str, 
        pasal: str, 
        ayat: str, 
        content: str, 
        token_count: int, 
        embedding: List[float]
    ):
        """Menyimpan satu chunk regulasi ke PostgreSQL."""
        query = """
            INSERT INTO regulation_embeddings (doc_name, category, bab, pasal, ayat, content, token_count, embedding)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """
        with psycopg2.connect(settings.DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute(query, (doc_name, category, bab, pasal, ayat, content, token_count, embedding))
                conn.commit()

    @classmethod
    def insert_chunks_batch(cls, chunks_data: List[tuple]):
        """Menyimpan kumpulan chunk regulasi secara batch (cepat)."""
        from psycopg2.extras import execute_values
        query = """
            INSERT INTO regulation_embeddings (doc_name, category, bab, pasal, ayat, content, token_count, embedding)
            VALUES %s
        """
        with psycopg2.connect(settings.DATABASE_URL) as conn:
            with conn.cursor() as cur:
                execute_values(cur, query, chunks_data, page_size=500)
                conn.commit()

    @classmethod
    def search_similar_regulations(cls, query_embedding: List[float], top_k: int = 5) -> List[Dict[str, Any]]:
        """Melakukan semantic vector search di PostgreSQL menggunakan Cosine Similarity."""
        query = """
            SELECT 
                id,
                doc_name,
                category,
                bab,
                pasal,
                ayat,
                content,
                token_count,
                cosine_similarity(embedding, %s::float8[]) as similarity_score
            FROM regulation_embeddings
            ORDER BY similarity_score DESC
            LIMIT %s;
        """
        with psycopg2.connect(settings.DATABASE_URL) as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(query, (query_embedding, top_k))
                records = cur.fetchall()
                return [dict(r) for r in records]

    @classmethod
    def count_embeddings(cls) -> int:
        """Menghitung total chunk regulasi yang tersimpan."""
        with psycopg2.connect(settings.DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) FROM regulation_embeddings;")
                res = cur.fetchone()
                return res[0] if res else 0

    @classmethod
    def clear_all(cls):
        """Mengosongkan tabel untuk re-ingestion."""
        with psycopg2.connect(settings.DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute("TRUNCATE TABLE regulation_embeddings RESTART IDENTITY;")
                conn.commit()

