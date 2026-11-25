import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { PasswordInput } from '../../../components/ui/PasswordInput';
import { getErrorMessage } from '../../../lib/api';
import { useAuthConfig, useGoogleLoginMutation, useLoginMutation } from '../useLoginMutation';
import { GoogleSignInButton } from './GoogleSignInButton';

/** Formulir login tanpa panel kartu agar menyatu dengan area putih. */
export const LoginForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const loginMutation = useLoginMutation();
  const googleMutation = useGoogleLoginMutation();
  const authConfig = useAuthConfig();
  const googleClientId = authConfig.data?.google_client_id ?? null;
  // Production: hanya Google. Form email/password tampil bila server mengizinkan (lokal/tes),
  // atau bila konfigurasi gagal dimuat supaya tidak terkunci.
  const passwordLogin = authConfig.data ? authConfig.data.password_login !== false : authConfig.isError;
  const pending = loginMutation.isPending || googleMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) return setValidationError('Email / Username wajib diisi.');
    if (!password) return setValidationError('Kata sandi wajib diisi.');
    googleMutation.reset();
    loginMutation.mutate({ email: cleanEmail, password });
  };

  const handleGoogleCredential = (credential: string) => {
    setValidationError(null);
    loginMutation.reset();
    googleMutation.mutate(credential);
  };

  const errorMessage =
    validationError ||
    (loginMutation.isError ? getErrorMessage(loginMutation.error) : null) ||
    (googleMutation.isError ? getErrorMessage(googleMutation.error) : null);

  return (
    <div className="login-form w-full">
      <h2 className="text-3xl font-bold tracking-tight text-[#0b2447] sm:text-4xl">Masuk</h2>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        Gunakan akun Google Anda. Pengguna baru akan diminta PIN untuk bergabung.
      </p>

      {errorMessage && (
        <div className="mt-6">
          <Alert variant="error" title="Gagal Masuk">
            {errorMessage}
          </Alert>
        </div>
      )}

      {googleClientId && (
        <div className="mt-8">
          <GoogleSignInButton clientId={googleClientId} disabled={pending} onCredential={handleGoogleCredential} />
          {googleMutation.isPending && <p className="mt-3 text-center text-sm text-slate-500">Memverifikasi akun Google...</p>}
        </div>
      )}

      {authConfig.data && !passwordLogin && !googleClientId && (
        <div className="mt-8">
          <Alert variant="warning" title="Login belum tersedia">
            Login Google belum diaktifkan di server. Hubungi admin.
          </Alert>
        </div>
      )}

      {/* Lokal/tes saja: server production mematikan login email dan kata sandi. */}
      {passwordLogin && (
        <>
          {googleClientId && (
            <div className="my-6 flex items-center gap-3 text-xs text-slate-500">
              <span className="h-px flex-1 bg-slate-200" />
              atau dengan akun lokal
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          )}
          <form onSubmit={handleSubmit} className={`space-y-5 ${googleClientId ? '' : 'mt-8'}`}>
            <div className="relative">
              <label htmlFor="email" className="absolute -top-2 left-3 z-10 bg-[#f3f6fb] px-1 text-xs font-semibold text-slate-500">
                Email
              </label>
              <Input
                type="text"
                name="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Alamat email akun Anda"
                autoComplete="username"
                disabled={pending}
                className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-brand-600"
              />
            </div>
            <div className="relative">
              <label htmlFor="password" className="absolute -top-2 left-3 z-10 bg-[#f3f6fb] px-1 text-xs font-semibold text-slate-500">
                Kata sandi
              </label>
              <PasswordInput
                name="password"
                id="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kata sandi"
                autoComplete="current-password"
                disabled={pending}
                className="min-h-12 rounded-xl border-2 border-slate-300 bg-white px-4 py-2.5 pr-11 text-sm focus:border-brand-600"
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="mt-2 w-full bg-[#0b2447] text-sm font-semibold hover:bg-brand-700"
              isLoading={loginMutation.isPending}
              disabled={pending}
            >
              {loginMutation.isPending ? 'Memverifikasi...' : 'Masuk'}
            </Button>
          </form>
        </>
      )}
    </div>
  );
};
