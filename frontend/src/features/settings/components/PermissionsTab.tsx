import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Info,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  usePermissionsGrid,
  useReplaceUserPermissions,
} from '../../../hooks/queries/org';
import type { PermissionGrant, UserPermissionsRow } from '../../../types/org';
import type { AppPermission, Direktorat } from '../../../types/access';
import { Button } from '../../../components/ui/Button';
import { Pagination } from '../../../components/ui/Pagination';

interface PermissionCol {
  id: AppPermission;
  shortLabel: string;
  label: string;
  hasScope: boolean;
}

const PERMISSION_COLUMNS: PermissionCol[] = [
  { id: 'PROGRAM_VIEW', shortLabel: 'Lihat Prog', label: 'Lihat Program & Proposal', hasScope: true },
  { id: 'PROGRAM_MANAGE', shortLabel: 'Kelola Prog', label: 'Kelola Program', hasScope: true },
  { id: 'PROGRAM_STAGE_UPDATE', shortLabel: 'Tahap Prog', label: 'Update Tahap Program', hasScope: true },
  { id: 'PROPOSAL_UPLOAD', shortLabel: 'Upload Prop', label: 'Upload Proposal', hasScope: true },
  { id: 'PROPOSAL_STAGE_UPDATE', shortLabel: 'Tahap Prop', label: 'Update Tahap Proposal', hasScope: true },
  { id: 'PENCAIRAN_UPDATE', shortLabel: 'Pencairan', label: 'Update Pencairan', hasScope: true },
  { id: 'KNOWLEDGE_VIEW', shortLabel: 'Knowledge', label: 'Lihat Research Knowledge', hasScope: false },
];

const SCOPES: { value: Direktorat | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'DPPM', label: 'DPPM' },
  { value: 'DHK', label: 'DHK' },
  { value: 'DBTPP', label: 'DBTPP' },
];

export const PermissionsTab: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  // Notifications
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: gridData, isLoading } = usePermissionsGrid({
    search: searchQuery || undefined,
    page,
  });

  const replaceMut = useReplaceUserPermissions();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchQuery(searchTerm.trim());
    setPage(1);
  };

  const rows = gridData?.data ?? [];
  const meta = gridData?.meta ?? { page: 1, limit: 10, total: 0, total_pages: 1 };

  return (
    <div className="space-y-4">
      {/* Alert Banner */}
      {successMsg && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-red-600 hover:text-red-800">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Info Card */}
      <div className="flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs text-blue-900">
        <Info className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">Matriks Izin Program & Cakupan Direktorat</p>
          <p className="text-blue-700 leading-relaxed">
            Izin program menentukan hak akses pengguna pada modul Program, Proposal, dan Pencairan.
            Setiap izin dapat dibatasi cakupannya pada direktorat tertentu (DPPM, DHK, DBTPP) atau berlaku
            untuk Semua Direktorat. Klik tombol Simpan pada baris pengguna setelah mengubah izin.
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-4">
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
      </div>

      {/* Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5 min-w-[200px]">Pengguna</th>
                {PERMISSION_COLUMNS.map((col) => (
                  <th key={col.id} className="px-2 py-3.5 text-center min-w-[110px]" title={col.label}>
                    <div>{col.shortLabel}</div>
                  </th>
                ))}
                <th className="px-4 py-3.5 text-right min-w-[100px]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={PERMISSION_COLUMNS.length + 2} className="py-12 text-center text-slate-400">
                    Memuat matriks perizinan...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={PERMISSION_COLUMNS.length + 2} className="py-12 text-center text-slate-400">
                    Tidak ada pengguna ditemukan.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <UserPermissionRowItem
                    key={row.user.id}
                    row={row}
                    onSave={async (newPermissions) => {
                      try {
                        await replaceMut.mutateAsync({
                          userId: row.user.id,
                          input: {
                            permissions: newPermissions.map((p) => ({
                              permission: p.permission,
                              scopeDirektorat: p.scope,
                            })),
                          },
                        });
                        setSuccessMsg(`Izin untuk "${row.user.name}" berhasil disimpan.`);
                      } catch (err: any) {
                        setErrorMsg(
                          err?.response?.data?.message || err?.message || 'Gagal menyimpan izin.'
                        );
                      }
                    }}
                    isSaving={replaceMut.isPending}
                  />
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
    </div>
  );
};

// --- Single Row with Local Draft State ---

const UserPermissionRowItem: React.FC<{
  row: UserPermissionsRow;
  onSave: (permissions: PermissionGrant[]) => Promise<void>;
  isSaving: boolean;
}> = ({ row, onSave, isSaving }) => {
  const [grants, setGrants] = useState<PermissionGrant[]>(row.permissions);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setGrants(row.permissions);
    setIsDirty(false);
  }, [row]);

  const hasPermission = (id: AppPermission) => grants.some((g) => g.permission === id);

  const getScope = (id: AppPermission): Direktorat | 'ALL' => {
    const grant = grants.find((g) => g.permission === id);
    return grant?.scope ?? 'ALL';
  };

  const handleToggle = (id: AppPermission) => {
    setIsDirty(true);
    setGrants((prev) => {
      const exists = prev.some((g) => g.permission === id);
      if (exists) {
        return prev.filter((g) => g.permission !== id);
      } else {
        return [...prev, { permission: id, scope: null }];
      }
    });
  };

  const handleScopeChange = (id: AppPermission, scopeVal: Direktorat | 'ALL') => {
    setIsDirty(true);
    const scope = scopeVal === 'ALL' ? null : scopeVal;
    setGrants((prev) =>
      prev.map((g) => (g.permission === id ? { ...g, scope } : g))
    );
  };

  const handleSave = async () => {
    await onSave(grants);
    setIsDirty(false);
  };

  return (
    <tr className={`hover:bg-slate-50/60 transition-colors ${isDirty ? 'bg-amber-50/30' : ''}`}>
      <td className="px-4 py-3">
        <div className="font-semibold text-slate-900">{row.user.name}</div>
        <div className="text-[11px] text-slate-500 font-mono mt-0.5">{row.user.id}</div>
      </td>

      {PERMISSION_COLUMNS.map((col) => {
        const active = hasPermission(col.id);
        const currentScope = getScope(col.id);

        return (
          <td key={col.id} className="px-2 py-3 text-center">
            <div className="flex flex-col items-center justify-center gap-1">
              <input
                type="checkbox"
                checked={active}
                onChange={() => handleToggle(col.id)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
              />
              {active && col.hasScope ? (
                <select
                  value={currentScope}
                  onChange={(e) =>
                    handleScopeChange(col.id, e.target.value as Direktorat | 'ALL')
                  }
                  className="rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-semibold text-slate-700 focus:border-brand-500 focus:outline-none"
                >
                  {SCOPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              ) : active && !col.hasScope ? (
                <span className="text-[10px] text-slate-400 font-medium">Semua</span>
              ) : (
                <span className="text-[10px] text-slate-300">–</span>
              )}
            </div>
          </td>
        );
      })}

      <td className="px-4 py-3 text-right">
        {isDirty ? (
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            isLoading={isSaving}
            className="flex items-center gap-1 shadow-sm text-xs py-1 px-2.5 bg-brand-600 hover:bg-brand-700"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Simpan</span>
          </Button>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
            <Check className="h-3.5 w-3.5" />
            <span>Tersimpan</span>
          </span>
        )}
      </td>
    </tr>
  );
};
