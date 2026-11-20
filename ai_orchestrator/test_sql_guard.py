"""
Uji pengaman Text-to-SQL ASRI berbatas akses (services/scoped_sql.py), tanpa DB.
Uji ujung ke ujung terhadap DB nyata dan akun demo: `npm run test:asri` (tests/asri.scope.js).

Jalankan dari folder ai_orchestrator:
    python -m unittest test_sql_guard -v
"""
import unittest
from unittest import mock

import services.scoped_sql as ss
from schemas import AccessScope

PUBLIC_TABLES = [
    "programs", "proposals", "program_stage_schedules", "stage_masters", "perguruan_tinggis", "pencairans",
    "users", "chat_sessions", "chat_messages", "regulation_embeddings", "_prisma_migrations",
    "org_units", "unit_memberships", "user_permissions", "work_tasks", "work_task_supporters", "milestones",
    "work_link_groups", "work_links", "activity_logs", "app_settings",
    "tabel_baru_di_masa_depan",
]
ALWAYS_BLOCKED = ["chat_sessions", "chat_messages", "user_permissions", "app_settings", "regulation_embeddings", "_prisma_migrations"]
SCOPED = ["work_tasks", "work_task_supporters", "milestones", "org_units", "unit_memberships", "work_links",
          "work_link_groups", "users", "activity_logs"]

SCOPE = AccessScope(user_id="u1", user_name="Uji", visible_unit_ids=["t1"], member_unit_ids=["t1"], workspace_direktorats=["dppm"])


class SqlGuardTest(unittest.TestCase):
    def setUp(self):
        ss._PUBLIC_TABLES_CACHE.update({"tables": None, "at": 0.0})
        self.calls = []

        def fake_execute(query, params=None, timeout_ms=None):
            if "information_schema.tables" in str(query):
                return [{"table_name": t} for t in PUBLIC_TABLES]
            self.calls.append((query, params, timeout_ms))
            return [{"ok": 1}]

        patcher = mock.patch.object(ss, "execute_readonly_query", side_effect=fake_execute)
        self.execute = patcher.start()
        self.addCleanup(patcher.stop)

    def run_sql(self, sql_text, scope=SCOPE):
        rows, _ = ss.run_scoped_sql(sql_text, scope)
        return rows

    def test_tabel_program_bisa_dibaca(self):
        self.assertEqual(self.run_sql("SELECT p.direktorat, COUNT(*) FROM programs p GROUP BY p.direktorat"), [{"ok": 1}])
        self.assertEqual(
            self.run_sql('SELECT EXTRACT(YEAR FROM pen."tanggalCair") FROM pencairans pen JOIN proposals prop ON pen."proposalId" = prop.id'),
            [{"ok": 1}],
        )

    def test_tabel_ruang_kerja_dibaca_lewat_cte_berbatas(self):
        for table in SCOPED:
            with self.subTest(table=table):
                self.calls.clear()
                self.assertEqual(self.run_sql(f"SELECT * FROM {table}"), [{"ok": 1}])
                query, params, timeout = self.calls[-1]
                # Tabel didefinisikan ulang sebagai CTE dengan nama sama dan sumber public.<tabel> yang disaring.
                self.assertIn(f"{table} AS (", query)
                self.assertTrue(query.startswith("WITH "))
                self.assertIn("LIMIT", query)
                self.assertEqual(params["units"], ["t1"])
                self.assertEqual(params["dirs"], ["DPPM"])
                self.assertFalse(params["admin"])
                self.assertTrue(timeout)

    def test_tanpa_scope_fail_closed(self):
        params = ss.scope_params(None)
        self.assertFalse(params["admin"])
        self.assertEqual(params["units"], [])
        self.assertEqual(params["dirs"], [])

    def test_tabel_rahasia_selalu_diblokir(self):
        admin = AccessScope(user_id="a", is_admin=True)
        for table in ALWAYS_BLOCKED:
            for sql_text in (f"SELECT * FROM {table}", f'SELECT * FROM "{table}"', f"SELECT p.name FROM programs p JOIN {table} t ON t.id = p.id"):
                with self.subTest(sql=sql_text):
                    self.assertIsNone(self.run_sql(sql_text, admin))

    def test_rujukan_schema_langsung_diblokir(self):
        for sql_text in ("SELECT * FROM public.work_tasks", 'SELECT * FROM "public"."work_tasks"', "SELECT * FROM public . programs"):
            with self.subTest(sql=sql_text):
                self.assertIsNone(self.run_sql(sql_text))

    def test_perintah_dan_fungsi_berbahaya_diblokir(self):
        for sql_text in (
            "UPDATE work_tasks SET title = 'x'",
            "SELECT * INTO salinan FROM programs",
            "SELECT 1; DELETE FROM programs",
            "SELECT * FROM programs -- komentar",
            "SELECT * FROM programs /* komentar */",
            "SELECT query_to_xml('select * from users', true, true, '')",
            "SELECT * FROM pg_tables",
            "SELECT current_setting('x')",
            "SELECT ts_stat('select 1')",
            "WITH RECURSIVE r AS (SELECT 1) SELECT * FROM r",
            "SELECT \"passwordHash\" FROM users",
            "DROP TABLE programs",
        ):
            with self.subTest(sql=sql_text):
                self.assertIsNone(self.run_sql(sql_text))

    def test_tabel_baru_tidak_terdaftar_ikut_diblokir(self):
        self.assertIsNone(self.run_sql("SELECT * FROM tabel_baru_di_masa_depan"))

    def test_katalog_tidak_terbaca_berarti_diblokir(self):
        ss._PUBLIC_TABLES_CACHE.update({"tables": None, "at": 0.0})
        self.execute.side_effect = RuntimeError("db down")
        self.assertIsNone(self.run_sql("SELECT * FROM programs"))

    def test_persen_di_sql_llm_di_escape(self):
        self.run_sql("SELECT name FROM programs WHERE name ILIKE '%pangan%'")
        query = self.calls[-1][0]
        self.assertIn("'%%pangan%%'", query)

    def test_kolom_camelcase_dikutip(self):
        self.run_sql("SELECT t.dueDate, t.picUserId FROM work_tasks t")
        query = self.calls[-1][0]
        self.assertIn('t."dueDate"', query)
        self.assertIn('t."picUserId"', query)

    def test_schema_json_memuat_tabel_ruang_kerja_tanpa_tabel_rahasia(self):
        import json
        from pathlib import Path

        schema = json.loads((Path(__file__).parent / "knowledge_base" / "db_schema.json").read_text(encoding="utf-8"))
        names = set(schema["tables"].keys())
        self.assertTrue({"work_tasks", "milestones", "org_units", "pengguna_saya", "tim_saya"} <= names)
        self.assertFalse(names & set(ALWAYS_BLOCKED))
        self.assertEqual(set(schema["tables"]["users"]["columns"].keys()), {"id", "name"})


if __name__ == "__main__":
    unittest.main()
