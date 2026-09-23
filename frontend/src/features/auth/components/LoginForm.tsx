import React, { useState } from 'react';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { PasswordInput } from '../../../components/ui/PasswordInput';
import { getErrorMessage } from '../../../lib/api';
import { useLoginMutation } from '../useLoginMutation';
import { DemoAccounts } from './DemoAccounts';

/** Kartu formulir login (email, kata sandi, akun demo). */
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

  const pickDemo = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setValidationError(null);
  };

  const errorMessage = validationError || (loginMutation.isError ? getErrorMessage(loginMutation.error) : null);

  return (
    <div className="w-full max-w-md bg-white p-8 sm:p-10 rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100">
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
        <Input
          label="Email / Username"
          type="text"
          name="email"
          id="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email@gmail.com"
          autoComplete="username"
          disabled={pending}
        />
        <PasswordInput
          label="Kata Sandi"
          name="password"
          id="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          autoComplete="current-password"
          disabled={pending}
        />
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

      <DemoAccounts onPick={pickDemo} />

      <p className="mt-8 text-center text-xs text-slate-400">Kementerian Pendidikan Tinggi, Riset, dan Teknologi × LPDP</p>
    </div>
  );
};
