# KONTEKS PROYEK: "Dashboard Program Strategis" Ditjen Risbang (Kemdiktisaintek)

## 1. Apa ini
Aplikasi web untuk memantau program riset strategis milik Ditjen Risbang (Direktorat Jenderal Riset dan Pengembangan, Kemdiktisaintek RI). Sumber dananya Dana Abadi (DAPT/DAPL, dikelola LPDP) dan APBN. Ada dua level yang dipantau:
- **Program**: program besar, misalnya "Riset Inovasi Teknologi Pangan Nasional". Program punya pagu, direktorat, sumber dana, tahun anggaran, dan tahapan.
- **Proposal**: proposal riset per peneliti/perguruan tinggi yang lolos dalam satu program. Proposal punya dana disetujui, tahapan, pencairan 70/30, luaran, dan topik riset.

Ada juga asisten AI bernama **ASRI**, berupa chat mengambang (floating chat) di semua halaman.

## 2. Arsitektur (3 proses + 1 DB)
```
React SPA (Vite, TS)  ──/api──►  Node.js Express 5 (server.js, port 5000)  ──Prisma 7──►  PostgreSQL
                                        │  (juga menyajikan frontend/dist & /uploads)
                                        └─ /api/ai/chat ──HTTP──► Python FastAPI "AI Orchestrator" (port 8001)
                                                                     ├─ LLM: Gemma 4 12B via vLLM (Colab+ngrok, OpenAI-compatible)
                                                                     ├─ Text-to-SQL read-only ke PostgreSQL yang sama
                                                                     ├─ RAG regulasi (embedding MiniLM 384-dim, tabel regulation_embeddings)
                                                                     └─ Long-term memory per user (agent-memory, folder asri_memories/)
```
- `npm start`: membuild frontend kalau perlu (scripts/build-frontend.js), lalu menjalankan server.js. Rute non-API diarahkan ke index.html (SPA).
- Dev UI: `npm run dev:frontend` (Vite :5173, proxy ke :5000).
- DB: `npm run db:migrate` (prisma migrate deploy) dan `npm run db:seed` (seed.js). Ada docker-compose untuk postgres:15 di port 5433.
- Deploy: Dockerfile (node:22-alpine). Ada jejak deploy ke Railway dan Netlify.
- Tes: Jest (`tests/*.service.test.js`), plus `test:api` dan `test:flow` yang berjalan terhadap DB nyata.

## 3. Struktur folder
```
dashboard-hebat/
├── server.js                  entry Express (CORS, routing, proteksi /uploads, SPA fallback)
├── backend/src/
│   ├── config/ (auth.js JWT, prisma.js, env.js)
│   ├── middlewares/ (auth, upload multer, login-rate-limit, error)
│   ├── modules/<domain>/ {route, controller, services}  → auth, admin, program, proposal, knowledge, ai
│   ├── prisma/schema.prisma + migrations/
│   └── utils/timeline.js
├── seed.js                    master tahap, 10 PTN, 5 program contoh, akun demo
├── ai_orchestrator/           FastAPI (main.py, api/routes.py, services/, knowledge_base/)
├── frontend/src/              React 19 + TanStack Query + Tailwind + Chart.js + Leaflet
│   ├── features/{auth,programs,proposals,knowledge,admin}/
│   ├── components/{layout,ui,copilot}/  hooks/  services/  lib/  types/
│   └── STRUKTUR.md            panduan struktur frontend
└── asri_memories/             file memori AI per user
```

## 4. Peran pengguna (RBAC)
| Role | Siapa | Akses |
|---|---|---|
| SUPERVISOR | Pimpinan, Direktur, PMO, mitra | Melihat semua: Program, Proposal, Research Knowledge. Tidak bisa mengedit. |
| UPDATER | Tim operasional PMO/verifikator | Semua halaman + Panel Admin (4 tab: buat program, update tahapan program, upload proposal Excel, update tahapan & pencairan proposal) |
| OPERATOR | Staf direktorat (DPPM/DHK/DBTPP) | Hanya data direktoratnya (`operatorDirektorat`). Bisa membuat dan mengupdate program di direktoratnya, melihat proposal. Tidak bisa upload proposal, mengubah pencairan, atau membuka Knowledge. |

- Auth memakai JWT Bearer (secret minimal 32 karakter, ada issuer/audience). Token disimpan di localStorage.
- Setiap request mengecek ulang user di DB (isActive, role, direktorat). 401 membuat frontend logout otomatis.
- Login dibatasi rate limit per IP dan email.
- Akun demo: `updater@lpdp.go.id`/`updater123`, `supervisor@lpdp.go.id`/`supervisor123`, plus satu operator per direktorat.
- Middleware: `verifyToken`, `isUpdater`, `isUpdaterOrOperator`, `requireProgramScope` (operator hanya untuk program di direktoratnya), `isSupervisorOrUpdater`, `isProposalViewer`.
- File `/uploads/*` wajib login, baru tersedia setelah tahapannya selesai (actualEnd terisi), dan operator hanya bisa mengakses file program di direktoratnya.

