import React from 'react';
import { formatRupiah } from '../../../../lib/format';
import type { ProposalDetail } from '../../../../types/api';

type Info = ProposalDetail['informasi'];

const labelClass = 'text-slate-400 font-bold block text-[10px] uppercase';

/** Kolom-kolom tambahan hasil impor Excel (hanya nilai primitif yang terisi). */
const ExtraData: React.FC<{ data: Record<string, unknown> }> = ({ data }) => (
  <div className="col-span-full pt-2 border-t border-slate-200">
    <span className={`${labelClass} mb-1`}>Data Tambahan (dari impor Excel)</span>
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
      {Object.entries(data)
        .filter(([, v]) => v !== null && v !== '' && typeof v !== 'object')
        .map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="text-slate-500 capitalize">{k.replace(/_/g, ' ')}:</dt>
            <dd className="font-normal text-slate-800 break-words">{String(v)}</dd>
          </div>
        ))}
    </dl>
  </div>
);

export const ProposalInfoGrid: React.FC<{ info: Info }> = ({ info }) => {
  const wilayah = info.wilayah && info.wilayah !== '-' ? ` (${info.wilayah})` : '';
  const fields = [
    ['Ketua Peneliti', info.ketua_peneliti],
    ['Perguruan Tinggi', `${info.perguruan_tinggi}${wilayah}`],
    ['Program', info.nama_program],
    ['Sumber Dana', info.sumber_dana],
    ['Tahun Anggaran', info.tahun],
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
      {fields.map(([label, value]) => (
        <div key={label}>
          <span className={labelClass}>{label}</span>
          <span className="mt-1 block font-normal leading-relaxed text-slate-800 text-xs">{value}</span>
        </div>
      ))}
      <div className="col-span-full flex flex-wrap items-baseline gap-x-3 border-t border-slate-200 pt-2">
        <span className={labelClass}>Dana Disetujui</span>
        <span className="whitespace-nowrap text-sm font-extrabold leading-relaxed text-emerald-700">{formatRupiah(info.dana_disetujui)}</span>
      </div>
      {info.data_tambahan && Object.keys(info.data_tambahan).length > 0 && <ExtraData data={info.data_tambahan} />}
    </div>
  );
};
