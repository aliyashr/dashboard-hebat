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
import { accessRoleLabel } from '../../components/layout/AppSidebar';
import { useChangeMyPassword, useUpdateMyProfile } from '../../hooks/queries/profile';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PasswordInput } from '../../components/ui/PasswordInput';

const PERMISSION_LABEL: Record<string, string> = {
  PROGRAM_VIEW: 'Lihat program & proposal',
  PROGRAM_MANAGE: 'Kelola program',
  PROGRAM_STAGE_UPDATE: 'Update tahapan program',
  PROPOSAL_UPLOAD: 'Upload proposal',
  PROPOSAL_STAGE_UPDATE: 'Update tahapan proposal',
  PENCAIRAN_UPDATE: 'Update pencairan',
  KNOWLEDGE_VIEW: 'Lihat Research Knowledge',
};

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
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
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
              <p className="mt-1 text-[11px] text-slate-400">Email akun dikelola oleh administrator.</p>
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
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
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
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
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

        {/* Card 4: Izin Program Saya (Read-only) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Izin Program Saya</h2>
              <p className="text-xs text-slate-500">
                Hak akses teknis untuk mengelola data program dan antrean
              </p>
            </div>
            <Shield className="h-5 w-5 text-slate-400" />
          </div>

          {access?.permissions.length ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {access.permissions.map((p) => (
                <li
                  key={`${p.permission}-${p.scope ?? 'ALL'}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span className="text-slate-800 font-medium text-xs">
                    {PERMISSION_LABEL[p.permission] ?? p.permission}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                    {p.scope ? `Direktorat ${p.scope}` : 'Semua Direktorat'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-xs text-slate-400 italic">
              Anda tidak memiliki izin khusus pada program strategis.
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
};
