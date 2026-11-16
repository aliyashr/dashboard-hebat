import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { fetchMyAccess } from '../services/access';
import type { Direktorat, DirektoratScope, MyAccess, ProgramScopeKey } from '../types/access';

export const accessQueryKey = ['me', 'access'] as const;

/** Apakah direktorat termasuk dalam cakupan. */
export function scopeHas(scope: DirektoratScope | undefined, direktorat?: string | null): boolean {
  if (!scope) return false;
  if (scope === 'ALL') return true;
  if (!direktorat) return false;
  return scope.includes(direktorat.trim().toUpperCase() as Direktorat);
}

export function scopeIsEmpty(scope: DirektoratScope | undefined): boolean {
  return !scope || (scope !== 'ALL' && scope.length === 0);
}

/** Filter daftar (mis. program) ke cakupan direktorat. */
export function filterByScope<T extends { direktorat: string }>(items: T[], scope: DirektoratScope | undefined): T[] {
  if (scope === 'ALL') return items;
  return items.filter((item) => scopeHas(scope, item.direktorat));
}

export interface UseAccessResult {
  access: MyAccess | undefined;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  /** Cakupan permission program; undefined saat data belum ada. */
  scope: (key: ProgramScopeKey) => DirektoratScope | undefined;
  /** Punya permission program (cakupan apa pun, atau untuk direktorat tertentu). */
  can: (key: ProgramScopeKey, direktorat?: string | null) => boolean;
}

/**
 * Hak akses pengguna login dari GET /api/me/access.
 * Dipakai untuk MENYEMBUNYIKAN menu/aksi; pengecekan sebenarnya tetap di backend.
 */
export function useAccess(): UseAccessResult {
  const { isAuthenticated, user } = useAuth();
  const query = useQuery({
    queryKey: [...accessQueryKey, user?.email ?? null],
    queryFn: fetchMyAccess,
    enabled: isAuthenticated,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });

  return useMemo(() => {
    const access = query.data;
    const scope = (key: ProgramScopeKey) => access?.program_scope[key];
    return {
      access,
      isLoading: isAuthenticated && query.isLoading,
      isError: query.isError,
      refetch: () => {
        void query.refetch();
      },
      scope,
      can: (key: ProgramScopeKey, direktorat?: string | null) => {
        const s = scope(key);
        if (direktorat === undefined) return !scopeIsEmpty(s);
        return scopeHas(s, direktorat);
      },
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.data, query.isLoading, query.isError, isAuthenticated]);
}
