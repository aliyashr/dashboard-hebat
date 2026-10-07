import os
from typing import List
import numpy as np

class EmbeddingService:
    """
    Service pembuat vektor embedding untuk teks hukum & regulasi.
    Menggunakan model SentenceTransformers multilingual (384 dimensi)
    dengan performa tinggi dan latency rendah.
    """
    _model = None
    MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"
    DIMENSION = 384

    @classmethod
    def get_model(cls):
        if cls._model is None:
            print(f">>> Memuat model embedding: {cls.MODEL_NAME}...")
            from sentence_transformers import SentenceTransformer
            cls._model = SentenceTransformer(cls.MODEL_NAME)
            print(">>> Model embedding berhasil dimuat.")
        return cls._model

    @classmethod
    def embed_text(cls, text: str) -> List[float]:
        """Ubah satu teks/query menjadi vektor embedding float list."""
        model = cls.get_model()
        cleaned_text = text.replace("\n", " ").strip()
        vector = model.encode(cleaned_text, normalize_embeddings=True)
        return vector.tolist()

    @classmethod
    def embed_batch(cls, texts: List[str]) -> List[List[float]]:
        """Ubah batch teks menjadi daftar vektor embedding."""
        model = cls.get_model()
        cleaned_texts = [t.replace("\n", " ").strip() for t in texts]
        vectors = model.encode(cleaned_texts, batch_size=32, normalize_embeddings=True, show_progress_bar=True)
        return vectors.tolist()

