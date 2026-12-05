import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Home,
  Mic,
  User,
  ClipboardList,
  PlusCircle,
  LogOut,
  Languages,
  Star,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { t } from '../utils/i18n';

export function Navbar() {
  const { user, logout, language, toggleLanguage } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const workerLinks = [
    { to: '/worker/dashboard', label: t(language, 'dashboard'), icon: Home },
    { to: '/jobs', label: t(language, 'nearbyJobs'), icon: Briefcase },
    { to: '/worker/applications', label: t(language, 'myApplications'), icon: ClipboardList },
    { to: '/assistant', label: t(language, 'askRozgar'), icon: Mic },
    { to: '/worker/profile', label: t(language, 'profile'), icon: User },
  ];

  const recruiterLinks = [
    { to: '/recruiter/dashboard', label: t(language, 'dashboard'), icon: Home },
    { to: '/recruiter/jobs/new', label: t(language, 'postJob'), icon: PlusCircle },
    { to: '/ratings', label: t(language, 'ratings'), icon: Star },
    { to: '/assistant', label: t(language, 'askRozgar'), icon: Mic },
    { to: '/recruiter/profile', label: t(language, 'profile'), icon: User },
  ];

  const navLinks = user ? (user.role === 'recruiter' ? recruiterLinks : workerLinks) : [];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link
            to={
              user
                ? user.role === 'recruiter'
                  ? '/recruiter/dashboard'
                  : '/worker/dashboard'
                : '/'
            }
            className="flex items-center gap-2.5"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 text-slate-950 font-black text-xl shadow-sm">
              R
            </span>
            <div>
              <span className="text-xl font-extrabold tracking-tight text-slate-900">
                {t(language, 'brand')}
              </span>
              <span className="hidden sm:inline-block ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                {user ? user.role.toUpperCase() : 'LOCAL JOBS'}
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                    active
                      ? 'bg-amber-100 text-amber-950'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Switch English / Hindi"
            >
              <Languages className="h-4 w-4 text-amber-600" />
              {language === 'en' ? 'हिंदी' : 'EN'}
            </button>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">{t(language, 'logout')}</span>
              </button>
            ) : (
              <Link
                to="/login"
                className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-400"
              >
                Login / Register
              </Link>
            )}
          </div>
        </div>
      </header>

      {user && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white md:hidden">
          <div className="grid grid-cols-5">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex flex-col items-center justify-center py-2 text-[11px] font-semibold ${
                    active ? 'text-amber-700 bg-amber-50/70' : 'text-slate-500'
                  }`}
                >
                  <Icon className="h-5 w-5 mb-0.5" />
                  <span className="truncate max-w-[68px]">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
