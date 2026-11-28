import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLifeOs } from '../context/LifeOsContext';

export function AnalyticsView() {
  const {
    tasks,
    studyPlans,
    habits,
    agentLogs,
    weeklyAnalytics,
    productivityScore,
  } = useLifeOs();

  const categoryBreakdown = useMemo(() => {
    const categories = ['work', 'study', 'personal', 'health'] as const;
    return categories.map((cat) => {
      const catTasks = tasks.filter((t) => t.category === cat);
      return {
        category: cat.charAt(0).toUpperCase() + cat.slice(1),
        completed: catTasks.filter((t) => t.status === 'completed').length,
        pending: catTasks.filter((t) => t.status !== 'completed').length,
      };
    });
  }, [tasks]);

  const agentBreakdown = useMemo(() => {
    const agents = ['NIA', 'Task Agent', 'Study Agent', 'Schedule Agent', 'Goal & Habit Agent'] as const;
    return agents.map((name) => ({
      agent: name.replace(' Agent', ''),
      executions: agentLogs.filter((l) => l.agentName === name).length,
    }));
  }, [agentLogs]);

  const totalFocusMinutesWeek = weeklyAnalytics.reduce((acc, d) => acc + d.focusMinutes, 0);
  const avgStudyProgress =
    studyPlans.length > 0
      ? Math.round(studyPlans.reduce((acc, p) => acc + p.progressPercent, 0) / studyPlans.length)
      : 0;
  const maxHabitStreak = habits.reduce((max, h) => Math.max(max, h.bestStreak), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Analytics &amp; Insights</h1>
        <p className="text-sm text-slate-400 mt-0.5">
          Quantitative telemetry across tasks, study progress, habits, and NIA agent delegations
        </p>
      </div>

      {/* Top Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400">Today&apos;s Productivity Score</p>
          <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
            {productivityScore}
            <span className="text-sm font-normal text-slate-400 font-mono"> / 100</span>
          </p>
        </div>
        <div className="glass-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400">7-Day Focus Minutes</p>
          <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
            {totalFocusMinutesWeek}
            <span className="text-sm font-normal text-slate-400 font-mono"> min</span>
          </p>
        </div>
        <div className="glass-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400">Average Study Progress</p>
          <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
            {avgStudyProgress}%
          </p>
        </div>
        <div className="glass-surface rounded-2xl p-5">
          <p className="text-xs text-slate-400">Best Habit Streak</p>
          <p className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
            {maxHabitStreak}
            <span className="text-sm font-normal text-slate-400 font-mono"> days</span>
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Focus Minutes & Productivity Index */}
        <div className="glass-surface rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-white">
            7-Day Productivity Index
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-5">
            Combined daily index computed from completed tasks, habits, and scheduled focus blocks
          </p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyAnalytics} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="day" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="productivityIndex"
                  name="Productivity Index"
                  stroke="#A78BFA"
                  strokeWidth={2.5}
                  fill="url(#analyticsArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Task Breakdown by Category */}
        <div className="glass-surface rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-white">
            Task Completion by Category
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-5">
            Completed vs. pending workload distribution
          </p>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="category" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="completed" name="Completed" fill="#6366F1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pending" name="Pending" fill="#334155" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Agent Activity Chart */}
        <div className="xl:col-span-2 glass-surface rounded-2xl p-6">
          <h2 className="font-display text-base font-semibold text-white">
            Agent Execution Volume
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-5">
            Recorded tool delegations across NIA and specialized agents
          </p>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={agentBreakdown} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                <XAxis dataKey="agent" stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94A3B8" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="executions" name="Executions" fill="#3B82F6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
