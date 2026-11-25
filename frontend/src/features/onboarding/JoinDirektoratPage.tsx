import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Alert } from '../../components/ui/Alert';
import { getErrorMessage } from '../../lib/api';
import { useJoinDirektorat, useJoinOptions, useVerifyJoinPin } from '../../hooks/queries/onboarding';
import type { VerifyPinResult } from '../../types/onboarding';
import { PinInput } from './components/PinInput';

const PIN_LENGTH = 5;

const primaryButton =
  'flex h-14 w-full items-center justify-center rounded-2xl text-base font-semibold text-white transition ' +
  'bg-[#0b2447] hover:bg-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 ' +
  'disabled:cursor-not-allowed disabled:bg-[#8a96ab] disabled:hover:bg-[#8a96ab]';
const textLink = 'text-base font-semibold text-[#0b2447] underline underline-offset-4 hover:text-brand-700';

/**
 * Akun Google baru: isi nama dan PIN direktorat (direktorat dikenali dari PIN), lalu pilih tim (bergabung sebagai
 * Anggota). Hanya diminta sekali; setelah bergabung, login berikutnya langsung masuk.
 */
export const JoinDirektoratPage: React.FC = () => {
  const { isAuthenticated, isLoading: authLoading, user, logout } = useAuth();
  const navigate = useNavigate();
  const options = useJoinOptions(isAuthenticated);
  const verifyMutation = useVerifyJoinPin();
  const joinMutation = useJoinDirektorat();

  const [name, setName] = useState(user?.name ?? '');
  const [pin, setPin] = useState('');
  const [verified, setVerified] = useState<VerifyPinResult | null>(null);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.name) setName((current) => current || user.name || '');
  }, [user?.name]);

  if (!authLoading && !isAuthenticated) return <Navigate to="/login" replace />;
  if (options.data && !options.data.join_required) return <Navigate to="/" replace />;

  const cleanName = name.trim().replace(/\s+/g, ' ');
  const canVerify = cleanName.length >= 2 && pin.length === PIN_LENGTH && !verifyMutation.isPending;

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (cleanName.length < 2) return setFormError('Isi nama Anda.');
    if (pin.length !== PIN_LENGTH) return setFormError(`Isi ${PIN_LENGTH} digit PIN.`);
    verifyMutation.mutate(pin, {
      onSuccess: (result) => {
        setVerified(result);
        setTeamId(result.teams.length === 1 ? result.teams[0].id : null);
      },
    });
  };

  const isAdminPin = verified?.kind === 'ADMIN';

  const handleJoin = () => {
    setFormError(null);
    if (!verified) return;
    if (!isAdminPin && !teamId) return setFormError('Pilih tim Anda.');
    joinMutation.mutate(
      { pin, name: cleanName, ...(isAdminPin ? {} : { unitId: teamId ?? undefined }) },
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
    <div className="relative min-h-screen overflow-hidden bg-[#fbfcfe]">
      {/* Bidang dekoratif biru muda di sisi kanan */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] bg-[#eef3fb] lg:block"
        style={{ clipPath: 'polygon(30% 14%, 100% 10%, 100% 100%, 46% 100%)' }}
      />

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

          <section className="rounded-[28px] bg-[#f3f6fb] p-6 shadow-[0_24px_60px_-32px_rgba(11,36,71,0.35)] sm:p-10">
            {!verified ? (
              <>
                <h2 className="text-3xl font-bold tracking-tight text-[#0b2447] sm:text-4xl">Bergabung</h2>
                <p className="mt-4 text-base leading-relaxed text-slate-600">
                  Masuk sebagai <strong className="break-all font-semibold text-[#0b2447]">{user?.email}</strong>. Masukkan PIN
                  dari admin. PIN menentukan unit asal Anda (direktorat, Setditjen, atau Admin) dan hanya diminta sekali untuk mendaftar.
                </p>

                {errorMessage && (
                  <div className="mt-6">
                    <Alert variant="error" title="Belum berhasil">
                      {errorMessage}
                    </Alert>
                  </div>
                )}

                <form onSubmit={handleVerify} className="mt-8 space-y-7">
                  <div>
                    <label htmlFor="join-name" className="mb-3 block text-base font-semibold text-[#0b2447]">
                      Nama
                    </label>
                    <input
                      id="join-name"
                      type="text"
                      autoComplete="name"
                      value={name}
                      maxLength={120}
                      onChange={(e) => setName(e.target.value)}
                      disabled={verifyMutation.isPending}
                      className="h-14 w-full rounded-2xl border border-slate-300 bg-white px-5 text-base text-[#0b2447] transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label htmlFor="join-pin" className="mb-3 block text-base font-semibold text-[#0b2447]">
                      PIN
                    </label>
                    <PinInput id="join-pin" value={pin} onChange={setPin} length={PIN_LENGTH} disabled={verifyMutation.isPending} />
                  </div>

                  <button type="submit" className={primaryButton} disabled={!canVerify}>
                    {verifyMutation.isPending ? 'Memeriksa PIN...' : 'Gabung'}
                  </button>
                </form>

                <button type="button" onClick={logout} className={`mt-8 ${textLink}`}>
                  Keluar dan ganti akun Google
                </button>
              </>
            ) : (
              <>
                <h2 className="text-3xl font-bold tracking-tight text-[#0b2447] sm:text-4xl">
                  {isAdminPin ? 'Gabung sebagai Admin' : 'Pilih tim'}
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-600">
                  {isAdminPin ? (
                    <>
                      PIN cocok dengan <strong className="font-semibold text-[#0b2447]">Administrator</strong>. Anda akan mendapat
                      akses penuh, termasuk Monitoring dan Pengaturan.
                    </>
                  ) : (
                    <>
                      PIN cocok dengan <strong className="font-semibold text-[#0b2447]">{verified.direktorat_name}</strong>. Pilih
                      tim tempat Anda bekerja. Anda bergabung sebagai Anggota.
                    </>
                  )}
                </p>

                {errorMessage && (
                  <div className="mt-6">
                    <Alert variant="error" title="Belum berhasil">
                      {errorMessage}
                    </Alert>
                  </div>
                )}

                {isAdminPin ? null : verified.teams.length === 0 ? (
                  <p className="mt-8 rounded-2xl bg-white px-5 py-4 text-base text-slate-700">
                    Direktorat ini belum punya tim aktif. Hubungi admin untuk dibuatkan tim.
                  </p>
                ) : (
                  <div className="mt-8 grid max-h-[20rem] gap-2 overflow-y-auto pr-1" role="radiogroup" aria-label="Tim">
                    {verified.teams.map((team) => {
                      const selected = teamId === team.id;
                      return (
                        <button
                          key={team.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setTeamId(team.id)}
                          className={`flex min-h-14 items-center gap-3 rounded-2xl border bg-white px-5 py-3 text-left transition ${
                            selected ? 'border-brand-600 ring-2 ring-brand-600/20' : 'border-slate-300 hover:border-slate-400'
                          }`}
                        >
                          <span className="flex-1 text-base font-medium text-[#0b2447]">{team.name}</span>
                          {selected && <Check className="h-5 w-5 text-brand-600" aria-hidden />}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  className={`mt-8 ${primaryButton}`}
                  onClick={handleJoin}
                  disabled={(!isAdminPin && !teamId) || joinMutation.isPending}
                >
                  {joinMutation.isPending ? 'Menyimpan...' : isAdminPin ? 'Gabung sebagai Admin' : 'Gabung ke tim'}
                </button>

                <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
                  <button type="button" onClick={backToPin} className={textLink} disabled={joinMutation.isPending}>
                    Ubah PIN
                  </button>
                  <button type="button" onClick={logout} className={textLink}>
                    Keluar dan ganti akun Google
                  </button>
                </div>
              </>
            )}
          </section>
        </main>
      </div>
    </div>
  );
};
