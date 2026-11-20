"""
Text-to-SQL berbatas akses untuk ASRI.

SQL buatan LLM tidak pernah membaca tabel asli secara langsung. Sebelum dieksekusi, query dibungkus:

    WITH <tabel berbatas akses>  SELECT * FROM (<SQL buatan LLM>) AS asri_hasil LIMIT 200

Setiap tabel yang aksesnya dibatasi (ruang kerja, pengguna, log aktivitas) didefinisikan ulang sebagai CTE
dengan NAMA YANG SAMA, berisi hanya baris yang boleh dilihat pengguna sesuai buildAccessContext() di Node.
Karena PostgreSQL mencari nama CTE sebelum tabel, `FROM work_tasks` di SQL buatan LLM otomatis membaca versi
yang sudah disaring. Rujukan langsung ke tabel asli (`public.work_tasks`) ditolak oleh pengaman.

Aturan mengikuti aplikasi (docs/risbang-workspace/hak-akses.md):
- Program, proposal, jadwal tahap, pencairan: semua pengguna melihat semua (program diarsipkan disembunyikan).
- Tim, to-do, milestone tim, tautan: hanya unit/tim yang ruang kerjanya terlihat (visible_unit_ids).
- Milestone tahap program/proposal: direktorat yang ruang kerjanya terlihat (workspace_direktorats).
- Keanggotaan tim: hanya tim tempat pengguna menjadi anggota. Pengguna: hanya id dan nama.
- Log aktivitas: khusus admin.
- Kredensial, chat, izin lama, pengaturan aplikasi, katalog sistem: selalu diblokir.

Tanpa access_scope semua tabel berbatas kosong (fail closed).
"""
import re
import time
from typing import Any, Dict, List, Optional, Tuple

from database import execute_readonly_query
from schemas import AccessScope

MAX_ROWS = 200
STATEMENT_TIMEOUT_MS = 8000

# Definisi tabel berbatas akses. Urutan penting: CTE boleh merujuk CTE sebelumnya (milestones -> work_tasks).
# Parameter: admin (bool), units (text[]), member_units (text[]), dirs (text[]), me (text), me_name (text).
SCOPED_TABLES: List[Tuple[str, str]] = [
    ("programs", 'SELECT * FROM public.programs WHERE "archivedAt" IS NULL'),
    ("proposals", 'SELECT * FROM public.proposals WHERE "archivedAt" IS NULL'),
    ("org_units", 'SELECT * FROM public.org_units WHERE %(admin)s OR id = ANY(%(units)s::text[])'),
    ("unit_memberships", 'SELECT * FROM public.unit_memberships WHERE %(admin)s OR "unitId" = ANY(%(member_units)s::text[])'),
    ("milestones", """SELECT m.* FROM public.milestones m LEFT JOIN public.programs mp ON mp.id = m."programId"
        WHERE m."archivedAt" IS NULL AND (
          %(admin)s
          OR (m.kind = 'CUSTOM' AND m."unitId" = ANY(%(units)s::text[]))
          OR (m.kind <> 'CUSTOM' AND mp."archivedAt" IS NULL AND mp.direktorat::text = ANY(%(dirs)s::text[]))
        )"""),
    ("work_tasks", """SELECT t.* FROM public.work_tasks t
        WHERE t."archivedAt" IS NULL AND (
          %(admin)s OR t."unitId" = ANY(%(units)s::text[]) OR t."milestoneId" IN (SELECT id FROM milestones)
        )"""),
    ("work_task_supporters", 'SELECT s.* FROM public.work_task_supporters s WHERE s."taskId" IN (SELECT id FROM work_tasks)'),
    ("work_link_groups", 'SELECT * FROM public.work_link_groups WHERE "archivedAt" IS NULL AND (%(admin)s OR "unitId" = ANY(%(units)s::text[]))'),
    ("work_links", 'SELECT * FROM public.work_links WHERE "archivedAt" IS NULL AND (%(admin)s OR "unitId" = ANY(%(units)s::text[]))'),
    ("users", """SELECT u.id, u.name FROM public.users u
        WHERE %(admin)s OR u.id = %(me)s
          OR u.id IN (SELECT "userId" FROM public.unit_memberships WHERE "unitId" = ANY(%(units)s::text[]))
          OR u.id IN (SELECT "picUserId" FROM work_tasks)"""),
    ("activity_logs", 'SELECT * FROM public.activity_logs WHERE %(admin)s'),
    # Tabel bantu (tidak ada di DB): siapa yang bertanya dan tim-timnya.
    ("pengguna_saya", "SELECT %(me)s::text AS id, %(me_name)s::text AS name"),
    ("tim_saya", """SELECT ou.id AS unit_id, ou.name AS unit_name, um.role::text AS role
        FROM public.unit_memberships um JOIN public.org_units ou ON ou.id = um."unitId"
        WHERE um."userId" = %(me)s"""),
]
SCOPED_NAMES = {name for name, _ in SCOPED_TABLES}
# Tabel ruang kerja (dipakai untuk mengenali pertanyaan ruang kerja; programs/proposals bukan ruang kerja).
WORKSPACE_TABLES = SCOPED_NAMES - {"programs", "proposals"}

