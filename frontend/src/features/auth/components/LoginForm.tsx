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
    <div className="login-form w-full max-w-sm">
      <div className="mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Selamat Datang</h2>
        <p className="mt-2 text-sm text-slate-500">
          {passwordLogin ? 'Masukkan akun Anda untuk melanjutkan ke dashboard' : 'Masuk dengan akun Google Anda untuk melanjutkan ke dashboard'}
        </p>
      </div>

      {errorMessage && (
        <div className="mb-6">
          <Alert variant="error" title="Gagal Masuk">
            {errorMessage}
          </Alert>
        </div>
      )}

      {passwordLogin && (
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="relative">
          <label htmlFor="email" className="absolute -top-2 left-3 z-10 bg-white px-1 text-xs font-semibold text-slate-500">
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
            className="min-h-12 rounded-xl border-2 border-slate-300 px-4 py-2.5 text-sm focus:border-brand-600"
          />
        </div>
        <div className="relative">
          <label htmlFor="password" className="absolute -top-2 left-3 z-10 bg-white px-1 text-xs font-semibold text-slate-500">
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
            className="min-h-12 rounded-xl border-2 border-slate-300 px-4 py-2.5 pr-11 text-sm focus:border-brand-600"
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full mt-2 font-semibold text-sm bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-600/25"
          isLoading={loginMutation.isPending}
          disabled={pending}
        >
          {loginMutation.isPending ? 'Memverifikasi...' : 'Masuk'}
        </Button>
      </form>
      )}

      {googleClientId && (
        <div className={passwordLogin ? 'mt-6' : ''}>
          {passwordLogin && (
            <div className="mb-5 flex items-center gap-3 text-xs text-slate-500">
              <span className="h-px flex-1 bg-slate-200" />
              atau
              <span className="h-px flex-1 bg-slate-200" />
            </div>
          )}
          <GoogleSignInButton clientId={googleClientId} disabled={pending} onCredential={handleGoogleCredential} />
          {googleMutation.isPending && <p className="mt-3 text-center text-xs text-slate-500">Memverifikasi akun Google...</p>}
        </div>
      )}

      {authConfig.data && !passwordLogin && !googleClientId && (
        <Alert variant="warning" title="Login belum tersedia">
          Login Google belum diaktifkan di server. Hubungi admin.
        </Alert>
      )}
    </div>
  );
};
