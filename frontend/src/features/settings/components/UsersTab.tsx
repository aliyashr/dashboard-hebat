import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Shield,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  useCreateOrgUser,
  useOrgUsers,
  useResetOrgUserPassword,
  useUpdateOrgUser,
} from '../../../hooks/queries/org';
import type { OrgUser, OrgUserInput, OrgUserPatch } from '../../../types/org';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Pagination } from '../../../components/ui/Pagination';
import { PasswordInput } from '../../../components/ui/PasswordInput';

export const UsersTab: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);

  // Modals state
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<OrgUser | null>(null);
  const [resettingUser, setResettingUser] = useState<OrgUser | null>(null);

  // Feedback notifications
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filterParam =
    activeFilter === 'active' ? true : activeFilter === 'inactive' ? false : undefined;

  const { data: usersData, isLoading } = useOrgUsers({
    search: searchQuery || undefined,
    is_active: filterParam,
    page,
    limit: 10,
  });

  const createUserMutation = useCreateOrgUser();
  const updateUserMutation = useUpdateOrgUser();
  const resetPasswordMutation = useResetOrgUserPassword();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchTerm.trim());
    setPage(1);
  };

  const users = usersData?.data ?? [];
  const meta = usersData?.meta ?? { page: 1, limit: 10, total: 0, total_pages: 1 };

  return (
    <div className="space-y-6">
      {/* Alert Banner */}
      {successMessage && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-600 hover:text-emerald-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMessage && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            onClick={() => setErrorMessage(null)}
            className="text-red-600 hover:text-red-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Control Bar: Search, Filter, Add User */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama atau email pengguna..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Cari
          </Button>
        </form>

        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setActiveFilter('all');
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 transition-all ${
                activeFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('active');
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 transition-all ${
                activeFilter === 'active'
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Aktif
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveFilter('inactive');
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 transition-all ${
                activeFilter === 'inactive'
                  ? 'bg-white text-slate-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nonaktif
            </button>
          </div>

          <Button
            type="button"
            onClick={() => {
              setErrorMessage(null);
              setSuccessMessage(null);
              setAddUserOpen(true);
            }}
            className="flex items-center gap-1.5 shadow-sm"
            size="sm"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Pengguna</span>
          </Button>
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-700">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Nama & Email</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Peran Sistem</th>
                <th className="px-5 py-3.5">Unit Kerja</th>
                <th className="px-5 py-3.5">Izin Program</th>
                <th className="px-5 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Memuat daftar pengguna...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Tidak ada pengguna yang sesuai kriteria pencarian.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{u.name}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">{u.email}</div>
                    </td>
                    <td className="px-5 py-4">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
                          <UserCheck className="h-3.5 w-3.5" />
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-500 border border-slate-200">
                          <UserX className="h-3.5 w-3.5" />
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      {u.is_system_admin ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 border border-blue-200">
                          <Shield className="h-3.5 w-3.5" />
                          Admin Sistem
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">Pengguna Biasa</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                        {u.memberships_count} unit
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {u.permissions_summary.length > 0 ? (
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {u.permissions_summary.slice(0, 2).map((p) => (
                            <span
                              key={`${p.permission}-${p.scope ?? 'all'}`}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
                            >
                              {p.permission}
                              {p.scope ? ` (${p.scope})` : ''}
                            </span>
                          ))}
                          {u.permissions_summary.length > 2 && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-500">
                              +{u.permissions_summary.length - 2}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">–</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMessage(null);
                            setSuccessMessage(null);
                            setEditingUser(u);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Ubah data pengguna"
                        >
                          <Pencil className="h-3.5 w-3.5 text-slate-500" />
                          <span>Ubah</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMessage(null);
                            setSuccessMessage(null);
                            setResettingUser(u);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                          title="Reset kata sandi"
                        >
                          <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                          <span>Reset Sandi</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={meta.page}
          totalPages={Math.ceil(meta.total / (meta.limit || 1)) || 1}
          onChange={(p) => setPage(p)}
        />
      </div>

      {/* Modal: Tambah Pengguna */}
      {addUserOpen && (
        <AddUserModal
          open={addUserOpen}
          onClose={() => setAddUserOpen(false)}
          onSubmit={async (data) => {
            try {
              await createUserMutation.mutateAsync(data);
              setSuccessMessage(`Pengguna "${data.name}" berhasil ditambahkan.`);
              setAddUserOpen(false);
            } catch (err: any) {
              setErrorMessage(
                err?.response?.data?.message || err?.message || 'Gagal menambahkan pengguna.'
              );
            }
          }}
          isLoading={createUserMutation.isPending}
        />
      )}

      {/* Modal: Ubah Pengguna */}
      {editingUser && (
        <EditUserModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSubmit={async (patch) => {
            try {
              await updateUserMutation.mutateAsync({ id: editingUser.id, patch });
              setSuccessMessage(`Data pengguna "${editingUser.name}" berhasil diperbarui.`);
              setEditingUser(null);
            } catch (err: any) {
              setErrorMessage(
                err?.response?.data?.message || err?.message || 'Gagal memperbarui pengguna.'
              );
            }
          }}
          isLoading={updateUserMutation.isPending}
        />
      )}

      {/* Modal: Reset Password */}
      {resettingUser && (
        <ResetPasswordModal
          user={resettingUser}
          onClose={() => setResettingUser(null)}
          onSubmit={async (password) => {
            try {
              await resetPasswordMutation.mutateAsync({ id: resettingUser.id, password });
              setSuccessMessage(`Kata sandi untuk "${resettingUser.name}" berhasil direset.`);
              setResettingUser(null);
            } catch (err: any) {
              setErrorMessage(
                err?.response?.data?.message || err?.message || 'Gagal mereset kata sandi.'
              );
            }
          }}
          isLoading={resetPasswordMutation.isPending}
        />
      )}
    </div>
  );
};

// --- Subcomponents (Modals) ---

const AddUserModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSubmit: (data: OrgUserInput) => Promise<void>;
  isLoading: boolean;
}> = ({ open, onClose, onSubmit, isLoading }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSystemAdmin, setIsSystemAdmin] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Nama wajib diisi.');
    if (!email.trim()) return setErr('Email wajib diisi.');
    if (password.length < 8) return setErr('Kata sandi minimal 8 karakter.');
    setErr(null);
    await onSubmit({ name: name.trim(), email: email.trim(), password, isSystemAdmin });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Tambah Pengguna Baru</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap</label>
            <Input
              type="text"
              required
              placeholder="Contoh: Budi Santoso"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Email</label>
            <Input
              type="email"
              required
              placeholder="nama@lpdp.go.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kata Sandi Awal (min. 8 karakter)
            </label>
            <PasswordInput
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input
              type="checkbox"
              id="adminCheckbox"
              checked={isSystemAdmin}
              onChange={(e) => setIsSystemAdmin(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <label htmlFor="adminCheckbox" className="text-xs font-semibold text-slate-800">
              Jadikan Administrator Sistem (Akses Penuh Pengaturan)
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading}>
              Simpan Pengguna
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

const EditUserModal: React.FC<{
  user: OrgUser;
  onClose: () => void;
  onSubmit: (patch: OrgUserPatch) => Promise<void>;
  isLoading: boolean;
}> = ({ user, onClose, onSubmit, isLoading }) => {
  const [name, setName] = useState(user.name);
  const [isActive, setIsActive] = useState(user.is_active);
  const [isSystemAdmin, setIsSystemAdmin] = useState(user.is_system_admin);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Nama tidak boleh kosong.');
    setErr(null);
    await onSubmit({ name: name.trim(), isActive, isSystemAdmin });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Ubah Data Pengguna</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && (
          <div className="mt-4 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap</label>
            <Input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
            <Input type="email" disabled value={user.email} className="bg-slate-50 text-slate-500" />
            <p className="mt-1 text-[11px] text-slate-400">Email akun tidak dapat diubah.</p>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-xs font-semibold text-slate-800">
                Akun Aktif (Bisa login dan mengakses sistem)
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isSystemAdmin}
                onChange={(e) => setIsSystemAdmin(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-xs font-semibold text-slate-800">
                Administrator Sistem (Akses menu Pengaturan)
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading}>
              Perbarui Data
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

const ResetPasswordModal: React.FC<{
  user: OrgUser;
  onClose: () => void;
  onSubmit: (password: string) => Promise<void>;
  isLoading: boolean;
}> = ({ user, onClose, onSubmit, isLoading }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setErr('Kata sandi minimal 8 karakter.');
    if (password !== confirmPassword) return setErr('Konfirmasi kata sandi tidak cocok.');
    setErr(null);
    await onSubmit(password);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Reset Kata Sandi Pengguna</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-600">
          Mereset kata sandi untuk <strong className="text-slate-800">{user.name}</strong> ({user.email}).
        </p>

        {err && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Kata Sandi Baru (min. 8 karakter)
            </label>
            <PasswordInput
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Ulangi Kata Sandi Baru
            </label>
            <PasswordInput
              required
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading}>
              Reset Kata Sandi
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