## 5. Domain & aturan bisnis
**Tiga direktorat**: DPPM (penelitian & pengabdian), DBTPP (talenta & peneliti pemula), DHK (hilirisasi & komersialisasi).

**Tahapan (tabel `stage_masters`, unik per (scope, order))**
- `PROGRAM` (untuk DAPT/DAPL), 15 tahap:
  1. Pengusulan RAB
  2. Penyusunan KAK/RAB/Juknis
  3. Review APIP (Itjen)
  4. Penandatanganan BAK
  5. Review Juknis oleh LPDP
  6. NOL Juknis
  7. SK Dirjen Penetapan Juknis
  8. Call for Proposal
  9. Penyampaian Proposal
  10. Review Substansi (PMO)
  11. Penetapan Penerima
  12. Review LPDP & NOL Penerima
  13. SK Penerima
  14. Pelaksanaan Program
  15. Selesai
- `PROGRAM_APBN`, 11 tahap:
  1. KAK
  2. RAB
  3. Juknis
  4. Panduan
  5. Call for Proposal
  6. Penyampaian Proposal
  7. Review Substansi
  8. Penetapan Penerima
  9. SK Penerima
  10. Pelaksanaan
  11. Selesai
- `PROPOSAL`, order 16–21:
  - 16 Kontrak Pendanaan (SP2H)
  - 17 Pencairan Tahap I (70%)
  - 18 Pelaksanaan
  - 19 Laporan Kemajuan & Monev
  - 20 Pencairan Tahap II (30%)
  - 21 Laporan Akhir
- Setiap stage punya `category`: Penyiapan Dokumen, Review, Penetapan, Sosialisasi, Penerimaan, Pelaksanaan, Selesai.
- Program boleh punya **tahap custom** (`ProgramStageSchedule.isCustom`, customName/customOrder).

**Jadwal**
- `ProgramStageSchedule` menyimpan `plannedStart`, `plannedEnd`, `actualStart`, `actualEnd`, ditambah `isRevised`, `revisionReason`, `revisedBy`.
- Mengubah target (plannedEnd) **wajib disertai alasan** (disebut "NCE").
- Membuat program bisa dengan mode `DURASI` (tanggal mulai + durasi hari per tahap, dirangkai berurutan) atau `MANUAL` (tanggal per tahap).

**Fase program** (`PERUMUSAN` | `BERJALAN` | `SELESAI`), dihitung ulang di `recomputeProgramState`:
- Tahap aktif = tahap standar pertama yang `actualEnd`-nya masih kosong.
- Jika kategori tahap aktif adalah Pelaksanaan/Selesai, fase BERJALAN. Selain itu, PERUMUSAN.
- SELESAI hanya jika semua tahap selesai **dan** semua proposal sudah sampai tahap proposal terakhir (Laporan Akhir). `maybeMarkProgramSelesai` otomatis menutup program saat proposal terakhir masuk Laporan Akhir.
- Di UI, fase ditampilkan sebagai Perumusan / Ongoing / Finished.

**Overdue**
- Sebuah tahap overdue jika belum selesai dan hari ini sudah melewati `plannedEnd`.
- Kartu "program overdue" di summary hanya menghitung tahap yang `actualStart`-nya sudah terisi.

**Proposal**
- Masuk lewat upload Excel per program. Kolom: `nama_perguruan_tinggi`, `judul_riset`, `nama_peneliti`, `dana_disetujui`, `abstrak`, `target_luaran` (PATEN/PUBLIKASI_JURNAL/PROTOTIPE/LAINNYA), `bidang_fokus` (menjadi ResearchTag).
- Setiap baris diproses dalam transaksinya sendiri, jadi baris yang gagal tidak membatalkan baris lain. Hasilnya dicatat di `DataImport`. Seluruh isi baris asli disimpan di `sourceRowData` (JSON).
- Perguruan tinggi di-upsert berdasarkan nama.
- Pindah tahap proposal mencatat `ProposalStageHistory` dan mengisi actualEnd/actualStart otomatis. Ada bulk update yang atomik.
- Proposal dan program diarsipkan (soft delete, kolom `archivedAt`), bukan dihapus.

**Pencairan** (`Pencairan`, unik per proposal + tahap TAHAP_1/TAHAP_2)
- Nominal default 70%/30% dari danaDisetujui.
- Alur status: MENUNGGU_PENCAIRAN → VERIFIKASI_PMO → VERIFIKASI_LPDP → CAIR_KE_PT → CAIR_KE_PENELITI.
- Status retur: DIKEMBALIKAN_PMO dan DIKEMBALIKAN_LPDP.
- Dana dihitung "sudah cair" (realisasi) jika statusnya CAIR_KE_PT atau CAIR_KE_PENELITI.
- Serapan program = realisasi ÷ pagu × 100%.

**Model lain**: ProgramDocument (RAB/JUKNIS/KAK, status DRAFTING/REVIEWED/ACCEPTED), StageDocument (satu file per jadwal tahap), ProgramCatalog (katalog publik: kategori, item tujuan/luaran/syarat), PerguruanTinggi (isPTNBH, provinsi, lat/long untuk peta), ChatSession/ChatMessage (riwayat chat ASRI per user).

