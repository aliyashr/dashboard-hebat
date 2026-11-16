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
    <div className={`p-4 rounded-2xl border transition-all ${styles.card}`}>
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
        <p className="mt-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
          Berkas bukti tersedia setelah tahap selesai.
        </p>
      )}
    </div>
  );
};
