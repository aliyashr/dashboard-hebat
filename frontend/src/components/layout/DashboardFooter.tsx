import React from 'react';
import { useAppInfo } from '../../hooks/queries/org';

/** Teks footer diatur admin di Pengaturan > Aplikasi (GET /api/app-info). Baris baru (\n) dipertahankan. */
export const DashboardFooter: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { data: info } = useAppInfo();

  return (
    <footer className={`shrink-0 bg-[#0b1f3a] px-4 font-normal text-white sm:px-6 lg:px-8 ${compact ? 'py-3 sm:py-4' : 'py-5 sm:py-6'}`}>
      <div className={`mx-auto flex max-w-screen-2xl flex-col ${compact ? 'gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between 2xl:gap-6' : 'gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-10'}`}>
        <div className="min-w-0">
          <div className={`flex flex-wrap items-center ${compact ? 'gap-3 sm:gap-5' : 'gap-3 sm:gap-4'}`}>
            <div className={`flex shrink-0 items-center ${compact ? 'h-8 w-[clamp(90px,14vw,140px)] px-2 sm:h-9 sm:px-3' : 'h-9 w-[clamp(110px,18vw,160px)] pr-1 sm:h-10'}`}>
              <img
                src="/logos/logo-kemdiktisaintek-footer.png"
                alt="Kemdiktisaintek"
                className={`h-auto w-full object-contain ${compact ? 'max-h-7 sm:max-h-8' : 'max-h-8 sm:max-h-9'}`}
              />
            </div>
            <div className={`shrink-0 border-l border-white/20 ${compact ? 'pl-3 sm:pl-5' : 'pl-3 sm:pl-4'}`}>
              <div className={`flex items-center justify-center ${compact ? 'h-9 w-[clamp(104px,12vw,136px)] px-1 sm:h-10' : 'h-9 w-[clamp(84px,12vw,112px)] px-1 sm:h-10'}`}>
                <img
                  src="/logos/logo-tersier-transparent.png"
                  alt="Logo Tersier"
                  className="h-auto max-h-full w-full object-contain"
                />
              </div>
            </div>
            <div className={`shrink-0 border-l border-white/20 ${compact ? 'pl-3 sm:pl-5' : 'pl-3 sm:pl-4'}`}>
              <div className={`flex items-center justify-center ${compact ? 'h-8 w-[clamp(64px,12vw,104px)] px-2 sm:h-9 sm:px-3' : 'h-9 w-[clamp(80px,12vw,108px)] px-1 sm:h-10'}`}>
                <img
                  src="/logos/logo-risbang.webp"
                  alt="Ditjen Risbang"
                  className={`h-auto w-full object-contain ${compact ? 'max-h-7 sm:max-h-8' : 'max-h-8 sm:max-h-9'}`}
                />
              </div>
            </div>
          </div>
          {info?.['app.name'] && (
            <h2 className={`font-sans ${compact ? 'mt-2 text-base sm:text-lg' : 'mt-4 text-base font-semibold sm:text-lg'}`}>{info['app.name']}</h2>
          )}
          {info?.['app.description'] && (
            <p className={`max-w-2xl whitespace-pre-line leading-relaxed text-slate-300 ${compact ? 'mt-1 text-xs' : 'mt-1 text-xs sm:text-[13px]'}`}>
              {info['app.description']}
            </p>
          )}
        </div>
        <div className={`w-full leading-relaxed text-slate-300 lg:text-right ${compact ? 'max-w-md lg:mr-0' : 'max-w-md lg:shrink-0 lg:pr-20'}`}>
          {info?.['app.institution_unit'] && (
            <p className="whitespace-pre-line text-balance text-xs font-semibold text-slate-200 sm:text-sm">{info['app.institution_unit']}</p>
          )}
          {info?.['app.institution_name'] && (
            <p className={`${compact ? 'text-sm sm:text-base' : 'text-base leading-snug sm:text-lg'} whitespace-pre-line text-balance font-bold text-white`}>
              {info['app.institution_name']}
            </p>
          )}
          {info?.['app.address'] && (
            <p className={`${compact ? 'mt-1' : 'mt-1.5'} whitespace-pre-line text-balance text-xs text-slate-300`}>{info['app.address']}</p>
          )}
        </div>
      </div>
    </footer>
  );
};
