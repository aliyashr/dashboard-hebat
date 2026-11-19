-- Rencana kerja program (20261117090000_program_plan_hierarchy) dihentikan: digantikan milestone TAHAP_PROGRAM /
-- TAHAP_PROPOSAL / CUSTOM di Ruang Kerja (redesign-milestone.md, keputusan Q1; data saat itu masih dummy).
-- Ditulis manual: tabel regulation_embeddings (milik Python) dan index user_permissions tidak disentuh.
DROP TABLE IF EXISTS "program_task_documents";
DROP TABLE IF EXISTS "program_tasks";
DROP TABLE IF EXISTS "program_sub_milestones";
DROP TABLE IF EXISTS "program_milestones";
DROP TYPE IF EXISTS "ProgramTaskPriority";
