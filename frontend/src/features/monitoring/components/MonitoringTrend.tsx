import React, { useEffect, useRef } from 'react';
import { Chart, LineController, LineElement, PointElement, CategoryScale, LinearScale, Legend, Tooltip, Filler } from 'chart.js';
import type { MonitoringTrendPoint } from '../../../types/monitoring';

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Legend, Tooltip, Filler);

export const MonitoringTrend: React.FC<{ points: MonitoringTrendPoint[] }> = ({ points }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: 'line',
      data: { labels: points.map((p) => new Date(`${p.week_start}T00:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })), datasets: [
        { label: 'Selesai', data: points.map((p) => p.done), borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.12)', fill: true, tension: 0.35, pointRadius: 4, pointBackgroundColor: '#3b82f6' },
        { label: 'Selesai terlambat', data: points.map((p) => p.late), borderColor: '#f43f5e', backgroundColor: '#f43f5e', tension: 0.35, pointRadius: 4 },
      ] },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0, color: '#64748b' }, grid: { color: '#eef2f7' }, border: { display: false } }, x: { grid: { display: false }, ticks: { color: '#64748b' }, border: { display: false } } }, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, color: '#334155' } } } },
    });
    return () => chart.destroy();
  }, [points]);
  return <><div className="relative mt-4 h-64"><canvas ref={ref} role="img" aria-label="Tren tugas selesai dan selesai terlambat per minggu" /></div>
    {!points.some((p) => p.done || p.late) && <p className="mt-3 text-center text-xs text-slate-500">Belum ada tugas selesai dalam delapan minggu terakhir.</p>}
    <details className="mt-3 text-xs text-slate-500"><summary className="cursor-pointer">Lihat data tren</summary><table className="mt-2 w-full text-left"><caption className="sr-only">Data mingguan pada grafik</caption><thead><tr><th>Minggu mulai</th><th>Selesai</th><th>Selesai terlambat</th></tr></thead><tbody>{points.map((p) => <tr key={p.week_start}><td>{p.week_start}</td><td>{p.done}</td><td>{p.late}</td></tr>)}</tbody></table></details>
  </>;
};
