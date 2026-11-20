import React from 'react';
import { Building2, Eye, User } from 'lucide-react';
import { formatRupiah } from '../../../lib/format';
import type { ProposalListItem } from '../../../types/api';
import {
  CardActionButton,
  CardActions,
  ListCard,
  ListCardTags,
  ListCardTitle,
  StageProgress,
  ValueRow,
} from '../../programs/components/listCard';

const STATUS_BADGE: Record<string, string> = {
  Aktif: 'bg-blue-50 text-blue-700',
  Selesai: 'bg-[#0b2447]/10 text-[#0b2447]',
};

/**
 * Kartu proposal (desain sama dengan kartu program): badge status, judul, ketua & perguruan tinggi,
 * direktorat & sumber dana, tahap aktif dengan progress bar, nominal dana disetujui, tombol Detail.
 * `stageOrders` = urutan tahap proposal dari backend, untuk menghitung posisi tahap aktif.
 */
export const ProposalCard: React.FC<{
  proposal: ProposalListItem;
  stageOrders: number[];
  onOpen: (proposal: ProposalListItem) => void;
}> = ({ proposal: prop, stageOrders, onOpen }) => {
  const position = prop.tahap ? stageOrders.indexOf(prop.tahap.order) + 1 : 0;
  const totalStages = stageOrders.length;
  const percent = prop.status === 'Selesai' ? 100 : totalStages && position > 0 ? (position / totalStages) * 100 : 0;
  const caption = totalStages && position > 0 ? `${position} dari ${totalStages}` : undefined;

  return (
    <ListCard data-id={prop.id} onClick={() => onOpen(prop)}>
      <div>
        <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGE[prop.status] ?? 'bg-slate-100 text-slate-600'}`}>
          {prop.status}
        </span>
      </div>
      <ListCardTitle title={prop.judul_proposal}>{prop.judul_proposal}</ListCardTitle>

      <div className="mt-1.5 grid gap-1 text-sm text-slate-600">
        <span className="flex min-w-0 items-center gap-1.5" title={prop.peneliti_ketua}>
          <User className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{prop.peneliti_ketua}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5" title={prop.perguruan_tinggi}>
          <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{prop.perguruan_tinggi}</span>
        </span>
      </div>
      <ListCardTags direktorat={prop.direktorat} sumberDana={prop.sumber_dana} />

      <dl className="mt-4 space-y-3 border-t border-slate-100 pt-4">
        <StageProgress stageLabel={prop.tahap?.nama ?? '-'} percent={percent} caption={caption} />
        <ValueRow label="Dana disetujui">{formatRupiah(prop.dana_disetujui)}</ValueRow>
      </dl>

      <CardActions columns={1}>
        <CardActionButton icon={Eye} onClick={() => onOpen(prop)}>Detail</CardActionButton>
      </CardActions>
    </ListCard>
  );
};
