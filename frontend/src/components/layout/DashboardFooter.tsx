import React from 'react';

export const DashboardFooter: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <footer className={`shrink-0 bg-[#0b1f3a] px-4 font-normal text-white sm:px-6 lg:px-8 ${compact ? 'py-3 sm:py-4' : 'py-7 sm:py-8'}`}>
    <div className={`mx-auto flex max-w-screen-2xl flex-col ${compact ? 'gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between 2xl:gap-6' : 'gap-6 lg:flex-row lg:items-center lg:justify-between lg:gap-12'}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5">
          <div className={`flex shrink-0 items-center px-2 sm:px-3 ${compact ? 'h-8 w-[clamp(90px,14vw,140px)] sm:h-9' : 'h-11 w-[clamp(120px,28vw,220px)] sm:h-14'}`}>
            <img
              src="/logos/logo-kemdiktisaintek-footer.png"
              alt="Kemdiktisaintek"
              className={`h-auto w-full object-contain ${compact ? 'max-h-7 sm:max-h-8' : 'max-h-10 sm:max-h-12'}`}
            />
          </div>
          <div className="shrink-0 border-l border-white/25 pl-3 sm:pl-5">
            <div className={`flex items-center justify-center ${compact ? 'h-9 w-[clamp(104px,12vw,136px)] px-1 sm:h-10' : 'h-11 w-[clamp(72px,17vw,132px)] px-2 sm:h-14 sm:px-3'}`}>
              <img
                src="/logos/logo-tersier-transparent.png"
                alt="Logo Tersier"
                className="h-auto max-h-full w-full object-contain"
              />
            </div>
          </div>
          <div className="shrink-0 border-l border-white/25 pl-3 sm:pl-5">
            <div className={`flex items-center justify-center px-2 sm:px-3 ${compact ? 'h-8 w-[clamp(64px,12vw,104px)] sm:h-9' : 'h-11 w-[clamp(100px,25vw,184px)] sm:h-14'}`}>
              <img
                src="/logos/logo-risbang.webp"
                alt="Ditjen Risbang"
                className={`h-auto w-full object-contain ${compact ? 'max-h-7 sm:max-h-8' : 'max-h-9 sm:max-h-11'}`}
              />
            </div>
          </div>
        </div>
        <h2 className={`font-sans ${compact ? 'mt-2 text-base sm:text-lg' : 'mt-5 text-2xl'}`}>Dashboard Program Pendanaan Ditjen Risbang</h2>
        <p className={`max-w-2xl leading-relaxed text-slate-300 ${compact ? 'mt-1 text-xs' : 'mt-2 text-sm'}`}>
          Informasi program dan kegiatan riset dalam satu dashboard terpadu. Pantau progres program, tahapan, proposal penelitian, pendanaan, dan capaian riset lintas direktorat. 
        </p>
      </div>
      <div className={`w-full leading-relaxed text-slate-300 lg:text-right ${compact ? 'max-w-md lg:mr-0' : 'max-w-xl lg:mr-3'}`}>
        <p className={`${compact ? 'text-xs sm:text-sm' : 'text-base sm:text-base'} font-semibold text-slate-200 text-balance`}>Direktorat Jenderal Riset dan Pengembangan</p>
        <p className={`${compact ? 'text-sm sm:text-base' : 'text-xl sm:text-2xl'} font-bold text-white text-balance`}>
          Kementerian Pendidikan Tinggi, <br />
          Sains dan Teknologi</p>
        <p className={`${compact ? 'mt-1 text-[11px] sm:text-xs' : 'mt-2 text-xs sm:text-sm'} text-slate-400 text-balance`}>
          Gedung D Lantai 3, Jl. Pintu Satu Senayan, Gelora,<br />
          Kecamatan Tanah Abang, Jakarta Pusat, Gedung D, Lantai 3
        </p>
      </div>
    </div>
  </footer>
);