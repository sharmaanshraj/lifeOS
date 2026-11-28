import React from 'react';
import {
  ArrowRight,
  Bot,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Sparkles,
  Target,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLifeOs } from '../context/LifeOsContext';
import { getTodayISO } from '../lib/demoData';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardView() {
  const {
    preferences,
    tasks,
    goals,
    habits,
    scheduleBlocks,
    agentLogs,
    productivityScore,
    scoreBreakdown,
    weeklyAnalytics,
    setActiveNav,
    toggleScheduleBlock,
    sendNiaPrompt,
    niaBusy,
    loadingData,
  } = useLifeOs();

  const today = getTodayISO();
  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const activeGoals = goals.filter((g) => g.status === 'active').length;
  const habitsDoneToday = habits.filter((h) => h.completedDates.includes(today)).length;

  const todayBlocks = scheduleBlocks
    .filter((b) => b.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const upcomingDeadlines = tasks
    .filter((t) => t.status !== 'completed')
    .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99'))
    .slice(0, 5);

  const handlePlanMyDay = async () => {
    setActiveNav('assistant');
    await sendNiaPrompt('Plan my day');
  };

  return (
    <div className="space-y-6">
      {/* Hero / Welcome Banner */}
      <section className="glass-surface-elevated rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src="/src/assets/images/nia_assistant_avatar_1795870983028.jpg"
            alt="NIA AI Assistant"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl object-cover border border-indigo-400/30 shrink-0"
          />
          <div>
            <p className="text-xs font-mono text-indigo-300 tabular-nums">{formattedDate}</p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
              {getGreeting()}, {preferences.displayName.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              NIA is ready to coordinate your tasks, study modules, daily schedule, and habit streaks.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePlanMyDay}
            disabled={niaBusy}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-blue-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-sm font-semibold transition-all disabled:opacity-60 whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>{niaBusy ? 'Planning Day...' : 'Plan My Day with NIA'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('tasks')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-slate-200 text-sm font-medium transition-colors whitespace-nowrap"
          >
            <span>Manage Tasks</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tasks Completed</span>
            <CheckCircle2 className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white tabular-nums">
              {loadingData ? '—' : completedTasks}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">/ {totalTasks} total</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {totalTasks - completedTasks} pending in queue
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Goals</span>
            <Target className="w-4 h-4 text-violet-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white tabular-nums">
              {loadingData ? '—' : activeGoals}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">/ {goals.length} tracked</span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {habitsDoneToday} of {habits.length} daily habits checked today
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Daily Productivity Score</span>
            <Sparkles className="w-4 h-4 text-blue-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white tabular-nums">
              {productivityScore}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">/ 100</span>
          </div>
          <p className="mt-2 text-xs text-slate-400 font-mono tabular-nums">
            Tasks {scoreBreakdown.tasksPoints} · Habits {scoreBreakdown.habitsPoints} · Schedule {scoreBreakdown.schedulePoints}
          </p>
        </div>

        <div className="glass-surface rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Today&apos;s Time Blocks</span>
            <CalendarClock className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-white tabular-nums">
              {todayBlocks.filter((b) => b.completed).length}
            </span>
            <span className="text-sm text-slate-400 font-mono tabular-nums">
              / {todayBlocks.length} blocks
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            {todayBlocks.length > 0 ? `Starts at ${todayBlocks[0].startTime}` : 'No blocks scheduled today'}
          </p>
        </div>
      </section>

      {/* Main Analytics + Today's Schedule */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Weekly Analytics Chart */}
        <div className="xl:col-span-7 glass-surface rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Weekly Productivity Trend
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                7-day completion index across tasks, habits, and scheduled focus blocks
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('analytics')}
              className="text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
            >
              Full Analytics
            </button>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyAnalytics} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="lifeosProductivityGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis
                  dataKey="day"
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#94A3B8"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  domain={[0, 100]}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="productivityIndex"
                  name="Productivity Index"
                  stroke="#818CF8"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#lifeosProductivityGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Today's Schedule */}
        <div className="xl:col-span-5 glass-surface rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Today&apos;s Schedule</h2>
              <p className="text-xs text-slate-400 mt-0.5 font-mono tabular-nums">{today}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('schedule')}
              className="text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
            >
              Open Timeline
            </button>
          </div>

          {todayBlocks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3">
              <CalendarClock className="w-8 h-8 text-slate-500" />
              <p className="text-sm text-slate-300">No schedule blocks planned for today yet.</p>
              <button
                type="button"
                onClick={handlePlanMyDay}
                disabled={niaBusy}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
              >
                Ask NIA to Schedule Today
              </button>
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-[270px] pr-1">
              {todayBlocks.map((block) => (
                <div
                  key={block.id}
                  className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => toggleScheduleBlock(block.id)}
                    className="flex items-center gap-3 min-w-0 text-left flex-1"
                  >
                    {block.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium truncate ${
                          block.completed ? 'line-through text-slate-500' : 'text-slate-100'
                        }`}
                      >
                        {block.title}
                      </p>
                      <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                        {block.startTime} – {block.endTime} · {block.category.replace('_', ' ')}
                      </p>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom Row: Upcoming Deadlines + Recent Agent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Deadlines */}
        <div className="glass-surface rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base font-semibold text-white">Upcoming Deadlines</h2>
            <button
              type="button"
              onClick={() => setActiveNav('tasks')}
              className="text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
            >
              View All Tasks
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <p className="text-sm text-slate-400 py-6">All tasks are completed. Nice work.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {upcomingDeadlines.map((task) => (
                <div key={task.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-100 truncate">{task.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      <span
                        className={
                          task.priority === 'high'
                            ? 'text-rose-400 font-medium'
                            : task.priority === 'medium'
                              ? 'text-amber-300 font-medium'
                              : 'text-slate-400'
                        }
                      >
                        {task.priority} priority
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{task.category}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{task.estimatedMinutes}m</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300 tabular-nums shrink-0">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>{task.dueDate || 'No date'}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Agent Activity */}
        <div className="glass-surface rounded-2xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="font-display text-base font-semibold text-white">Recent Agent Activity</h2>
            <button
              type="button"
              onClick={() => setActiveNav('assistant')}
              className="text-xs font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
            >
              Open NIA
            </button>
          </div>

          {agentLogs.length === 0 ? (
            <p className="text-sm text-slate-400 py-6">
              No agent executions yet. Ask NIA to plan your day or generate a study plan.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {agentLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <Bot className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">
                        {log.agentName} · {log.action}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">{log.summary}</p>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      log.status === 'failed'
                        ? 'text-rose-400'
                        : log.status === 'delegated'
                          ? 'text-indigo-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {log.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