# Tabel program yang boleh dibaca semua pengguna tanpa penyaringan tambahan.
OPEN_TABLES = {
    "program_stage_schedules", "stage_masters", "perguruan_tinggis", "pencairans",
    "program_stage_histories", "proposal_stage_histories", "proposal_stage_schedules", "proposal_outputs",
    "proposal_tags", "research_tags", "program_documents", "stage_documents", "data_imports",
    "program_catalogs", "program_catalog_categories", "program_catalog_items",
}
ALLOWED_TABLES = OPEN_TABLES | SCOPED_NAMES

# Pola yang selalu ditolak: tabel rahasia, katalog sistem, fungsi yang bisa membaca data di luar query,
# rujukan schema langsung (melewati CTE berbatas), komentar (penyamaran), dan perintah selain SELECT.
FORBIDDEN_PATTERNS = [
    r"\bchat_sessions\b", r"\bchat_messages\b", r"\buser_permissions\b", r"\bapp_settings\b",
    r"\bregulation_embeddings\b", r"\b_prisma_migrations\b", r"passwordhash",
    r"\bpg_\w+", r"\binformation_schema\b",
    r'\bpublic\s*\.', r'"public"\s*\.',
    r"\bdblink\w*", r"\w*_to_xml\w*", r"\bquery_to_\w+", r"\blo_\w+", r"\bcurrent_setting\b", r"\bset_config\b",
    r"\bts_stat\b", r"\bts_rewrite\b",  # fungsi yang menjalankan teks query di dalamnya
    r"--", r"/\*",
    r"\bwith\s+recursive\b",
]
FORBIDDEN_KEYWORDS = [
    "INSERT", "UPDATE", "DELETE", "DROP", "ALTER", "TRUNCATE", "CREATE", "GRANT", "REVOKE", "COPY",
    "EXECUTE", "EXEC", "CALL", "MERGE", "VACUUM", "LOCK", "LISTEN", "NOTIFY", "PREPARE", "DEALLOCATE",
    "COMMENT", "INTO", "SECURITY",
]

CAMEL_COLS = [
    "sumberDana", "tahunAnggaran", "currentStageId", "currentStageEnteredAt",
    "archivedAt", "archivedById", "createdAt", "updatedAt", "programId",
    "perguruanTinggiId", "judulRiset", "namaPeneliti", "danaDisetujui",
    "stageMasterId", "plannedStart", "plannedEnd", "actualStart", "actualEnd",
    "isPTNBH", "tanggalCair", "stageScheduleId", "importId", "categoryId", "proposalId", "updatedById",
    # Ruang kerja
    "unitId", "milestoneId", "subdivisionId", "picUserId", "dueDate", "followsStage", "completedAt",
    "createdById", "targetDate", "sortOrder", "proposalStageMasterId", "parentId", "direktoratCode",
    "hasWorkspace", "isActive", "userId", "taskId", "groupId", "isPinned", "actorId", "entityType", "entityId",
]

_PUBLIC_TABLES_CACHE: Dict[str, Any] = {"tables": None, "at": 0.0}
_PUBLIC_TABLES_TTL_SECONDS = 300


def _list_public_tables() -> List[str]:
    """Daftar tabel di schema public (di-cache 5 menit). Kueri internal, bukan SQL buatan LLM."""
    now = time.time()
    cached = _PUBLIC_TABLES_CACHE["tables"]
    if cached is not None and now - _PUBLIC_TABLES_CACHE["at"] < _PUBLIC_TABLES_TTL_SECONDS:
        return cached
    rows = execute_readonly_query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'")
    tables = [r["table_name"] for r in rows]
    _PUBLIC_TABLES_CACHE.update({"tables": tables, "at": now})
    return tables


