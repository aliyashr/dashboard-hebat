import React from 'react';
import { MapPin } from 'lucide-react';
import type { MapPoint } from '../../../types/api';
import { InstitutionMap } from './InstitutionMap';

/** Card "Peta Persebaran Perguruan Tinggi Riset". */
export const InstitutionMapCard: React.FC<{
  points: MapPoint[];
  isError: boolean;
  selected: string | null;
  onSelect: (institusi: string | null) => void;
}> = ({ points, isError, selected, onSelect }) => {
  const missingCoords = points.filter((p) => !p.koordinat).length;
  const caption = isError
    ? 'Gagal memuat sebaran institusi.'
    : `Klik pin institusi pada peta untuk memfilter kartu riset di bawah.${
        missingCoords > 0 ? ` ${missingCoords} institusi belum memiliki koordinat.` : ''
      }`;

  return (
    <div className="lg:col-span-2 bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
          <MapPin className="w-4 h-4 text-blue-600" />
          Peta Persebaran Perguruan Tinggi Riset
        </h3>
        {selected && (
          <button
            onClick={() => onSelect(null)}
            className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
          >
            Reset Pilihan ({selected})
          </button>
        )}
      </div>
      <InstitutionMap points={points} selected={selected} onSelect={onSelect} />
      <div className="text-[11px] text-slate-400 mt-2 text-center">{caption}</div>
    </div>
  );
};
