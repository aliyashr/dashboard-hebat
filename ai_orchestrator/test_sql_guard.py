"""
Uji pengaman Text-to-SQL ASRI (ARSITEKTUR.md 4.6, keputusan 14).
Tabel Risbang Workspace tidak boleh terbaca lewat SQL buatan LLM.

Jalankan dari folder ai_orchestrator:
    python -m unittest test_sql_guard -v
"""
import unittest
from unittest import mock

import services.context_gatherer as cg

PUBLIC_TABLES = [
    "programs", "proposals", "program_stage_schedules", "stage_masters", "perguruan_tinggis", "pencairans",
    "users", "chat_sessions", "chat_messages", "regulation_embeddings", "_prisma_migrations",
    "org_units", "unit_memberships", "user_permissions", "work_tasks", "work_task_supporters", "milestones",
    "work_link_groups", "work_links", "activity_logs", "app_settings",
    "tabel_baru_di_masa_depan",
]

NEW_TABLES = [
    "org_units", "unit_memberships", "user_permissions", "work_tasks", "work_task_supporters",
    "milestones", "work_link_groups", "work_links", "activity_logs", "app_settings",
]


def fake_execute(query, params=None):
    if "information_schema.tables" in query:
        return [{"table_name": t} for t in PUBLIC_TABLES]
    return [{"ok": 1}]


class SqlGuardTest(unittest.TestCase):
    def setUp(self):
        cg._PUBLIC_TABLES_CACHE.update({"tables": None, "at": 0.0})
        patcher = mock.patch.object(cg, "execute_readonly_query", side_effect=fake_execute)
        self.execute = patcher.start()
        self.addCleanup(patcher.stop)

    def run_sql(self, sql_text):
        return cg.ContextGatherer.sanitize_and_execute_custom_sql(sql_text)

    def test_tabel_lama_tetap_bisa_dibaca(self):
        self.assertEqual(self.run_sql("SELECT p.direktorat, COUNT(*) FROM programs p GROUP BY p.direktorat"), [{"ok": 1}])
        self.assertEqual(
            self.run_sql('SELECT EXTRACT(YEAR FROM pen."tanggalCair") FROM pencairans pen JOIN proposals prop ON pen."proposalId" = prop.id'),
            [{"ok": 1}],
        )

    def test_semua_tabel_baru_diblokir(self):
        for table in NEW_TABLES:
            for sql_text in (
                f"SELECT * FROM {table}",
                f'SELECT * FROM "{table}"',
                f"SELECT p.name FROM programs p JOIN {table} t ON t.id = p.id",
                f"SELECT * FROM programs WHERE id IN (SELECT id FROM public.{table})",
            ):
                with self.subTest(sql=sql_text):
                    self.assertIsNone(self.run_sql(sql_text))

    def test_tabel_baru_tidak_terdaftar_ikut_diblokir(self):
        self.assertIsNone(self.run_sql("SELECT * FROM tabel_baru_di_masa_depan"))

    def test_katalog_tidak_terbaca_berarti_diblokir(self):
        cg._PUBLIC_TABLES_CACHE.update({"tables": None, "at": 0.0})
        self.execute.side_effect = RuntimeError("db down")
        self.assertIsNone(self.run_sql("SELECT * FROM programs"))

    def test_tabel_baru_tidak_ada_di_db_schema_json(self):
        import json
        from pathlib import Path

        schema = json.loads((Path(__file__).parent / "knowledge_base" / "db_schema.json").read_text(encoding="utf-8"))
        names = set(schema["tables"].keys()) if isinstance(schema["tables"], dict) else {t.get("name") for t in schema["tables"]}
        self.assertFalse(names & set(NEW_TABLES))


if __name__ == "__main__":
    unittest.main()
