// Model baca tambahan Jalur D. Tidak menulis atau mengubah aturan bisnis program.
const prisma = require('../../config/prisma');
const { direktoratFilter } = require('../../utils/direktoratScope');
const { sortSchedules } = require('./program.services');

async function visibleProgram(id, scope, include) {
  const program = await prisma.program.findFirst({
    where: { id, archivedAt: null, ...(scope ? { direktorat: direktoratFilter(scope) } : {}) }, include,
  });
  if (!program) throw Object.assign(new Error('Program tidak ditemukan.'), { statusCode: 404 });
  return program;
}

async function getProgramDocuments(id, scope) {
  const program = await visibleProgram(id, scope, {
    documents: true, stageSchedules: { include: { stageMaster: true, attachedDocument: true } },
  });
  return {
    stage_documents: sortSchedules(program.stageSchedules).flatMap((stage, index) => stage.actualEnd && stage.attachedDocument ? [{
      id: stage.attachedDocument.id, schedule_id: stage.id, stage_no: index + 1,
      stage_name: stage.stageMaster?.name || stage.customName || '', file_name: stage.attachedDocument.fileName,
      file_url: stage.attachedDocument.fileUrl, updated_at: stage.attachedDocument.updatedAt.toISOString(),
    }] : []),
    program_documents: program.documents.map((document) => ({
      type: document.type, status: document.status, file_url: document.fileUrl, updated_at: document.updatedAt.toISOString(),
    })).sort((a, b) => a.type.localeCompare(b.type)),
  };
}

async function getProgramHistory(id, scope) {
  const program = await visibleProgram(id, scope, {
    stageHistory: { include: { movedBy: { select: { id: true, name: true } }, stageMaster: { select: { name: true } } } },
    stageSchedules: { where: { isRevised: true }, include: { revisedBy: { select: { id: true, name: true } }, stageMaster: { select: { name: true } } } },
    dataImports: { include: { uploadedBy: { select: { id: true, name: true } } } },
  });
  const activity = await prisma.activityLog.findMany({ where: { programId: id }, include: { actor: { select: { id: true, name: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }] });
  const events = [
    ...program.stageHistory.map((row) => ({ kind: 'STAGE_MOVE', at: row.enteredAt.toISOString(), actor: row.movedBy,
      summary: `Program memasuki tahap ${row.stageMaster.name}.`, reason: null })),
    ...program.stageSchedules.filter((row) => row.revisedAt).map((row) => ({ kind: 'REVISION', at: row.revisedAt.toISOString(), actor: row.revisedBy,
      summary: `Revisi target tahap ${row.stageMaster?.name || row.customName || ''}.`, reason: row.revisionReason || null })),
    ...program.dataImports.map((row) => ({ kind: 'IMPORT', at: row.createdAt.toISOString(), actor: row.uploadedBy,
      summary: `Impor ${row.filename}: ${row.successRows} berhasil, ${row.failedRows} gagal (${row.status}).`, reason: null })),
    ...activity.filter((row) => !program.stageSchedules.some((stage) => stage.revisedAt && row.entityId === stage.id &&
      row.metadata?.reason === stage.revisionReason && Math.abs(row.createdAt - stage.revisedAt) < 60000)).map((row) => ({
      kind: row.action.includes('archive') ? 'ARCHIVE' : typeof row.metadata?.reason === 'string' ? 'REVISION' : 'ACTIVITY',
      at: row.createdAt.toISOString(), actor: row.actor, summary: row.summary,
      reason: typeof row.metadata?.reason === 'string' ? row.metadata.reason : null,
    })),
  ];
  return events.sort((a, b) => b.at.localeCompare(a.at) || a.kind.localeCompare(b.kind));
}

module.exports = { getProgramDocuments, getProgramHistory };
