import { getOffsetDateISO, getTodayISO } from './demoData';
import type {
  AgentExecutionStep,
  AgentMutationAction,
  AgentName,
  GoalItem,
  HabitItem,
  NiaChatResponse,
  ScheduleBlock,
  StudyPlan,
  TaskCategory,
  TaskItem,
  TaskPriority,
  UserPreferences,
} from '../types/lifeos';

interface DemoEngineContext {
  preferences: UserPreferences;
  tasks: TaskItem[];
  studyPlans: StudyPlan[];
  scheduleBlocks: ScheduleBlock[];
  goals: GoalItem[];
  habits: HabitItem[];
  productivityScore: number;
  scoreBreakdown: {
    tasksPoints: number;
    habitsPoints: number;
    schedulePoints: number;
  };
}

function makeActionId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatHour(hour: number, minute = 0): string {
  const h = Math.max(0, Math.min(23, hour));
  const m = Math.max(0, Math.min(59, minute));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function addMinutesToHHMM(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const total = Math.min(23 * 60 + 55, (h || 9) * 60 + (m || 0) + mins);
  return formatHour(Math.floor(total / 60), total % 60);
}

function extractSubjectFromPrompt(prompt: string): string {
  const cleaned = prompt
    .replace(/\b(create|make|build|generate|give me|prepare|a|an|the|my|for|on|about|study|schedule|plan|syllabus|revision)\b/gi, ' ')
    .replace(/\b\d+\s*(hours?|hrs?|weeks?)\b/gi, ' ')
    .replace(/[^\w\s+#.-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return 'Python Programming';
  return cleaned
    .split(' ')
    .slice(0, 4)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function parseDueDate(prompt: string): string {
  const lower = prompt.toLowerCase();
  const isoMatch = prompt.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  if (lower.includes('tomorrow')) return getOffsetDateISO(1);
  if (lower.includes('next week')) return getOffsetDateISO(7);
  if (lower.includes('day after tomorrow')) return getOffsetDateISO(2);
  return getTodayISO();
}

function extractTaskTitle(prompt: string): string {
  let title = prompt
    .replace(/^(please\s+)?(can you\s+)?(add|create|make|schedule|set|remind me to)\s+(an?\s+)?/i, '')
    .replace(/\b(due\s+(today|tomorrow|next week|on\s+\d{4}-\d{2}-\d{2}))\b/gi, '')
    .replace(/\b(with\s+)?(high|medium|low)\s+priority\b/gi, '')
    .trim();

  if (!title || title.length < 3) {
    title = prompt.trim();
  }
  return title.charAt(0).toUpperCase() + title.slice(1);
}

export function runNiaDemoEngine(
  prompt: string,
  ctx: DemoEngineContext
): NiaChatResponse {
  const lower = prompt.toLowerCase().trim();
  const today = getTodayISO();

  // 1. PLAN MY DAY (Task Agent + Schedule Agent)
  if (
    lower.includes('plan my day') ||
    lower.includes('plan today') ||
    lower.includes('organize my day') ||
    lower.includes('auto-plan') ||
    lower.includes('schedule my day') ||
    (lower.includes('plan') && lower.includes('schedule'))
  ) {
    const pending = ctx.tasks.filter((t) => t.status !== 'completed');
    const actions: AgentMutationAction[] = [];
    const steps: AgentExecutionStep[] = [];
    const delegatedAgents: AgentName[] = ['NIA'];

    const tasksToSchedule = [...pending];

    // If user has fewer than 2 pending tasks, Task Agent creates actionable focus tasks
    if (tasksToSchedule.length < 2) {
      const newTasks = [
        {
          title: 'Morning Priority Deep Work Sprint',
          description: 'Tackle highest-impact deliverable without distractions.',
          priority: 'high' as TaskPriority,
          category: 'work' as TaskCategory,
          dueDate: today,
          estimatedMinutes: 90,
        },
        {
          title: 'Daily Skill & Study Review',
          description: 'Review active notes and complete one practice module.',
          priority: 'medium' as TaskPriority,
          category: 'study' as TaskCategory,
          dueDate: today,
          estimatedMinutes: 60,
        },
      ];

      actions.push({
        id: makeActionId('act'),
        agentName: 'Task Agent',
        type: 'create_tasks',
        summary: `Created ${newTasks.length} priority tasks for ${today}`,
        payload: { tasks: newTasks },
      });
      steps.push({
        agentName: 'Task Agent',
        action: 'Create daily focus tasks',
        summary: `Added ${newTasks.length} priority tasks for today`,
        status: 'completed',
      });
      delegatedAgents.push('Task Agent');

      newTasks.forEach((t, idx) => {
        tasksToSchedule.push({
          id: `pending_new_${idx}`,
          userId: ctx.preferences.uid,
          title: t.title,
          description: t.description,
          priority: t.priority,
          status: 'pending',
          category: t.category,
          dueDate: t.dueDate,
          estimatedMinutes: t.estimatedMinutes,
          createdByAgent: 'task_agent',
        });
      });
    } else {
      steps.push({
        agentName: 'Task Agent',
        action: 'Prioritize pending queue',
        summary: `Selected top ${Math.min(3, pending.length)} pending tasks for today's timeline`,
        status: 'completed',
      });
      delegatedAgents.push('Task Agent');
    }

    // Build non-overlapping time blocks starting at preferredStartHour
    let cursorTime = formatHour(ctx.preferences.preferredStartHour || 9, 0);
    const existingToday = ctx.scheduleBlocks.filter((b) => b.date === today);
    if (existingToday.length > 0) {
      const latestEnd = existingToday
        .map((b) => b.endTime)
        .sort()
        .pop();
      if (latestEnd && latestEnd > cursorTime && latestEnd < '19:00') {
        cursorTime = addMinutesToHHMM(latestEnd, 15);
      }
    }

    const sortedTasks = [...tasksToSchedule].sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 };
      return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1);
    });

    const blocks: Array<{
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      category: 'deep_work' | 'study' | 'meeting' | 'wellness' | 'break';
      priority: TaskPriority;
      linkedTaskId: string;
    }> = [];

    for (const task of sortedTasks.slice(0, 3)) {
      const duration = Math.max(30, Math.min(90, task.estimatedMinutes || 60));
      const endTime = addMinutesToHHMM(cursorTime, duration);
      blocks.push({
        title: task.title,
        date: today,
        startTime: cursorTime,
        endTime,
        category: task.category === 'study' ? 'study' : task.category === 'health' ? 'wellness' : 'deep_work',
        priority: task.priority,
        linkedTaskId: task.id.startsWith('pending_new_') ? '' : task.id,
      });
      cursorTime = addMinutesToHHMM(endTime, 15);
    }

    // Add a restorative break / wrap-up block
    const wrapEnd = addMinutesToHHMM(cursorTime, 30);
    blocks.push({
      title: 'Evening Review & Next-Day Prep',
      date: today,
      startTime: cursorTime,
      endTime: wrapEnd,
      category: 'wellness',
      priority: 'low',
      linkedTaskId: '',
    });

    actions.push({
      id: makeActionId('act'),
      agentName: 'Schedule Agent',
      type: 'create_schedule_blocks',
      summary: `Scheduled ${blocks.length} time blocks for ${today}`,
      payload: { date: today, blocks },
    });
    steps.push({
      agentName: 'Schedule Agent',
      action: 'Build daily timeline',
      summary: `Created ${blocks.length} non-overlapping time blocks for ${today}`,
      status: 'completed',
    });
    delegatedAgents.push('Schedule Agent');

    const blockLines = blocks
      .map((b) => `- \`${b.startTime} – ${b.endTime}\` **${b.title}** (${b.category.replace('_', ' ')})`)
      .join('\n');

    return {
      reply: `### Day Plan Ready (Demo Mode)\nI coordinated the **Task Agent** and **Schedule Agent** to organize your schedule for **${today}**:\n\n${blockLines}\n\nYour Dashboard and Schedule Timeline have been updated.`,
      delegatedAgents,
      agentSteps: steps,
      actions,
    };
  }

  // 2. STUDY SCHEDULE / STUDY PLAN (Study Agent + Schedule Agent)
  if (
    lower.includes('study') ||
    lower.includes('syllabus') ||
    lower.includes('revision') ||
    lower.includes('course') ||
    lower.includes('learn ')
  ) {
    const subject = extractSubjectFromPrompt(prompt);
    const hoursMatch = prompt.match(/\b(\d+)\s*(?:hours?|hrs?)/i);
    const hoursPerWeek = hoursMatch ? Math.max(1, Math.min(40, Number(hoursMatch[1]))) : 6;
    const targetDate = getOffsetDateISO(14);

    const modules = [
      { title: `${subject}: Core Syntax & Foundations`, estimatedMinutes: 60 },
      { title: `${subject}: Data Structures & Core Patterns`, estimatedMinutes: 75 },
      { title: `${subject}: Applied Problem Solving Lab`, estimatedMinutes: 90 },
      { title: `${subject}: Timed Practice & Revision`, estimatedMinutes: 60 },
    ];

    const startTime = formatHour(Math.max(ctx.preferences.preferredStartHour || 9, 15), 0);
    const endTime = addMinutesToHHMM(startTime, 60);

    const actions: AgentMutationAction[] = [
      {
        id: makeActionId('act'),
        agentName: 'Study Agent',
        type: 'create_study_plan',
        summary: `Created ${subject} study plan with ${modules.length} modules (${hoursPerWeek} hrs/week)`,
        payload: {
          subject,
          topic: `Structured modules and revision cadence for ${subject}`,
          targetDate,
          hoursPerWeek,
          modules,
        },
      },
      {
        id: makeActionId('act'),
        agentName: 'Schedule Agent',
        type: 'create_schedule_blocks',
        summary: `Scheduled initial ${subject} study block for ${today}`,
        payload: {
          date: today,
          blocks: [
            {
              title: `${subject}: Core Foundations Session`,
              date: today,
              startTime,
              endTime,
              category: 'study',
              priority: 'high',
              linkedTaskId: '',
            },
          ],
        },
      },
    ];

    const steps: AgentExecutionStep[] = [
      {
        agentName: 'Study Agent',
        action: 'Generate study plan',
        summary: `Created ${subject} curriculum with ${modules.length} modules`,
        status: 'completed',
      },
      {
        agentName: 'Schedule Agent',
        action: 'Schedule study session',
        summary: `Added ${startTime} – ${endTime} study session on ${today}`,
        status: 'completed',
      },
    ];

    return {
      reply: `### ${subject} Study Plan Created (Demo Mode)\nI delegated to the **Study Agent** and **Schedule Agent**:\n\n- **Target**: ${targetDate} · ${hoursPerWeek} hrs/week\n${modules.map((m, i) => `${i + 1}. **${m.title}** (${m.estimatedMinutes}m)`).join('\n')}\n\nI also added your first study block today at \`${startTime} – ${endTime}\` in **Schedule** and saved the syllabus in **Study Planner**.`,
      delegatedAgents: ['NIA', 'Study Agent', 'Schedule Agent'],
      agentSteps: steps,
      actions,
    };
  }

  // 3. SHOW PENDING TASKS (Task Agent Query)
  if (
    lower.includes('pending task') ||
    lower.includes('show my task') ||
    lower.includes('list task') ||
    lower.includes('what tasks') ||
    lower.includes('to do') ||
    lower.includes('todo')
  ) {
    const pending = ctx.tasks.filter((t) => t.status !== 'completed');
    const step: AgentExecutionStep = {
      agentName: 'Task Agent',
      action: 'Query pending tasks',
      summary: `Found ${pending.length} pending tasks in your workspace`,
      status: 'completed',
    };

    if (pending.length === 0) {
      return {
        reply: `### Pending Tasks (Demo Mode)\nYou currently have **0 pending tasks** — everything in your queue is completed.`,
        delegatedAgents: ['NIA', 'Task Agent'],
        agentSteps: [step],
        actions: [],
      };
    }

    const rank = { high: 0, medium: 1, low: 2 };
    const sorted = [...pending].sort(
      (a, b) => (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1)
    );

    const lines = sorted
      .map(
        (t) =>
          `- **${t.title}** — ${t.priority} priority · ${t.category} · due \`${t.dueDate || 'unscheduled'}\` (${t.estimatedMinutes}m)`
      )
      .join('\n');

    return {
      reply: `### Pending Tasks (${pending.length}) (Demo Mode)\nHere is your live pending task queue retrieved by the **Task Agent**:\n\n${lines}`,
      delegatedAgents: ['NIA', 'Task Agent'],
      agentSteps: [step],
      actions: [],
    };
  }

  // 4. ANALYZE PRODUCTIVITY (NIA + Analytics)
  if (
    lower.includes('analy') ||
    lower.includes('productivity') ||
    lower.includes('insight') ||
    lower.includes('summary') ||
    lower.includes('score') ||
    lower.includes('how am i doing')
  ) {
    const totalTasks = ctx.tasks.length;
    const completedTasks = ctx.tasks.filter((t) => t.status === 'completed').length;
    const highPending = ctx.tasks.filter((t) => t.status !== 'completed' && t.priority === 'high').length;
    const todayBlocks = ctx.scheduleBlocks.filter((b) => b.date === today);
    const todayCompletedBlocks = todayBlocks.filter((b) => b.completed).length;
    const habitsDoneToday = ctx.habits.filter((h) => h.completedDates.includes(today)).length;
    const avgStudy =
      ctx.studyPlans.length > 0
        ? Math.round(
            ctx.studyPlans.reduce((acc, p) => acc + p.progressPercent, 0) / ctx.studyPlans.length
          )
        : 0;

    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const step: AgentExecutionStep = {
      agentName: 'NIA',
      action: 'Analyze productivity data',
      summary: `Computed live metrics: ${ctx.productivityScore}/100 score across ${totalTasks} tasks and ${ctx.habits.length} habits`,
      status: 'completed',
    };

    const recommendation =
      highPending > 0
        ? `Prioritize your **${highPending} high-priority pending task(s)** first.`
        : todayBlocks.length === 0
          ? 'Ask me to **"Plan my day"** so the Schedule Agent can time-block your tasks.'
          : 'Maintain your momentum by checking off your remaining habits today.';

    return {
      reply: `### Productivity Analysis (Demo Mode)\nBased on your live saved workspace data:\n\n- **Daily Productivity Score**: **${ctx.productivityScore} / 100** (Tasks: ${ctx.scoreBreakdown.tasksPoints}/40 · Habits: ${ctx.scoreBreakdown.habitsPoints}/30 · Schedule: ${ctx.scoreBreakdown.schedulePoints}/30)\n- **Tasks**: ${completedTasks} of ${totalTasks} completed (${completionRate}%), with ${highPending} high-priority pending\n- **Today's Schedule**: ${todayCompletedBlocks} of ${todayBlocks.length} blocks completed\n- **Habits**: ${habitsDoneToday} of ${ctx.habits.length} checked in today\n- **Study Progress**: ${avgStudy}% average across ${ctx.studyPlans.length} active plan(s)\n\n**Next Recommendation**: ${recommendation}`,
      delegatedAgents: ['NIA', 'Task Agent', 'Goal & Habit Agent'],
      agentSteps: [step],
      actions: [],
    };
  }

  // 5. CREATE GOAL OR HABIT (Goal & Habit Agent)
  if (lower.includes('goal') || lower.includes('habit')) {
    if (lower.includes('habit')) {
      const title = extractTaskTitle(prompt.replace(/\bhabit\b/gi, '').trim()) || 'Daily Focus Habit';
      const action: AgentMutationAction = {
        id: makeActionId('act'),
        agentName: 'Goal & Habit Agent',
        type: 'create_habit',
        summary: `Created daily habit "${title}"`,
        payload: { title, frequency: 'daily', category: 'productivity' },
      };
      return {
        reply: `### Habit Added (Demo Mode)\nThe **Goal & Habit Agent** created your daily habit **${title}** and added it to **Goals & Habits**.`,
        delegatedAgents: ['NIA', 'Goal & Habit Agent'],
        agentSteps: [
          {
            agentName: 'Goal & Habit Agent',
            action: 'Create habit',
            summary: action.summary,
            status: 'completed',
          },
        ],
        actions: [action],
      };
    }

    const title = extractTaskTitle(prompt.replace(/\bgoal\b/gi, '').trim()) || 'Complete Weekly Focus Target';
    const action: AgentMutationAction = {
      id: makeActionId('act'),
      agentName: 'Goal & Habit Agent',
      type: 'create_goal',
      summary: `Created goal "${title}" (target: 10 sessions)`,
      payload: {
        title,
        category: 'personal',
        targetValue: 10,
        unit: 'sessions',
        deadline: getOffsetDateISO(30),
      },
    };
    return {
      reply: `### Goal Added (Demo Mode)\nThe **Goal & Habit Agent** created your goal **${title}** with a target of 10 sessions.`,
      delegatedAgents: ['NIA', 'Goal & Habit Agent'],
      agentSteps: [
        {
          agentName: 'Goal & Habit Agent',
          action: 'Create goal',
          summary: action.summary,
          status: 'completed',
        },
      ],
      actions: [action],
    };
  }

  // 6. CREATE TASK / ASSIGNMENT (Task Agent)
  if (
    lower.includes('add ') ||
    lower.includes('create ') ||
    lower.includes('task') ||
    lower.includes('assignment') ||
    lower.includes('homework') ||
    lower.includes('remind') ||
    lower.includes('due ')
  ) {
    const dueDate = parseDueDate(prompt);
    const title = extractTaskTitle(prompt);
    const priority: TaskPriority =
      lower.includes('urgent') || lower.includes('high') || lower.includes('assignment') || lower.includes('exam')
        ? 'high'
        : lower.includes('low')
          ? 'low'
          : 'medium';
    const category: TaskCategory =
      lower.includes('assignment') || lower.includes('study') || lower.includes('homework') || lower.includes('exam')
        ? 'study'
        : lower.includes('workout') || lower.includes('run') || lower.includes('health')
          ? 'health'
          : 'work';

    const summary = `Created task "${title}" (${priority} priority, due ${dueDate})`;
    const action: AgentMutationAction = {
      id: makeActionId('act'),
      agentName: 'Task Agent',
      type: 'create_tasks',
      summary,
      payload: {
        tasks: [
          {
            title,
            description: 'Created via NIA Task Agent (Demo Mode)',
            priority,
            category,
            dueDate,
            estimatedMinutes: 60,
          },
        ],
      },
    };

    return {
      reply: `### Task Created (Demo Mode)\nThe **Task Agent** added **${title}** to your workspace:\n\n- **Priority**: ${priority}\n- **Category**: ${category}\n- **Due Date**: \`${dueDate}\`\n- **Estimated Time**: 60 minutes`,
      delegatedAgents: ['NIA', 'Task Agent'],
      agentSteps: [
        {
          agentName: 'Task Agent',
          action: 'Create task',
          summary,
          status: 'completed',
        },
      ],
      actions: [action],
    };
  }

  // 7. HELPFUL DEMO MODE OVERVIEW
  const pendingCount = ctx.tasks.filter((t) => t.status !== 'completed').length;
  return {
    reply: `### NIA Demo Mode Ready\nI am currently running in **local Demo Mode** (no live Gemini API connection required). You currently have **${pendingCount} pending tasks**, **${ctx.studyPlans.length} study plan(s)**, and **${ctx.habits.length} habit(s)**.\n\nTry asking me:\n- **"Plan my day"** — delegates to Task Agent & Schedule Agent\n- **"Create a Python study schedule"** — delegates to Study Agent & Schedule Agent\n- **"Add an assignment due tomorrow"** — delegates to Task Agent\n- **"Show my pending tasks"** — lists your saved queue\n- **"Analyze my productivity"** — evaluates your live metrics`,
    delegatedAgents: ['NIA'],
    agentSteps: [
      {
        agentName: 'NIA',
        action: 'Ready in Demo Mode',
        summary: 'Provided supported local agent commands',
        status: 'completed',
      },
    ],
    actions: [],
  };
}
