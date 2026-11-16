import React, { useEffect, useRef } from 'react';
import { Chart, LineController, LineElement, PointElement, CategoryScale, LinearScale, Legend, Tooltip } from 'chart.js';
import type { MonitoringTrendPoint } from '../../../types/monitoring';

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Legend, Tooltip);

export const MonitoringTrend: React.FC<{ points: MonitoringTrendPoint[] }> = ({ points }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = new Chart(ref.current, {
      type: 'line',
      data: { labels: points.map((p) => new Date(`${p.week_start}T00:00:00+07:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' })), datasets: [
        { label: 'Selesai', data: points.map((p) => p.done), borderColor: '#2557ce', backgroundColor: '#2557ce', tension: 0.2 },
        { label: 'Selesai terlambat', data: points.map((p) => p.late), borderColor: '#dc2626', backgroundColor: '#dc2626', tension: 0.2 },
      ] },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } }, plugins: { legend: { position: 'bottom' } } },
    });
    return () => chart.destroy();
  }, [points]);
  return <><div className="relative mt-4 h-64"><canvas ref={ref} role="img" aria-label="Tren tugas selesai dan selesai terlambat per minggu" /></div>
    {!points.some((p) => p.done || p.late) && <p className="mt-3 text-center text-xs text-slate-500">Belum ada tugas selesai dalam delapan minggu terakhir.</p>}
    <details className="mt-3 text-xs text-slate-500"><summary className="cursor-pointer">Lihat data tren</summary><table className="mt-2 w-full text-left"><caption className="sr-only">Data mingguan pada grafik</caption><thead><tr><th>Minggu mulai</th><th>Selesai</th><th>Selesai terlambat</th></tr></thead><tbody>{points.map((p) => <tr key={p.week_start}><td>{p.week_start}</td><td>{p.done}</td><td>{p.late}</td></tr>)}</tbody></table></details>
  </>;
};
