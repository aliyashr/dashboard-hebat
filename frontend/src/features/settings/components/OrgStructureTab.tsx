import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FolderGit2,
  FolderPlus,
  MoveRight,
  Pencil,
  Plus,
  Power,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  useAddOrgUnitMember,
  useCreateOrgUnit,
  useMoveOrgUnit,
  useOrgUnitMembers,
  useOrgUnits,
  useOrgUsers,
  useRemoveMembership,
  useSetOrgUnitActive,
  useUpdateMembership,
  useUpdateOrgUnit,
} from '../../../hooks/queries/org';
import type {
  OrgMember,
  OrgUnitInput,
  OrgUnitNode,
  OrgUnitPatch,
} from '../../../types/org';
import type { UnitMemberRole, UnitType } from '../../../types/access';
import type { EditPolicy } from '../../../types/workspace';
import { Button } from '../../../components/ui/Button';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { Input } from '../../../components/ui/Input';

const VALID_UNIT_TYPES: UnitType[] = [
  'DITJEN',
  'DIREKTORAT',
  'SEKRETARIAT',
  'SUBDIREKTORAT',
  'BAGIAN',
  'SUBBAGIAN',
  'TIM',
];

const VALID_ROLES: UnitMemberRole[] = ['PIMPINAN', 'KOORDINATOR', 'ANGGOTA'];
/** Peran Pimpinan hanya untuk unit Ditjen, Direktorat, Sekretariat, dan Bagian (divalidasi juga di backend). */
const PIMPINAN_UNIT_TYPES = ['DITJEN', 'DIREKTORAT', 'SEKRETARIAT', 'BAGIAN'];
const rolesForUnit = (type?: string): UnitMemberRole[] =>
  type && PIMPINAN_UNIT_TYPES.includes(type) ? VALID_ROLES : VALID_ROLES.filter((r) => r !== 'PIMPINAN');

const ROLE_LABELS: Record<UnitMemberRole, string> = {
  PIMPINAN: 'Pimpinan Unit',
  KOORDINATOR: 'Koordinator',
  ANGGOTA: 'Anggota',
};

