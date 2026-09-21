import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { Alert } from '../../components/ui/Alert';
import { KemdiktisaintekLogo, LpdpLogo, DitjenRisetbangLogo } from '../../components/ui/BrandingLogos';
import { useAuth } from '../../context/AuthContext';
import { useLoginMutation } from '../../features/auth/useLoginMutation';
import { getErrorMessage } from '../../lib/api';

export const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const loginMutation = useLoginMutation();

  // Jika sudah login, langsung alihkan ke dashboard
  if (!authLoading && isAuthenticated) {
    return <Navigate to="/programs" replace />;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setValidationError('Email / Username wajib diisi.');
      return;
    }
    if (!password) {
      setValidationError('Kata sandi wajib diisi.');
      return;
    }

    loginMutation.mutate({ email: cleanEmail, password });
  };

  const setDemoAccount = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setValidationError(null);
  };

  const errorMessage = validationError || (loginMutation.isError ? getErrorMessage(loginMutation.error) : null);

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white">
      {/* SISI KIRI: HERO BANNER VISUAL (Sesuai Figma) */}
      <div className="relative w-full lg:w-[48%] xl:w-[45%] min-h-[380px] lg:min-h-screen flex flex-col justify-between p-8 lg:p-12 overflow-hidden bg-slate-900 text-white">
        {/* Background Image & Nature Gradient Overlay */}
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-80 scale-105 transition-transform duration-1000"
          style={{
            backgroundImage: `url('/bg-login.webp')`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-white/10 via-white/35 to-white/95" />
        {/* Ambient Top Glow */}
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-brand-500/20 rounded-full blur-3xl pointer-events-none" />

        {/* Konten Atas: Judul & Subtitle */}
        <div className="relative z-10 pt-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs text-blue-50 mb-6 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            Portal Monitoring Pendanaan Strategis
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-tight">
            Dashboard <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-sky-200 to-white">
              Penelitian
            </span>
          </h1>

          <p className="mt-4 text-sm sm:text-base text-slate-100 max-w-md leading-relaxed">
            Platform Monitoring Terintegrasi untuk Program Riset dan Inovasi Kemdiktisaintek × LPDP.
          </p>

          {/* 3 Kartu Metrik/Badge (48 Program, 320+ Proposal, 142 Target) */}
          
        </div>

        {/* Konten Bawah: Branding Instansi Kemdiktisaintek & LPDP */}
        <div className="relative z-10 pt-10 border-t border-white/10">
          <div className="text-[14px]  font-bold text-blue-800 tracking-normal mb-3">
           Direktorat Jenderal Riset dan Pengembangan
          </div>
          <div className="text-2xl font-extrabold text-blue-800 tracking-normal mb-4">
          Kementerian Pendidikan Tinggi, Riset dan Teknologi
          </div>
          <div className="flex flex-wrap items-center gap-5 py-2.5 rounded-xl w-fit">
            <DitjenRisetbangLogo />
            <div className="text-sm italic text-slate-900">
      in collaboration with
</div>
            <div className="h-5 w-px bg-slate-300" />
            <LpdpLogo />
          </div>
        </div>
      </div>

      {/* SISI KANAN: FORM LOGIN (Sesuai Figma) */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16 bg-slate-50/50">
        <div className="w-full max-w-md bg-white p-8 sm:p-10 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100">
          {/* Header Form */}
          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Selamat Datang
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Masukkan akun Anda untuk melanjutkan ke dashboard
            </p>
          </div>

          {/* Notifikasi Error */}
          {errorMessage && (
            <div className="mb-6">
              <Alert variant="error" title="Gagal Masuk">
                {errorMessage}
              </Alert>
            </div>
          )}

          {/* Form Input */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="Email / Username"
              type="text"
              name="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@gmail.com"
              autoComplete="username"
              disabled={loginMutation.isPending}
            />

            <PasswordInput
              label="Kata Sandi"
              name="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              disabled={loginMutation.isPending}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full mt-2 font-semibold text-sm bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-600/25"
              isLoading={loginMutation.isPending}
            >
              {loginMutation.isPending ? 'Memverifikasi...' : 'Login'}
            </Button>
          </form>

          {/* Quick Demo Credentials Helper */}
          <div className="mt-8 pt-6 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Akun Uji Coba (Demo)
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDemoAccount('supervisor@lpdp.go.id', 'supervisor123')}
                className="p-2.5 text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 transition-colors group"
              >
                <div className="font-semibold text-slate-800 group-hover:text-blue-700">Supervisor</div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">supervisor@lpdp.go.id</div>
              </button>
              <button
                type="button"
                onClick={() => setDemoAccount('updater@lpdp.go.id', 'updater123')}
                className="p-2.5 text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-200 transition-colors group"
              >
                <div className="font-semibold text-slate-800 group-hover:text-blue-700">Updater</div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5 truncate">updater@lpdp.go.id</div>
              </button>
            </div>
          </div>

          {/* Footer Subtext */}
          <p className="mt-8 text-center text-xs text-slate-400">
            Kementerian Pendidikan Tinggi, Riset, dan Teknologi × LPDP
          </p>
        </div>
      </div>
    </div>
  );
};

