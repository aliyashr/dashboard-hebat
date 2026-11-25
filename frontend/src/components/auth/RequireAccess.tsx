import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAccess } from '../../hooks/useAccess';
import type { MenuAccess, MyAccess } from '../../types/access';

const FullPageSpinner = () => (
  <div className="flex min-h-screen items-center justify-center bg-slate-50">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-600 border-t-transparent" />
  </div>
);

interface RequireAccessProps {
  /** Menu yang harus boleh dibuka (dari /api/me/access `menu`). */
  menu?: keyof MenuAccess;
  /** Aturan tambahan; false = arahkan ke Beranda. */
  allow?: (access: MyAccess) => boolean;
  children?: React.ReactNode;
}

/**
 * Guard route berbasis akses (menggantikan ProtectedRoute allowedRoles).
 * Belum login -> /login. Tidak berhak -> / (Beranda). Pengecekan sebenarnya tetap di backend.
 */
export const RequireAccess: React.FC<RequireAccessProps> = ({ menu, allow, children }) => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { access, isLoading, isError } = useAccess();

  if (authLoading) return <FullPageSpinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  // Akun Google baru yang belum memasukkan PIN direktorat hanya boleh membuka /gabung.
  if (access?.join_required) return <Navigate to="/gabung" replace />;
  if (!menu && !allow) return children ? <>{children}</> : <Outlet />;
  if (isLoading) return <FullPageSpinner />;
  if (isError || !access) return <Navigate to="/" replace />;
  if (menu && !access.menu[menu]) return <Navigate to="/" replace />;
  if (allow && !allow(access)) return <Navigate to="/" replace />;

  return children ? <>{children}</> : <Outlet />;
};
