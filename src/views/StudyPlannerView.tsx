import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLifeOs } from '../context/LifeOsContext';
import { getOffsetDateISO } from '../lib/demoData';

export function StudyPlannerView() {
  const {
    studyPlans,
    createStudyPlan,
    toggleStudyModule,
    deleteStudyPlan,
    sendNiaPrompt,
    setActiveNav,
    niaBusy,
  } = useLifeOs();

  const [showManualForm, setShowManualForm] = useState(false);
  const [aiSubject, setAiSubject] = useState('');
  const [aiHours, setAiHours] = useState(6);

  // Manual form
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [targetDate, setTargetDate] = useState(getOffsetDateISO(14));
  const [hoursPerWeek, setHoursPerWeek] = useState(6);
  const [modulesText, setModulesText] = useState(
    'Core Fundamentals\nGuided Practice Exercises\nTimed Mock Assessment\nSpaced Repetition Review'
  );
  const [saving, setSaving] = useState(false);

  const handleGenerateWithStudyAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiSubject.trim() || niaBusy) return;
    const prompt = `Create a structured ${aiSubject.trim()} study schedule at ${aiHours} hours per week, including modules and my first scheduled study block today.`;
    setAiSubject('');
    setActiveNav('assistant');
    await sendNiaPrompt(prompt);
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || saving) return;
    setSaving(true);
    try {
      const modules = modulesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 12)
        .map((title) => ({ title, estimatedMinutes: 60 }));

      await createStudyPlan({
        subject: subject.trim(),
        topic: topic.trim() || 'Comprehensive revision',
        targetDate,
        hoursPerWeek,
        modules:
          modules.length > 0
            ? modules
            : [{ title: 'Foundations & Overview', estimatedMinutes: 60 }],
      });
      setSubject('');
      setTopic('');
      setShowManualForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Study Planner</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Organize subjects, revision schedules, and module completion progress
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowManualForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>New Study Plan</span>
        </button>
      </div>

      {/* Study Agent AI Generator */}
      <form
        onSubmit={handleGenerateWithStudyAgent}
        className="glass-surface-elevated rounded-2xl p-5 flex flex-col lg:flex-row lg:items-end gap-4"
      >
        <div className="flex-1">
          <label className="block text-xs font-medium text-indigo-300 mb-1.5">
            Generate Syllabus with Study Agent
          </label>
          <input
            type="text"
            value={aiSubject}
            onChange={(e) => setAiSubject(e.target.value)}
            placeholder="e.g., Python Data Structures, Organic Chemistry, System Design..."
            className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <div className="w-full lg:w-36">
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Hours / Week</label>
          <input
            type="number"
            min={1}
            max={40}
            value={aiHours}
            onChange={(e) => setAiHours(Number(e.target.value))}
            className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={niaBusy || !aiSubject.trim()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 text-white text-sm font-semibold transition-all whitespace-nowrap"
        >
          {niaBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          <span>Generate Plan</span>
        </button>
      </form>

      {/* Manual Study Plan Form */}
      {showManualForm && (
        <form onSubmit={handleCreateManual} className="glass-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Create Custom Study Plan</h2>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Subject</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Linear Algebra"
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Focus Topic</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Eigenvalues, SVD, and Matrix Factorization"
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Date</label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Hours per Week</label>
              <input
                type="number"
                min={1}
                max={60}
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(Number(e.target.value))}
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Study Modules (one per line)
              </label>
              <textarea
                rows={4}
                value={modulesText}
                onChange={(e) => setModulesText(e.target.value)}
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-4 py-2 rounded-xl text-sm text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold"
            >
              {saving ? 'Creating...' : 'Save Study Plan'}
            </button>
          </div>
        </form>
      )}

      {/* Study Plans Grid */}
      {studyPlans.length === 0 ? (
        <div className="glass-surface rounded-2xl p-12 text-center space-y-3">
          <BookOpen className="w-9 h-9 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-300">
            No study plans yet. Ask Study Agent above or create a custom plan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {studyPlans.map((plan) => (
            <div key={plan.id} className="glass-surface rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-white">
                      {plan.subject}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">{plan.topic}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteStudyPlan(plan.id)}
                    aria-label="Delete study plan"
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <span>{plan.hoursPerWeek} hrs/wk</span>
                  <span aria-hidden="true">·</span>
                  <span>Target {plan.targetDate}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-300 font-semibold">{plan.progressPercent}% complete</span>
                </div>

                {/* Progress Bar */}
                <div className="mt-3 h-2 w-full rounded-full bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
                    style={{ width: `${plan.progressPercent}%` }}
                  />
                </div>

                {/* Modules Checklist */}
                <div className="mt-5 divide-y divide-white/[0.06]">
                  {plan.modules.map((mod) => (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => toggleStudyModule(plan.id, mod.id)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] px-1 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {mod.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <span
                          className={`text-sm truncate ${
                            mod.completed ? 'line-through text-slate-500' : 'text-slate-200'
                          }`}
                        >
                          {mod.title}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                        {mod.estimatedMinutes}m
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
