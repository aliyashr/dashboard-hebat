import L from 'leaflet';
import { escapeHtml } from '../../../lib/format';
import type { MapPoint } from '../../../types/api';

/** Label ringkas untuk pin peta: "Institut Teknologi Bandung" -> "ITB", "Universitas Gadjah Mada" -> "UGM". */
export function shortInstitutionLabel(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length === 1 || /^[A-Z]{2,5}$/.test(words[0])) return words[0];
  if (/^(universitas|institut)$/i.test(words[0])) {
    const rest = words.slice(1);
    // Nama satu kata setelah prefiks cukup ditampilkan utuh (mis. "Brawijaya")
    if (rest.length === 1) return rest[0];
    return words.slice(0, 3).map((w) => w[0].toUpperCase()).join('');
  }
  return words[0];
}

/** Ikon pin berbentuk pil: nama singkat + jumlah kegiatan. Merah jika sedang dipilih. */
export function createPinIcon(point: MapPoint, isSelected: boolean): L.DivIcon {
  const shortName = escapeHtml(shortInstitutionLabel(point.institusi));
  return L.divIcon({
    className: 'custom-leaflet-pin',
    html: `
          <div style="
            background: ${isSelected ? '#dc2626' : '#2563eb'};
            color: white;
            padding: 4px 8px;
            border-radius: 9999px;
            font-size: 11px;
            font-weight: bold;
            box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3);
            border: 2px solid white;
            display: flex;
            align-items: center;
            gap: 4px;
            cursor: pointer;
            white-space: nowrap;
          ">
            <span>${shortName}</span>
            <span style="background: rgba(255,255,255,0.3); padding: 1px 5px; border-radius: 9999px; font-size: 9px;">${point.jumlah_kegiatan}</span>
          </div>
        `,
    iconSize: [100, 30],
    iconAnchor: [50, 15],
  });
}

const popupRow = (label: string, value: string | number, color?: string, last = false) => `
          <div style="display: flex; justify-content: space-between;${last ? '' : ' margin-bottom: 2px;'}">
            <span>${label}:</span> <strong${color ? ` style="color: ${color};"` : ''}>${value}</strong>
          </div>`;

/** Isi popup saat pin diklik. */
export function createPopupHtml(point: MapPoint): string {
  const rows = [
    popupRow('Total Riset', `${point.jumlah_kegiatan} Riset`),
    popupRow('Paten', point.luaran.PATEN ?? 0, '#2563eb'),
    popupRow('Prototipe', point.luaran.PROTOTIPE ?? 0, '#059669'),
    popupRow('Publikasi Jurnal', point.luaran.PUBLIKASI_JURNAL ?? 0, '#7c3aed', true),
  ].join('');
  return `
        <div style="font-family: 'Google Sans Flex', 'Google Sans', system-ui, sans-serif; font-size: 12px; min-width: 180px;">
          <strong style="color: #1e3a8a; font-size: 13px;">${escapeHtml(point.institusi)}</strong><br/>
          <span style="color: #64748b;">${escapeHtml(point.wilayah)}</span>
          <hr style="margin: 6px 0; border: none; border-top: 1px solid #e2e8f0;"/>${rows}
        </div>
      `;
}
