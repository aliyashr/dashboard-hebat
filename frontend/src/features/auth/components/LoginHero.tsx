import React from 'react';
import { DitjenRisetbangLogo, LpdpLogo } from '../../../components/ui/BrandingLogos';

/** Sisi kiri halaman login: latar foto, judul, dan branding instansi. */
export const LoginHero: React.FC = () => (
  <div className="relative w-full lg:w-[48%] xl:w-[45%] min-h-[380px] lg:min-h-screen flex flex-col justify-between p-8 lg:p-12 overflow-hidden bg-slate-900 text-white">
    {/* Latar foto & gradasi */}
    <div
      className="absolute inset-0 bg-cover bg-center opacity-80 scale-105 transition-transform duration-1000"
      style={{ backgroundImage: `url('/bg-login.webp')` }}
    />
    <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-white/35 to-white/95" />
    <div className="absolute -top-32 -left-32 w-96 h-96 bg-brand-500/20 rounded-full blur-3xl pointer-events-none" />

    {/* Judul & subjudul */}
    <div className="relative z-10 pt-4">
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs text-blue-50 mb-6 font-medium">
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
        Portal Monitoring Pendanaan Strategis
      </div>

      <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
        Dashboard <br />
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-sky-200 to-white">Penelitian</span>
      </h1>

      <p className="mt-4 text-sm sm:text-base text-slate-100 max-w-md leading-relaxed">
        Platform Monitoring Terintegrasi untuk Program Riset dan Inovasi Kemdiktisaintek × LPDP.
      </p>
    </div>

    {/* Branding Kemdiktisaintek & LPDP */}
    <div className="relative z-10 pt-10 border-t border-white/10">
      <div className="flex w-full flex-wrap items-center justify-center gap-x-4 gap-y-3 py-2.5 sm:justify-start sm:gap-x-5">
        <DitjenRisetbangLogo className="h-12 w-auto sm:h-14 lg:h-16" />
        <div className="whitespace-nowrap text-base italic text-slate-900 sm:text-lg">in collaboration with</div>
        <div className="hidden h-8 w-px bg-slate-300 sm:block" />
        <LpdpLogo className="h-12 w-auto sm:h-14 lg:h-16" />
      </div>
    </div>
  </div>
);
