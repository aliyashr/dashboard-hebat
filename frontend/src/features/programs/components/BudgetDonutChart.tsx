import React, { useEffect, useRef } from 'react';
import { ArcElement, Chart, DoughnutController, Legend, Tooltip } from 'chart.js';
import type { BudgetStat } from '../lib/programStats';

Chart.register(DoughnutController, ArcElement, Tooltip, Legend);

/** Donut: tiap direktorat punya 2 irisan (realisasi & sisa pagu). */
export const BudgetDonutChart: React.FC<{ stats: BudgetStat[] }> = ({ stats }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    const chart = new Chart(canvasRef.current, {
      type: 'doughnut',
      data: {
        labels: stats.flatMap((item) => [`${item.name} (Realisasi)`, `${item.name} (Sisa Pagu)`]),
        datasets: [
          {
            data: stats.flatMap((item) => [item.realisasi, Math.max(0, item.anggaran - item.realisasi)]),
            backgroundColor: stats.flatMap((item) => [item.color, item.lightColor]),
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (item) => ` ${item.label}: Rp ${(Number(item.raw) || 0).toFixed(1)} Miliar`,
            },
          },
        },
      },
    });
    return () => chart.destroy();
  }, [stats]);

  return (
    <div className="w-36 h-36 relative shrink-0">
      <canvas ref={canvasRef}></canvas>
    </div>
  );
};
