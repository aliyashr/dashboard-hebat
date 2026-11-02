import React from 'react';

/** Panel foto dan judul di sisi kanan halaman login. */
export const LoginHero: React.FC = () => (
  <section className="relative min-h-[360px] overflow-hidden bg-slate-100 px-6 py-7 sm:min-h-[420px] sm:px-10 sm:py-10 lg:min-h-screen lg:px-12 lg:py-12 xl:px-16">
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-cover bg-center"
      style={{ backgroundImage: `url('/bg-login.webp')` }}
    />
    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-slate-950/15 via-white/25 to-white/65" />

    <div className="relative z-10 ml-auto max-w-2xl pt-10 text-right sm:pt-14 lg:pt-16">
      <h1 className="flex flex-col items-end gap-1.5 text-right font-bold leading-tight tracking-tight">
        <span className="ml-auto block w-fit bg-gradient-to-r from-blue-300 via-sky-200 to-white bg-clip-text text-5xl text-transparent drop-shadow-[0_2px_2px_rgba(15,23,42,0.35)] sm:text-6xl lg:text-7xl">
          Dashboard
        </span>
        <span className="ml-auto block w-fit text-white text-2xl text-transparent drop-shadow-[0_2px_2px_rgba(15,23,42,0.35)] sm:text-3xl lg:text-4xl">
          Program Pendanaan
        </span>
        <span className="ml-auto block w-fit text-white text-lg text-transparent drop-shadow-[0_2px_2px_rgba(15,23,42,0.35)] sm:text-xl lg:text-2xl">
          Ditjen Risbang
        </span>
      </h1>
    </div>
  </section>
);
