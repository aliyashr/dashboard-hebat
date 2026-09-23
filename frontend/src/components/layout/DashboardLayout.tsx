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
      <aside className="w-72 bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 shadow-sm z-20 min-h-screen sticky top-0 h-screen overflow-y-auto">
        {/* Top Section: Logo & Menu */}
        <div className="p-5">
          {/* Logo & Branding Header */}
          <div className="flex items-center gap-3 mb-8">
            <div className="flex items-center">
              {/* Grid 3x3 Icon Ditjen Risbang */}
              <div className="grid grid-cols-3 gap-0.5 w-7 h-7 mr-2">
                <span className="w-1.5 h-1.5 bg-blue-600 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-blue-600 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-amber-400 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-blue-600 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-amber-400 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-blue-600 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-amber-400 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-blue-600 rounded-sm"></span>
                <span className="w-1.5 h-1.5 bg-blue-600 rounded-sm"></span>
              </div>
              <div>
                <div className="text-blue-900 font-extrabold text-sm leading-tight tracking-tight">Ditjen</div>
                <div className="text-blue-900 font-extrabold text-sm leading-tight tracking-tight">Risbang</div>
              </div>
            </div>
            <div className="border-l-2 border-slate-300 pl-3">
              <div className="text-blue-900 font-bold text-sm leading-tight">Dashboard</div>
              <div className="text-blue-900 font-bold text-sm leading-tight">Penelitian</div>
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
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <FileText className={`w-5 h-5 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <div>
                    <div className="font-bold text-sm">Program</div>
                    <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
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
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Layers className={`w-5 h-5 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <div>
                    <div className="font-semibold text-sm">Proposal</div>
                    <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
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
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <MapPin className={`w-5 h-5 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                  <div>
                    <div className="font-semibold text-sm">Research Knowledge</div>
                    <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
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
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <Settings className={`w-5 h-5 mt-0.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-1.5">
                        Panel Admin
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${isActive ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
                          Updater
                        </span>
                      </div>
                      <div className={`text-[11px] ${isActive ? 'text-blue-100' : 'text-slate-400'}`}>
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
        <div className="p-5 space-y-4">
          <div className="space-y-2">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-red-500" />
              Keluar (Logout)
            </button>
          </div>

          {/* User Profile Card */}
          <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-2xl">
            <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
              {user?.role === 'SUPERVISOR' ? 'SP' : 'UP'}
            </div>
            <div className="overflow-hidden">
              <div className="font-extrabold text-xs text-slate-900 truncate leading-tight">
                {user?.email || 'supervisor@lpdp.go.id'}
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
          <div className="pt-2 text-[10px] text-slate-400 space-y-1 border-t border-slate-100">
            <p className="font-bold text-slate-600">Direktorat Jenderal Riset dan Pengembangan</p>
            <p className="font-extrabold text-blue-900 text-[10px] leading-tight">Kementerian Pendidikan Tinggi, Sains, dan Teknologi</p>
            <div className="pt-1 flex items-center gap-2">
              <div className="text-[10px] font-bold text-blue-900">Ditjen Risbang</div>
              <span className="text-[8px] text-slate-400">×</span>
              <span className="font-black text-xs text-amber-500 tracking-wider">lpdp</span>
            </div>
          </div>
        </div>
      </aside>

      {/* 2. MAIN CONTENT WRAPPER */}
      <main className="flex-1 p-8 overflow-y-auto max-w-7xl">
        {children}
      </main>
    </div>
  );
};

