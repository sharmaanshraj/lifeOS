import React, { useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Flame,
  Minus,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useLifeOs } from '../context/LifeOsContext';
import { getOffsetDateISO, getTodayISO } from '../lib/demoData';
import type { GoalItem, HabitItem } from '../types/lifeos';

export function GoalsHabitsView() {
  const {
    goals,
    habits,
    createGoal,
    incrementGoalProgress,
    deleteGoal,
    createHabit,
    toggleHabitToday,
    deleteHabit,
  } = useLifeOs();

  const today = getTodayISO();
  const last7Days = Array.from({ length: 7 }, (_, i) => getOffsetDateISO(i - 6));

  // Goal Form
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState<GoalItem['category']>('learning');
  const [goalTarget, setGoalTarget] = useState(10);
  const [goalUnit, setGoalUnit] = useState('sessions');
  const [goalDeadline, setGoalDeadline] = useState(getOffsetDateISO(30));

  // Habit Form
  const [showHabitForm, setShowHabitForm] = useState(false);
  const [habitTitle, setHabitTitle] = useState('');
  const [habitFreq, setHabitFreq] = useState<HabitItem['frequency']>('daily');
  const [habitCat, setHabitCat] = useState<HabitItem['category']>('productivity');

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    await createGoal({
      title: goalTitle.trim(),
      category: goalCategory,
      targetValue: goalTarget,
      unit: goalUnit.trim() || 'units',
      deadline: goalDeadline,
    });
    setGoalTitle('');
    setShowGoalForm(false);
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    await createHabit({
      title: habitTitle.trim(),
      frequency: habitFreq,
      category: habitCat,
    });
    setHabitTitle('');
    setShowHabitForm(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Goals &amp; Habits</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Track measurable milestones and build daily consistency streaks
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Goals Column */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Long-Term Goals</h2>
            <button
              type="button"
              onClick={() => setShowGoalForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Goal</span>
            </button>
          </div>

          {showGoalForm && (
            <form onSubmit={handleCreateGoal} className="glass-surface-elevated rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">New Goal</h3>
                <button
                  type="button"
                  onClick={() => setShowGoalForm(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Complete 20 algorithm practice sets"
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={goalCategory}
                  onChange={(e) => setGoalCategory(e.target.value as GoalItem['category'])}
                  className="rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="career">Career</option>
                  <option value="learning">Learning</option>
                  <option value="health">Health</option>
                  <option value="personal">Personal</option>
                </select>
                <input
                  type="date"
                  value={goalDeadline}
                  onChange={(e) => setGoalDeadline(e.target.value)}
                  className="rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-white font-mono"
                />
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(Number(e.target.value))}
                  placeholder="Target"
                  className="rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-white font-mono"
                />
                <input
                  type="text"
                  value={goalUnit}
                  onChange={(e) => setGoalUnit(e.target.value)}
                  placeholder="Unit (e.g., hours)"
                  className="rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  Save Goal
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {goals.length === 0 ? (
              <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                <Target className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm text-slate-400">No goals created yet.</p>
              </div>
            ) : (
              goals.map((goal) => {
                const pct = Math.min(
                  100,
                  Math.round((goal.currentValue / Math.max(1, goal.targetValue)) * 100)
                );
                return (
                  <div key={goal.id} className="glass-surface rounded-2xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-white">{goal.title}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          <span>{goal.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">Target {goal.deadline}</span>
                          <span aria-hidden="true"> · </span>
                          <span className={goal.status === 'achieved' ? 'text-emerald-400 font-medium' : 'text-indigo-300'}>
                            {goal.status === 'achieved' ? 'Achieved' : 'Active'}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteGoal(goal.id)}
                        aria-label="Delete goal"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-300 tabular-nums">
                        {goal.currentValue} / {goal.targetValue} {goal.unit} ({pct}%)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => incrementGoalProgress(goal.id, -1)}
                          aria-label="Decrease progress"
                          className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => incrementGoalProgress(goal.id, 1)}
                          aria-label="Increase progress"
                          className="p-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Habits Column */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Daily Habits &amp; Streaks</h2>
            <button
              type="button"
              onClick={() => setShowHabitForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Habit</span>
            </button>
          </div>

          {showHabitForm && (
            <form onSubmit={handleCreateHabit} className="glass-surface-elevated rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">New Habit</h3>
                <button
                  type="button"
                  onClick={() => setShowHabitForm(false)}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder="e.g., 20m Daily System Design Reading"
                className="w-full rounded-xl bg-slate-950/70 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={habitFreq}
                  onChange={(e) => setHabitFreq(e.target.value as HabitItem['frequency'])}
                  className="rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="daily">Daily</option>
                  <option value="weekdays">Weekdays</option>
                  <option value="weekly">Weekly</option>
                </select>
                <select
                  value={habitCat}
                  onChange={(e) => setHabitCat(e.target.value as HabitItem['category'])}
                  className="rounded-xl bg-slate-950/70 border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="productivity">Productivity</option>
                  <option value="learning">Learning</option>
                  <option value="fitness">Fitness</option>
                  <option value="mindfulness">Mindfulness</option>
                </select>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
                >
                  Save Habit
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {habits.length === 0 ? (
              <div className="glass-surface rounded-2xl p-10 text-center space-y-2">
                <Flame className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm text-slate-400">No habits tracked yet.</p>
              </div>
            ) : (
              habits.map((habit) => {
                const doneToday = habit.completedDates.includes(today);
                return (
                  <div key={habit.id} className="glass-surface rounded-2xl p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toggleHabitToday(habit.id)}
                        className="flex items-start gap-3 text-left flex-1 min-w-0"
                      >
                        {doneToday ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 mt-0.5 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{habit.title}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {habit.frequency} · {habit.category}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex items-center gap-1 text-xs font-mono text-amber-300 tabular-nums">
                          <Flame className="w-3.5 h-3.5" />
                          <span>{habit.streak}d</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteHabit(habit.id)}
                          aria-label="Delete habit"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* 7-day history squares */}
                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-1.5">
                        {last7Days.map((iso) => {
                          const hit = habit.completedDates.includes(iso);
                          return (
                            <button
                              key={iso}
                              type="button"
                              title={iso}
                              onClick={() => toggleHabitToday(habit.id, iso)}
                              className={`w-6 h-6 rounded-md text-[10px] font-mono transition-colors ${
                                hit
                                  ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                                  : 'bg-white/[0.04] border border-white/[0.08] text-slate-500 hover:border-white/20'
                              }`}
                            >
                              {iso.slice(8)}
                            </button>
                          );
                        })}
                      </div>
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        Best {habit.bestStreak}d
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
