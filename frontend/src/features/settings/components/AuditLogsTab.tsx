import React, { useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  FileText,
  Filter,
  RotateCcw,
  Search,
  User,
} from 'lucide-react';
import { useAuditLogs } from '../../../hooks/queries/org';
import type { AuditLogItem } from '../../../types/org';
import { Button } from '../../../components/ui/Button';
import { Pagination } from '../../../components/ui/Pagination';

export const AuditLogsTab: React.FC = () => {
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);

  // Expanded metadata row state
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const { data: logsData, isLoading } = useAuditLogs({
    action: actionFilter || undefined,
    entity_type: entityFilter || undefined,
    from: fromDate || undefined,
    to: toDate || undefined,
    page,
    limit: 15,
  });

  const handleResetFilters = () => {
    setActionFilter('');
    setEntityFilter('');
    setFromDate('');
    setToDate('');
    setPage(1);
  };

  const logs = logsData?.data ?? [];
  const meta = logsData?.meta ?? { page: 1, limit: 15, total: 0, total_pages: 1 };

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <Filter className="h-4 w-4 text-brand-600" />
          <span>Filter Audit Log</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Aksi</label>
            <input
              type="text"
              placeholder="Contoh: org.user.create"
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Tipe Entitas
            </label>
            <select
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-brand-500 focus:outline-none"
            >
              <option value="">Semua Entitas</option>
              <option value="User">User</option>
              <option value="OrgUnit">OrgUnit</option>
              <option value="UnitMembership">UnitMembership</option>
              <option value="UserPermission">UserPermission</option>
              <option value="AppSetting">AppSetting</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Dari Tanggal</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Sampai Tanggal</label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-brand-500 focus:outline-none"
              />
              {(actionFilter || entityFilter || fromDate || toDate) && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  title="Reset Filter"
                  className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:bg-slate-50 hover:text-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Logs Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5 min-w-[160px]">Waktu</th>
                <th className="px-4 py-3.5 min-w-[140px]">Pelaku</th>
                <th className="px-4 py-3.5 min-w-[150px]">Aksi</th>
                <th className="px-4 py-3.5 min-w-[120px]">Entitas</th>
                <th className="px-4 py-3.5">Ringkasan</th>
                <th className="px-3 py-3.5 text-right w-16">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Memuat catatan audit...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Tidak ada aktivitas yang tercatat sesuai filter.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const isExpanded = expandedRowId === log.id;
                  const hasMeta = log.metadata && Object.keys(log.metadata).length > 0;

                  return (
                    <React.Fragment key={log.id}>
                      <tr className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                          {formatDate(log.created_at)}
                        </td>
                        <td className="px-4 py-3">
                          {log.actor ? (
                            <div className="flex items-center gap-1.5 font-medium text-slate-800">
                              <User className="h-3.5 w-3.5 text-slate-400" />
                              <span>{log.actor.name}</span>
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Sistem</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 font-medium">
                          {log.entity_type}
                        </td>
                        <td className="px-4 py-3 text-slate-800 leading-relaxed font-normal">
                          {log.summary}
                        </td>
                        <td className="px-3 py-3 text-right">
                          {hasMeta && (
                            <button
                              type="button"
                              onClick={() => setExpandedRowId(isExpanded ? null : log.id)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="Tampilkan metadata"
                            >
                              {isExpanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </td>
                      </tr>

                      {/* Expandable metadata row */}
                      {isExpanded && hasMeta && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={6} className="px-6 py-3 border-t border-slate-100">
                            <div className="rounded-xl border border-slate-200 bg-white p-3 font-mono text-[11px] text-slate-700 overflow-x-auto">
                              <pre>{JSON.stringify(log.metadata, null, 2)}</pre>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          page={meta.page}
          totalPages={Math.ceil(meta.total / (meta.limit || 1)) || 1}
          onChange={(p) => setPage(p)}
        />
      </div>
    </div>
  );
};
