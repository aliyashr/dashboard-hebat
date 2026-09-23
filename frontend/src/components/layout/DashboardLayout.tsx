import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FileText, Layers, MapPin, Settings, LogOut, ShieldCheck } from 'lucide-react';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-100/90 text-slate-800 antialiased font-sans">
      {/* 1. SIDEBAR NAVIGASI */}
      <aside className="w-[292px] bg-gradient-to-b from-[#0d2f78] via-[#174699] to-[#a7d7f4] flex flex-col justify-between shrink-0 z-20 min-h-screen sticky top-0 h-screen overflow-y-auto text-white">
        {/* Top Section: Logo & Menu */}
        <div className="p-4">
          {/* Logo & Branding Header */}
          <div className="flex items-center gap-2 mb-8 -mx-4 -mt-4 rounded-none bg-white px-7 py-4 ">
            <div className="flex items-center">
              <img
                src="/logos/risbang.png"
                alt="Ditjen Risbang"
                className="h-9 w-auto max-w-[96px] object-contain"
              />
            </div>
            <div className="border-l-2 border-slate-200 pl-2">
              <div className="text-blue-900 font-bold text-xl leading-tight">Dashboard</div>
              <div className="text-blue-900 font-bold text-xl leading-tight">Penelitian</div>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-2">
            {/* Menu 1: Program */}
            <NavLink
              to="/programs"
              className={({ isActive }) =>
                `flex items-start gap-3 px-4 py-3 rounded-2xl transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <FileText className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-white/80'}`} />
                  <div>
                    <div className="font-bold text-sm">Program</div>
                    <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-white/70'}`}>
                      Dashboard & Direktori
                    </div>
                  </div>
                </>
              )}
            </NavLink>

            {/* Menu 2: Proposal */}
            <NavLink
              to="/proposals"
              className={({ isActive }) =>
                `flex items-start gap-3 px-4 py-3 rounded-2xl transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Layers className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-white/80'}`} />
                  <div>
                    <div className="font-semibold text-sm">Proposal</div>
                    <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-white/70'}`}>
                      Dashboard & Direktori
                    </div>
                  </div>
                </>
              )}
            </NavLink>

            {/* Menu 3: Research Knowledge */}
            <NavLink
              to="/knowledge"
              className={({ isActive }) =>
                `flex items-start gap-3 px-4 py-3 rounded-2xl transition-all cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <MapPin className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-white/80'}`} />
                  <div>
                    <div className="font-semibold text-sm">Research Knowledge</div>
                    <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-white/70'}`}>
                      Peta & Distribusi Riset
                    </div>
                  </div>
                </>
              )}
            </NavLink>

            {/* Menu 4: Panel Admin / Updater (Hanya Muncul Jika Role UPDATER atau ADMIN) */}
            {(user?.role === 'UPDATER' || (user?.role as string) === 'ADMIN') && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `flex items-start gap-3 px-4 py-3 rounded-2xl transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold'
                      : 'text-white/85 hover:text-white hover:bg-white/10'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Settings className={`w-4 h-4 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-white/80'}`} />
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-1.5">
                        Panel Admin
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                          Updater
                        </span>
                      </div>
                      <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-white/70'}`}>
                        Kelola & Update Data
                      </div>
                    </div>
                  </>
                )}
              </NavLink>
            )}

          </nav>
        </div>

        {/* Bottom Section: Profile, Logout & Official Branding */}
        <div className="p-4 space-y-3">
          <div className="space-y-2">
            <button
              onClick={handleLogout}
              className="group w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-600 hover:text-white border border-red-200 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-red-600 group-hover:text-white" />
              Keluar
            </button>
          </div>

          <button
            type="button"
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-white border border-white/70 rounded-lg transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-500" />
            Pengaturan
          </button>

          {/* User Profile Card */}
          <div className="flex items-center gap-3 p-3 bg-white border border-white rounded-xl text-slate-800">
            <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
              {user?.role === 'SUPERVISOR' ? 'SP' : 'UP'}
            </div>
            <div className="overflow-hidden">
              <div className="font-extrabold text-xs text-slate-900 truncate leading-tight">
                USER
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold text-[9px]">
                  <ShieldCheck className="w-2.5 h-2.5 mr-0.5" />
                  {user?.role || 'SUPERVISOR'}
                </span>
              </div>
            </div>
          </div>

          {/* Official Kemdiktisaintek x LPDP Footer */}
          <div className="pt-2 text-[10px] text-slate-400 space-y-5 border-t border-slate-100">
            <p className="font-bold text-slate-600 text-sm">Direktorat Jenderal Riset dan Pengembangan</p>
            <p className="font-extrabold text-blue-900 text-[10px] leading-tight mt-1 text-lg">Kementerian Pendidikan Tinggi, Sains, dan Teknologi</p>
            <div className="pt-1 flex items-center gap-5">
            </div>
          </div>
        </div>
      </aside>

      {/* 2. MAIN CONTENT WRAPPER */}
      <main className="flex-1 min-w-0 p-8 overflow-y-auto">
        {children}
      </main>
    </div>
  );
};

