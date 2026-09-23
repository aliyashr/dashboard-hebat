import React from 'react';
import type { DirektoratProgress } from '../lib/programStats';

/** Satu baris bar bertumpuk: perumusan (merah), pelaksanaan (kuning), selesai (hijau). */
export const DirektoratProgressRow: React.FC<{ dir: DirektoratProgress; onDetail: () => void }> = ({ dir, onDetail }) => {
  const pct = (n: number) => (n / dir.total) * 100;
  const pPerumusan = pct(dir.perumusan);
  const pPelaksanaan = pct(dir.pelaksanaan);
  const pSelesai = pct(dir.selesai);

  return (
    <div className="flex items-center gap-3">
      <div className="w-40 sm:w-44 shrink-0 bg-[#0044ee] text-white text-sm font-bold px-3.5 py-1.5 rounded-full text-center truncate shadow-sm">
        {dir.name}
      </div>

      <div className="flex-1 flex flex-col">
        <div className="relative w-full h-7 bg-[#0044ee] rounded-full p-1 flex items-center shadow-inner">
          {dir.perumusan > 0 && (
            <div
              className="h-full bg-[#ef4444] rounded-l-full flex items-center justify-center text-xs font-black transition-all"
              style={{ width: `${pPerumusan}%` }}
              title={`Perumusan: ${dir.perumusan} program`}
            ></div>
          )}
          {dir.pelaksanaan > 0 && (
            <div
              className={`h-full bg-[#eab308] flex items-center justify-center text-xs font-black transition-all ${
                dir.perumusan === 0 ? 'rounded-l-full' : ''
              } ${dir.selesai === 0 ? 'rounded-r-full' : ''}`}
              style={{ width: `${pPelaksanaan}%` }}
              title={`Pelaksanaan: ${dir.pelaksanaan} program`}
            ></div>
          )}
          {dir.selesai > 0 && (
            <div
              className="h-full bg-[#22c55e] rounded-r-full flex items-center justify-center text-xs font-black transition-all"
              style={{ width: `${pSelesai}%` }}
              title={`Selesai: ${dir.selesai} program`}
            ></div>
          )}
          <div className="absolute right-3 text-white font-extrabold text-sm">{dir.total}</div>
        </div>

        {/* Angka di bawah tiap segmen */}
        <div className="flex text-xs font-bold text-slate-700 px-2 mt-0.5">
          {[
            [dir.perumusan, pPerumusan],
            [dir.pelaksanaan, pPelaksanaan],
            [dir.selesai, pSelesai],
          ].map(([count, width], i) =>
            count > 0 ? (
              <div key={i} style={{ width: `${width}%` }} className="text-center">
                {count}
              </div>
            ) : null,
          )}
        </div>
      </div>

      <button
        onClick={onDetail}
        className="shrink-0 cursor-pointer rounded-md bg-white px-2 py-1 text-sm font-bold text-[#174699] hover:bg-[#102f78] hover:text-white"
      >
        Detail &rarr;
      </button>
    </div>
  );
};
