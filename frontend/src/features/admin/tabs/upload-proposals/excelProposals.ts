import * as XLSX from 'xlsx';
import { OUTPUT_LABELS } from '../../../../lib/format';

export const MAX_EXCEL_MB = 5;

export interface PreviewRow {
  judul: string;
  peneliti: string;
  pt: string;
  dana: number;
  abstrak: string;
  luaran: string;
  bidang: string;
}

/** Sama dengan parser backend: "Rp 1.250.000.000" -> 1250000000 */
export function parseRupiah(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const digits = String(value ?? '').replace(/[^0-9,]/g, '').replace(',', '.');
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

function mapOutputLabel(raw: string): string {
  const upper = raw.toUpperCase();
  if (!upper) return '-';
  if (upper.includes('PATEN')) return OUTPUT_LABELS.PATEN;
  if (upper.includes('JURNAL') || upper.includes('PUBLIKASI')) return OUTPUT_LABELS.PUBLIKASI_JURNAL;
  if (upper.includes('PROTOTIPE') || upper.includes('PROTOTYPE')) return OUTPUT_LABELS.PROTOTIPE;
  return OUTPUT_LABELS.LAINNYA;
}

const TEMPLATE_ROWS = [
  {
    nama_perguruan_tinggi: 'Institut Teknologi Bandung',
    judul_riset: 'Pengembangan Katalis Berbasis Nanolapis Grafena untuk Sel Bahan Bakar Hidrogen',
    nama_peneliti: 'Prof. Dr. Ir. Budi Hartono, M.Eng.',
    dana_disetujui: 750000000,
    abstrak:
      'Penelitian ini bertujuan merekayasa nanostruktur elektrokatalis bebas platinum untuk mereduksi biaya fabrikasi fuel cell secara signifikan.',
    target_luaran: 'PROTOTIPE',
    bidang_fokus: 'Energi Terbarukan',
    skema_riset: 'Riset Terapan Unggulan',
  },
  {
    nama_perguruan_tinggi: 'Universitas Indonesia',
    judul_riset: 'Model AI Transformator Multimodal untuk Deteksi Dini Kanker Paru pada CT-Scan Dosis Rendah',
    nama_peneliti: 'Dr. apt. Maya Indrawati, S.Si., M.Sc.',
    dana_disetujui: 680000000,
    abstrak:
      'Pengembangan algoritma deep learning multimodal yang menggabungkan citra radiologi dan profil biomolekuler pasien untuk deteksi lesi nodul paru stadium 1.',
    target_luaran: 'PATEN',
    bidang_fokus: 'Kesehatan & Farmasi',
    skema_riset: 'Riset Kolaborasi Strategis',
  },
];

const TEMPLATE_COL_WIDTHS = [30, 45, 30, 18, 50, 16, 22, 25];

/** Buat & unduh file template Excel berisi 2 contoh baris. */
export function downloadProposalTemplate() {
  const worksheet = XLSX.utils.json_to_sheet(TEMPLATE_ROWS);
  worksheet['!cols'] = TEMPLATE_COL_WIDTHS.map((wch) => ({ wch }));
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar Proposal');
  XLSX.writeFile(workbook, 'Template_Upload_Proposal_DitjenRisbang_LPDP.xlsx');
}

/** Baca sheet pertama → baris valid untuk pratinjau + daftar pesan baris yang dilewati. */
export function parseProposalWorkbook(data: ArrayBuffer): { rows: PreviewRow[]; errors: string[] } {
  const wb = XLSX.read(data, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  if (raw.length === 0) return { rows: [], errors: ['File Excel kosong atau tidak memiliki baris data.'] };

  const errors: string[] = [];
  const rows: PreviewRow[] = [];
  const text = (v: unknown) => String(v ?? '').trim();

  raw.forEach((row, idx) => {
    const rowNum = idx + 2; // baris 1 = header
    const pt = text(row.nama_perguruan_tinggi);
    const judul = text(row.judul_riset);
    const peneliti = text(row.nama_peneliti);
    if (!pt) errors.push(`Baris ${rowNum}: kolom 'nama_perguruan_tinggi' kosong.`);
    if (!judul) errors.push(`Baris ${rowNum}: kolom 'judul_riset' kosong.`);
    if (!peneliti) errors.push(`Baris ${rowNum}: kolom 'nama_peneliti' kosong.`);
    if (!pt || !judul || !peneliti) return;
    rows.push({
      judul,
      peneliti,
      pt,
      dana: parseRupiah(row.dana_disetujui),
      abstrak: text(row.abstrak),
      luaran: mapOutputLabel(text(row.target_luaran)),
      bidang: text(row.bidang_fokus),
    });
  });
  return { rows, errors };
}
