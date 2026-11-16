import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  HelpCircle,
  Save,
  Sliders,
  X,
} from 'lucide-react';
import { useAppSettings, useUpdateAppSettings } from '../../../hooks/queries/org';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';

export const AppSettingsTab: React.FC = () => {
  const { data: settings, isLoading } = useAppSettings();
  const updateMut = useUpdateAppSettings();

  const [appName, setAppName] = useState('Risbang Workspace');
  const [proposalStaleDays, setProposalStaleDays] = useState(30);
  const [pencairanStaleDays, setPencairanStaleDays] = useState(14);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      if (settings['app.name']) setAppName(String(settings['app.name']));
      if (settings['queue.proposal_stale_days']) {
        setProposalStaleDays(Number(settings['queue.proposal_stale_days']));
      }
      if (settings['queue.pencairan_stale_days']) {
        setPencairanStaleDays(Number(settings['queue.pencairan_stale_days']));
      }
    }
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!appName.trim()) {
      return setErrorMsg('Nama aplikasi tidak boleh kosong.');
    }
    if (proposalStaleDays < 1 || pencairanStaleDays < 1) {
      return setErrorMsg('Ambang hari antrean minimal 1 hari.');
    }

    try {
      await updateMut.mutateAsync({
        'app.name': appName.trim(),
        'queue.proposal_stale_days': Number(proposalStaleDays),
        'queue.pencairan_stale_days': Number(pencairanStaleDays),
      });
      setSuccessMsg('Pengaturan aplikasi berhasil disimpan.');
    } catch (err: any) {
      setErrorMsg(
        err?.response?.data?.message || err?.message || 'Gagal menyimpan pengaturan aplikasi.'
      );
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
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

      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Sliders className="h-5 w-5 text-brand-600" />
            <h3 className="text-base font-bold text-slate-900">Pengaturan Umum Aplikasi</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Konfigurasi parameter global yang digunakan di seluruh antarmuka dan logika antrean sistem.
          </p>
        </div>

        {/* App Name */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700">Nama Aplikasi / Instansi</label>
          <Input
            type="text"
            required
            disabled={isLoading}
            value={appName}
            onChange={(e) => setAppName(e.target.value)}
            placeholder="Risbang Workspace"
          />
          <p className="text-[11px] text-slate-400">
            Tampil pada judul navigasi dan laporan sistem monitoring.
          </p>
        </div>

        {/* Proposal Stale Days */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-slate-400" />
            <label className="text-xs font-bold text-slate-700">
              Ambang Antrean Proposal Stale (Hari)
            </label>
          </div>
          <div className="flex items-center gap-3">
            <Input
              type="number"
              min={1}
              max={365}
              required
              disabled={isLoading}
              value={proposalStaleDays}
              onChange={(e) => setProposalStaleDays(Number(e.target.value))}
              className="w-32 font-mono"
            />
            <span className="text-xs text-slate-500">hari tanpa perubahan status</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Proposal yang bertahan di satu tahapan melebihi ambang ini akan ditandai dengan badge "Perlu
            Pindah Tahap" di Ruang Kerja Tim & Update Program.
          </p>
        </div>

        {/* Pencairan Stale Days */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-slate-400" />
            <label className="text-xs font-bold text-slate-700">
              Ambang Antrean Pencairan Stale (Hari)
            </label>
          </div>
          <div className="flex items-center gap-3">
            <Input
              type="number"
              min={1}
              max={365}
              required
              disabled={isLoading}
              value={pencairanStaleDays}
              onChange={(e) => setPencairanStaleDays(Number(e.target.value))}
              className="w-32 font-mono"
            />
            <span className="text-xs text-slate-500">hari tanpa pembaruan penyaluran</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Pencairan yang belum tersalurkan melebihi batas ini akan memicu peringatan antrean tertahan.
          </p>
        </div>

        <div className="flex items-center justify-end border-t border-slate-100 pt-5">
          <Button
            type="submit"
            isLoading={updateMut.isPending}
            className="flex items-center gap-2 shadow-sm"
          >
            <Save className="h-4 w-4" />
            <span>Simpan Pengaturan</span>
          </Button>
        </div>
      </form>
    </div>
  );
};
