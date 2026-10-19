import os
from pathlib import Path
from dotenv import load_dotenv

# Cari file .env di folder root project jika ada
ROOT_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = ROOT_DIR / ".env"
if ENV_PATH.exists():
    load_dotenv(dotenv_path=ENV_PATH)
else:
    load_dotenv()

class Settings:
    # Database Configuration
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "postgresql://postgres:password123@localhost:5432/lpdp_db"
    )
    
    # AI Sidecar Server Configuration
    HOST: str = os.getenv("AI_SERVICE_HOST", "127.0.0.1")
    PORT: int = int(os.getenv("AI_SERVICE_PORT", "8001"))
    
    # Node.js Backend URL (untuk callback jika diperlukan)
    NODE_BACKEND_URL: str = os.getenv("NODE_BACKEND_URL", "http://localhost:5000")
    
    # LLM Configuration (Remote vLLM on Colab / Local fallback)
    VLLM_BASE_URL: str = os.getenv("VLLM_BASE_URL", os.getenv("OPENAI_BASE_URL", "http://127.0.0.1:8000/v1"))
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "EMPTY")
    LLM_MODEL: str = os.getenv("LLM_MODEL", "google/gemma-4-12b-it")
    STRICT_LLM_ONLY: bool = os.getenv("STRICT_LLM_ONLY", "false").lower() in ("true", "1", "yes")
    
    # Local Ollama Fallback Configuration
    OLLAMA_BASE_URL: str = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    OLLAMA_MODEL: str = os.getenv("OLLAMA_MODEL", "qwen3.5:4b")

    # Long-term Memory Runtime (agent-memory by tigerless-labs)
    MEMORY_BASE_DIR: str = os.getenv("AGENT_MEMORY_ROOT", str((ROOT_DIR / "asri_memories").resolve()))

    # Security / Allowed Origins
    CORS_ORIGINS: list[str] = [
        "http://localhost:5000",
        "http://localhost:5173",
        "http://127.0.0.1:5000",
        "http://127.0.0.1:5173",
    ]

settings = Settings()

