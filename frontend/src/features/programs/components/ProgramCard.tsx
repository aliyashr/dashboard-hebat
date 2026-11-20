import React from 'react';
import { Eye, FileText } from 'lucide-react';
import { formatRupiah } from '../../../lib/format';
import type { ProgramListItem } from '../../../types/api';
import { ProgramStatusBadge } from './ProgramStatusBadge';
import { CardActionButton, CardActions, ListCard, ListCardTags, ListCardTitle, StageProgress, ValueRow } from './listCard';

/**
 * Kartu program, urutan atas ke bawah: badge fase, nama + direktorat + sumber dana,
 * tahap aktif dengan progress bar, nominal serapan dana, tombol Ringkasan & Detail.
 */
export const ProgramCard: React.FC<{
  program: ProgramListItem;
  onOpen: (program: ProgramListItem) => void;
  onPreview?: (program: ProgramListItem) => void;
}> = ({ program: prog, onOpen, onPreview }) => (
  <ListCard data-id={prog.id} onClick={() => onOpen(prog)}>
    <div><ProgramStatusBadge status={prog.status} activeStage={null} /></div>
    <ListCardTitle title={prog.nama_program}>{prog.nama_program}</ListCardTitle>
    <ListCardTags direktorat={prog.direktorat} sumberDana={prog.sumber_dana} />

    <dl className="mt-4 space-y-3 border-t border-slate-100 pt-4">
      <StageProgress
        stageLabel={prog.tahap_aktif?.nama ? `${prog.tahap_aktif.nomor}. ${prog.tahap_aktif.nama}` : '-'}
        percent={prog.progress_percentage ?? 0}
      />
      <ValueRow label="Serapan dana">
        {prog.total_realisasi === undefined ? '-' : formatRupiah(prog.total_realisasi)}
      </ValueRow>
    </dl>

    <CardActions columns={onPreview ? 2 : 1}>
      {onPreview && <CardActionButton icon={FileText} onClick={() => onPreview(prog)}>Ringkasan</CardActionButton>}
      <CardActionButton icon={Eye} onClick={() => onOpen(prog)}>Detail</CardActionButton>
    </CardActions>
  </ListCard>
);
