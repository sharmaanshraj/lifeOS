import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  LogIn,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useLifeOs } from '../context/LifeOsContext';

export function SettingsView() {
  const {
    user,
    mode,
    preferences,
    updatePreferences,
    signInWithGoogle,
    signOutUser,
    resetDemoWorkspace,
    health,
    tasks,
    studyPlans,
    scheduleBlocks,
    goals,
    habits,
  } = useLifeOs();

  const [displayName, setDisplayName] = useState(preferences.displayName);
  const [dailyFocusGoalMinutes, setDailyFocusGoalMinutes] = useState(
    preferences.dailyFocusGoalMinutes
  );
  const [preferredStartHour, setPreferredStartHour] = useState(preferences.preferredStartHour);
  const [themeAccent, setThemeAccent] = useState(preferences.themeAccent);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await updatePreferences({
        displayName,
        dailyFocusGoalMinutes,
        preferredStartHour,
        themeAccent,
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode,
      preferences,
      tasks,
      studyPlans,
      scheduleBlocks,
      goals,
      habits,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifeos-workspace-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Settings</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Account sync, workspace preferences, and service diagnostics
        </p>
      </div>

      {/* Account & Cloud Sync */}
      <section className="glass-surface rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-white">Account &amp; Sync</h2>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <img
              src={preferences.photoURL || '/src/assets/images/user_profile_avatar_1795870983822.jpg'}
              alt={preferences.displayName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
            />
            <div>
              <p className="text-sm font-semibold text-white">{preferences.displayName}</p>
              <p className="text-xs text-slate-400">
                {user
                  ? `${user.email} · Synced with Cloud Firestore`
                  : 'Demo Mode · Saved locally in browser storage'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Preferences Form */}
      <form onSubmit={handleSave} className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">Productivity Preferences</h2>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-medium">
              <CheckCircle2 className="w-4 h-4" />
              Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Display Name</label>
            <input
              type="text"
              required
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Daily Focus Goal (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={960}
              value={dailyFocusGoalMinutes}
              onChange={(e) => setDailyFocusGoalMinutes(Number(e.target.value))}
              className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Preferred Start Hour (24h)
            </label>
            <input
              type="number"
              min={4}
              max={14}
              value={preferredStartHour}
              onChange={(e) => setPreferredStartHour(Number(e.target.value))}
              className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Accent Style</label>
            <select
              value={themeAccent}
              onChange={(e) => setThemeAccent(e.target.value as 'indigo' | 'violet' | 'blue')}
              className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
            >
              <option value="indigo">Indigo Slate</option>
              <option value="violet">Royal Violet</option>
              <option value="blue">Cobalt Blue</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>

      {/* Integrations & Data Management */}
      <section className="glass-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-300" />
          <h2 className="font-display text-base font-semibold text-white">
            Integrations &amp; Data Export
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-1">
            <p className="text-slate-400">Cloud Firestore</p>
            <p className={health.firestoreReachable ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {health.firestoreReachable ? 'Connected & Rules Deployed' : 'Offline / Check Config'}
            </p>
          </div>
          <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-4 space-y-1">
            <p className="text-slate-400">Server-Side Gemini AI ({health.model})</p>
            <p className={health.geminiConfigured ? 'text-emerald-400 font-semibold' : 'text-indigo-300 font-semibold'}>
              {health.geminiConfigured ? 'Configured on Server' : 'Demo Mode Active (Local Agent Routing)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white"
          >
            <Download className="w-4 h-4" />
            <span>Export Workspace JSON</span>
          </button>
          {mode === 'demo' && (
            <button
              type="button"
              onClick={resetDemoWorkspace}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 border border-white/10 text-xs font-medium text-slate-300 hover:text-rose-200"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Demo Data</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
