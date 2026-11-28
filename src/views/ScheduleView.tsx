import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useLifeOs } from '../context/LifeOsContext';
import { getTodayISO } from '../lib/demoData';
import type { ScheduleCategory, TaskPriority } from '../types/lifeos';

function shiftDate(iso: string, deltaDays: number): string {
  const dt = new Date(`${iso}T12:00:00`);
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ScheduleView() {
  const {
    scheduleBlocks,
    createScheduleBlock,
    toggleScheduleBlock,
    deleteScheduleBlock,
    sendNiaPrompt,
    setActiveNav,
    niaBusy,
  } = useLifeOs();

  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [category, setCategory] = useState<ScheduleCategory>('deep_work');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [saving, setSaving] = useState(false);

  const dayBlocks = useMemo(
    () =>
      scheduleBlocks
        .filter((b) => b.date === selectedDate)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [scheduleBlocks, selectedDate]
  );

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await createScheduleBlock({
        title: title.trim(),
        date: selectedDate,
        startTime,
        endTime,
        category,
        priority,
      });
      setTitle('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAutoSchedule = async () => {
    setActiveNav('assistant');
    await sendNiaPrompt(
      `Plan my schedule for ${selectedDate} using my pending tasks and priorities, organizing a balanced timeline.`
    );
  };

  const formattedSelected = new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Daily Schedule</h1>
          <p className="text-sm text-slate-400 mt-0.5">{formattedSelected}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleAutoSchedule}
            disabled={niaBusy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 text-indigo-300" />
            <span>Auto-Plan with Schedule Agent</span>
          </button>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Time Block</span>
          </button>
        </div>
      </div>

      {/* Date Navigation Bar */}
      <div className="glass-surface rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
            className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-300"
            aria-label="Previous day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate(getTodayISO())}
            className="px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-white"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
            className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-300"
            aria-label="Next day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3.5 py-2 rounded-xl bg-slate-950/70 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-indigo-400"
        />
      </div>

      {/* Add Block Form */}
      {showForm && (
        <form onSubmit={handleAddBlock} className="glass-surface-elevated rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">New Time Block</h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Activity</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Deep Work: API Implementation"
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Start</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">End</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ScheduleCategory)}
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none"
              >
                <option value="deep_work">Deep Work</option>
                <option value="study">Study</option>
                <option value="meeting">Meeting</option>
                <option value="wellness">Wellness</option>
                <option value="break">Break</option>
              </select>
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-3">
              <label className="text-xs text-slate-300">Priority:</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="rounded-lg bg-slate-950/70 border border-white/10 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold"
            >
              {saving ? 'Adding...' : 'Save Block'}
            </button>
          </div>
        </form>
      )}

      {/* Timeline */}
      <div className="glass-surface rounded-2xl p-6">
        {dayBlocks.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <CalendarClock className="w-9 h-9 text-slate-500 mx-auto" />
            <p className="text-sm text-slate-300">
              No time blocks scheduled for {selectedDate}.
            </p>
            <button
              type="button"
              onClick={handleAutoSchedule}
              disabled={niaBusy}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium"
            >
              Generate Timeline with NIA
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {dayBlocks.map((block) => (
              <div
                key={block.id}
                className="flex items-center justify-between gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.05] transition-colors"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <div className="w-28 shrink-0 font-mono text-xs text-indigo-300 tabular-nums">
                    {block.startTime} – {block.endTime}
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleScheduleBlock(block.id)}
                    className="shrink-0 text-slate-400 hover:text-indigo-300"
                    aria-label="Toggle block completion"
                  >
                    {block.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium truncate ${
                        block.completed ? 'line-through text-slate-500' : 'text-white'
                      }`}
                    >
                      {block.title}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      <span>{block.category.replace('_', ' ')}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{block.priority} priority</span>
                      {block.createdByAgent !== 'user' && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-indigo-300">
                            {block.createdByAgent.replace('_', ' ')}
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => deleteScheduleBlock(block.id)}
                  aria-label="Delete schedule block"
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
