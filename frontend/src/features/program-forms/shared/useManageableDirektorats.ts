import { useMemo } from 'react';
import { useAccess } from '../../../hooks/useAccess';
import type { Direktorat } from '../../../types/access';

/** Urutan bawaan yang sama dengan useDirektoratOptions sebelumnya. */
const DEFAULT_ORDER: Direktorat[] = ['DPPM', 'DBTPP', 'DHK'];

/**
 * Pilihan direktorat untuk buat/edit program, dari cakupan PROGRAM_MANAGE pengguna.
 * - Cakupan semua direktorat: DPPM, DBTPP, DHK (keputusan 4: pemilik program hanya tiga direktorat).
 * - Satu direktorat: dikunci ke direktorat itu (perilaku OPERATOR lama).
 * - Beberapa direktorat: hanya yang ada di cakupan.
 * `current` (nilai lama program) tetap ditampilkan agar data lama yang tidak standar tidak hilang dari form.
 */
export function useManageableDirektorats(current?: string | null) {
  const { scope } = useAccess();
  const manage = scope('manage');
  return useMemo(() => {
    const allowed: string[] = manage === 'ALL' ? DEFAULT_ORDER : DEFAULT_ORDER.filter((d) => manage?.includes(d));
    const locked: Direktorat | null = manage !== 'ALL' && manage?.length === 1 ? manage[0] : null;
    const options = current && !allowed.includes(current) ? [current, ...allowed] : allowed;
    return { options, locked };
  }, [manage, current]);
}
