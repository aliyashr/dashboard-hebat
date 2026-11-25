import React, { useState } from 'react';
import { CheckCircle2, KeyRound, ShieldAlert } from 'lucide-react';
import { useJoinPins, useSetJoinPin } from '../../../hooks/queries/onboarding';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { PasswordInput } from '../../../components/ui/PasswordInput';
import { getErrorMessage } from '../../../lib/api';
import type { JoinPinStatus } from '../../../types/onboarding';

const LABELS: Record<string, string> = { SETDITJEN: 'Setditjen', ADMIN: 'Admin' };

const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : null;

const PinRow: React.FC<{ item: JoinPinStatus }> = ({ item }) => {
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const mutation = useSetJoinPin();

  const save = (value: string | null) => {
    setMessage(null);
    mutation.mutate(
      { direktorat: item.direktorat, pin: value },
      {
        onSuccess: (result) => {
          setPin('');
          setMessage(
            result.pin_active
              ? item.direktorat === 'ADMIN'
                ? 'PIN Admin disimpan. Bagikan hanya ke pimpinan yang memegang Pengaturan.'
                : 'PIN baru disimpan. Bagikan ke pegawai unit ini.'
              : 'PIN dinonaktifkan.',
          );
        },
      },
    );
  };

  return (
    <li className="space-y-3 py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-base font-semibold text-slate-900">{LABELS[item.direktorat] ?? item.direktorat}</p>
          <p className="text-sm text-slate-600">{item.name}</p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            item.pin_active ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600'
          }`}
        >
          {item.pin_active ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <ShieldAlert className="h-3.5 w-3.5" aria-hidden />}
          {item.pin_active ? `Aktif, diganti ${formatDate(item.updated_at)}` : 'Belum aktif'}
        </span>
      </div>

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!/^\d{5}$/.test(pin)) return setMessage('PIN harus tepat 5 digit angka.');
          save(pin);
        }}
      >
        <div className="flex-1">
        <PasswordInput
          aria-label={`PIN baru ${item.direktorat}`}
          inputMode="numeric"
          autoComplete="new-password"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 5))}
          placeholder={item.pin_active ? 'PIN baru (mengganti PIN lama)' : 'PIN baru, 5 digit'}
          className="min-h-11 rounded-xl border-2 border-slate-300 px-4 pr-11 text-sm tracking-widest focus:border-brand-600"
        />
        </div>
        <Button type="submit" variant="primary" isLoading={mutation.isPending} disabled={!pin}>
          Simpan PIN
        </Button>
        {item.pin_active && (
          <Button type="button" variant="outline" onClick={() => save(null)} disabled={mutation.isPending}>
            Nonaktifkan
          </Button>
        )}
      </form>

      {mutation.isError && <p className="text-sm text-red-700">{getErrorMessage(mutation.error)}</p>}
      {message && !mutation.isError && <p className="text-sm text-slate-600">{message}</p>}
    </li>
  );
};

/** Pengaturan > PIN Direktorat: PIN bergabung untuk akun yang login lewat Google. */
export const JoinPinsTab: React.FC = () => {
  const { data, isLoading, isError, error } = useJoinPins();

  return (
    <div className="max-w-2xl space-y-6">
      <div className="panel space-y-5 p-7">
        <div className="border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-brand-600" aria-hidden />
            <h3 className="text-base font-bold text-slate-900">PIN Bergabung</h3>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Semua pengguna masuk lewat Google. Saat pertama kali masuk, pengguna memasukkan PIN; unit dikenali dari PIN. PIN
            direktorat dan Setditjen: pengguna memilih tim dan bergabung sebagai Anggota. PIN Admin: pengguna langsung menjadi
            Administrator. PIN tepat 5 digit, berbeda untuk tiap unit, dan hanya diminta sekali. Mengganti PIN tidak mengeluarkan
            pengguna yang sudah bergabung.
          </p>
        </div>

        <Alert variant="warning" title="Perlakukan PIN seperti kata sandi">
          Siapa pun yang tahu PIN direktorat bisa mengubah program direktorat itu; PIN Setditjen bisa mengubah semua program;
          PIN Admin memberi akses penuh termasuk halaman ini. Bagikan seperlunya, ganti PIN bila bocor, dan keluarkan pengguna yang
          tidak berhak lewat tab Pengguna atau Struktur &amp; Keanggotaan.
        </Alert>

        {isLoading && <p className="text-sm text-slate-500">Memuat status PIN...</p>}
        {isError && <p className="text-sm text-red-700">{getErrorMessage(error)}</p>}
        <ul className="divide-y divide-slate-100">
          {(data ?? []).map((item) => (
            <PinRow key={item.direktorat} item={item} />
          ))}
        </ul>
      </div>
    </div>
  );
};
