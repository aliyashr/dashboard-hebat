"""
Memory Service: Integrasi Runtime Long-Term Memory (agent-memory by tigerless-labs).

Menyediakan:
1. Isolasi fisik multi-tenancy per user_id melalui AGENT_MEMORY_STORE.
2. Auto-inisialisasi store ('mem init' + chat schema) untuk pengguna baru.
3. The Read Path: 'recall_user_memory' untuk mengambil memori jangka panjang relevan.
4. The Write Path: 'record_user_interaction' untuk menyimpan interaksi chat non-blocking.
5. History Retrieval: 'get_user_chat_history' untuk menyuplai riwayat UI terurut.
6. Offline Consolidation: 'setup_user_sleep_config' untuk integrasi Colab / Gemma pada nightly 'mem sleep'.
"""

import os
import re
import json
import sqlite3
import logging
import threading
import subprocess
from pathlib import Path
from typing import Dict, Any, List, Optional, Union
from config import settings

logger = logging.getLogger("ASRI.MemoryService")
if not logger.handlers:
    logging.basicConfig(level=logging.INFO)

# Root direktori penyimpanan memori seluruh pengguna
BASE_MEMORY_DIR = Path(getattr(settings, "MEMORY_BASE_DIR", Path(__file__).resolve().parent.parent / "asri_memories")).resolve()
BASE_MEMORY_DIR.mkdir(parents=True, exist_ok=True)

# Lock untuk thread-safe inisialisasi user baru
_store_init_locks: Dict[str, threading.Lock] = {}
_global_meta_lock = threading.Lock()

# Template Schema untuk tipe 'chat' agar 'mem record --type chat' valid
CHAT_SCHEMA_TOML = """type = "chat"
description = \"\"\"Interaksi percakapan riwayat antara pengguna dan asisten ASRI.\"\"\"
key = ["subject"]
mode = "add_only"
"""