## 6. Halaman frontend
- `/login`
- `/programs`: 4 kartu metrik, donut sebaran anggaran per direktorat, bar progres per direktorat, tabel program dengan filter, modal detail (tab timeline + tab proposal), dan modal edit.
- `/programs/:id`: halaman detail.
- `/proposals`: ringkasan, statistik keuangan, status per tahap (selesai/berjalan), tabel berpaginasi, dan modal detail (abstrak, info, tahapan, pencairan).
- `/knowledge` (SUPERVISOR/UPDATER): peta Leaflet sebaran institusi, top 5 institusi, chip topik, grid riset, dan detail.
- `/admin` (UPDATER/OPERATOR): tab-tab Panel Admin.
- Floating Copilot ASRI: daftar sesi seperti ChatGPT, ringkasan proaktif, dan mode dock.

## 7. API utama (prefix /api)
- `POST /login`
- `GET /programs/summary`, `/programs`, `/programs/:id/detail`, `/programs/:id/stages`
- `GET /proposals/summary`, `/proposals/filters`, `/proposals`, `/proposals/:id/detail`
- `GET /knowledge/map-distribution`, `/top-institutions`, `/activities`, `/topics`
- `/admin/*`:
  - Program: create/patch/archive program, custom-stage, `PUT schedules/:scheduleId`, realisasi, revise, upload/delete dokumen tahap, upsert dokumen program
  - Proposal: `POST programs/:id/proposals/upload` (Excel), stage per proposal dan bulk-stage, schedule/realisasi proposal, `PUT proposals/:id/pencairan/:tahap`, archive dan bulk-archive
- `/ai/*`: `chat` (atau `ask`), `sessions` CRUD, `history`, `proactive-summary`, `health`

## 8. Pipeline AI (ai_orchestrator, `POST /api/ai/chat`)
Node menyimpan pesan user (dan membuat sesi kalau belum ada), lalu meneruskan `{query, user_id, user_role, operator_direktorat, program_id, history (6 terakhir)}` ke FastAPI. Di FastAPI:
1. **LLMQueryPlanner**: Gemma diberi `db_schema.json` dan mengembalikan JSON berisi intent, `generated_sql`, `sql_filters`, dan `rag_keywords`. Intent yang mungkin: PERTANYAAN_UMUM, ANALISIS_KENDALA, EXECUTIVE_SUMMARY, KONSULTASI_REGULASI, SALAM_KASUAL, OUT_OF_SCOPE. Jika vLLM offline, dipakai heuristic planner lokal (kecuali `STRICT_LLM_ONLY=true`).
2. **ContextGatherer**: SQL dari LLM disaring (hanya SELECT, kata seperti INSERT/UPDATE/DROP/... diblokir, pola tabel terlarang diblokir, kolom camelCase diberi kutip otomatis, salah pakai currentStageId diganti `sm."order"`), lalu dijalankan read-only. Untuk **OPERATOR, SQL bebas dimatikan** dan hanya kueri berparameter yang difilter per direktorat yang dipakai.
3. **RAGService**: dijalankan jika intent butuh regulasi. Melakukan pencarian cosine pada potongan dokumen regulasi (UU 11/2019, UU 13/2016 Paten, PP 20/2005, dll., di-chunk oleh legal_chunker).
4. **MemoryService**: memanggil kembali memori jangka panjang per user (`asri_memories/user_<id>`).
5. **ContextBuilder → LLMReasoningService**: menghasilkan output terstruktur `AIReasoningOutput` (conversational_answer, summary_headline, problem_identification, root_cause_analysis, compliance_analysis, regulatory_citations, action_plan {quick_wins, administrative, escalation}, engine_source gemma/heuristic_fallback).
6. Interaksi direkam ke memori di background. Node menyimpan jawaban bot ke `chat_messages` (structuredData JSON).

Knowledge base domain untuk AI ada di `ai_orchestrator/knowledge_base/docs/00–08_*.md` (aturan menjawab, peran, sumber dana, dokumen, siklus tahap, metrik SLA, glosarium) beserta teks regulasi lengkap.

Konfigurasi lewat env: `VLLM_BASE_URL`, `LLM_MODEL` (default google/gemma-4-12b-it), `OLLAMA_*` (qwen3.5:4b), `AI_SERVICE_HOST/PORT`, `AGENT_MEMORY_ROOT`, `DATABASE_URL`, `JWT_*`, `CORS_ORIGIN`.

## 9. Konvensi kode
- Backend memakai CommonJS dan pola route → controller → services per modul. Error dilempar dengan `statusCode` lewat helper `notFound`/`badRequest`. Pesan error berbahasa Indonesia. Response API pakai snake_case (mis. `status_count`, `is_overdue`), sedangkan kolom DB pakai camelCase (Prisma).
- Frontend disusun per fitur: Page hanya berisi state dan susunan komponen, panggilan API ada di `services/` lalu dibungkus di `hooks/queries.ts` (TanStack Query), logika murni di `lib/`. Lihat `frontend/STRUKTUR.md`.