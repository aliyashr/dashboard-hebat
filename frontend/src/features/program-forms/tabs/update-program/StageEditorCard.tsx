import React from 'react';
import { getStageStatus } from '../../../../lib/stageStatus';
import type { ProgramStage } from '../../../../types/api';
import { StageDateFields } from './StageDateFields';
import { StageDocumentBar } from './StageDocumentBar';
import { StageEditorHeader } from './StageEditorHeader';
import { stageStyles } from './stageEditorStyles';
import type { ProgramStageActions } from './useProgramStageActions';

/** Kartu pengelolaan satu tahapan: status, target, realisasi, dan berkas. */
export const StageEditorCard: React.FC<{ stage: ProgramStage; today: string; actions: ProgramStageActions }> = ({
  stage,
  today,
  actions,
}) => {
  const status = getStageStatus(stage, today);
  const styles = stageStyles(status);

  return (
    <div className={`rounded-[24px] p-5 shadow-sm transition-all ${styles.card}`}>
      <StageEditorHeader
        stage={stage}
        isCompleted={status.isCompleted}
        dotClass={styles.dot}
        badgeClass={styles.badge}
        badgeLabel={styles.label}
        onResetActual={() => actions.setActualEnd(stage, null)}
        onDeleteCustom={() => actions.deleteCustom(stage)}
      />
      <StageDateFields
        stage={stage}
        status={status}
        today={today}
        resetToken={actions.resetToken}
        onReviseTarget={(v) => actions.reviseTarget(stage, v)}
        onSetActual={(v) => actions.setActualEnd(stage, v)}
        onSetActualStart={(v) => actions.setActualStart(stage, v)}
      />
      {status.isCompleted ? (
        <StageDocumentBar
          doc={stage.attached_document}
          onUpload={(file) => actions.uploadDocument(stage, file)}
          onDelete={() => actions.deleteDocument(stage)}
        />
      ) : (
        <p className="mt-4 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
          Berkas bukti bisa diunggah setelah tahap ditandai selesai.
        </p>
      )}
    </div>
  );
};
