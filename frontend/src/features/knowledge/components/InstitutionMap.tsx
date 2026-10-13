import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MapPoint } from '../../../types/api';
import { createPinIcon, createPopupHtml } from '../lib/mapMarkers';

const INDONESIA_CENTER: L.LatLngTuple = [-2.5489, 118.0149];

/** Peta Leaflet dengan pin per institusi. Klik pin memanggil `onSelect`. */
export const InstitutionMap: React.FC<{
  points: MapPoint[];
  selected: string | null;
  onSelect: (institusi: string) => void;
}> = ({ points, selected, onSelect }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Inisialisasi peta sekali, bersihkan saat komponen dilepas
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { center: INDONESIA_CENTER, zoom: 5, zoomControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Gambar ulang pin setiap data sebaran / pilihan berubah
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = points
      .filter((p) => p.koordinat)
      .map((p) =>
        L.marker([p.koordinat!.lat, p.koordinat!.lng], { icon: createPinIcon(p, selected === p.institusi) })
          .addTo(map)
          .bindPopup(createPopupHtml(p))
          .on('click', () => onSelectRef.current(p.institusi)),
      );
  }, [points, selected]);

  return (
    <div ref={containerRef} className="z-10 h-96 w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200 shadow-inner"></div>
  );
};
