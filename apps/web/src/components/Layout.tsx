import { LogOut, QrCode, ShieldCheck, Users } from 'lucide-react';
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function DisclaimerBanner() {
  return (
    <div
      role="note"
      className="rounded-xl border-2 border-slate-800 bg-amber-50 px-4 py-3 text-base font-bold text-slate-900"
    >
      SaltSafe is a safety aid, not medical advice. Please confirm with your doctor or pharmacist.
    </div>
  );
}

export function DemoBadge({ label = 'Demo data' }: { label?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-400 bg-amber-100 px-3 py-0.5 text-sm font-bold text-amber-950">
      {label}
    </span>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b-2 border-slate-200 bg-white sticky top-0 z-20">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3 gap-2">
          <Link to="/" className="flex items-center gap-2 text-2xl font-extrabold text-brand-800">
            <ShieldCheck className="h-7 w-7 text-brand-700" />
            <span>SaltSafe</span>
          </Link>
          <div className="flex items-center gap-2">
            <DemoBadge />
            {user && (
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1 rounded-xl border-2 border-slate-300 bg-white px-3 py-2 text-base font-semibold text-slate-800 hover:bg-slate-100"
              >
                <LogOut className="h-5 w-5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            )}
          </div>
        </div>
        {user && (
          <nav className="mx-auto flex max-w-3xl items-center gap-2 overflow-x-auto border-t border-slate-100 px-4 py-2 text-base font-semibold">
            <Link
              to="/"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 ${
                location.pathname === '/'
                  ? 'bg-brand-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="h-5 w-5" />
              Family
            </Link>
            <Link
              to="/verify"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 ${
                location.pathname === '/verify'
                  ? 'bg-brand-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <QrCode className="h-5 w-5" />
              Verify Strip
            </Link>
            <Link
              to="/audit"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 ${
                location.pathname === '/audit'
                  ? 'bg-brand-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShieldCheck className="h-5 w-5" />
              Audit Log
            </Link>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">{children}</main>

      <footer className="mx-auto w-full max-w-3xl px-4 pb-6">
        <DisclaimerBanner />
      </footer>
    </div>
  );
}
