import React, { useState } from 'react';
import { ExternalLink, FolderCog, Pencil, Pin } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { EditPolicy, LinkInput, WorkLink, WorkLinksResponse } from '../../../types/workspace';
import { AddButton, SoftDialog, softInput } from './ui';

type Draft = { id?: string; title: string; url: string; description: string; groupId: string; isPinned: boolean; editPolicy: EditPolicy | '' };

/** Panel Link list: tautan sebagai tombol pil putih di latar biru, dikelompokkan per grup. */
export const LinkPanel: React.FC<{
  data?: WorkLinksResponse;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  canManage: boolean;
  onCreateGroup: (name: string, policy: EditPolicy) => Promise<boolean>;
  onUpdateGroup: (id: string, patch: { name?: string; editPolicy?: EditPolicy }) => Promise<boolean>;
  onDeleteGroup: (id: string) => Promise<boolean>;
  onCreateLink: (input: LinkInput) => Promise<boolean>;
  onUpdateLink: (id: string, patch: Partial<LinkInput>) => Promise<boolean>;
  onDeleteLink: (id: string) => Promise<boolean>;
}> = ({ data, loading, error, onRetry, canManage, onCreateGroup, onUpdateGroup, onDeleteGroup, onCreateLink, onUpdateLink, onDeleteLink }) => {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const [newGroup, setNewGroup] = useState({ name: '', policy: 'KOORDINATOR' as EditPolicy });
  const memberGroups = data?.groups.filter((g) => g.edit_policy === 'SEMUA_ANGGOTA') ?? [];
  const canAdd = canManage || memberGroups.length > 0;
  const total = (data?.pinned.length ?? 0) + (data?.groups.reduce((n, g) => n + g.links.length, 0) ?? 0) + (data?.ungrouped.length ?? 0);

  const startLink = (link?: WorkLink) => setDraft(link
    ? { id: link.id, title: link.title, url: link.url, description: link.description ?? '', groupId: link.group_id ?? '', isPinned: link.is_pinned, editPolicy: '' }
    : { title: '', url: '', description: '', groupId: canManage ? '' : memberGroups[0]?.id ?? '', isPinned: false, editPolicy: '' });

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    const input: LinkInput = { title: draft.title.trim(), url: draft.url.trim(), description: draft.description };
    if (canManage || !draft.id) input.groupId = draft.groupId || null;
    if (canManage) { input.isPinned = draft.isPinned; input.editPolicy = draft.editPolicy || null; }
    const ok = draft.id ? await onUpdateLink(draft.id, input) : await onCreateLink(input);
    if (ok) setDraft(null);
  };

  const pill = (link: WorkLink) => (
    <li key={link.id} className="flex items-center gap-2">
      <a
        href={link.url}
        target="_blank"
        rel="noreferrer"
        title={link.description || link.url}
        className="flex min-h-[60px] flex-1 items-center justify-center gap-2 rounded-[22px] bg-white px-5 py-3 text-center text-[15px] font-semibold leading-snug text-[#0b2447] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md hover:shadow-blue-300/40"
      >
        {link.is_pinned && <Pin className="h-4 w-4 shrink-0 text-blue-500" />}
        <span>{link.title}</span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </a>
      {link.can_edit && (
        <button type="button" onClick={() => startLink(link)} aria-label={`Ubah tautan ${link.title}`} className="rounded-full p-2 text-slate-600 hover:bg-white/70 hover:text-blue-700">
          <Pencil className="h-[18px] w-[18px]" />
        </button>
      )}
    </li>
  );

  return (
    <section id="tautan" aria-labelledby="tautan-title" className="flex min-w-0 scroll-mt-6 flex-col rounded-[32px] bg-[#d8e7fd] p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="tautan-title" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Link list</h2>
          <p className="mt-1 text-[15px] text-slate-600">{total} tautan</p>
        </div>
        <div className="flex items-center gap-2">
          {canManage && (
            <button type="button" onClick={() => setGroupsOpen(true)} aria-label="Kelola grup tautan" title="Kelola grup tautan" className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/70 text-slate-700 transition hover:bg-white">
              <FolderCog className="h-5 w-5" />
            </button>
          )}
          {canAdd && <AddButton label="Tambah tautan" onClick={() => startLink()} />}
        </div>
      </div>

      <div className="max-h-[720px] min-h-[200px] space-y-5 overflow-y-auto pr-1">
        {loading ? <LoadingState label="Memuat tautan..." /> : error ? <ErrorState error={error} onRetry={onRetry} /> : total === 0 ? (
          <EmptyState
            label={canAdd ? 'Belum ada tautan. Simpan dokumen atau folder kerja tim lewat tombol + di atas.' : 'Tim ini belum menyimpan tautan kerja.'}
            className="rounded-3xl bg-white/50 px-4 text-center"
          />
        ) : (
          <>
            {!!data?.pinned.length && <ul className="space-y-3">{data.pinned.map(pill)}</ul>}
            {data?.groups.filter((g) => g.links.length).map((group) => (
              <div key={group.id}>
                <p className="mb-2 px-2 text-sm font-semibold text-slate-600">{group.name}</p>
                <ul className="space-y-3">{group.links.map(pill)}</ul>
              </div>
            ))}
            {!!data?.ungrouped.length && (
              <div>
                {!!data.groups.some((g) => g.links.length) && <p className="mb-2 px-2 text-sm font-semibold text-slate-600">Lainnya</p>}
                <ul className="space-y-3">{data.ungrouped.map(pill)}</ul>
              </div>
            )}
          </>
        )}
      </div>

      {draft && (
        <SoftDialog title={draft.id ? 'Ubah tautan' : 'Tambah tautan'} onClose={() => setDraft(null)}>
          <form onSubmit={(e) => void submit(e)} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">Judul<input required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={`${softInput} mt-1`} /></label>
            <label className="block text-sm font-medium text-slate-700">URL<input required type="url" placeholder="https://" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} className={`${softInput} mt-1`} /></label>
            {(canManage || !draft.id) && (
              <label className="block text-sm font-medium text-slate-700">Grup
                <select required={!canManage} value={draft.groupId} onChange={(e) => setDraft({ ...draft, groupId: e.target.value })} className={`${softInput} mt-1`}>
                  {canManage && <option value="">Tanpa grup</option>}
                  {(canManage ? data?.groups ?? [] : memberGroups).map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </label>
            )}
            {canManage && (
              <label className="block text-sm font-medium text-slate-700">Kebijakan edit
                <select value={draft.editPolicy} onChange={(e) => setDraft({ ...draft, editPolicy: e.target.value as EditPolicy | '' })} className={`${softInput} mt-1`}>
                  <option value="">Ikuti grup</option><option value="KOORDINATOR">Koordinator</option><option value="SEMUA_ANGGOTA">Semua anggota</option>
                </select>
              </label>
            )}
            <label className="block text-sm font-medium text-slate-700">Deskripsi<textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className={`${softInput} mt-1`} /></label>
            {canManage && <label className="flex items-center gap-2 text-[15px] text-slate-700"><input type="checkbox" checked={draft.isPinned} onChange={(e) => setDraft({ ...draft, isPinned: e.target.checked })} className="h-4 w-4" /> Sematkan di atas</label>}
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              {draft.id ? <Button type="button" variant="outline" className="text-rose-700" onClick={async () => { if (window.confirm('Arsipkan tautan ini?') && await onDeleteLink(draft.id!)) setDraft(null); }}>Hapus</Button> : <span />}
              <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => setDraft(null)}>Batal</Button><Button type="submit">Simpan</Button></div>
            </div>
          </form>
        </SoftDialog>
      )}

      {groupsOpen && (
        <SoftDialog title="Grup tautan" onClose={() => setGroupsOpen(false)}>
          <form onSubmit={async (e) => { e.preventDefault(); if (newGroup.name.trim() && await onCreateGroup(newGroup.name.trim(), newGroup.policy)) setNewGroup({ name: '', policy: 'KOORDINATOR' }); }} className="mb-5 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <input required value={newGroup.name} onChange={(e) => setNewGroup({ ...newGroup, name: e.target.value })} placeholder="Nama grup baru" aria-label="Nama grup baru" className={softInput} />
            <select value={newGroup.policy} onChange={(e) => setNewGroup({ ...newGroup, policy: e.target.value as EditPolicy })} aria-label="Kebijakan edit grup baru" className={softInput}>
              <option value="KOORDINATOR">Koordinator</option><option value="SEMUA_ANGGOTA">Semua anggota</option>
            </select>
            <Button type="submit">Buat</Button>
          </form>
          {data?.groups.length ? (
            <ul className="space-y-2">
              {data.groups.map((group) => (
                <li key={group.id}>
                  <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void onUpdateGroup(group.id, { name: String(f.get('name')), editPolicy: f.get('editPolicy') as EditPolicy }); }} className="grid gap-2 rounded-2xl bg-slate-50 p-3 sm:grid-cols-[1fr_auto_auto_auto]">
                    <input name="name" required defaultValue={group.name} aria-label={`Nama grup ${group.name}`} className={softInput} />
                    <select name="editPolicy" defaultValue={group.edit_policy} aria-label={`Kebijakan grup ${group.name}`} className={softInput}>
                      <option value="KOORDINATOR">Koordinator</option><option value="SEMUA_ANGGOTA">Semua anggota</option>
                    </select>
                    <Button type="submit" variant="outline">Simpan</Button>
                    <Button type="button" variant="outline" className="text-rose-700" onClick={() => { if (window.confirm('Arsipkan grup ini? Tautan di dalamnya tetap tersimpan tanpa grup.')) void onDeleteGroup(group.id); }}>Hapus</Button>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">Belum ada grup.</p>}
        </SoftDialog>
      )}
    </section>
  );
};
