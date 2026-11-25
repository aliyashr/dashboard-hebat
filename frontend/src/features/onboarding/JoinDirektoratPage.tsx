import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, KeyRound, LogOut, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { PasswordInput } from '../../components/ui/PasswordInput';
import { getErrorMessage } from '../../lib/api';
import { useJoinDirektorat, useJoinOptions, useVerifyJoinPin } from '../../hooks/queries/onboarding';
import type { Direktorat } from '../../types/access';
import type { VerifyPinResult } from '../../types/onboarding';

/**
 * Akun Google baru: pilih direktorat, masukkan PIN dari admin, lalu pilih tim (bergabung sebagai Anggota).
 * Hanya diminta sekali; setelah bergabung, login berikutnya langsung masuk.
 */
export const JoinDirektoratPage: React.FC = () => {
  const { isAuthenticated, isLoading: authLoading, user, logout } = useAuth();
  const navigate = useNavigate();
  const options = useJoinOptions(isAuthenticated);
  const verifyMutation = useVerifyJoinPin();
  const joinMutation = useJoinDirektorat();

  const [direktorat, setDirektorat] = useState<Direktorat | null>(null);
  const [pin, setPin] = useState('');
  const [verified, setVerified] = useState<VerifyPinResult | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  if (!authLoading && !isAuthenticated) return <Navigate to="/login" replace />;
  if (options.data && !options.data.join_required) return <Navigate to="/" replace />;

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!direktorat) return setFormError('Pilih direktorat Anda.');
    if (!/^\d{5,12}$/.test(pin)) return setFormError('PIN berupa 5 sampai 12 digit angka.');
    verifyMutation.mutate(
      { direktorat, pin },
      {
        onSuccess: (result) => {
          setVerified(result);
          setTeamId(result.teams.length === 1 ? result.teams[0].id : null);
        },
      },
    );
  };

  const handleJoin = () => {
    setFormError(null);
    if (!verified || !teamId) return setFormError('Pilih tim Anda.');
    joinMutation.mutate(
      { direktorat: verified.direktorat, pin, unitId: teamId },
      { onSuccess: () => navigate('/', { replace: true }) },
    );
  };

  const backToPin = () => {
    setVerified(null);
    setTeamId(null);
    setFormError(null);
    joinMutation.reset();
  };

  const errorMessage =
    formError ||
    (verifyMutation.isError ? getErrorMessage(verifyMutation.error) : null) ||
    (joinMutation.isError ? getErrorMessage(joinMutation.error) : null) ||
    (options.isError ? getErrorMessage(options.error) : null);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 px-4 py-10">
      <div className="panel panel-accent w-full max-w-lg rounded-[28px] p-6 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-500">Masuk sebagai {user?.name || user?.email}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0b2447]">
              {verified ? 'Pilih tim Anda' : 'Gabung ke direktorat'}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {verified
                ? `PIN ${verified.direktorat} benar. Pilih tim tempat Anda bekerja. Anda bergabung sebagai Anggota.`
                : 'Akun Google Anda belum tergabung. Pilih direktorat lalu masukkan PIN dari admin. PIN hanya diminta sekali.'}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Keluar
          </button>
        </div>

        {errorMessage && (
          <div className="mb-5">
            <Alert variant="error" title="Belum berhasil">
              {errorMessage}
            </Alert>
          </div>
        )}

        {!verified ? (
          <form onSubmit={handleVerify} className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-slate-700">Direktorat</legend>
              {options.isLoading && <p className="text-sm text-slate-500">Memuat daftar direktorat...</p>}
              <div className="grid gap-2">
                {(options.data?.direktorats ?? []).map((d) => {
                  const selected = direktorat === d.code;
                  return (
                    <label
                      key={d.code}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition ${
                        selected ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 hover:border-slate-300'
                      } ${d.pin_active ? '' : 'cursor-not-allowed opacity-60'}`}
                    >
                      <input
                        type="radio"
                        name="direktorat"
                        value={d.code}
                        checked={selected}
                        disabled={!d.pin_active || verifyMutation.isPending}
                        onChange={() => setDirektorat(d.code)}
                        className="h-4 w-4 accent-brand-600"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">{d.code}</span>
                        <span className="block text-sm text-slate-600">{d.name}</span>
                        {!d.pin_active && <span className="block text-xs text-slate-500">PIN belum diaktifkan admin</span>}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="relative">
              <label htmlFor="join-pin" className="absolute -top-2 left-3 z-10 bg-white px-1 text-xs font-semibold text-slate-500">
                PIN direktorat
              </label>
              <PasswordInput
                id="join-pin"
                name="pin"
                inputMode="numeric"
                autoComplete="off"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="PIN dari admin"
                disabled={verifyMutation.isPending}
                className="min-h-12 rounded-xl border-2 border-slate-300 px-4 py-2.5 pr-11 text-sm tracking-widest focus:border-brand-600"
              />
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full font-semibold" isLoading={verifyMutation.isPending}>
              <KeyRound className="mr-2 h-4 w-4" aria-hidden />
              Periksa PIN
            </Button>
          </form>
        ) : (
          <div className="space-y-5">
            {verified.teams.length === 0 ? (
              <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-700">
                Direktorat ini belum punya tim aktif. Hubungi admin untuk dibuatkan tim.
              </p>
            ) : (
              <div className="grid max-h-[22rem] gap-2 overflow-y-auto pr-1">
                {verified.teams.map((team) => {
                  const selected = teamId === team.id;
                  return (
                    <button
                      key={team.id}
                      type="button"
                      onClick={() => setTeamId(team.id)}
                      aria-pressed={selected}
                      className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                        selected ? 'border-brand-600 bg-brand-50/60' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <Users className="h-4 w-4 shrink-0 text-slate-500" aria-hidden />
                      <span className="flex-1 text-sm font-medium text-slate-900">{team.name}</span>
                      {selected && <Check className="h-4 w-4 text-brand-600" aria-hidden />}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button type="button" variant="secondary" size="lg" className="sm:w-auto" onClick={backToPin} disabled={joinMutation.isPending}>
                <ArrowLeft className="mr-2 h-4 w-4" aria-hidden />
                Kembali
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="flex-1 font-semibold"
                onClick={handleJoin}
                isLoading={joinMutation.isPending}
                disabled={!teamId}
              >
                Gabung ke tim
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
