// Milik Jalur C. Profil (tim & izin saya, ubah nama & kata sandi).
import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Lock,
  Save,
  Shield,
  User,
  X,
} from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { useAccess } from '../../hooks/useAccess';
import { accessRoleLabel } from '../../components/layout/AppTopNav';
import { useChangeMyPassword, useUpdateMyProfile } from '../../hooks/queries/profile';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PasswordInput } from '../../components/ui/PasswordInput';

export const ProfilePage: React.FC = () => {
  const { access } = useAccess();

  // Name form state
  const [name, setName] = useState('');
  const [nameSuccess, setNameSuccess] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const updateProfileMut = useUpdateMyProfile();
  const changePasswordMut = useChangeMyPassword();

  useEffect(() => {
    if (access?.user?.name) {
      setName(access.user.name);
    }
  }, [access?.user?.name]);

  const handleUpdateName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameSuccess(null);
    setNameError(null);

    if (!name.trim()) {
      return setNameError('Nama tidak boleh kosong.');
    }

    try {
      await updateProfileMut.mutateAsync({ name: name.trim() });
      setNameSuccess('Nama profil berhasil diperbarui.');
    } catch (err: any) {
      setNameError(
        err?.response?.data?.message || err?.message || 'Gagal memperbarui nama profil.'
      );
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSuccess(null);
    setPwError(null);

    if (!currentPassword) {
      return setPwError('Kata sandi saat ini wajib diisi.');
    }
    if (newPassword.length < 8) {
      return setPwError('Kata sandi baru minimal 8 karakter.');
    }
    if (newPassword !== confirmPassword) {
      return setPwError('Konfirmasi kata sandi baru tidak cocok.');
    }

    try {
      await changePasswordMut.mutateAsync({ currentPassword, newPassword });
      setPwSuccess('Kata sandi berhasil diubah.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPwError(
        err?.response?.data?.message || err?.message || 'Gagal mengubah kata sandi.'
      );
    }
  };

  return (
    <AppShell
      header={{
        breadcrumb: ['Profil'],
        title: access?.user.name ?? 'Profil Saya',
        description: access?.user.email,
      }}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card 1: Data Diri & Ubah Nama */}
        <section className="panel p-7 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <User className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-bold text-slate-900">Informasi Akun & Data Diri</h2>
          </div>

          {nameSuccess && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{nameSuccess}</span>
              </div>
              <button onClick={() => setNameSuccess(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {nameError && (
            <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                <span>{nameError}</span>
              </div>
              <button onClick={() => setNameError(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <form onSubmit={handleUpdateName} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Email</label>
              <Input
                type="email"
                disabled
                value={access?.user.email ?? ''}
                className="bg-slate-50 text-slate-500 font-mono text-xs"
              />
              <p className="mt-1 text-xs text-slate-400">Email akun dikelola oleh administrator.</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap</label>
              <Input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama Anda"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="text-xs text-slate-500">
                Peran Sistem: <strong className="text-slate-800">{accessRoleLabel(access)}</strong>
              </div>
              <Button
                type="submit"
                size="sm"
                isLoading={updateProfileMut.isPending}
                className="flex items-center gap-1.5 shadow-sm"
              >
                <Save className="h-4 w-4" />
                <span>Simpan Nama</span>
              </Button>
            </div>
          </form>
        </section>

        {/* Card 2: Ubah Kata Sandi */}
        <section className="panel p-7 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Lock className="h-5 w-5 text-brand-600" />
            <h2 className="text-base font-bold text-slate-900">Ubah Kata Sandi</h2>
          </div>

          {pwSuccess && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{pwSuccess}</span>
              </div>
              <button onClick={() => setPwSuccess(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {pwError && (
            <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                <span>{pwError}</span>
              </div>
              <button onClick={() => setPwError(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kata Sandi Saat Ini
              </label>
              <PasswordInput
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kata Sandi Baru (min. 8 karakter)
              </label>
              <PasswordInput
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ulangi Kata Sandi Baru
              </label>
              <PasswordInput
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div className="flex items-center justify-end pt-2">
              <Button
                type="submit"
                size="sm"
                isLoading={changePasswordMut.isPending}
                className="flex items-center gap-1.5 shadow-sm"
              >
                <KeyRound className="h-4 w-4" />
                <span>Ubah Kata Sandi</span>
              </Button>
            </div>
          </form>
        </section>

        {/* Card 3: Tim & Unit Saya (Read-only) */}
        <section className="panel p-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Tim & Unit Saya</h2>
              <p className="text-xs text-slate-500">Daftar unit organisasi tempat Anda terdaftar</p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
              {access?.memberships.length ?? 0} unit
            </span>
          </div>

          {access?.memberships.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {access.memberships.map((m) => (
                <li key={m.unit_id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <span className="font-semibold text-slate-800">{m.unit_name}</span>
                    <span className="block text-xs text-slate-400 font-mono mt-0.5">
                      ID: {m.unit_id}
                    </span>
                  </div>
                  <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800 border border-blue-200">
                    {m.role}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-slate-400 italic">
              Anda belum terdaftar dalam unit organisasi manapun. Hubungi administrator sistem untuk
              menambahkan keanggotaan.
            </p>
          )}
        </section>

        {/* Card 4: Hak program (diturunkan dari unit utama, read-only) */}
        <section className="panel p-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Hak Program Saya</h2>
              <p className="text-xs text-slate-500">
                Semua pengguna melihat semua program. Hak mengubah mengikuti unit utama Anda.
              </p>
            </div>
            <Shield className="h-5 w-5 text-slate-400" />
          </div>
          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-xs font-medium text-slate-800">Unit utama</dt>
              <dd className="text-xs font-bold text-slate-700">
                {access?.user.is_system_admin ? 'Admin' : access?.main_unit?.name ?? 'Belum ada'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-xs font-medium text-slate-800">Mengubah program</dt>
              <dd className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                {access?.program_scope.write === 'ALL'
                  ? 'Semua direktorat'
                  : access?.program_scope.write.length
                    ? access.program_scope.write.join(', ')
                    : 'Tidak ada (hanya melihat)'}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </AppShell>
  );
};
