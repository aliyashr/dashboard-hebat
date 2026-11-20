"""
Jalankan SQL lewat lapisan berbatas akses ASRI (services/scoped_sql.py) tanpa LLM. Dipakai tes Node
`npm run test:asri` agar cakupan akses dari buildAccessContext() diuji ujung ke ujung terhadap DB nyata.

Masukan (stdin, JSON): {"scope": {...AccessScope...} | null, "queries": ["SELECT ...", ...]}
          atau {"scope": ..., "questions": ["to-do saya yang terlambat", ...]} untuk SQL aturan cadangan planner.
Keluaran (stdout, JSON): [{"ok": bool, "rows": [...] | null, "sql": "..."}]
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from schemas import AccessScope  # noqa: E402
from services import scoped_sql  # noqa: E402
from services.llm_planner import LLMQueryPlanner  # noqa: E402


def main():
    payload = json.loads(sys.stdin.read())
    scope = AccessScope(**payload["scope"]) if payload.get("scope") else None
    queries = list(payload.get("queries") or [])
    for question in payload.get("questions") or []:
        plan = LLMQueryPlanner._workspace_fallback(question.lower())
        queries.append(plan.generated_sql if plan else None)
    out = []
    for q in queries:
        rows, cleaned = scoped_sql.run_scoped_sql(q, scope)
        out.append({"ok": rows is not None, "rows": rows, "sql": cleaned})
    sys.stdout.write("@@RESULT@@" + json.dumps(out, default=str))


if __name__ == "__main__":
    main()
