import React from 'react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import { PENCAIRAN_LABELS } from '../../../lib/format';
import type { HomeAttention } from '../../../types/home';
import { Badge, HomeSection, RowLink, SubHeading } from './HomeSection';

const TAHAP_LABEL: Record<string, string> = { TAHAP_1: 'Tahap I', TAHAP_2: 'Tahap II' };

/** Program yang perlu perhatian, hanya untuk program yang boleh dilihat pengguna (backend). */
export const AttentionCard: React.FC<{
  data?: HomeAttention;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ data, isLoading, error, onRetry }) => {
  const empty = data && !data.overdue_stages.length && !data.proposals_need_update.length && !data.pencairan.length;
  const more = (total: number, shown: number, noun: string) =>
    total > shown ? <p className="mt-2 px-1 text-sm text-slate-500">dan {total - shown} {noun} lainnya.</p> : null;

  return (
    <HomeSection title="Program yang perlu perhatian" titleId="home-attention" moreTo="/program?tab=program" moreLabel="Buka Program">
      {isLoading && !data ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : empty ? (
        <p className="rounded-2xl bg-white/60 px-4 py-8 text-center text-[15px] text-slate-500">Tidak ada program yang perlu perhatian saat ini.</p>
      ) : data ? (
        <>
          {data.overdue_stages.length > 0 && (
            <>
              <SubHeading>Tahap overdue</SubHeading>
              <ul className="space-y-2">
                {data.overdue_stages.map((stage) => (
                  <RowLink key={stage.schedule_id} to={`/program/${stage.program_id}`} label={`Buka program ${stage.program_name}`}>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium text-slate-900">{stage.program_name}</span>
                      <span className="mt-0.5 block truncate text-sm text-slate-500">{stage.stage_name}</span>
                    </span>
                    <Badge tone="red">lewat {stage.days_late} hari</Badge>
                  </RowLink>
                ))}
              </ul>
              {more(data.totals.overdue_stages, data.overdue_stages.length, 'tahap overdue')}
            </>
          )}

          {data.proposals_need_update.length > 0 && (
            <>
              <SubHeading>Proposal perlu update</SubHeading>
              <ul className="space-y-2">
                {data.proposals_need_update.map((group) => (
                  <RowLink
                    key={`${group.program_id}-${group.stage_name}`}
                    to={`/program/${group.program_id}`}
                    label={`Buka program ${group.program_name}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium text-slate-900">
                        {group.proposal_count} proposal masih di {group.stage_name}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-slate-500">{group.program_name}</span>
                    </span>
                    <Badge tone="amber">{group.max_days_in_stage} hari</Badge>
                  </RowLink>
                ))}
              </ul>
              {more(
                data.totals.proposals_need_update,
                data.proposals_need_update.reduce((sum, g) => sum + g.proposal_count, 0),
                'proposal',
              )}
            </>
          )}

          {data.pencairan.length > 0 && (
            <>
              <SubHeading>Pencairan</SubHeading>
              <ul className="space-y-2">
                {data.pencairan.map((group) => (
                  <RowLink
                    key={`${group.program_id}-${group.tahap}-${group.status}`}
                    to={`/program/${group.program_id}`}
                    label={`Buka program ${group.program_name}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium text-slate-900">
                        {group.count} pencairan {TAHAP_LABEL[group.tahap] ?? group.tahap} · {(PENCAIRAN_LABELS[group.status] ?? group.status).toLowerCase()}
                      </span>
                      <span className="mt-0.5 block truncate text-sm text-slate-500">{group.program_name}</span>
                    </span>
                    {group.status.startsWith('DIKEMBALIKAN') && <Badge tone="red">Dikembalikan</Badge>}
                  </RowLink>
                ))}
              </ul>
              {more(data.totals.pencairan, data.pencairan.reduce((sum, g) => sum + g.count, 0), 'pencairan')}
            </>
          )}
        </>
      ) : null}
    </HomeSection>
  );
};