class MemoryService:
    @staticmethod
    def sanitize_user_id(user_id: Union[str, int]) -> str:
        """Membersihkan user_id agar aman dari directory traversal."""
        raw = str(user_id).strip()
        cleaned = re.sub(r"[^a-zA-Z0-9_\-]", "_", raw)
        return cleaned or "default_user"

    @classmethod
    def get_user_store_path(cls, user_id: Union[str, int]) -> Path:
        """
        Mengembalikan path absolut terisolasi fisik untuk user_id tertentu.
        Contoh: .../asri_memories/user_102
        """
        safe_id = cls.sanitize_user_id(user_id)
        user_dir = (BASE_MEMORY_DIR / f"user_{safe_id}").resolve()

        # Proteksi keamanan Directory Traversal
        if not str(user_dir).startswith(str(BASE_MEMORY_DIR)):
            raise ValueError(f"Akses direktori ilegal terdeteksi: {user_id}")

        return user_dir

    @classmethod
    def get_user_memory_env(cls, user_id: Union[str, int]) -> Dict[str, str]:
        """
        Menghasilkan environment variables dengan AGENT_MEMORY_STORE khusus user_id.
        Memastikan isolasi memori 100% strictly multi-tenant.
        """
        store_path = cls.get_user_store_path(user_id)
        env = os.environ.copy()
        env["AGENT_MEMORY_STORE"] = str(store_path)

        # Pastikan PATH mencakup folder eksekusi mem CLI jika terpasang di user local
        local_bin = str(Path.home() / ".local" / "bin")
        if local_bin not in env.get("PATH", ""):
            env["PATH"] = local_bin + os.pathsep + env.get("PATH", "")

        return env

    @classmethod
    def init_user_store(cls, user_id: Union[str, int]) -> Path:
        """
        Auto-Init: Jika pengguna baru pertama kali berinteraksi dan foldernya belum ada,
        jalankan 'mem init' untuk membentuk MEMORY.md dan struktur .index SQLite.
        Juga daftarkan schema 'chat' agar rekaman chat valid.
        """
        store_path = cls.get_user_store_path(user_id)
        memory_md = store_path / "MEMORY.md"

        # Cek apakah store sudah lengkap
        if store_path.exists() and memory_md.exists():
            return store_path

        safe_id = cls.sanitize_user_id(user_id)
        with _global_meta_lock:
            if safe_id not in _store_init_locks:
                _store_init_locks[safe_id] = threading.Lock()
            lock = _store_init_locks[safe_id]

        with lock:
            if store_path.exists() and memory_md.exists():
                return store_path

            store_path.mkdir(parents=True, exist_ok=True)
            env = cls.get_user_memory_env(user_id)

            logger.info(f"[agent-memory] Menginisialisasi memory store baru untuk user: {user_id} di {store_path}")
            try:
                # Jalankan 'mem init'
                res = subprocess.run(
                    ["mem", "init"],
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=20,
                    check=False
                )
                if res.returncode != 0:
                    logger.warning(f"[agent-memory] 'mem init' menghasilkan output non-zero ({res.returncode}): {res.stderr}")

                # Buat schemas/chat.toml agar tipe record 'chat' didukung penuh
                schemas_dir = store_path / "schemas"
                schemas_dir.mkdir(parents=True, exist_ok=True)
                chat_schema_path = schemas_dir / "chat.toml"
                if not chat_schema_path.exists():
                    chat_schema_path.write_text(CHAT_SCHEMA_TOML, encoding="utf-8")

                # Setup default sleep config ke endpoint Colab/vLLM jika belum diset
                colab_endpoint = getattr(settings, "VLLM_BASE_URL", "")
                cls.setup_user_sleep_config(user_id, colab_endpoint=colab_endpoint)

            except Exception as e:
                logger.error(f"[agent-memory] Gagal menginisialisasi memory store user {user_id}: {e}", exc_info=True)

        return store_path

    @classmethod
    def recall_user_memory(cls, user_query: str, user_id: Union[str, int] = "default_user") -> str:
        """
        The Read Path: Mengambil potongan memori jangka panjang yang relevan dengan pertanyaan user.
        Menjalankan: subprocess.run(["mem", "recall", user_query, "--limit", "3", "--json"], env=env_with_user_store)
        """
        if not user_query or not user_query.strip():
            return ""

        try:
            # Pastikan store user sudah terinisialisasi
            store_path = cls.init_user_store(user_id)
            env = cls.get_user_memory_env(user_id)

            # Eksekusi 'mem recall'
            cmd = ["mem", "recall", user_query.strip(), "--limit", "3", "--json"]
            proc = subprocess.run(
                cmd,
                env=env,
                capture_output=True,
                text=True,
                timeout=10,
                check=False
            )

            # Fallback jika urutan argumen global dibutuhkan
            if proc.returncode != 0:
                cmd_alt = ["mem", "--json", "recall", user_query.strip(), "--limit", "3"]
                proc = subprocess.run(
                    cmd_alt,
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=10,
                    check=False
                )

            if proc.returncode != 0 or not proc.stdout.strip():
                logger.debug(f"[agent-memory] Recall kosong/gagal untuk user {user_id}: {proc.stderr}")
                return ""

            try:
                result_json = json.loads(proc.stdout)
            except json.JSONDecodeError:
                logger.warning(f"[agent-memory] Gagal parse JSON recall: {proc.stdout[:200]}")
                return ""

            hits = result_json.get("hits", [])
            if not hits:
                return ""

            memory_lines = ["### RELEVANSI MEMORI JANGKA PANJANG PENGGUNA (LONG-TERM MEMORY):"]
            for idx, hit in enumerate(hits[:3], start=1):
                abstract = hit.get("abstract", "").strip()
                name = hit.get("name", "memory")
                rel_path = hit.get("path", "")

                # Coba baca cuplikan detail isi file jika ada
                body_content = ""
                if rel_path:
                    try:
                        file_path = Path(rel_path)
                        if not file_path.is_absolute():
                            file_path = store_path / file_path
                        if file_path.exists() and str(file_path.resolve()).startswith(str(store_path)):
                            raw_text = file_path.read_text(encoding="utf-8")
                            # Pisahkan frontmatter
                            parts = raw_text.split("---", 2)
                            body_content = parts[-1].strip() if len(parts) >= 3 else raw_text.strip()
                    except Exception:
                        pass

                snippet = body_content if body_content else abstract
                if len(snippet) > 400:
                    snippet = snippet[:400] + "..."

                memory_lines.append(f"{idx}. **[{name}]** ({abstract})\n   Catatan: {snippet}")

            return "\n".join(memory_lines)

        except subprocess.TimeoutExpired:
            logger.warning(f"[agent-memory] Timeout saat mengeksekusi recall untuk user {user_id}")
            return ""
        except Exception as e:
            logger.error(f"[agent-memory] Error pada recall_user_memory: {e}", exc_info=True)
            return ""

    @classmethod
    def record_user_interaction(
        cls, 
        user_query: str, 
        ai_response: str, 
        user_id: Union[str, int] = "default_user"
    ) -> bool:
        """
        The Write Path: Menyimpan interaksi percakapan ke dalam memory store user.
        Menjalankan: subprocess.run([
            "mem", "record", "--type", "chat", 
            "--abstract", "Chat Interaction", 
            "--body", f"User: {q}\\nASRI: {a}"
        ], env=env_with_user_store)
        """
        if not user_query or not user_query.strip():
            return False

        try:
            store_path = cls.init_user_store(user_id)
            env = cls.get_user_memory_env(user_id)

            clean_q = user_query.strip()
            clean_a = (ai_response or "").strip()
            body_text = f"User: {clean_q}\nASRI: {clean_a}"

            # Buat ringkasan abstrak pendek untuk metadata
            abstract_text = f"Chat: {clean_q[:50]}" if clean_q else "Chat Interaction"

            cmd = [
                "mem", "record",
                "--type", "chat",
                "--abstract", abstract_text,
                "--body", body_text,
            ]

            proc = subprocess.run(
                cmd,
                env=env,
                capture_output=True,
                text=True,
                timeout=20,
                check=False
            )

            if proc.returncode == 0:
                logger.info(f"[agent-memory] Berhasil menyimpan interaksi chat untuk user: {user_id}")
                return True
            else:
                logger.warning(f"[agent-memory] Gagal record memori user {user_id} (code {proc.returncode}): {proc.stderr}")
                return False

        except subprocess.TimeoutExpired:
            logger.warning(f"[agent-memory] Timeout saat record_user_interaction untuk user {user_id}")
            return False
        except Exception as e:
            logger.error(f"[agent-memory] Exception saat record_user_interaction: {e}", exc_info=True)
            return False

    @classmethod
    def get_user_chat_history(cls, user_id: Union[str, int], limit: int = 50) -> List[Dict[str, str]]:
        """
        Mengambil riwayat percakapan lengkap dari AGENT_MEMORY_STORE spesifik milik user_id.
        Mengembalikan array: [{"role": "user", "content": "..."}, {"role": "assistant", "content": "..."}]
        terurut kronologis berdasarkan timestamp.
        """
        try:
            store_path = cls.get_user_store_path(user_id)
            if not store_path.exists():
                return []

            collected_interactions: List[Dict[str, Any]] = []

            # 1. Coba baca via indeks SQLite lokal (.index/index.db) jika tersedia
            index_db = store_path / ".index" / "index.db"
            db_used = False
            if index_db.exists():
                try:
                    conn = sqlite3.connect(str(index_db))
                    cur = conn.cursor()
                    cur.execute(
                        """
                        SELECT name, path, abstract, created, updated 
                        FROM records 
                        WHERE type = 'chat' OR path LIKE '%chat%'
                        ORDER BY created ASC, updated ASC
                        """
                    )
                    rows = cur.fetchall()
                    conn.close()

                    for r in rows:
                        file_rel_path = r[1]
                        file_path = store_path / file_rel_path
                        if file_path.exists() and str(file_path.resolve()).startswith(str(store_path)):
                            created_ts = r[3] or r[4] or ""
                            collected_interactions.append({
                                "file_path": file_path,
                                "timestamp": created_ts
                            })
                    db_used = bool(collected_interactions)
                except Exception as e:
                    logger.debug(f"[agent-memory] Baca SQLite .index error ({e}), beralih ke pembacaan berkas langsung.")

            # 2. Fallback: Pemindaian direktori berkas markdown secara langsung
            if not db_used:
                candidate_dirs = [store_path / "chat", store_path / "decision" / "chat", store_path / "decision"]
                for cdir in candidate_dirs:
                    if not cdir.exists():
                        continue
                    for f in cdir.glob("*.md"):
                        try:
                            mtime = f.stat().st_mtime
                            collected_interactions.append({
                                "file_path": f,
                                "timestamp": mtime
                            })
                        except Exception:
                            pass

            # Urutkan berdasarkan waktu
            collected_interactions.sort(key=lambda x: str(x["timestamp"]))

            chat_turns: List[Dict[str, str]] = []

            # 3. Parse isi percakapan dari tiap file markdown
            for item in collected_interactions:
                fpath: Path = item["file_path"]
                try:
                    content = fpath.read_text(encoding="utf-8")
                    # Buang YAML frontmatter jika ada
                    if content.startswith("---"):
                        parts = content.split("---", 2)
                        body = parts[-1].strip() if len(parts) >= 3 else content
                    else:
                        body = content.strip()

                    # Ekstraksi turn "User:" dan "ASRI:" / "Assistant:"
                    user_text = ""
                    assistant_text = ""

                    user_match = re.search(r"(?:^|\n)User:\s*(.*?)(?=\n(?:ASRI|Assistant):|$)", body, re.DOTALL | re.IGNORECASE)
                    assistant_match = re.search(r"(?:^|\n)(?:ASRI|Assistant):\s*(.*?)$", body, re.DOTALL | re.IGNORECASE)

                    if user_match:
                        user_text = user_match.group(1).strip()
                    if assistant_match:
                        assistant_text = assistant_match.group(1).strip()

                    # Fallback jika pola regex tidak match tapi ada teks
                    if not user_text and not assistant_match:
                        user_text = body

                    if user_text:
                        chat_turns.append({"role": "user", "content": user_text})
                    if assistant_text:
                        chat_turns.append({"role": "assistant", "content": assistant_text})

                except Exception as e:
                    logger.warning(f"[agent-memory] Gagal parse file {fpath.name}: {e}")

            # Ambil sesuai limit terakhir
            if limit and len(chat_turns) > limit:
                chat_turns = chat_turns[-limit:]

            return chat_turns

        except Exception as e:
            logger.error(f"[agent-memory] Gagal mengambil chat history user {user_id}: {e}", exc_info=True)
            return []

    @classmethod
    def setup_user_sleep_config(
        cls, 
        user_id: Union[str, int], 
        colab_endpoint: Optional[str] = None
    ) -> Path:
        """
        Offline Consolidation (Sleep/Dream Setup):
        Mengonfigurasi section [executor.manage] di config.toml user agar mengarah ke endpoint Colab/vLLM.
        Hal ini memungkinkan 'mem sleep' dijalankan secara periodik via cron untuk mengonsolidasikan
        riwayat chat mentah menjadi catatan keputusan/fakta yang ringkas.
        """
        store_path = cls.get_user_store_path(user_id)
        config_path = store_path / "config.toml"

        endpoint = (colab_endpoint or getattr(settings, "VLLM_BASE_URL", "")).rstrip("/")
        model = getattr(settings, "LLM_MODEL", "google/gemma-4-12b-it")

        manage_block = f"""
[executor.manage]
reasoner = "endpoint"
endpoint = "{endpoint}"
model = "{model}"
timeout_seconds = 180.0
"""

        try:
            if not config_path.exists():
                # Jika config.toml belum ada, buat template dasar
                config_path.write_text(f"[executor]\nreasoner = \"endpoint\"\nendpoint = \"{endpoint}\"\nmodel = \"{model}\"\n" + manage_block, encoding="utf-8")
                logger.info(f"[agent-memory] Dibuat config.toml baru dengan executor.manage untuk user {user_id}")
            else:
                existing_text = config_path.read_text(encoding="utf-8")
                # Jika [executor.manage] sudah ada di file, ganti atau perbarui nilainya
                if "[executor.manage]" in existing_text:
                    # Ganti section [executor.manage]
                    pattern = r"\[executor\.manage\][\s\S]*?(?=\n\[|$)"
                    replacement = f"""[executor.manage]
reasoner = "endpoint"
endpoint = "{endpoint}"
model = "{model}"
timeout_seconds = 180.0"""
                    updated_text = re.sub(pattern, replacement, existing_text)
                    config_path.write_text(updated_text, encoding="utf-8")
                else:
                    # Append di akhir file
                    with config_path.open("a", encoding="utf-8") as f:
                        f.write("\n" + manage_block)

                logger.info(f"[agent-memory] Berhasil update executor.manage pada {config_path}")

        except Exception as e:
            logger.error(f"[agent-memory] Gagal setup sleep config untuk user {user_id}: {e}", exc_info=True)

        return config_path

    @classmethod
    def run_user_sleep(cls, user_id: Union[str, int]) -> Dict[str, Any]:
        """
        Menjalankan 'mem sleep' untuk satu pengguna.
        Bisa dipanggil oleh cron job malam hari.
        """
        try:
            cls.init_user_store(user_id)
            env = cls.get_user_memory_env(user_id)
            logger.info(f"[agent-memory] Memulai 'mem sleep' untuk user: {user_id}")

            proc = subprocess.run(
                ["mem", "sleep"],
                env=env,
                capture_output=True,
                text=True,
                timeout=300,
                check=False
            )

            success = proc.returncode == 0
            return {
                "success": success,
                "user_id": str(user_id),
                "returncode": proc.returncode,
                "stdout": proc.stdout,
                "stderr": proc.stderr
            }
        except Exception as e:
            logger.error(f"[agent-memory] Error pada run_user_sleep user {user_id}: {e}")
            return {"success": False, "user_id": str(user_id), "error": str(e)}

    @classmethod
    def clear_user_memory(cls, user_id: Union[str, int]) -> Dict[str, Any]:
        """
        Menghapus seluruh file rekaman chat, arsip, dan indeks SQLite lokal milik user tertentu,
        lalu mereset MEMORY.md menjadi kosong.
        """
        import shutil
        store_path = cls.get_user_store_path(user_id)
        if not store_path.exists():
            return {"success": True, "message": "Store tidak ditemukan / sudah kosong."}

        try:
            chat_dir = store_path / "chat"
            archive_dir = store_path / "archive"
            index_dir = store_path / ".index"
            state_dir = store_path / ".state"

            if chat_dir.exists():
                shutil.rmtree(chat_dir, ignore_errors=True)
            if archive_dir.exists():
                shutil.rmtree(archive_dir, ignore_errors=True)
            if index_dir.exists():
                shutil.rmtree(index_dir, ignore_errors=True)
            if state_dir.exists():
                shutil.rmtree(state_dir, ignore_errors=True)

            memory_md = store_path / "MEMORY.md"
            if memory_md.exists():
                memory_md.write_text("# Core Memory\n\n", encoding="utf-8")

            logger.info(f"[agent-memory] Berhasil membersihkan memori fisik user: {user_id}")
            return {"success": True, "message": f"Memori user {user_id} berhasil dibersihkan."}
        except Exception as e:
            logger.error(f"[agent-memory] Gagal membersihkan memori user {user_id}: {e}")
            return {"success": False, "error": str(e)}

