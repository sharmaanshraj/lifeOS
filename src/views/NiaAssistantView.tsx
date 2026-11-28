import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Info,
  Loader2,
  Send,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import { useLifeOs } from '../context/LifeOsContext';
import { SafeMarkdown } from '../components/SafeMarkdown';
import type { AgentName } from '../types/lifeos';

const QUICK_PROMPTS = [
  'Plan my day',
  'Create a Python study schedule',
  'Add an assignment due tomorrow',
  'Analyze my productivity',
  'Show my pending tasks',
];

const SPECIALIZED_AGENTS: Array<{
  name: AgentName;
  role: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { name: 'Task Agent', role: 'Tasks, deadlines & priorities', icon: CheckSquare },
  { name: 'Study Agent', role: 'Subjects & module plans', icon: BookOpen },
  { name: 'Schedule Agent', role: 'Time-blocked timelines', icon: CalendarClock },
  { name: 'Goal & Habit Agent', role: 'Goals & streak tracking', icon: Target },
];

export function NiaAssistantView() {
  const {
    chatMessages,
    sendNiaPrompt,
    clearChatHistory,
    niaBusy,
    niaEngineMode,
    niaStatusBanner,
    niaLiveSteps,
    health,
  } = useLifeOs();

  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, niaLiveSteps]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || niaBusy) return;
    setInput('');
    await sendNiaPrompt(text);
  };

  const handleQuickPrompt = async (prompt: string) => {
    if (niaBusy) return;
    await sendNiaPrompt(prompt);
  };

  const isDemoEngine = !health.geminiConfigured || niaEngineMode === 'demo';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 h-[calc(100vh-11rem)] min-h-[580px]">
      {/* Main Chat Column */}
      <section className="xl:col-span-8 glass-surface rounded-2xl flex flex-col overflow-hidden">
        {/* Chat Header */}
        <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/src/assets/images/nia_assistant_avatar_1795870983028.jpg"
              alt="NIA Central Assistant"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover border border-indigo-400/30 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-base font-semibold text-white truncate">
                  NIA Central Assistant
                </h1>
                <span
                  className={`text-[11px] font-medium whitespace-nowrap ${
                    isDemoEngine ? 'text-amber-300' : 'text-emerald-300'
                  }`}
                >
                  {isDemoEngine ? '· Demo Mode' : '· Gemini AI'}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Natural language intent routing across Task, Study, Schedule &amp; Goal agents
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={clearChatHistory}
            disabled={niaBusy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>

        {/* Engine Mode & Execution Status Banner */}
        {health.checked && isDemoEngine && (
          <div className="mx-5 mt-4 rounded-xl border border-indigo-400/25 bg-indigo-500/[0.08] px-4 py-3 flex items-start gap-3 text-xs text-indigo-100">
            <Sparkles className="w-4 h-4 text-indigo-300 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-white">NIA Demo Mode Active</p>
              <p className="mt-0.5 text-slate-300">
                Running with local agent routing so you can create tasks, generate study plans, build daily schedules, view pending tasks, and analyze productivity data seamlessly.
              </p>
            </div>
          </div>
        )}

        {niaStatusBanner && (
          <div
            className={`mx-5 mt-3 rounded-xl px-4 py-2.5 flex items-center gap-2.5 text-xs border ${
              niaStatusBanner.tone === 'error'
                ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                : niaStatusBanner.tone === 'success'
                  ? 'border-emerald-500/25 bg-emerald-500/[0.08] text-emerald-200'
                  : 'border-indigo-400/25 bg-indigo-500/10 text-indigo-200'
            }`}
          >
            {niaStatusBanner.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            ) : niaStatusBanner.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-indigo-300 shrink-0" />
            )}
            <span className="leading-snug">{niaStatusBanner.text}</span>
          </div>
        )}

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {chatMessages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                    isUser
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white'
                      : 'bg-white/[0.04] border border-white/[0.08] text-slate-100'
                  }`}
                >
                  {isUser ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <SafeMarkdown content={msg.content} />
                  )}
                </div>
                {!isUser && msg.delegatedAgents && msg.delegatedAgents.length > 0 && (
                  <p className="mt-1.5 px-1 text-[11px] text-slate-400">
                    Handled by {msg.delegatedAgents.join(' · ')}
                  </p>
                )}
              </div>
            );
          })}

          {niaBusy && (
            <div className="flex items-center gap-2.5 text-xs text-indigo-300 px-1 py-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>NIA is delegating and saving agent actions...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Example Prompts + Input Bar */}
        <div className="px-5 py-4 border-t border-white/[0.07] space-y-3 bg-[#090F24]/70">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleQuickPrompt(prompt)}
                disabled={niaBusy}
                className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-indigo-600/25 border border-white/[0.08] hover:border-indigo-400/40 text-xs text-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask NIA to plan your day, schedule study sessions, add tasks, or analyze productivity..."
              disabled={niaBusy}
              className="flex-1 bg-slate-950/70 border border-white/10 focus:border-indigo-400/60 focus:outline-none rounded-xl px-4 py-3 text-sm text-white placeholder:text-slate-500"
            />
            <button
              type="submit"
              disabled={niaBusy || !input.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {niaBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </section>

      {/* Right Column: Live Agent Execution Status */}
      <aside className="xl:col-span-4 glass-surface rounded-2xl p-5 flex flex-col overflow-hidden">
        <h2 className="font-display text-sm font-semibold text-white">
          Agent Delegation Status
        </h2>
        <p className="text-xs text-slate-400 mt-1">
          Real-time execution status across NIA&apos;s four specialized agents
        </p>

        <div className="mt-4 space-y-2.5">
          {SPECIALIZED_AGENTS.map((agent) => {
            const Icon = agent.icon;
            const latestStep = [...niaLiveSteps]
              .reverse()
              .find((s) => s.agentName === agent.name);
            const isRunning = niaBusy && latestStep?.status === 'delegated';
            const isCompleted = latestStep?.status === 'completed';
            const isFailed = latestStep?.status === 'failed';

            return (
              <div
                key={agent.name}
                className={`rounded-xl p-3.5 border transition-colors ${
                  isRunning
                    ? 'border-indigo-400/40 bg-indigo-500/10'
                    : isCompleted
                      ? 'border-emerald-400/25 bg-emerald-500/[0.06]'
                      : isFailed
                        ? 'border-rose-400/30 bg-rose-500/10'
                        : 'border-white/[0.07] bg-white/[0.02]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 text-indigo-300 shrink-0" />
                    <span className="text-sm font-medium text-white truncate">{agent.name}</span>
                  </div>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      isRunning
                        ? 'text-indigo-300'
                        : isCompleted
                          ? 'text-emerald-400'
                          : isFailed
                            ? 'text-rose-400'
                            : 'text-slate-500'
                    }`}
                  >
                    {isRunning ? 'Running' : isCompleted ? 'Executed' : isFailed ? 'Failed' : 'Standby'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{agent.role}</p>
                {latestStep && (
                  <p className="mt-2 text-xs text-slate-200 leading-snug">{latestStep.summary}</p>
                )}
              </div>
            );
          })}
        </div>

        {niaLiveSteps.length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/[0.07] flex-1 overflow-y-auto">
            <h3 className="text-xs font-semibold text-slate-300 mb-2.5">Latest Execution Trace</h3>
            <div className="space-y-2">
              {niaLiveSteps.map((step, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  {step.status === 'completed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
                  ) : step.status === 'failed' ? (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400 mt-0.5 shrink-0" />
                  ) : (
                    <Loader2 className="w-3.5 h-3.5 text-indigo-400 mt-0.5 shrink-0 animate-spin" />
                  )}
                  <div className="min-w-0">
                    <span className="font-medium text-slate-200">{step.agentName}</span>
                    <span className="text-slate-400"> — {step.summary}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
