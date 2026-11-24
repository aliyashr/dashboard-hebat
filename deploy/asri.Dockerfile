# =============================================================================
# Image layanan ASRI (Railway): Python FastAPI ai_orchestrator.
# Dibangun dari ROOT repo (konteks build = root), memakai file ini lewat
# deploy/railway.asri.json. Lihat docs/deploy-railway.md.
# =============================================================================
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app/ai_orchestrator

# requirements.txt belum mencantumkan `openai` dan `numpy` yang sudah di-import kode
# (services/llm_service.py, services/llm_planner.py, knowledge_base/embedder.py),
# jadi keduanya dipasang di sini tanpa mengubah folder ai_orchestrator (file beku).
COPY ai_orchestrator/requirements.txt ./requirements.txt
RUN pip install -r requirements.txt openai numpy

COPY ai_orchestrator/ ./

# Memori jangka panjang ASRI (opsional pasang volume di /data).
ENV AGENT_MEMORY_ROOT=/data/asri_memories
RUN mkdir -p /data/asri_memories

EXPOSE 8001

# Dengarkan di "::" agar terjangkau lewat private network Railway (IPv6 + IPv4).
CMD ["sh", "-c", "uvicorn main:app --host :: --port ${PORT:-8001}"]
