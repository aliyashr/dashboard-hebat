import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  MOCK_PROGRAMS,
  ProgramItem,
  ProposalItem,
  ProgramStage,
  MASTER_PROGRAM_STAGES,
  formatIndoDate,
  reorderStages,
  generateProgramStages,
  recalculateProgramState,
} from '../../data/mockData';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  PlusCircle,
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  FileText,
  Building2,
  User,
  ShieldCheck,
  ShieldAlert,
  Save,
  Check,
  ArrowRight,
  Trash2,
  Sparkles,
  FileUp,
  FolderPlus,
  RefreshCw,
  Calendar,
  CalendarCheck,
  CalendarX,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';

export const AdminUpdaterPage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'UPDATER' || (user?.role as string) === 'ADMIN';

  const [activeTab, setActiveTab] = useState<'create-program' | 'update-program' | 'upload-proposals' | 'update-proposals'>('create-program');
  const [programsList, setProgramsList] = useState<ProgramItem[]>(MOCK_PROGRAMS);

  // Success / Alert notification state
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const showNotification = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification(null);
    }, 5000);
  };

  // =========================================================================
  // TAB 1: FORM BUAT PROGRAM BARU + 1-BY-1 TIMELINE INPUTS
  // =========================================================================
  const [newProgram, setNewProgram] = useState({
    nama_program: '',
    direktorat: 'DPPM',
    sumber_dana: 'DAPT',
    tahun_pelaksanaan: 2026,
    total_anggaran: 5000000000,
    deskripsi: '',
  });

  const [formStages, setFormStages] = useState<ProgramStage[]>(generateProgramStages(2026));
  const [showAddCustomModalTab1, setShowAddCustomModalTab1] = useState(false);
  const [newCustomStageTab1, setNewCustomStageTab1] = useState({
    name: '',
    category: 'Penyiapan Dokumen' as ProgramStage['category'],
    targetDate: '2026-06-01',
    insertAfterOrder: 15,
    notes: '',
  });

  const handleYearChange = (year: number) => {
    setNewProgram((prev) => ({ ...prev, tahun_pelaksanaan: year }));
    setFormStages((prev) =>
      prev.map((stg) => ({
        ...stg,
        targetDate: stg.targetDate.replace(/^\d{4}/, String(year)),
      }))
    );
  };

  const handleUpdateFormStageTargetDate = (order: number, targetDate: string) => {
    setFormStages((prev) =>
      prev.map((s) => (s.order === order ? { ...s, targetDate } : s))
    );
  };

  const handleAddCustomStageTab1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomStageTab1.name.trim()) {
      showNotification('error', 'Nama tahapan kustom wajib diisi!');
      return;
    }

    const newStage: ProgramStage = {
      id: `custom-stage-${Date.now()}`,
      order: newCustomStageTab1.insertAfterOrder + 1,
      name: newCustomStageTab1.name.trim(),
      category: newCustomStageTab1.category,
      status: 'PENDING',
      targetDate: newCustomStageTab1.targetDate,
      actualDate: null,
      documentFile: null,
      notes: newCustomStageTab1.notes || 'Tahapan kustom tambahan program.',
      isCustom: true,
    };

    const updated = [...formStages];
    const targetIdx = updated.findIndex((s) => s.order === newCustomStageTab1.insertAfterOrder);
    if (targetIdx !== -1) {
      updated.splice(targetIdx + 1, 0, newStage);
    } else {
      updated.push(newStage);
    }

    const reordered = reorderStages(updated);
    setFormStages(reordered);
    setShowAddCustomModalTab1(false);
    setNewCustomStageTab1({
      name: '',
      category: 'Penyiapan Dokumen',
      targetDate: `${newProgram.tahun_pelaksanaan}-06-01`,
      insertAfterOrder: reordered.length,
      notes: '',
    });
    showNotification('success', `Tahapan kustom "${newStage.name}" berhasil ditambahkan ke daftar!`);
  };

  const handleDeleteFormStageTab1 = (order: number) => {
    const stageToDelete = formStages.find((s) => s.order === order);
    if (!stageToDelete || !stageToDelete.isCustom) return;

    const filtered = formStages.filter((s) => s.order !== order);
    const reordered = reorderStages(filtered);
    setFormStages(reordered);
    showNotification('success', `Tahapan kustom "${stageToDelete.name}" berhasil dihapus.`);
  };

  const handleCreateProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProgram.nama_program.trim()) {
      showNotification('error', 'Nama program wajib diisi.');
      return;
    }

    // Validasi: seluruh tahapan wajib memiliki tanggal target yang diisi
    for (const stage of formStages) {
      if (!stage.targetDate || stage.targetDate.trim() === '') {
        showNotification('error', `Timeline target untuk Tahap ${stage.order} (${stage.name}) wajib ditentukan!`);
        return;
      }
    }

    const evaluated = recalculateProgramState(formStages);

    const created: ProgramItem = {
      id: `prog-${Date.now()}`,
      nama_program: newProgram.nama_program,
      direktorat: newProgram.direktorat,
      sumber_dana: newProgram.sumber_dana,
      status: evaluated.status,
      progress_percentage: evaluated.progress_percentage,
      is_overdue: evaluated.is_overdue,
      tahun_pelaksanaan: Number(newProgram.tahun_pelaksanaan),
      total_anggaran: Number(newProgram.total_anggaran),
      total_proposal_count: 0,
      current_stage_order: evaluated.current_stage_order,
      deskripsi: newProgram.deskripsi || 'Program riset strategis baru yang terdaftar di Ditjen Risbang × LPDP.',
      proposals: [],
      stages: evaluated.stages,
    };

    setProgramsList([created, ...programsList]);
    showNotification('success', `Program "${created.nama_program}" berhasil dibuat lengkap dengan ${formStages.length} tahapan!`);
    setNewProgram({
      nama_program: '',
      direktorat: 'DPPM',
      sumber_dana: 'DAPT',
      tahun_pelaksanaan: 2026,
      total_anggaran: 5000000000,
      deskripsi: '',
    });
    setFormStages(generateProgramStages(2026));
  };

  // =========================================================================
  // TAB 2: UPDATE PROGRES PROGRAM & REALISASI TIMELINE (AUTOMATED OVERDUE)
  // =========================================================================
  const [selectedProgramId, setSelectedProgramId] = useState<string>(programsList[0]?.id || '');
  const activeProgramForUpdate = programsList.find((p) => p.id === selectedProgramId) || programsList[0];

  const [showAddCustomModalTab2, setShowAddCustomModalTab2] = useState(false);
  const [newCustomStageTab2, setNewCustomStageTab2] = useState({
    name: '',
    category: 'Pelaksanaan' as ProgramStage['category'],
    targetDate: '2026-07-01',
    insertAfterOrder: 15,
    notes: '',
  });

  const handleAddCustomStageToActiveProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProgramForUpdate || !newCustomStageTab2.name.trim()) {
      showNotification('error', 'Nama tahapan kustom wajib diisi!');
      return;
    }

    const currentStages = activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan);
    const newStage: ProgramStage = {
      id: `custom-stage-${Date.now()}`,
      order: newCustomStageTab2.insertAfterOrder + 1,
      name: newCustomStageTab2.name.trim(),
      category: newCustomStageTab2.category,
      status: 'PENDING',
      targetDate: newCustomStageTab2.targetDate,
      actualDate: null,
      documentFile: null,
      notes: newCustomStageTab2.notes || 'Tahapan kustom tambahan program.',
      isCustom: true,
    };

    const updated = [...currentStages];
    const targetIdx = updated.findIndex((s) => s.order === newCustomStageTab2.insertAfterOrder);
    if (targetIdx !== -1) {
      updated.splice(targetIdx + 1, 0, newStage);
    } else {
      updated.push(newStage);
    }

    const reordered = reorderStages(updated);
    const evaluated = recalculateProgramState(reordered);

    const updatedList = programsList.map((p) => {
      if (p.id === activeProgramForUpdate.id) {
        return {
          ...p,
          stages: evaluated.stages,
          is_overdue: evaluated.is_overdue,
          current_stage_order: evaluated.current_stage_order,
          progress_percentage: evaluated.progress_percentage,
          status: evaluated.status,
        };
      }
      return p;
    });

    setProgramsList(updatedList);
    setShowAddCustomModalTab2(false);
    setNewCustomStageTab2({
      name: '',
      category: 'Pelaksanaan',
      targetDate: `${activeProgramForUpdate.tahun_pelaksanaan}-07-01`,
      insertAfterOrder: reordered.length,
      notes: '',
    });
    showNotification('success', `Tahapan kustom "${newStage.name}" berhasil ditambahkan ke program "${activeProgramForUpdate.nama_program}"!`);
  };

  const handleDeleteCustomStageFromActiveProgram = (stageOrder: number) => {
    if (!activeProgramForUpdate) return;
    const currentStages = activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan);
    const stageToDelete = currentStages.find((s) => s.order === stageOrder);
    if (!stageToDelete || !stageToDelete.isCustom) return;

    if (!window.confirm(`Yakin ingin menghapus tahapan tambahan "${stageToDelete.name}"?`)) {
      return;
    }

    const filtered = currentStages.filter((s) => s.order !== stageOrder);
    const reordered = reorderStages(filtered);
    const evaluated = recalculateProgramState(reordered);

    const updatedList = programsList.map((p) => {
      if (p.id === activeProgramForUpdate.id) {
        return {
          ...p,
          stages: evaluated.stages,
          is_overdue: evaluated.is_overdue,
          current_stage_order: evaluated.current_stage_order,
          progress_percentage: evaluated.progress_percentage,
          status: evaluated.status,
        };
      }
      return p;
    });

    setProgramsList(updatedList);
    showNotification('success', `Tahapan tambahan "${stageToDelete.name}" berhasil dihapus.`);
  };

  const handleUpdateStageActualDate = (stageOrder: number, newActualDate: string | null) => {
    if (!activeProgramForUpdate) return;
    const currentStages = activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan);
    
    const updatedStages = currentStages.map((s) => {
      if (s.order === stageOrder) {
        return {
          ...s,
          actualDate: newActualDate && newActualDate.trim() !== '' ? newActualDate : null,
        };
      }
      return s;
    });

    const evaluated = recalculateProgramState(updatedStages);

    const updatedList = programsList.map((p) => {
      if (p.id === activeProgramForUpdate.id) {
        return {
          ...p,
          stages: evaluated.stages,
          is_overdue: evaluated.is_overdue,
          current_stage_order: evaluated.current_stage_order,
          progress_percentage: evaluated.progress_percentage,
          status: evaluated.status,
        };
      }
      return p;
    });

    setProgramsList(updatedList);
    
    const targetStage = updatedStages.find((s) => s.order === stageOrder);
    if (newActualDate) {
      if (targetStage && newActualDate <= targetStage.targetDate) {
        showNotification('success', `Tahap ${stageOrder} diselesaikan pada ${formatIndoDate(newActualDate)} (Status: AMAN / Tepat Waktu)!`);
      } else {
        showNotification('success', `Tahap ${stageOrder} diselesaikan pada ${formatIndoDate(newActualDate)} (Melewati target rancangan).`);
      }
    } else {
      showNotification('success', `Realisasi Tahap ${stageOrder} berhasil dihapus/direset.`);
    }
  };

  const handleUpdateStageTargetDate = (stageOrder: number, newTargetDate: string) => {
    if (!activeProgramForUpdate || !newTargetDate) return;
    const currentStages = activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan);
    
    const updatedStages = currentStages.map((s) => {
      if (s.order === stageOrder) {
        return {
          ...s,
          targetDate: newTargetDate,
        };
      }
      return s;
    });

    const evaluated = recalculateProgramState(updatedStages);

    const updatedList = programsList.map((p) => {
      if (p.id === activeProgramForUpdate.id) {
        return {
          ...p,
          stages: evaluated.stages,
          is_overdue: evaluated.is_overdue,
          current_stage_order: evaluated.current_stage_order,
          progress_percentage: evaluated.progress_percentage,
          status: evaluated.status,
        };
      }
      return p;
    });

    setProgramsList(updatedList);
    showNotification('success', `Target rancangan Tahap ${stageOrder} diperbarui ke ${formatIndoDate(newTargetDate)}.`);
  };

  const handleUploadStageDocument = (stageOrder: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProgramForUpdate) return;

    const currentStages = activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan);
    const sizeStr = file.size > 1024 * 1024 
      ? (file.size / (1024 * 1024)).toFixed(2) + ' MB'
      : (file.size / 1024).toFixed(1) + ' KB';

    const updatedStages = currentStages.map((s) => {
      if (s.order === stageOrder) {
        return {
          ...s,
          documentFile: file.name,
          documentUploadedAt: '2026-09-22',
          documentSize: sizeStr,
          documentVerified: true,
        };
      }
      return s;
    });

    const evaluated = recalculateProgramState(updatedStages);

    const updatedList = programsList.map((p) => {
      if (p.id === activeProgramForUpdate.id) {
        return {
          ...p,
          stages: evaluated.stages,
        };
      }
      return p;
    });

    setProgramsList(updatedList);
    showNotification('success', `Berkas bukti "${file.name}" (${sizeStr}) berhasil diunggah untuk Tahap ${stageOrder}! Berkas kini dapat dicek oleh Supervisor.`);
  };

  const handleRemoveStageDocument = (stageOrder: number) => {
    if (!activeProgramForUpdate) return;
    const currentStages = activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan);

    const updatedStages = currentStages.map((s) => {
      if (s.order === stageOrder) {
        return {
          ...s,
          documentFile: null,
          documentUploadedAt: null,
          documentSize: null,
          documentVerified: false,
        };
      }
      return s;
    });

    const evaluated = recalculateProgramState(updatedStages);

    const updatedList = programsList.map((p) => {
      if (p.id === activeProgramForUpdate.id) {
        return {
          ...p,
          stages: evaluated.stages,
        };
      }
      return p;
    });

    setProgramsList(updatedList);
    showNotification('success', `Berkas untuk Tahap ${stageOrder} berhasil dihapus.`);
  };

  // Helper to quickly advance to a stage
  const handleSetCurrentActiveStage = (newOrder: number) => {
    if (!activeProgramForUpdate) return;
    const currentStages = activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan);
    
    const updatedStages = currentStages.map((s) => {
      if (s.order < newOrder) {
        return {
          ...s,
          actualDate: s.actualDate || s.targetDate, // Set selesai jika sebelumnya belum diisi
        };
      } else if (s.order === newOrder) {
        return {
          ...s,
          actualDate: null,
          status: 'IN_PROGRESS' as const,
        };
      } else {
        return {
          ...s,
          actualDate: null,
          status: 'PENDING' as const,
        };
      }
    });

    const evaluated = recalculateProgramState(updatedStages);

    const updatedList = programsList.map((p) => {
      if (p.id === activeProgramForUpdate.id) {
        return {
          ...p,
          stages: evaluated.stages,
          is_overdue: evaluated.is_overdue,
          current_stage_order: evaluated.current_stage_order,
          progress_percentage: evaluated.progress_percentage,
          status: evaluated.status,
        };
      }
      return p;
    });

    setProgramsList(updatedList);
    showNotification('success', `Posisi aktif program diperbarui ke Tahap ${newOrder} (${evaluated.progress_percentage}%).`);
  };

  // =========================================================================
  // TAB 3: UPLOAD PROPOSAL VIA EXCEL & DOWNLOAD TEMPLATE
  // =========================================================================
  const [targetProgramIdForUpload, setTargetProgramIdForUpload] = useState<string>(programsList[0]?.id || '');
  const [parsedProposals, setParsedProposals] = useState<ProposalItem[]>([]);
  const [fileName, setFileName] = useState<string>('');
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);

  // Function to generate and download Excel template
  const downloadExcelTemplate = () => {
    const templateData = [
      {
        nama_perguruan_tinggi: 'Institut Teknologi Bandung',
        judul_riset: 'Pengembangan Katalis Berbasis Nanolapis Grafena untuk Sel Bahan Bakar Hidrogen',
        nama_peneliti: 'Prof. Dr. Ir. Budi Hartono, M.Eng.',
        dana_disetujui: 750000000,
        abstrak: 'Penelitian ini bertujuan merekayasa nanostruktur elektrokatalis bebas platinum untuk mereduksi biaya fabrikasi fuel cell secara signifikan.',
        target_luaran: 'PROTOTIPE',
        bidang_fokus: 'Energi Terbarukan',
        skema_riset: 'Riset Terapan Unggulan',
      },
      {
        nama_perguruan_tinggi: 'Universitas Indonesia',
        judul_riset: 'Model AI Transformator Multimodal untuk Deteksi Dini Kanker Paru pada CT-Scan Dosis Rendah',
        nama_peneliti: 'Dr. apt. Maya Indrawati, S.Si., M.Sc.',
        dana_disetujui: 680000000,
        abstrak: 'Pengembangan algoritma deep learning multimodal yang menggabungkan citra radiologi dan profil biomolekuler pasien untuk deteksi lesi nodul paru stadium 1.',
        target_luaran: 'PATEN',
        bidang_fokus: 'Kesehatan & Farmasi',
        skema_riset: 'Riset Kolaborasi Strategis',
      },
      {
        nama_perguruan_tinggi: 'Universitas Gadjah Mada',
        judul_riset: 'Smart Silo Berbasis Pompa Kalor dan IoT untuk Pengeringan Gabah Skala Gapoktan',
        nama_peneliti: 'Dr. Eng. Agung Nugroho, S.T., M.Eng.',
        dana_disetujui: 550000000,
        abstrak: 'Rancang bangun sistem silo penyimpanan gabah otomatis dengan kontrol kelembaban udara dinamis guna menekan susut pascapanen hingga di bawah 3%.',
        target_luaran: 'PROTOTIPE',
        bidang_fokus: 'Pangan & Pertanian',
        skema_riset: 'Hilirisasi Riset Industri',
      },
      {
        nama_perguruan_tinggi: 'IPB University',
        judul_riset: 'Biofortifikasi Padi Gogo Rendah Glikemik Berbasis Seleksi Genomik Terintegrasi',
        nama_peneliti: 'Prof. Dr. Ir. Achmad Subagio',
        dana_disetujui: 820000000,
        abstrak: 'Perakitan varietas padi gogo fungsional kaya zinc dan zat besi untuk pengentasan stunting pada wilayah lahan kering masam Indonesia Timur.',
        target_luaran: 'PATEN',
        bidang_fokus: 'Pangan & Pertanian',
        skema_riset: 'Riset Unggulan Strategis Nasional',
      },
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar Proposal');

    // Auto-fit column widths
    const columnWidths = [
      { wch: 30 }, // nama_perguruan_tinggi
      { wch: 45 }, // judul_riset
      { wch: 30 }, // nama_peneliti
      { wch: 18 }, // dana_disetujui
      { wch: 50 }, // abstrak
      { wch: 16 }, // target_luaran
      { wch: 22 }, // bidang_fokus
      { wch: 25 }, // skema_riset
    ];
    worksheet['!cols'] = columnWidths;

    XLSX.writeFile(workbook, 'Template_Upload_Proposal_DitjenRisbang_LPDP.xlsx');
    showNotification('success', 'Template Excel Proposal berhasil diunduh! Silakan isi dan unggah kembali.');
  };

  // Handle Excel file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setUploadErrors([]);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data: any[] = XLSX.utils.sheet_to_json(ws, { defval: '' });

        if (data.length === 0) {
          setUploadErrors(['File Excel kosong atau tidak memiliki baris data.']);
          return;
        }

        const errors: string[] = [];
        const proposals: ProposalItem[] = [];

        data.forEach((row, idx) => {
          const rowNum = idx + 2;
          const pt = String(row.nama_perguruan_tinggi || '').trim();
          const judul = String(row.judul_riset || '').trim();
          const peneliti = String(row.nama_peneliti || '').trim();
          const dana = Number(row.dana_disetujui || 0);
          const outputRaw = String(row.target_luaran || 'PROTOTIPE').toUpperCase().trim();
          const tag = String(row.bidang_fokus || 'Pangan & Pertanian').trim();
          const ringkasan = String(row.abstrak || judul).trim();

          if (!pt) errors.push(`Baris ${rowNum}: kolom 'nama_perguruan_tinggi' tidak boleh kosong.`);
          if (!judul) errors.push(`Baris ${rowNum}: kolom 'judul_riset' tidak boleh kosong.`);
          if (!peneliti) errors.push(`Baris ${rowNum}: kolom 'nama_peneliti' tidak boleh kosong.`);

          let output: 'PATEN' | 'PROTOTIPE' | 'PUBLIKASI_JURNAL' | 'KEBIJAKAN' = 'PROTOTIPE';
          if (outputRaw.includes('PATEN')) output = 'PATEN';
          else if (outputRaw.includes('JURNAL') || outputRaw.includes('PUBLIKASI')) output = 'PUBLIKASI_JURNAL';
          else if (outputRaw.includes('KEBIJAKAN')) output = 'KEBIJAKAN';

          if (pt && judul && peneliti) {
            proposals.push({
              no: proposals.length + 1,
              judul,
              peneliti,
              pt,
              dana: dana || 500000000,
              status: 'Menunggu Kontrak (Tahap 1)',
              output,
              tag,
              ringkasan,
              target_luaran_detail: `Target Luaran: ${output} (Spesifikasi TRL teruji)`,
              jumlah_mahasiswa: 3,
            });
          }
        });

        if (errors.length > 0) {
          setUploadErrors(errors);
        }

        setParsedProposals(proposals);
        if (proposals.length > 0) {
          showNotification('success', `Berhasil membaca ${proposals.length} proposal dari file "${file.name}"! Periksa preview di bawah.`);
        }
      } catch (err: any) {
        setUploadErrors([`Gagal memproses file Excel: ${err.message}`]);
      }
    };
    reader.readAsBinaryString(file);
  };

  // Submit batch imported proposals to the chosen program
  const handleSaveImportedProposals = () => {
    if (parsedProposals.length === 0) {
      showNotification('error', 'Tidak ada data proposal yang valid untuk disimpan.');
      return;
    }

    const targetProgram = programsList.find((p) => p.id === targetProgramIdForUpload);
    if (!targetProgram) {
      showNotification('error', 'Pilih program tujuan terlebih dahulu.');
      return;
    }

    const updated = programsList.map((p) => {
      if (p.id === targetProgram.id) {
        return {
          ...p,
          total_proposal_count: p.total_proposal_count + parsedProposals.length,
          proposals: [...p.proposals, ...parsedProposals],
        };
      }
      return p;
    });

    setProgramsList(updated);
    showNotification('success', `Sukses mengimpor ${parsedProposals.length} proposal ke program "${targetProgram.nama_program}"!`);
    setParsedProposals([]);
    setFileName('');
  };

  // =========================================================================
  // TAB 4: BULK & SINGLE UPDATE 5 TAHAPAN PROPOSAL
  // =========================================================================
  const [selectedProgramForProposalUpdate, setSelectedProgramForProposalUpdate] = useState<string>(programsList[0]?.id || '');
  const activeProgramForProps = programsList.find((p) => p.id === selectedProgramForProposalUpdate) || programsList[0];
  const [selectedProposalIndices, setSelectedProposalIndices] = useState<number[]>([]);
  const [bulkTargetStage, setBulkTargetStage] = useState<string>('Pelaksanaan (Cair 70%)');

  const toggleSelectAllProposals = () => {
    if (!activeProgramForProps) return;
    if (selectedProposalIndices.length === activeProgramForProps.proposals.length) {
      setSelectedProposalIndices([]);
    } else {
      setSelectedProposalIndices(activeProgramForProps.proposals.map((_, i) => i));
    }
  };

  const toggleSelectOneProposal = (index: number) => {
    if (selectedProposalIndices.includes(index)) {
      setSelectedProposalIndices(selectedProposalIndices.filter((i) => i !== index));
    } else {
      setSelectedProposalIndices([...selectedProposalIndices, index]);
    }
  };

  const handleBulkUpdateProposalStage = () => {
    if (!activeProgramForProps || selectedProposalIndices.length === 0) {
      showNotification('error', 'Pilih setidaknya 1 proposal untuk diperbarui.');
      return;
    }

    const updatedProposals = activeProgramForProps.proposals.map((prop, idx) => {
      if (selectedProposalIndices.includes(idx)) {
        return {
          ...prop,
          status: bulkTargetStage,
        };
      }
      return prop;
    });

    const updatedPrograms = programsList.map((p) => {
      if (p.id === activeProgramForProps.id) {
        return {
          ...p,
          proposals: updatedProposals,
        };
      }
      return p;
    });

    setProgramsList(updatedPrograms);
    showNotification('success', `Berhasil memperbarui status ${selectedProposalIndices.length} proposal menjadi "${bulkTargetStage}"!`);
    setSelectedProposalIndices([]);
  };

  const formatRupiah = (num: number) => {
    return 'Rp ' + Number(num).toLocaleString('id-ID');
  };

  return (
    <DashboardLayout>
      {/* Page Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Panel Pengelola Data & Updater
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              Role: UPDATER
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Portal Administrasi: Buat program baru, kelola penjadwalan 19 tahapan SOP, unggah berkas proposal Excel, dan perbarui realisasi pencairan dana.
          </p>
        </div>
      </div>

      {/* Notification Toast Alert */}
      {notification && (
        <div
          className={`mb-6 p-4 rounded-2xl border flex items-center justify-between shadow-sm animate-fadeIn ${
            notification.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-red-50 border-red-300 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs font-bold">
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification(null)}
            className="text-xs opacity-60 hover:opacity-100 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      {/* 4 Main Module Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 mb-6">
        <button
          onClick={() => setActiveTab('create-program')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'create-program'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <FolderPlus className="w-4 h-4" />
          1. Buat Program Baru
        </button>

        <button
          onClick={() => setActiveTab('update-program')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'update-program'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          2. Update Tahapan & Progres Program
        </button>

        <button
          onClick={() => setActiveTab('upload-proposals')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'upload-proposals'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          3. Upload Proposal (Excel)
        </button>

        <button
          onClick={() => setActiveTab('update-proposals')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === 'update-proposals'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
              : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
          }`}
        >
          <Layers className="w-4 h-4" />
          4. Update 5 Tahapan Proposal
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: FORM PEMBUATAN PROGRAM BARU + 1-BY-1 TIMELINE + CUSTOM STAGES */}
      {/* ========================================================================= */}
      {activeTab === 'create-program' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm max-w-4xl space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-blue-600" />
              Formulir Pendaftaran Program Strategis Baru
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Masukkan data induk program serta tetapkan tanggal target rancangan untuk seluruh tahapan SOP & tahapan kustom secara wajib 1 per 1.
            </p>
          </div>

          <form onSubmit={handleCreateProgram} className="space-y-6">
            {/* Informasi Induk Program */}
            <div className="space-y-4 bg-slate-50/70 p-5 rounded-2xl border border-slate-200/80">
              <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                1. Data Induk Program
              </h4>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Nama Program Strategis <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Riset Inovasi Kemandirian Energi Panas Bumi 2026"
                  value={newProgram.nama_program}
                  onChange={(e) => setNewProgram({ ...newProgram, nama_program: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Direktorat Pengampu</label>
                  <select
                    value={newProgram.direktorat}
                    onChange={(e) => setNewProgram({ ...newProgram, direktorat: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="DPPM">DPPM (Penelitian & Pengabdian)</option>
                    <option value="Hilirisasi & Kemitraan">Hilirisasi & Kemitraan (DHK)</option>
                    <option value="Bina Talenta Litbang">Bina Talenta Litbang (DBTPP)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Sumber Pendanaan</label>
                  <select
                    value={newProgram.sumber_dana}
                    onChange={(e) => setNewProgram({ ...newProgram, sumber_dana: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="DAPT">DAPT (Dana Abadi Perguruan Tinggi)</option>
                    <option value="DAPL">DAPL (Dana Abadi Penelitian)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Tahun Anggaran</label>
                  <input
                    type="number"
                    value={newProgram.tahun_pelaksanaan}
                    onChange={(e) => handleYearChange(Number(e.target.value))}
                    className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Total Alokasi Pagu Anggaran (Rp) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="10000000"
                  value={newProgram.total_anggaran}
                  onChange={(e) => setNewProgram({ ...newProgram, total_anggaran: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 font-extrabold text-blue-700"
                />
                <span className="text-[11px] text-slate-400">
                  Format: <strong>{formatRupiah(newProgram.total_anggaran)}</strong>
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Deskripsi & Ruang Lingkup Program</label>
                <textarea
                  rows={2}
                  placeholder="Jelaskan fokus riset strategis, luaran target, dan urgensi program..."
                  value={newProgram.deskripsi}
                  onChange={(e) => setNewProgram({ ...newProgram, deskripsi: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                ></textarea>
              </div>
            </div>

            {/* Penetapan Timeline 1 per 1 + Tombol Tambah Tahap Kustom */}
            <div className="space-y-4 bg-blue-50/40 p-5 rounded-2xl border border-blue-200/80">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-blue-100 pb-3">
                <div>
                  <h4 className="text-xs font-black text-blue-900 uppercase tracking-wider flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-blue-600" />
                    2. Penetapan Timeline Rancangan ({formStages.length} Tahapan)
                  </h4>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tentukan batas target penyelesaian untuk masing-masing tahapan SOP & tahapan tambahan. Tanggal ini menjadi acuan deteksi <strong>Overdue otomatis</strong>.
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setNewCustomStageTab1({
                        name: '',
                        category: 'Penyiapan Dokumen',
                        targetDate: `${newProgram.tahun_pelaksanaan}-06-01`,
                        insertAfterOrder: formStages.length,
                        notes: '',
                      });
                      setShowAddCustomModalTab1(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    + Tahapan
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormStages(generateProgramStages(newProgram.tahun_pelaksanaan))}
                    className="px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Reset Default
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {formStages.map((stg) => {
                  const val = stg.targetDate || '';
                  return (
                    <div
                      key={stg.order}
                      className={`p-3 rounded-xl border shadow-2xs flex flex-col justify-between gap-2 transition ${
                        stg.isCustom
                          ? 'bg-purple-50/40 border-purple-200 ring-1 ring-purple-100'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                              stg.isCustom
                                ? 'bg-purple-600 text-white'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >
                            {stg.order}
                          </span>
                          <span className="text-xs font-bold text-slate-800 line-clamp-1">
                            {stg.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {stg.isCustom && (
                            <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                              Kustom
                            </span>
                          )}
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {stg.category}
                          </span>
                          {stg.isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteFormStageTab1(stg.order)}
                              title="Hapus tahapan kustom ini"
                              className="w-5 h-5 rounded hover:bg-red-100 text-red-600 flex items-center justify-center transition cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
                        <div className="text-[11px] text-slate-500">
                          Target: <strong className={stg.isCustom ? 'text-purple-700' : 'text-blue-700'}>{formatIndoDate(val)}</strong>
                        </div>
                        <input
                          type="date"
                          required
                          value={val}
                          onChange={(e) => handleUpdateFormStageTargetDate(stg.order, e.target.value)}
                          className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setNewProgram({
                    nama_program: '',
                    direktorat: 'DPPM',
                    sumber_dana: 'DAPT',
                    tahun_pelaksanaan: 2026,
                    total_anggaran: 5000000000,
                    deskripsi: '',
                  });
                  setFormStages(generateProgramStages(2026));
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
              >
                Reset Form
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center gap-2 shadow-md shadow-blue-500/20 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Simpan & Daftarkan Program ({formStages.length} Tahapan)
              </button>
            </div>
          </form>

          {/* MODAL: Tambah Tahapan Kustom pada Tab 1 */}
          {showAddCustomModalTab1 && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fadeIn">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-purple-600" />
                    Tambah Tahapan Tambahan / Kustom
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAddCustomModalTab1(false)}
                    className="text-slate-400 hover:text-slate-700 font-bold"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleAddCustomStageTab1} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      Nama Tahapan Kustom <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Workshop Penyelarasan Kurikulum & Industri"
                      value={newCustomStageTab1.name}
                      onChange={(e) =>
                        setNewCustomStageTab1({ ...newCustomStageTab1, name: e.target.value })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Kategori Tahapan</label>
                      <select
                        value={newCustomStageTab1.category}
                        onChange={(e) =>
                          setNewCustomStageTab1({
                            ...newCustomStageTab1,
                            category: e.target.value as ProgramStage['category'],
                          })
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      >
                        <option value="Penyiapan Dokumen">Penyiapan Dokumen</option>
                        <option value="Review">Review</option>
                        <option value="Penetapan">Penetapan</option>
                        <option value="Sosialisasi">Sosialisasi</option>
                        <option value="Penerimaan">Penerimaan</option>
                        <option value="Pelaksanaan">Pelaksanaan</option>
                        <option value="Selesai">Selesai</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        Target Tanggal Selesai <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={newCustomStageTab1.targetDate}
                        onChange={(e) =>
                          setNewCustomStageTab1({ ...newCustomStageTab1, targetDate: e.target.value })
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Posisi Penempatan</label>
                    <select
                      value={newCustomStageTab1.insertAfterOrder}
                      onChange={(e) =>
                        setNewCustomStageTab1({
                          ...newCustomStageTab1,
                          insertAfterOrder: Number(e.target.value),
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      {formStages.map((s) => (
                        <option key={s.order} value={s.order}>
                          Sisipkan setelah Tahap {s.order} ({s.name})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Catatan / Keterangan</label>
                    <input
                      type="text"
                      placeholder="Contoh: Melibatkan mitra industri dan penguji eksternal"
                      value={newCustomStageTab1.notes}
                      onChange={(e) =>
                        setNewCustomStageTab1({ ...newCustomStageTab1, notes: e.target.value })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddCustomModalTab1(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-sm"
                    >
                      Tambahkan ke Daftar
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: UPDATE PROGRES PROGRAM (AUTOMATED OVERDUE VIA TIMELINE REALISASI) */}
      {/* ========================================================================= */}
      {activeTab === 'update-program' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm max-w-4xl space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-blue-600" />
                Update Timeline & Progres Pelaksanaan Program
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Status <strong>Overdue dihitung secara otomatis</strong> jika tanggal hari ini telah melewati target rancangan. Anda juga dapat <strong>menambahkan tahapan kustom</strong> pada program berjalan.
              </p>
            </div>

            {/* Program Selector Dropdown */}
            <div className="min-w-[280px]">
              <label className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">Pilih Program:</label>
              <select
                value={selectedProgramId}
                onChange={(e) => setSelectedProgramId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {programsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_program} ({p.direktorat} - {p.sumber_dana})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active Program Status & Automated Overdue Banner */}
          {activeProgramForUpdate && (
            <div className="space-y-3">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold tracking-wider text-blue-700 uppercase">
                    PROGRAM TERPILIH
                  </span>
                  <h4 className="font-extrabold text-sm text-slate-900">
                    {activeProgramForUpdate.nama_program}
                  </h4>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3 mt-1">
                    <span>Direktorat: <strong className="text-slate-800">{activeProgramForUpdate.direktorat}</strong></span>
                    <span>•</span>
                    <span>Sumber Dana: <strong className="text-blue-700">{activeProgramForUpdate.sumber_dana}</strong></span>
                    <span>•</span>
                    <span>Pagu: <strong className="text-slate-800">{formatRupiah(activeProgramForUpdate.total_anggaran)}</strong></span>
                    <span>•</span>
                    <span>Posisi: <strong className="text-blue-700">Tahap {activeProgramForUpdate.current_stage_order} / {(activeProgramForUpdate.stages || generateProgramStages(activeProgramForUpdate.tahun_pelaksanaan)).length}</strong></span>
                    <span>•</span>
                    <span>Progress: <strong className="text-emerald-700">{activeProgramForUpdate.progress_percentage}%</strong></span>
                  </div>
                </div>

                <div className="shrink-0">
                  {activeProgramForUpdate.is_overdue ? (
                    <div className="px-3.5 py-2 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-1.5 animate-pulse">
                      <AlertTriangle className="w-4 h-4 text-red-600" />
                      <span>Status: Overdue Otomatis</span>
                    </div>
                  ) : (
                    <div className="px-3.5 py-2 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4 text-emerald-600" />
                      <span>Status: Aman (On Track)</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Status Explanation Banner */}
              {activeProgramForUpdate.is_overdue ? (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Peringatan Keterlambatan:</strong> Program ini terdeteksi <strong>Overdue</strong> karena terdapat tahapan yang belum memiliki tanggal realisasi penyelesaian dan telah melewati batas target timeline rancangan. 
                    <span className="block text-[11px] text-red-600 mt-0.5">
                      → Untuk mengamankan status, isi tanggal realisasi penyelesaian pada tahapan terkait sebelum tanggal target rancangan.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Progres Terkendali:</strong> Seluruh tahapan yang diselesaikan telah diisi tanggal realisasi sebelum/pada tanggal target rancangan, dan tahapan aktif saat ini masih berada dalam batas waktu.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Interactive Timeline & Realization Table + Custom Stage Action */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <label className="text-xs font-bold text-slate-800 block">
                Kelola Timeline Rancangan & Realisasi Tahapan:
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const currentStages = activeProgramForUpdate?.stages || generateProgramStages(activeProgramForUpdate?.tahun_pelaksanaan || 2026);
                    setNewCustomStageTab2({
                      name: '',
                      category: 'Pelaksanaan',
                      targetDate: `${activeProgramForUpdate?.tahun_pelaksanaan || 2026}-07-01`,
                      insertAfterOrder: currentStages.length,
                      notes: '',
                    });
                    setShowAddCustomModalTab2(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  + Sisipkan Tahapan Kustom
                </button>
                <span className="text-[11px] text-slate-400">
                  Hari ini: <strong>22 Sep 2026</strong>
                </span>
              </div>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {(activeProgramForUpdate?.stages || generateProgramStages(activeProgramForUpdate?.tahun_pelaksanaan || 2026)).map((stg) => {
                const isCompleted = !!stg.actualDate;
                const isLateCompleted = isCompleted && stg.actualDate! > stg.targetDate;
                const isOverdueUncompleted = !isCompleted && '2026-09-22' > stg.targetDate;
                const isCurrent = activeProgramForUpdate?.current_stage_order === stg.order;

                return (
                  <div
                    key={stg.order}
                    className={`p-4 rounded-2xl border transition-all ${
                      isOverdueUncompleted
                        ? 'bg-red-50/50 border-red-300 ring-1 ring-red-200 shadow-xs'
                        : isCompleted
                        ? 'bg-white border-slate-200'
                        : isCurrent
                        ? 'bg-blue-50/40 border-blue-300 shadow-xs'
                        : 'bg-slate-50/60 border-slate-200 opacity-80'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5 mb-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                            isCompleted
                              ? isLateCompleted
                                ? 'bg-amber-500 text-white'
                                : 'bg-emerald-500 text-white'
                              : isOverdueUncompleted
                              ? 'bg-red-600 text-white animate-pulse'
                              : isCurrent
                              ? 'bg-blue-600 text-white'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {isCompleted ? '✓' : stg.order}
                        </span>
                        <div>
                          <span className="text-xs font-extrabold text-slate-900">
                            Tahap {stg.order}: {stg.name}
                          </span>
                          <span className="ml-2 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                            {stg.category}
                          </span>
                          {stg.isCustom && (
                            <span className="ml-1.5 px-2 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-extrabold">
                              Tahap Tambahan
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Stage Dynamic Badge & Delete Button */}
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isCompleted
                              ? isLateCompleted
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                              : isOverdueUncompleted
                              ? 'bg-red-100 text-red-800 font-extrabold animate-pulse'
                              : isCurrent
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isCompleted
                            ? isLateCompleted
                              ? 'Selesai (Terlambat)'
                              : '✓ Selesai (Tepat Waktu / Aman)'
                            : isOverdueUncompleted
                            ? '⚠️ Overdue (Melewati Target)'
                            : isCurrent
                            ? 'Sedang Berjalan'
                            : 'Belum Mulai'}
                        </span>

                        {stg.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomStageFromActiveProgram(stg.order)}
                            title="Hapus tahapan tambahan ini"
                            className="p-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inputs Grid: Target Date vs Realisasi Date */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      {/* 1. Target Rancangan */}
                      <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" />
                          Target Timeline Rancangan:
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            value={stg.targetDate}
                            onChange={(e) => handleUpdateStageTargetDate(stg.order, e.target.value)}
                            className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 flex-1"
                          />
                          <span className="text-[11px] text-slate-500 font-bold shrink-0">
                            ({formatIndoDate(stg.targetDate)})
                          </span>
                        </div>
                      </div>

                      {/* 2. Realisasi Penyelesaian */}
                      <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
                          <span className="flex items-center gap-1.5">
                            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Tanggal Realisasi Penyelesaian:
                          </span>
                          {isCompleted && (
                            <span className="text-[10px] text-emerald-700 font-extrabold">
                              {stg.actualDate! <= stg.targetDate ? '✓ Aman' : 'Terlambat'}
                            </span>
                          )}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            value={stg.actualDate || ''}
                            onChange={(e) => handleUpdateStageActualDate(stg.order, e.target.value)}
                            className={`border rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 flex-1 ${
                              isCompleted ? 'bg-emerald-50/50 border-emerald-300' : 'bg-white border-slate-200'
                            }`}
                          />
                          
                          {/* Quick Action Button */}
                          {isCompleted ? (
                            <button
                              type="button"
                              onClick={() => handleUpdateStageActualDate(stg.order, null)}
                              title="Hapus realisasi (Kembalikan ke belum selesai)"
                              className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold transition shrink-0 cursor-pointer"
                            >
                              Reset
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleUpdateStageActualDate(stg.order, '2026-09-22')}
                              title="Tandai selesai hari ini (22 Sep 2026)"
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shrink-0 cursor-pointer shadow-2xs"
                            >
                              Selesai Hari Ini
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Stage Document & Evidence Upload Area */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs bg-slate-50/70 p-3 rounded-xl">
                      <div className="flex flex-col gap-1">
                        <div className="text-[11px] text-slate-500 font-semibold flex items-center gap-1.5">
                          <span>Catatan SOP: {stg.notes}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          {stg.documentFile ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span className="max-w-[220px] truncate">{stg.documentFile}</span>
                                {stg.documentSize && <span className="text-[10px] text-emerald-600 font-normal">({stg.documentSize})</span>}
                              </span>
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3 text-blue-600" />
                                Siap Dicek Supervisor
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic flex items-center gap-1">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                              Belum ada berkas dokumen pendukung yang diunggah
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        {stg.documentFile && (
                          <button
                            type="button"
                            onClick={() => handleRemoveStageDocument(stg.order)}
                            className="px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
                            title="Hapus berkas"
                          >
                            <Trash2 className="w-3 h-3" />
                            Hapus
                          </button>
                        )}
                        <label className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm">
                          <FileUp className="w-3.5 h-3.5" />
                          <span>{stg.documentFile ? 'Ganti Berkas' : '+ Upload Berkas Bukti'}</span>
                          <input
                            type="file"
                            className="hidden"
                            onChange={(e) => handleUploadStageDocument(stg.order, e)}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* MODAL: Tambah Tahapan Kustom pada Tab 2 (Program Berjalan) */}
          {showAddCustomModalTab2 && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fadeIn">
              <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-purple-600" />
                    Sisipkan Tahapan Tambahan pada Program
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAddCustomModalTab2(false)}
                    className="text-slate-400 hover:text-slate-700 font-bold"
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleAddCustomStageToActiveProgram} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      Nama Tahapan Tambahan <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Monev Lapangan Khusus Industri Mitra"
                      value={newCustomStageTab2.name}
                      onChange={(e) =>
                        setNewCustomStageTab2({ ...newCustomStageTab2, name: e.target.value })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">Kategori Tahapan</label>
                      <select
                        value={newCustomStageTab2.category}
                        onChange={(e) =>
                          setNewCustomStageTab2({
                            ...newCustomStageTab2,
                            category: e.target.value as ProgramStage['category'],
                          })
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      >
                        <option value="Penyiapan Dokumen">Penyiapan Dokumen</option>
                        <option value="Review">Review</option>
                        <option value="Penetapan">Penetapan</option>
                        <option value="Sosialisasi">Sosialisasi</option>
                        <option value="Penerimaan">Penerimaan</option>
                        <option value="Pelaksanaan">Pelaksanaan</option>
                        <option value="Selesai">Selesai</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        Target Tanggal Selesai <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={newCustomStageTab2.targetDate}
                        onChange={(e) =>
                          setNewCustomStageTab2({ ...newCustomStageTab2, targetDate: e.target.value })
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Posisi Penempatan</label>
                    <select
                      value={newCustomStageTab2.insertAfterOrder}
                      onChange={(e) =>
                        setNewCustomStageTab2({
                          ...newCustomStageTab2,
                          insertAfterOrder: Number(e.target.value),
                        })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      {(activeProgramForUpdate?.stages || generateProgramStages(activeProgramForUpdate?.tahun_pelaksanaan || 2026)).map((s) => (
                        <option key={s.order} value={s.order}>
                          Sisipkan setelah Tahap {s.order} ({s.name})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">Catatan / Keterangan</label>
                    <input
                      type="text"
                      placeholder="Contoh: Kunjungan monitoring ke laboratorium riset kampus"
                      value={newCustomStageTab2.notes}
                      onChange={(e) =>
                        setNewCustomStageTab2({ ...newCustomStageTab2, notes: e.target.value })
                      }
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddCustomModalTab2(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-sm"
                    >
                      Tambahkan ke Program
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: UPLOAD PROPOSAL VIA EXCEL & TEMPLATE */}
      {/* ========================================================================= */}
      {activeTab === 'upload-proposals' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm max-w-4xl space-y-6">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                Upload Berkas Proposal Masal (Excel .xlsx)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unduh template resmi, isi daftar proposal kegiatan, dan unggah untuk registrasi masal.
              </p>
            </div>

            {/* Download Template Button */}
            <button
              onClick={downloadExcelTemplate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition cursor-pointer shrink-0"
            >
              <Download className="w-4 h-4" />
              Unduh Template Excel (.xlsx)
            </button>
          </div>

          {/* Program Destination Selector */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
            <label className="text-xs font-bold text-slate-800 block">
              1. Pilih Program Payung Tujuan Proposal:
            </label>
            <select
              value={targetProgramIdForUpload}
              onChange={(e) => setTargetProgramIdForUpload(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {programsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama_program} ({p.direktorat} - {p.sumber_dana})
                </option>
              ))}
            </select>
          </div>

          {/* Drag and Drop File Upload Area */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-800 block">
              2. Unggah File Excel Berisi Proposal (.xlsx):
            </label>
            <div className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-3xl p-8 text-center bg-slate-50/50 hover:bg-blue-50/20 transition flex flex-col items-center justify-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <FileUp className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-800">
                  {fileName ? `File Terpilih: ${fileName}` : 'Klik atau Seret Berkas Excel (.xlsx) ke Sini'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Mendukung file Excel terstruktur sesuai template resmi Kemdiktisaintek × LPDP.
                </p>
              </div>
              <label className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer shadow-sm">
                Pilih Berkas Excel
                <input
                  type="file"
                  accept=".xlsx, .xls"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Upload Errors Box */}
          {uploadErrors.length > 0 && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-800 space-y-1">
              <span className="font-bold block">Peringatan / Kesalahan Format File:</span>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                {uploadErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Pre-import Preview Table */}
          {parsedProposals.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  Preview Data ({parsedProposals.length} Proposal Terdeteksi):
                </span>
                <button
                  onClick={handleSaveImportedProposals}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  Konfirmasi & Simpan {parsedProposals.length} Proposal ke Sistem
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                    <tr>
                      <th className="p-3 w-10 text-center">No</th>
                      <th className="p-3">Judul Riset & Ringkasan</th>
                      <th className="p-3">Peneliti</th>
                      <th className="p-3">Perguruan Tinggi</th>
                      <th className="p-3">Dana</th>
                      <th className="p-3">Luaran</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedProposals.map((prop, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-3 text-center text-slate-400 font-bold">{idx + 1}</td>
                        <td className="p-3 font-semibold text-slate-900 max-w-xs">
                          <div>{prop.judul}</div>
                          <div className="text-[10px] text-slate-500 line-clamp-1">{prop.ringkasan}</div>
                        </td>
                        <td className="p-3 text-slate-700">{prop.peneliti}</td>
                        <td className="p-3 text-slate-700 font-medium">{prop.pt}</td>
                        <td className="p-3 font-bold text-slate-900">{formatRupiah(prop.dana)}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                            {prop.output}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: BULK UPDATE 5 TAHAPAN PROPOSAL */}
      {/* ========================================================================= */}
      {activeTab === 'update-proposals' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm max-w-4xl space-y-6">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-blue-600" />
                Update Massal & Individual Progres Proposal (5 Tahapan)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih program, centang proposal, dan ubah tahapan pelaksanaan serta status pencairan dana secara serentak.
              </p>
            </div>

            {/* Program Filter */}
            <div className="min-w-[240px]">
              <select
                value={selectedProgramForProposalUpdate}
                onChange={(e) => {
                  setSelectedProgramForProposalUpdate(e.target.value);
                  setSelectedProposalIndices([]);
                }}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {programsList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_program} ({p.proposals.length} proposal)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bulk Action Controls Bar */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={toggleSelectAllProposals}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
              >
                {selectedProposalIndices.length === activeProgramForProps?.proposals.length
                  ? 'Batal Pilih Semua'
                  : 'Pilih Semua Proposal'}
              </button>
              <span className="text-xs font-semibold text-slate-500">
                <strong className="text-blue-700">{selectedProposalIndices.length}</strong> proposal dipilih
              </span>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={bulkTargetStage}
                onChange={(e) => setBulkTargetStage(e.target.value)}
                className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Menunggu Kontrak (Tahap 1)">Tahap 1: Kontrak Pendanaan</option>
                <option value="Pelaksanaan (Cair 70%)">Tahap 2: Pencairan Tahap I (70%)</option>
                <option value="Pelaksanaan & Monev (Tahap 3)">Tahap 3: Pelaksanaan & Monev</option>
                <option value="Pencairan Tahap II (30%)">Tahap 4: Pencairan Tahap II (30%)</option>
                <option value="Selesai">Tahap 5: Selesai & Laporan Akhir</option>
              </select>

              <button
                onClick={handleBulkUpdateProposalStage}
                disabled={selectedProposalIndices.length === 0}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm ${
                  selectedProposalIndices.length > 0
                    ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                Terapkan Massal
              </button>
            </div>
          </div>

          {/* Proposals List Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="p-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={
                        (activeProgramForProps?.proposals.length || 0) > 0 &&
                        selectedProposalIndices.length === activeProgramForProps?.proposals.length
                      }
                      onChange={toggleSelectAllProposals}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="p-3">Judul Proposal</th>
                  <th className="p-3">Peneliti & PT</th>
                  <th className="p-3">Dana</th>
                  <th className="p-3">Status Saat Ini</th>
                  <th className="p-3 text-center">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!activeProgramForProps || activeProgramForProps.proposals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      Belum ada proposal terdaftar di program ini. Silakan gunakan tab <strong>Upload Proposal (Excel)</strong> untuk menambahkan.
                    </td>
                  </tr>
                ) : (
                  activeProgramForProps.proposals.map((prop, idx) => {
                    const isSelected = selectedProposalIndices.includes(idx);
                    return (
                      <tr
                        key={idx}
                        className={`transition ${isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'}`}
                      >
                        <td className="p-3 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOneProposal(idx)}
                            className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="p-3 font-bold text-slate-900 max-w-xs">
                          {prop.judul}
                        </td>
                        <td className="p-3 text-slate-700">
                          <div className="font-semibold">{prop.peneliti}</div>
                          <div className="text-[11px] text-slate-500">{prop.pt}</div>
                        </td>
                        <td className="p-3 font-bold text-slate-800">{formatRupiah(prop.dana)}</td>
                        <td className="p-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                              prop.status.includes('Pelaksanaan') || prop.status.includes('Cair')
                                ? 'bg-amber-100 text-amber-800'
                                : prop.status === 'Selesai'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {prop.status}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <select
                            value={prop.status}
                            onChange={(e) => {
                              const newStatus = e.target.value;
                              const updatedProps = [...activeProgramForProps.proposals];
                              updatedProps[idx] = { ...prop, status: newStatus };
                              const updatedPrograms = programsList.map((p) => {
                                if (p.id === activeProgramForProps.id) {
                                  return { ...p, proposals: updatedProps };
                                }
                                return p;
                              });
                              setProgramsList(updatedPrograms);
                              showNotification('success', `Status proposal diperbarui menjadi "${newStatus}"!`);
                            }}
                            className="bg-slate-100 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="Menunggu Kontrak (Tahap 1)">Tahap 1: Kontrak</option>
                            <option value="Pelaksanaan (Cair 70%)">Tahap 2: Cair 70%</option>
                            <option value="Pelaksanaan & Monev (Tahap 3)">Tahap 3: Monev</option>
                            <option value="Pencairan Tahap II (30%)">Tahap 4: Cair 30%</option>
                            <option value="Selesai">Tahap 5: Selesai</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};

