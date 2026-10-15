from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from config import settings
from database import DatabaseConnection
from api.routes import router as ai_router

from knowledge_base.embedder import EmbeddingService

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Inisialisasi pool koneksi database & preload model embedding
    print(">>> Memulai AI Orchestrator FastAPI Sidecar...")
    DatabaseConnection.initialize()
    try:
        EmbeddingService.embed_text("sistem monitoring tata kelola riset")
        print(">>> Model embedding siap digunakan di memori.")
    except Exception as e:
        print(f">>> Info model embedding: {e}")
    yield
    # Shutdown: Tutup pool koneksi database
    print(">>> Mematikan AI Orchestrator FastAPI Sidecar...")
    DatabaseConnection.close()

app = FastAPI(
    title="Dashboard Program Strategis Ditjen Risbang - AI Orchestrator Sidecar",
    description="Microservice FastAPI untuk orkestrasi AI, klasifikasi intent, dan pengumpulan konteks dinamis PostgreSQL",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Router
app.include_router(ai_router)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host=settings.HOST, port=settings.PORT, reload=True)

