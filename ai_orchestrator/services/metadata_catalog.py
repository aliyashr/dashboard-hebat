import time
import re
from typing import Dict, Any, List, Optional
from database import execute_readonly_query

class DynamicMetadataCatalog:
    """
    Katalog Metadata Dinamis (Database-Driven):
    Menyediakan data master terkini (direktorat, program strategis, proposal riset)
    langsung dari PostgreSQL dengan in-memory cache ber-TTL agar performa tinggi dan
    bebas dari nilai hardcoded.
    """
    _cache: Dict[str, Any] = {}
    _last_fetched: float = 0.0
    _CACHE_TTL: float = 45.0  # cache 45 detik agar selalu sinkron dengan data baru

    @classmethod
    def refresh_catalog(cls) -> Dict[str, Any]:
        """Ambil data master langsung dari database PostgreSQL."""
        try:
            # 1. Daftar seluruh Direktorat aktif di database
            dir_rows = execute_readonly_query(
                'SELECT DISTINCT UPPER(direktorat) AS dir FROM programs WHERE "archivedAt" IS NULL AND direktorat IS NOT NULL'
            )
            directorates = [r["dir"] for r in dir_rows if r.get("dir")]

            # 2. Daftar seluruh Program Strategis aktif di database
            prog_rows = execute_readonly_query("""
                SELECT 
                    id, 
                    name, 
                    UPPER(direktorat) AS direktorat, 
                    pagu::float AS pagu, 
                    fase, 
                    "tahunAnggaran",
                    deskripsi
                FROM programs 
                WHERE "archivedAt" IS NULL 
                ORDER BY name ASC
            """)

            # 3. Daftar seluruh Fase aktif di database
            fase_rows = execute_readonly_query(
                'SELECT DISTINCT fase FROM programs WHERE "archivedAt" IS NULL AND fase IS NOT NULL'
            )
            fases = [r["fase"] for r in fase_rows if r.get("fase")]

            # 4. Daftar seluruh Sumber Dana aktif di database
            sd_rows = execute_readonly_query(
                'SELECT DISTINCT "sumberDana" FROM programs WHERE "archivedAt" IS NULL AND "sumberDana" IS NOT NULL'
            )
            sumber_danas = [r["sumberDana"] for r in sd_rows if r.get("sumberDana")]

            cls._cache = {
                "directorates": directorates,
                "programs": prog_rows,
                "fases": fases,
                "sumber_danas": sumber_danas,
            }
            cls._last_fetched = time.time()
        except Exception as e:
            print(f">>> DynamicMetadataCatalog warning: {e}")
            if not cls._cache:
                cls._cache = {"directorates": [], "programs": []}
        return cls._cache

    @classmethod
    def get_catalog(cls) -> Dict[str, Any]:
        now = time.time()
        if now - cls._last_fetched > cls._CACHE_TTL or not cls._cache:
            return cls.refresh_catalog()
        return cls._cache

    # Parameter `direktorat` = scope akun operator. Bila diisi, hanya data direktorat tersebut
    # yang dipakai agar nama program/proposal direktorat lain tidak bocor ke planner & jawaban.

    @classmethod
    def get_directorates(cls, direktorat: Optional[str] = None) -> List[str]:
        directorates = cls.get_catalog().get("directorates", [])
        if direktorat:
            return [d for d in directorates if d == direktorat.upper()]
        return directorates

    @classmethod
    def get_programs(cls, direktorat: Optional[str] = None) -> List[Dict[str, Any]]:
        programs = cls.get_catalog().get("programs", [])
        if direktorat:
            return [p for p in programs if p.get("direktorat") == direktorat.upper()]
        return programs

    @classmethod
    def match_fase(cls, query: str) -> Optional[str]:
        """Mencocokkan fase program secara dinamis berdasarkan data fase di database."""
        q_lower = query.lower()
        fases = cls.get_catalog().get("fases", [])
        for f in fases:
            if f.lower() in q_lower:
                return f
        return None

    @classmethod
    def match_directorate(cls, query: str) -> Optional[str]:
        """Mencocokkan nama atau singkatan direktorat yang ada di database."""
        q_lower = query.lower()
        directorates = cls.get_directorates()

        for d in directorates:
            # Cocokkan singkatan persis (misal 'dppm', 'dbtpp', 'dhk')
            if re.search(r"\b" + re.escape(d.lower()) + r"\b", q_lower):
                return d

        # Sinonim / padanan kata umum kementerian yang dipetakan ke direktorat aktif
        semantic_synonyms = {
            "DPPM": ["penelitian dan pengabdian", "pengabdian masyarakat", "riset dan pengabdian", "pengabdian"],
            "DBTPP": ["sumber daya", "talenta", "peneliti unggulan", "peneliti pemula", "bina talenta"],
            "DHK": ["komersialisasi", "hilirisasi", "hilirisasi riset", "industri riset"]
        }
        for d in directorates:
            for syn in semantic_synonyms.get(d, []):
                if syn in q_lower:
                    return d

        return None

    @classmethod
    def match_program(cls, query: str, direktorat: Optional[str] = None) -> Optional[Dict[str, Any]]:
        """
        Mencocokkan program secara fleksibel berdasarkan nama program di database.
        Mendukung kecocokan nama penuh atau kata kunci unik di judul program.
        """
        q_lower = query.lower().strip()
        programs = cls.get_programs(direktorat)

        # 1. Coba kecocokan nama program penuh
        for p in programs:
            p_name = p.get("name", "").lower()
            if p_name and p_name in q_lower:
                return p

        dir_tokens = {d.lower() for d in cls.get_directorates()}
        base_stop_words = {
            "dan", "di", "ke", "dari", "untuk", "pada", "yang", "dalam", "dummy", "data",
            "program", "riset", "inovasi", "nasional", "peneliti", "penelitian", "proposal",
            "kegiatan", "pelaksanaan", "pengembangan", "tentang", "status", "laporan", "dana", "pagu"
        }
        stop_words = base_stop_words | dir_tokens
        best_match = None
        highest_score = 0

        for p in programs:
            p_name = p.get("name", "").lower()
            tokens = [t for t in re.findall(r"[a-zA-Z0-9]+", p_name) if t not in stop_words and len(t) > 2]
            if not tokens:
                continue

            matches = sum(1 for t in tokens if re.search(r"\b" + re.escape(t) + r"\b", q_lower))
            if matches > highest_score and matches >= 1:
                # Bila token pendek seperti 'mbg', pastikan cocok persis
                highest_score = matches
                best_match = p

        if highest_score >= 1:
            return best_match

        return None

    @classmethod
    def find_matching_proposal_keyword(cls, query: str, direktorat: Optional[str] = None) -> Optional[str]:
        """
        Pencarian dinamis ke tabel proposals:
        Jika query pengguna mengandung nama peneliti atau topik riset spesifik yang tersimpan di DB,
        kembalikan kata kunci tersebut.
        """
        q_lower = query.lower().strip()
        # Ambil kata-kata dari query (minimal 3 huruf, bukan stop words)
        # Gabungkan kata tanya/umum dengan seluruh kode direktorat aktif dari database
        dir_tokens = {d.lower() for d in cls.get_directorates()}
        base_ignore_words = {
            "apa", "siapa", "bagaimana", "mengapa", "kenapa", "tolong", "berapa", "kapan", "dimana",
            "daftar", "semua", "program", "riset", "proposal", "penelitian", "tentang", "status",
            "jadwal", "tahap", "anggaran", "dana", "pagu", "realisasi", "kendala", "terlambat",
            "overdue", "halo", "selamat", "asri", "ada", "untuk", "dari", "pada", "yang", "dan",
            "di", "ke", "oleh", "ini", "itu", "atau", "adalah", "sebagai", "dengan", "akan",
            "telah", "sedang", "bisa", "dapat", "harus", "sudah", "belum", "tidak", "bukan",
            "hanya", "juga", "saja", "apakah", "perkembangan", "progres", "laporan", "evaluasi",
            "direktorat", "dummy", "data", "nasional", "indonesia"
        }
        ignore_words = base_ignore_words | dir_tokens
        words = [w for w in re.findall(r"[a-zA-Z0-9]+", q_lower) if len(w) >= 3 and w not in ignore_words]
        if not words:
            return None

        # Coba frasa gabungan 2 kata terlebih dahulu (misal: "minyak ikan", "padi gogo", "maya sinaga")
        candidates = []
        for i in range(len(words) - 1):
            candidates.append(f"{words[i]} {words[i+1]}")
        candidates.extend(words)

        for candidate in candidates:
            if len(candidate) < 4:
                continue
            try:
                sql_check = """
                    SELECT prop.id, prop."judulRiset", prop."namaPeneliti"
                    FROM proposals prop
                    JOIN programs p ON prop."programId" = p.id
                    WHERE prop."archivedAt" IS NULL
                      AND p."archivedAt" IS NULL
                      AND (prop."judulRiset" ILIKE %s OR prop."namaPeneliti" ILIKE %s)
                """
                kw = f"%{candidate}%"
                params = [kw, kw]
                if direktorat:
                    sql_check += " AND UPPER(p.direktorat) = %s"
                    params.append(direktorat.upper())
                sql_check += " LIMIT 1"
                rows = execute_readonly_query(sql_check, tuple(params))
                if rows:
                    return candidate
            except Exception:
                pass

        return None
