import React from 'react';

/**
 * Tata letak halaman Masuk dan Bergabung: logo di atas, judul "Workspace Risbang" di kiri, kartu di kanan,
 * dan bidang biru muda miring di sisi kanan sebagai latar.
 */
export const AuthSplitLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="relative min-h-screen overflow-hidden bg-[#fbfcfe]">
    {/* Foto sawah di bidang miring sisi kanan; kartu berada di atasnya. */}
    <div
      aria-hidden
      className="pointer-events-none absolute inset-y-0 right-0 hidden w-[46%] bg-[#eef3fb] bg-cover bg-center lg:block"
      style={{ backgroundImage: `url('/bg-login.webp')`, clipPath: 'polygon(26% 8%, 100% 4%, 100% 100%, 42% 100%)' }}
    >
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(11,36,71,0.25),rgba(11,36,71,0.05)_45%,rgba(255,255,255,0.1))]" />
    </div>

    <div className="relative mx-auto flex min-h-screen max-w-[1440px] flex-col px-4 py-6 sm:px-10 lg:px-16 xl:px-24">
      <header className="flex items-center gap-4 sm:gap-6">
        <img src="/logos/logo-kemdiktisaintek.png" alt="Kemdiktisaintek" className="h-8 w-auto object-contain sm:h-10" />
        <span aria-hidden className="h-9 w-px bg-slate-200" />
        <img src="/logos/logo-risbang.webp" alt="Ditjen Risbang" className="h-8 w-auto object-contain sm:h-10" />
      </header>

      <main className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_456px] lg:gap-16">
        <section>
          <p className="text-lg font-semibold text-[#0b2447]">Ditjen Risbang</p>
          <h1 className="mt-4 text-5xl font-bold leading-[0.95] tracking-tight sm:text-7xl xl:text-[88px]">
            <span className="block text-[#0b2447]">Workspace</span>
            <span className="block text-brand-600">Risbang</span>
          </h1>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
            Seluruh program, progres, dan koordinasi tim Ditjen Risbang terintegrasi dalam satu platform.
          </p>
        </section>

        <section className="rounded-[28px] bg-[#f3f6fb] p-6 shadow-[0_28px_70px_-30px_rgba(11,36,71,0.55)] sm:p-10">
          {children}
        </section>
      </main>
    </div>
  </div>
);
