import { useMemo } from 'react';
import { useProgramSummary } from './queries';

export const DEFAULT_DIREKTORAT = ['DPPM', 'Hilirisasi & Kemitraan', 'Bina Talenta Litbang'];

/** Daftar direktorat bawaan + yang sudah ada di database, tanpa duplikat. */
export function useDirektoratOptions(extra?: string) {
  const summaryQuery = useProgramSummary();
  return useMemo(() => {
    const fromApi = (summaryQuery.data?.direktorat_stats ?? []).map((d) => d.name);
    return Array.from(new Set([...DEFAULT_DIREKTORAT, ...fromApi, ...(extra ? [extra] : [])]));
  }, [summaryQuery.data, extra]);
}
