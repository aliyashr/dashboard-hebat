-- To-do milik milestone: bila milestone dihapus permanen (hanya terjadi lewat hapus program, mis. pembersihan
-- data uji), to-do-nya ikut terhapus. Aplikasi sendiri memakai soft delete (archivedAt).
ALTER TABLE "work_tasks" DROP CONSTRAINT "work_tasks_milestoneId_fkey";
ALTER TABLE "work_tasks" ADD CONSTRAINT "work_tasks_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "milestones"("id") ON DELETE CASCADE ON UPDATE CASCADE;
