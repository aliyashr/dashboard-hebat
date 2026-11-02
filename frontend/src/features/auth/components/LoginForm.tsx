import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { PasswordInput } from '../../../components/ui/PasswordInput';
import { getErrorMessage } from '../../../lib/api';
import { useLoginMutation } from '../useLoginMutation';

/** Formulir login tanpa panel kartu agar menyatu dengan area putih. */
export const LoginForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const loginMutation = useLoginMutation();
  const pending = loginMutation.isPending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) return setValidationError('Email / Username wajib diisi.');
    if (!password) return setValidationError('Kata sandi wajib diisi.');
    loginMutation.mutate({ email: cleanEmail, password });
  };

  const errorMessage = validationError || (loginMutation.isError ? getErrorMessage(loginMutation.error) : null);

  return (
    <div className="login-form w-full max-w-sm">
      <div className="mb-8">
        <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">Selamat Datang</h2>
        <p className="mt-2 text-sm text-slate-500">Masukkan akun Anda untuk melanjutkan ke dashboard</p>
      </div>

      {errorMessage && (
        <div className="mb-6">
          <Alert variant="error" title="Gagal Masuk">
            {errorMessage}
          </Alert>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="relative">
          <label htmlFor="email" className="absolute -top-2 left-3 z-10 bg-white px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            E-mail
          </label>
          <Input
            type="text"
            name="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@mail.com"
            autoComplete="username"
            disabled={pending}
            className="min-h-12 rounded-xl border-2 border-slate-300 px-4 py-2.5 text-sm focus:border-brand-600"
          />
        </div>
        <div className="relative">
          <label htmlFor="password" className="absolute -top-2 left-3 z-10 bg-white px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Password
          </label>
          <PasswordInput
            name="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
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
          isLoading={pending}
        >
          {pending ? 'Memverifikasi...' : 'Login'}
        </Button>
      </form>
    </div>
  );
};
