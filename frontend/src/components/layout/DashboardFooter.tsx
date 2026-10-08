import React from 'react';

export const DashboardFooter: React.FC = () => (
  <footer className="shrink-0 bg-[#0b1f3a] px-4 py-7 font-normal text-white sm:px-6 sm:py-8 lg:px-8">
    <div className="mx-auto flex max-w-screen-2xl flex-col gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <div className="flex h-11 w-[clamp(120px,28vw,220px)] shrink-0 items-center px-2 sm:h-14 sm:px-3">
            <img
              src="/logos/logo-kemdiktisaintek-footer.png"
              alt="Kemdiktisaintek"
              className="h-auto max-h-10 w-full object-contain sm:max-h-12"
            />
          </div>
          <div className="shrink-0 border-l border-white/25 pl-3 sm:pl-5">
            <div className="flex h-11 w-[clamp(72px,17vw,132px)] items-center justify-center px-2 sm:h-14 sm:px-3">
              <img
                src="/logos/logo-risbang.webp"
                alt="Ditjen Risbang"
                className="h-auto max-h-9 w-full object-contain sm:max-h-11"
              />
            </div>
          </div>
          <div className="shrink-0 border-l border-white/25 pl-3 sm:pl-5">
            <div className="flex h-11 w-[clamp(100px,25vw,184px)] items-center justify-center px-2 sm:h-14 sm:px-3">
              <img
                src="/logos/logo-tersier-transparent.png"
                alt="Logo Tersier"
                className="h-auto max-h-full w-full object-contain"
              />
            </div>
          </div>
        </div>
        <h2 className="mt-5 text-base sm:text-lg">Dashboard Monitoring Program Kemdiktisaintek</h2>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-300">
          Pantau progres program, tahapan, proposal penelitian, pendanaan, dan capaian riset lintas direktorat.
        </p>
      </div>
      <p className="max-w-sm text-sm leading-relaxed text-slate-300 lg:text-right">
        Informasi program dan kegiatan riset dalam satu dashboard terpadu.
      </p>
    </div>
  </footer>
);