export const OrgStructureTab: React.FC = () => {
  const [includeInactive, setIncludeInactive] = useState(false);
  const [selectedUnit, setSelectedUnit] = useState<OrgUnitNode | null>(null);
  const [expandedUnitIds, setExpandedUnitIds] = useState<Set<string>>(new Set());

  // Modals state
  const [addUnitModal, setAddUnitModal] = useState<{ open: boolean; parentUnit?: OrgUnitNode }>({
    open: false,
  });
  const [editUnitModal, setEditUnitModal] = useState<{ open: boolean; unit?: OrgUnitNode }>({
    open: false,
  });
  const [moveUnitModal, setMoveUnitModal] = useState<{ open: boolean; unit?: OrgUnitNode }>({
    open: false,
  });
  const [addMemberOpen, setAddMemberOpen] = useState(false);

  // Removing member state
  const [removeCandidate, setRemoveCandidate] = useState<OrgMember | null>(null);
  const [forceRemovePrompt, setForceRemovePrompt] = useState<{
    member: OrgMember;
    activeTasksCount: number;
  } | null>(null);

  // Feedback notifications
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Queries
  const { data: unitsTree, isLoading: loadingUnits } = useOrgUnits(includeInactive);

  // Buka node akar (mis. Ditjen) sekali saat pohon pertama kali dimuat. ID unit berupa UUID dari database.
  const rootsExpanded = useRef(false);
  useEffect(() => {
    if (rootsExpanded.current || !unitsTree?.length) return;
    rootsExpanded.current = true;
    setExpandedUnitIds((prev) => new Set([...prev, ...unitsTree.map((u) => u.id)]));
  }, [unitsTree]);
  const { data: members, isLoading: loadingMembers } = useOrgUnitMembers(selectedUnit?.id);

  // Mutations
  const createUnitMut = useCreateOrgUnit();
  const updateUnitMut = useUpdateOrgUnit();
  const moveUnitMut = useMoveOrgUnit();
  const setActiveMut = useSetOrgUnitActive();
  const addMemberMut = useAddOrgUnitMember();
  const updateMemberMut = useUpdateMembership();
  const removeMemberMut = useRemoveMembership();

  // Flattened list of units for parent selectors
  const flatUnits = useMemo(() => {
    const list: { id: string; name: string; type: string; parentId: string | null }[] = [];
    function traverse(nodes: OrgUnitNode[]) {
      for (const n of nodes) {
        list.push({ id: n.id, name: n.name, type: n.type, parentId: n.parent_id });
        if (n.children?.length) traverse(n.children);
      }
    }
    if (unitsTree) traverse(unitsTree);
    return list;
  }, [unitsTree]);

  // Expand/collapse toggle
  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedUnitIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // Helper to remove member
  const handleRemoveMember = async (member: OrgMember, force = false) => {
    try {
      await removeMemberMut.mutateAsync({ id: member.membership_id, force });
      setSuccessMsg(`Anggota "${member.user.name}" berhasil dikeluarkan dari unit.`);
      setRemoveCandidate(null);
      setForceRemovePrompt(null);
    } catch (err: any) {
      if (err?.response?.status === 409 && err?.response?.data?.data?.active_task_count) {
        setRemoveCandidate(null);
        setForceRemovePrompt({
          member,
          activeTasksCount: err.response.data.data.active_task_count,
        });
      } else {
        setErrorMsg(
          err?.response?.data?.message || err?.message || 'Gagal mengeluarkan anggota dari unit.'
        );
      }
    }
  };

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

      {/* Main Two-Pane Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Pane: Pohon Unit Organisasi */}
        <div className="lg:col-span-5 panel p-6 flex flex-col h-[760px]">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Struktur Organisasi</h2>
              <p className="text-xs text-slate-500">Pilih unit untuk melihat & mengelola anggota</p>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setAddUnitModal({ open: true });
              }}
              className="flex items-center gap-1 shadow-sm"
            >
              <Plus className="h-4 w-4" />
              <span>Unit</span>
            </Button>
          </div>

          <div className="mt-3 flex items-center justify-between px-1 text-xs text-slate-500">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => setIncludeInactive(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>Tampilkan unit nonaktif</span>
            </label>
            <span className="text-slate-400 font-mono text-xs">
              {flatUnits.length} total unit
            </span>
          </div>

          {/* Scrollable Tree View */}
          <div className="mt-3 flex-1 overflow-y-auto pr-1">
            {loadingUnits ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Memuat struktur organisasi...
              </div>
            ) : !unitsTree?.length ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Belum ada struktur organisasi.
              </div>
            ) : (
              <div className="space-y-1">
                {unitsTree.map((rootNode) => (
                  <TreeNodeItem
                    key={rootNode.id}
                    node={rootNode}
                    depth={0}
                    selectedId={selectedUnit?.id}
                    expandedIds={expandedUnitIds}
                    onToggleExpand={toggleExpand}
                    onSelect={(n) => {
                      setSelectedUnit(n);
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    onAddSubUnit={(parent) => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setAddUnitModal({ open: true, parentUnit: parent });
                    }}
                    onEditUnit={(n) => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setEditUnitModal({ open: true, unit: n });
                    }}
                    onMoveUnit={(n) => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setMoveUnitModal({ open: true, unit: n });
                    }}
                    onToggleActive={async (n) => {
                      try {
                        await setActiveMut.mutateAsync({ id: n.id, active: !n.is_active });
                        setSuccessMsg(
                          `Unit "${n.name}" berhasil ${!n.is_active ? 'diaktifkan' : 'dinonaktifkan'}.`
                        );
                        if (selectedUnit?.id === n.id) {
                          setSelectedUnit({ ...n, is_active: !n.is_active });
                        }
                      } catch (err: any) {
                        setErrorMsg(
                          err?.response?.data?.message || err?.message || 'Gagal mengubah status unit.'
                        );
                      }
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Keanggotaan Unit */}
        <div className="lg:col-span-7 panel p-6 flex flex-col h-[760px]">
          {selectedUnit ? (
            <>
              {/* Unit Header Detail */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4 gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                      {selectedUnit.type}
                    </span>
                    {selectedUnit.direktorat_code && (
                      <span className="rounded bg-blue-100 px-2 py-0.5 text-xs font-bold text-blue-800">
                        Direktorat {selectedUnit.direktorat_code}
                      </span>
                    )}
                    {!selectedUnit.is_active && (
                      <span className="rounded bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                        Nonaktif
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 text-lg font-extrabold text-slate-900">{selectedUnit.name}</h3>
                  <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-500">
                    <span className="font-mono">Kode: {selectedUnit.code}</span>
                    <span>•</span>
                    <span>
                      {selectedUnit.has_workspace ? 'Ruang Kerja Aktif' : 'Tanpa Ruang Kerja'}
                    </span>
                    <span>•</span>
                    <span>Kebijakan Tugas: {selectedUnit.task_create_policy}</span>
                  </div>
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setAddMemberOpen(true);
                  }}
                  className="flex items-center gap-1.5 shadow-sm shrink-0"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Tambah Anggota</span>
                </Button>
              </div>

              {/* Members Table */}
              <div className="mt-4 flex-1 overflow-y-auto">
                {loadingMembers ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Memuat daftar anggota...
                  </div>
                ) : !members?.length ? (
                  <div className="py-16 text-center">
                    <Users className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-3 text-sm font-semibold text-slate-700">
                      Belum ada anggota di unit ini
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Klik "Tambah Anggota" di atas untuk menambahkan personel ke unit ini.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm text-slate-700">
                    <thead className="border-b border-slate-100 text-xs font-bold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-2.5">Nama & Email</th>
                        <th className="py-2.5">Peran di Unit</th>
                        <th className="py-2.5">Unit Lain</th>
                        <th className="py-2.5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {members.map((m) => (
                        <tr key={m.membership_id} className="hover:bg-slate-50/50">
                          <td className="py-3">
                            <div className="font-semibold text-slate-900">{m.user.name}</div>
                            <div className="text-xs text-slate-500 font-mono">{m.email}</div>
                          </td>
                          <td className="py-3">
                            <select
                              value={m.role}
                              onChange={async (e) => {
                                const newRole = e.target.value as UnitMemberRole;
                                try {
                                  await updateMemberMut.mutateAsync({
                                    id: m.membership_id,
                                    role: newRole,
                                  });
                                  setSuccessMsg(
                                    `Peran ${m.user.name} diubah menjadi ${ROLE_LABELS[newRole]}.`
                                  );
                                } catch (err: any) {
                                  setErrorMsg(
                                    err?.response?.data?.message ||
                                      err?.message ||
                                      'Gagal memperbarui peran anggota.'
                                  );
                                }
                              }}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                            >
                              {rolesForUnit(selectedUnit?.type).map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                              {!rolesForUnit(selectedUnit?.type).includes(m.role) && (
                                <option value={m.role} disabled>
                                  {ROLE_LABELS[m.role]} (tidak berlaku di tipe unit ini)
                                </option>
                              )}
                            </select>
                          </td>
                          <td className="py-3">
                            {m.other_units?.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {m.other_units.map((ou) => (
                                  <span
                                    key={ou.unit_id}
                                    className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600"
                                    title={`Peran: ${ou.role}`}
                                  >
                                    {ou.name}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">–</span>
                            )}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setErrorMsg(null);
                                setSuccessMsg(null);
                                setRemoveCandidate(m);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                              title="Keluarkan dari unit"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Keluarkan</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center text-center p-8">
              <Building2 className="h-12 w-12 text-slate-300" />
              <h3 className="mt-3 text-base font-bold text-slate-700">Pilih Unit Organisasi</h3>
              <p className="mt-1 text-xs text-slate-400 max-w-sm">
                Klik salah satu unit pada diagram pohon di sebelah kiri untuk melihat informasi detail
                dan mengelola anggotanya.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Tambah Unit */}
      {addUnitModal.open && (
        <AddUnitModal
          open={addUnitModal.open}
          parentUnit={addUnitModal.parentUnit}
          flatUnits={flatUnits}
          onClose={() => setAddUnitModal({ open: false })}
          onSubmit={async (data) => {
            try {
              const res = await createUnitMut.mutateAsync(data);
              setSuccessMsg(`Unit "${res.name}" berhasil dibuat.`);
              setAddUnitModal({ open: false });
            } catch (err: any) {
              setErrorMsg(err?.response?.data?.message || err?.message || 'Gagal membuat unit.');
            }
          }}
          isLoading={createUnitMut.isPending}
        />
      )}

      {/* Modal: Ubah Unit */}
      {editUnitModal.open && editUnitModal.unit && (
        <EditUnitModal
          open={editUnitModal.open}
          unit={editUnitModal.unit}
          onClose={() => setEditUnitModal({ open: false })}
          onSubmit={async (patch) => {
            try {
              const res = await updateUnitMut.mutateAsync({ id: editUnitModal.unit!.id, patch });
              setSuccessMsg(`Unit "${res.name}" berhasil diperbarui.`);
              setEditUnitModal({ open: false });
              if (selectedUnit?.id === editUnitModal.unit!.id) {
                setSelectedUnit(res);
              }
            } catch (err: any) {
              setErrorMsg(
                err?.response?.data?.message || err?.message || 'Gagal memperbarui unit.'
              );
            }
          }}
          isLoading={updateUnitMut.isPending}
        />
      )}

      {/* Modal: Pindah Parent Unit */}
      {moveUnitModal.open && moveUnitModal.unit && (
        <MoveUnitModal
          open={moveUnitModal.open}
          unit={moveUnitModal.unit}
          flatUnits={flatUnits}
          onClose={() => setMoveUnitModal({ open: false })}
          onSubmit={async (newParentId) => {
            try {
              const res = await moveUnitMut.mutateAsync({
                id: moveUnitModal.unit!.id,
                parentId: newParentId,
              });
              setSuccessMsg(`Unit "${res.name}" berhasil dipindahkan.`);
              setMoveUnitModal({ open: false });
              if (selectedUnit?.id === moveUnitModal.unit!.id) {
                setSelectedUnit(res);
              }
            } catch (err: any) {
              setErrorMsg(
                err?.response?.data?.message || err?.message || 'Gagal memindahkan unit.'
              );
            }
          }}
          isLoading={moveUnitMut.isPending}
        />
      )}

      {/* Modal: Tambah Anggota ke Unit */}
      {addMemberOpen && selectedUnit && (
        <AddMemberModal
          open={addMemberOpen}
          unit={selectedUnit}
          onClose={() => setAddMemberOpen(false)}
          onSubmit={async (userId, role) => {
            try {
              await addMemberMut.mutateAsync({ unitId: selectedUnit.id, userId, role });
              setSuccessMsg(`Anggota berhasil ditambahkan ke unit "${selectedUnit.name}".`);
              setAddMemberOpen(false);
            } catch (err: any) {
              setErrorMsg(
                err?.response?.data?.message || err?.message || 'Gagal menambahkan anggota.'
              );
            }
          }}
          isLoading={addMemberMut.isPending}
        />
      )}

      {/* Confirm Modal: Keluarkan Anggota Normal */}
      {removeCandidate && (
        <ConfirmModal
          open={!!removeCandidate}
          title="Keluarkan Anggota"
          message={
            <span>
              Apakah Anda yakin ingin mengeluarkan{' '}
              <strong className="text-slate-900">{removeCandidate.user.name}</strong> dari unit{' '}
              <strong className="text-slate-900">{selectedUnit?.name}</strong>?
            </span>
          }
          confirmLabel="Keluarkan"
          confirmButtonClassName="bg-red-600 hover:bg-red-700"
          onConfirm={() => handleRemoveMember(removeCandidate, false)}
          onCancel={() => setRemoveCandidate(null)}
          busy={removeMemberMut.isPending}
        />
      )}

      {/* Modal Peringatan: Anggota Masih Punya Tugas Aktif (Force Remove) */}
      {forceRemovePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-amber-200">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900">
                  Pengguna Memiliki Tugas Aktif
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  <strong className="text-slate-800">{forceRemovePrompt.member.user.name}</strong>{' '}
                  saat ini masih tercatat sebagai PIC pada{' '}
                  <strong className="text-amber-700">
                    {forceRemovePrompt.activeTasksCount} tugas aktif
                  </strong>{' '}
                  di unit ini.
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  Jika Anda tetap mengeluarkannya (Paksa), tugas akan tetap tersimpan dan PIC akan
                  ditandai "bukan anggota".
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setForceRemovePrompt(null)}
                disabled={removeMemberMut.isPending}
              >
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                className="bg-amber-600 hover:bg-amber-700 text-white"
                onClick={() => handleRemoveMember(forceRemovePrompt.member, true)}
                isLoading={removeMemberMut.isPending}
              >
                Tetap Keluarkan (Paksa)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// --- Recursive Tree Node Item ---

const TreeNodeItem: React.FC<{
  node: OrgUnitNode;
  depth: number;
  selectedId?: string;
  expandedIds: Set<string>;
  onToggleExpand: (id: string, e: React.MouseEvent) => void;
  onSelect: (node: OrgUnitNode) => void;
  onAddSubUnit: (parent: OrgUnitNode) => void;
  onEditUnit: (node: OrgUnitNode) => void;
  onMoveUnit: (node: OrgUnitNode) => void;
  onToggleActive: (node: OrgUnitNode) => void;
}> = ({
  node,
  depth,
  selectedId,
  expandedIds,
  onToggleExpand,
  onSelect,
  onAddSubUnit,
  onEditUnit,
  onMoveUnit,
  onToggleActive,
}) => {
  const hasChildren = (node.children?.length ?? 0) > 0;
  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;

  return (
    <div>
      <div
        onClick={() => onSelect(node)}
        style={{ paddingLeft: `${depth * 14 + 6}px` }}
        className={`group flex items-center justify-between rounded-xl py-2 pr-2 text-xs transition-colors cursor-pointer ${
          isSelected
            ? 'bg-brand-50 text-brand-900 font-bold border border-brand-200'
            : 'text-slate-700 hover:bg-slate-50'
        } ${!node.is_active ? 'opacity-60' : ''}`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => onToggleExpand(node.id, e)}
              className="p-0.5 rounded text-slate-400 hover:text-slate-700"
            >
              {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          ) : (
            <span className="w-4" />
          )}

          <span className="truncate text-xs">{node.name}</span>

          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.2 text-xs font-semibold text-slate-500">
            {node.type}
          </span>

          {node.direktorat_code && (
            <span className="shrink-0 rounded bg-blue-50 px-1.5 py-0.2 text-xs font-bold text-blue-700">
              {node.direktorat_code}
            </span>
          )}

          {!node.is_active && (
            <span className="shrink-0 rounded bg-red-50 px-1 py-0.2 text-xs font-bold text-red-600">
              Nonaktif
            </span>
          )}
        </div>

        {/* Action icons on hover / selection */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddSubUnit(node);
            }}
            title="Tambah sub-unit di bawah ini"
            className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-white"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditUnit(node);
            }}
            title="Ubah nama / atribut unit"
            className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-white"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {!node.direktorat_code && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveUnit(node);
                }}
                title="Pindah induk unit"
                className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-white"
              >
                <MoveRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleActive(node);
                }}
                title={node.is_active ? 'Nonaktifkan unit' : 'Aktifkan unit'}
                className={`p-1 rounded hover:bg-white ${
                  node.is_active ? 'text-slate-400 hover:text-red-600' : 'text-emerald-500 hover:text-emerald-700'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Children */}
      {hasChildren && isExpanded && (
        <div className="space-y-1">
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              expandedIds={expandedIds}
              onToggleExpand={onToggleExpand}
              onSelect={onSelect}
              onAddSubUnit={onAddSubUnit}
              onEditUnit={onEditUnit}
              onMoveUnit={onMoveUnit}
              onToggleActive={onToggleActive}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// --- Modal Subcomponents ---

const AddUnitModal: React.FC<{
  open: boolean;
  parentUnit?: OrgUnitNode;
  flatUnits: { id: string; name: string; type: string }[];
  onClose: () => void;
  onSubmit: (data: OrgUnitInput) => Promise<void>;
  isLoading: boolean;
}> = ({ open, parentUnit, flatUnits, onClose, onSubmit, isLoading }) => {
  const [parentId, setParentId] = useState(parentUnit?.id ?? flatUnits[0]?.id ?? '');
  const [name, setName] = useState('');
  const [type, setType] = useState<UnitType>('TIM');
  const [hasWorkspace, setHasWorkspace] = useState(true);
  const [taskCreatePolicy, setTaskCreatePolicy] = useState<EditPolicy>('SEMUA_ANGGOTA');
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Nama unit wajib diisi.');
    if (!parentId) return setErr('Unit induk wajib dipilih.');
    setErr(null);
    await onSubmit({
      parentId,
      name: name.trim(),
      type,
      hasWorkspace,
      taskCreatePolicy,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">
            {parentUnit ? `Tambah Sub-unit di Bawah "${parentUnit.name}"` : 'Tambah Unit Baru'}
          </h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Unit Induk (Parent)</label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {flatUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  [{u.type}] {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Unit</label>
            <Input
              type="text"
              required
              placeholder="Contoh: Tim Inovasi Digital"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tipe Unit</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as UnitType)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {VALID_UNIT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasWorkspace}
                onChange={(e) => setHasWorkspace(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-xs font-semibold text-slate-800">
                Aktifkan Ruang Kerja Tim (To-Do, Milestone, Kalender)
              </span>
            </label>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kebijakan Pembuatan Tugas
              </label>
              <select
                value={taskCreatePolicy}
                onChange={(e) => setTaskCreatePolicy(e.target.value as EditPolicy)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="SEMUA_ANGGOTA">Semua Anggota Unit Boleh Menambah Tugas</option>
                <option value="KOORDINATOR">Hanya Koordinator yang Boleh Menambah Tugas</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading}>
              Simpan Unit
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

const EditUnitModal: React.FC<{
  open: boolean;
  unit: OrgUnitNode;
  onClose: () => void;
  onSubmit: (patch: OrgUnitPatch) => Promise<void>;
  isLoading: boolean;
}> = ({ open, unit, onClose, onSubmit, isLoading }) => {
  const [name, setName] = useState(unit.name);
  const [type, setType] = useState<UnitType>(unit.type);
  const [hasWorkspace, setHasWorkspace] = useState(unit.has_workspace);
  const [taskCreatePolicy, setTaskCreatePolicy] = useState<EditPolicy>(unit.task_create_policy);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setErr('Nama unit wajib diisi.');
    setErr(null);
    await onSubmit({
      name: name.trim(),
      type: unit.direktorat_code ? undefined : type,
      hasWorkspace,
      taskCreatePolicy,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Ubah Unit Organisasi</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Nama Unit</label>
            <Input type="text" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Tipe Unit</label>
            <select
              value={type}
              disabled={!!unit.direktorat_code}
              onChange={(e) => setType(e.target.value as UnitType)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 disabled:bg-slate-50 disabled:text-slate-500"
            >
              {VALID_UNIT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {unit.direktorat_code && (
              <p className="mt-1 text-xs text-amber-600">
                Tipe unit pemilik program direktorat tidak dapat diubah.
              </p>
            )}
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasWorkspace}
                onChange={(e) => setHasWorkspace(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span className="text-xs font-semibold text-slate-800">
                Aktifkan Ruang Kerja Tim
              </span>
            </label>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Kebijakan Pembuatan Tugas
              </label>
              <select
                value={taskCreatePolicy}
                onChange={(e) => setTaskCreatePolicy(e.target.value as EditPolicy)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
              >
                <option value="SEMUA_ANGGOTA">Semua Anggota Unit Boleh Menambah Tugas</option>
                <option value="KOORDINATOR">Hanya Koordinator yang Boleh Menambah Tugas</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

const MoveUnitModal: React.FC<{
  open: boolean;
  unit: OrgUnitNode;
  flatUnits: { id: string; name: string; type: string }[];
  onClose: () => void;
  onSubmit: (newParentId: string) => Promise<void>;
  isLoading: boolean;
}> = ({ open, unit, flatUnits, onClose, onSubmit, isLoading }) => {
  const eligibleParents = flatUnits.filter((u) => u.id !== unit.id);
  const [parentId, setParentId] = useState(eligibleParents[0]?.id ?? '');
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentId) return setErr('Pilih unit induk tujuan.');
    setErr(null);
    await onSubmit(parentId);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Pindahkan Unit</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-600">
          Pindahkan unit <strong className="text-slate-900">{unit.name}</strong> ke bawah induk baru:
        </p>

        {err && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Unit Induk Baru
            </label>
            <select
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {eligibleParents.map((u) => (
                <option key={u.id} value={u.id}>
                  [{u.type}] {u.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading}>
              Pindahkan Unit
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

const AddMemberModal: React.FC<{
  open: boolean;
  unit: OrgUnitNode;
  onClose: () => void;
  onSubmit: (userId: string, role: UnitMemberRole) => Promise<void>;
  isLoading: boolean;
}> = ({ open, unit, onClose, onSubmit, isLoading }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [role, setRole] = useState<UnitMemberRole>('ANGGOTA');
  const [err, setErr] = useState<string | null>(null);

  const { data: usersData, isLoading: loadingUsers } = useOrgUsers({
    search: searchTerm || undefined,
    is_active: true,
    limit: 20,
  });

  if (!open) return null;

  const users = usersData?.data ?? [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) return setErr('Pilih pengguna yang ingin ditambahkan.');
    setErr(null);
    await onSubmit(selectedUserId, role);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-base font-bold text-slate-900">Tambah Anggota ke "{unit.name}"</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {err && (
          <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700 border border-red-200">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Cari & Pilih Pengguna
            </label>
            <Input
              type="text"
              placeholder="Ketik nama atau email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="mb-2"
            />
            <select
              size={5}
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white p-2 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
            >
              {loadingUsers ? (
                <option disabled>Memuat daftar pengguna...</option>
              ) : !users.length ? (
                <option disabled>Tidak ada pengguna ditemukan.</option>
              ) : (
                users.map((u) => (
                  <option key={u.id} value={u.id} className="py-1">
                    {u.name} ({u.email})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Peran di Unit Ini
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UnitMemberRole)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
            >
              {rolesForUnit(unit.type).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            {!rolesForUnit(unit.type).includes('PIMPINAN') && (
              <p className="mt-1 text-xs text-slate-500">
                Peran Pimpinan hanya untuk Ditjen, Direktorat, Sekretariat, dan Bagian. Untuk unit ini gunakan Koordinator.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" size="sm" isLoading={isLoading}>
              Tambahkan
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