def _unlisted_table_referenced(sql_text: str) -> Optional[str]:
    """Nama tabel publik di luar allowlist yang disebut di SQL, atau None. Katalog tak terbaca = diblokir."""
    try:
        tables = _list_public_tables()
    except Exception as e:  # pragma: no cover - jalur gagal koneksi
        print(f">>> Tidak dapat membaca daftar tabel untuk validasi Text-to-SQL: {e}")
        return "<katalog-tidak-terbaca>"
    for table in tables:
        if table in ALLOWED_TABLES:
            continue
        if re.search(r'(?<![\w])"?' + re.escape(table) + r'"?(?![\w])', sql_text, re.IGNORECASE):
            return table
    return None


def clean_sql(sql_query: Any) -> Optional[str]:
    """Rapikan SQL buatan LLM lalu validasi. Kembalikan SQL bersih atau None (ditolak)."""
    if not sql_query or not isinstance(sql_query, str):
        return None
    cleaned = sql_query.strip()
    cleaned = re.sub(r"^```(?:sql)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned).strip().rstrip(";").strip()

    if ";" in cleaned:
        print(">>> Query berisi lebih dari satu pernyataan, diabaikan.")
        return None
    if not re.match(r"^(SELECT|WITH)\b", cleaned, re.IGNORECASE):
        print(f">>> Query bukan SELECT, diabaikan: {cleaned[:40]}")
        return None
    for bad in FORBIDDEN_KEYWORDS:
        if re.search(r"\b" + bad + r"\b", cleaned, re.IGNORECASE):
            print(f">>> Query mengandung kata terlarang {bad}, diabaikan.")
            return None
    for pattern in FORBIDDEN_PATTERNS:
        if re.search(pattern, cleaned, re.IGNORECASE):
            print(f">>> Query mengakses pola terlarang ({pattern}), diabaikan.")
            return None
    unlisted = _unlisted_table_referenced(cleaned)
    if unlisted:
        print(f">>> Query mengakses tabel di luar allowlist ({unlisted}), diabaikan.")
        return None

    # Kolom camelCase Prisma wajib dikutip di PostgreSQL.
    for col in CAMEL_COLS:
        cleaned = re.sub(r'(?<!")\b' + col + r'\b(?!")', f'"{col}"', cleaned)
    # Nomor urut tahap ditulis sebagai currentStageId = X: arahkan ke sm."order".
    if "stage_masters" in cleaned.lower():
        cleaned = re.sub(r'\b(?:p\.)?"currentStageId"\s*=\s*(\d{1,2})\b', r'sm."order" = \1', cleaned)
    return cleaned


def scope_params(scope: Optional[AccessScope]) -> Dict[str, Any]:
    """Parameter CTE berbatas. Tanpa scope: bukan admin dan tanpa unit (semua data ruang kerja kosong)."""
    if scope is None:
        return {"admin": False, "units": [], "member_units": [], "dirs": [], "me": "__tanpa_pengguna__", "me_name": ""}
    return {
        "admin": bool(scope.is_admin),
        "units": list(scope.visible_unit_ids),
        "member_units": list(scope.member_unit_ids),
        "dirs": [d.upper() for d in scope.workspace_direktorats],
        "me": scope.user_id,
        "me_name": scope.user_name or "",
    }


def wrap_sql(cleaned_sql: str) -> str:
    """Bungkus SQL bersih dengan CTE berbatas akses dan batas baris."""
    ctes = ",\n".join(f"{name} AS ({body})" for name, body in SCOPED_TABLES)
    # `%` di SQL buatan LLM (mis. ILIKE '%x%') harus di-escape karena query memakai parameter psycopg2.
    inner = cleaned_sql.replace("%", "%%")
    return f"WITH {ctes}\nSELECT * FROM (\n{inner}\n) AS asri_hasil LIMIT {MAX_ROWS}"


def run_scoped_sql(sql_query: Any, scope: Optional[AccessScope]) -> Tuple[Optional[List[Dict[str, Any]]], Optional[str]]:
    """Validasi, bungkus, dan eksekusi. Kembalikan (baris, sql_bersih) atau (None, None) bila ditolak/gagal."""
    cleaned = clean_sql(sql_query)
    if cleaned is None:
        return None, None
    try:
        rows = execute_readonly_query(wrap_sql(cleaned), scope_params(scope), timeout_ms=STATEMENT_TIMEOUT_MS)
        print(f">>> Text-to-SQL berbatas akses berhasil ({len(rows)} baris)")
        return rows, cleaned
    except Exception as e:
        print(f">>> Gagal mengeksekusi Text-to-SQL ({cleaned[:200]}): {e}")
        return None, None
