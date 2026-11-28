import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarClock,
  CheckSquare,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { useLifeOs } from '../context/LifeOsContext';
import type { NavSection } from '../types/lifeos';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'assistant', label: 'NIA AI Assistant', icon: Bot },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'study', label: 'Study Planner', icon: BookOpen },
  { id: 'schedule', label: 'Schedule', icon: CalendarClock },
  { id: 'goals', label: 'Goals & Habits', icon: Target },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    activeNav,
    setActiveNav,
    mode,
    user,
    preferences,
    signInWithGoogle,
    signOutUser,
    globalError,
    clearGlobalError,
    health,
    niaBusy,
  } = useLifeOs();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingIn, setSigningIn] = useState(false);

  const activeLabel = NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Dashboard';

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  const handleSelectNav = (id: NavSection) => {
    setActiveNav(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-navy-canvas text-slate-100 flex">
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[264px] shrink-0 flex flex-col border-r border-white/[0.08] bg-[#090E21]/95 backdrop-blur-xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Block */}
        <div className="px-5 pt-6 pb-5 border-b border-white/[0.07] flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <img
                src="/src/assets/images/nia_assistant_avatar_1795870983028.jpg"
                alt="LIFEOS Emblem"
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-lg object-cover border border-indigo-400/30"
              />
              <span className="font-display text-lg font-bold tracking-tight text-white">
                LIFEOS
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400 leading-snug">
              One AI. Your Entire Life. Organized.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-gradient-to-r from-indigo-600/25 via-violet-600/20 to-blue-600/15 text-white border border-indigo-400/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-indigo-300' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Storage & Account Footer */}
        <div className="p-4 border-t border-white/[0.07] space-y-3">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Storage</span>
              <span className={mode === 'firebase' ? 'text-emerald-300 font-medium' : 'text-amber-300 font-medium'}>
                {mode === 'firebase' ? 'Cloud Firestore' : 'Demo Mode (Local)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Gemini AI</span>
              <span className={health.geminiConfigured ? 'text-indigo-300 font-medium' : 'text-slate-400'}>
                {!health.checked ? 'Checking...' : health.geminiConfigured ? 'Connected' : 'Not Configured'}
              </span>
            </div>
          </div>

          {user ? (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={preferences.photoURL || '/src/assets/images/user_profile_avatar_1795870983822.jpg'}
                  alt={preferences.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{preferences.displayName}</p>
                  <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                title="Sign out"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-semibold transition-all disabled:opacity-60 whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb — Clean Right Actions */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-white/[0.07] bg-[#070B19]/80 backdrop-blur-xl flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.06] min-w-[44px] min-h-[44px] flex items-center justify-center"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">LIFEOS</span>
              <span className="text-slate-600 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-white truncate">
                {activeLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveNav('assistant')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs sm:text-sm font-medium transition-all whitespace-nowrap shrink-0 shadow-sm shadow-indigo-950/50"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{niaBusy ? 'NIA Working...' : 'Ask NIA'}</span>
            </button>
          </div>
        </header>

        {/* Demo Mode & Error Notices */}
        <div className="px-4 sm:px-8 pt-4 space-y-3">
          {mode === 'demo' && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="text-amber-200">
                <span className="font-semibold">Demo Mode Active</span>
                <span className="text-amber-200/80"> · Changes save locally in this browser. Sign in with Google to persist in Cloud Firestore.</span>
              </div>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="text-xs font-semibold text-amber-100 underline underline-offset-4 hover:text-white whitespace-nowrap shrink-0"
              >
                {signingIn ? 'Connecting...' : 'Sign in to Sync'}
              </button>
            </div>
          )}

          {globalError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 flex items-start justify-between gap-3 text-xs text-rose-200"
            >
              <p className="leading-relaxed">{globalError}</p>
              <button
                type="button"
                onClick={clearGlobalError}
                className="text-rose-300 hover:text-white shrink-0 font-medium"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>

        {/* Active View Content */}
        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
