import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import type { Content, FunctionDeclaration, Part } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

interface WorkspaceContext {
  todayDate: string;
  userName?: string;
  tasks: Array<{
    id: string;
    title: string;
    priority: string;
    status: string;
    category: string;
    dueDate: string;
    estimatedMinutes: number;
  }>;
  studyPlans: Array<{
    id: string;
    subject: string;
    topic: string;
    targetDate: string;
    hoursPerWeek: number;
    progressPercent: number;
    modules: Array<{ id: string; title: string; completed: boolean; estimatedMinutes: number }>;
  }>;
  scheduleBlocks: Array<{
    id: string;
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    category: string;
    completed: boolean;
  }>;
  goals: Array<{
    id: string;
    title: string;
    category: string;
    currentValue: number;
    targetValue: number;
    unit: string;
    status: string;
  }>;
  habits: Array<{
    id: string;
    title: string;
    frequency: string;
    streak: number;
    completedDates: string[];
  }>;
}

interface AgentActionPayload {
  id: string;
  agentName: 'NIA' | 'Task Agent' | 'Study Agent' | 'Schedule Agent' | 'Goal & Habit Agent';
  type:
    | 'create_tasks'
    | 'update_task'
    | 'create_study_plan'
    | 'update_study_module'
    | 'create_schedule_blocks'
    | 'create_goal'
    | 'create_habit'
    | 'checkin_habit';
  summary: string;
  payload: Record<string, unknown>;
}

interface AgentStep {
  agentName: 'NIA' | 'Task Agent' | 'Study Agent' | 'Schedule Agent' | 'Goal & Habit Agent';
  action: string;
  summary: string;
  status: 'completed' | 'delegated' | 'failed';
}

function getGeminiClient(): GoogleGenAI | null {
  const raw = process.env.GEMINI_API_KEY?.trim() || '';
  const apiKey = raw.replace(/^["']|["']$/g, '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function makeActionId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function isTransientError(errMsg: string): boolean {
  const lower = errMsg.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('429') ||
    lower.includes('resource_exhausted')
  );
}

async function generateWithRetryAndFallback(
  ai: GoogleGenAI,
  params: {
    contents: Content[];
    systemInstruction: string;
    tools?: Array<{ functionDeclarations: FunctionDeclaration[] }>;
  }
) {
  const modelsToTry = [PRIMARY_MODEL, PRIMARY_MODEL, FALLBACK_MODEL];
  let lastError: unknown = null;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const model = modelsToTry[attempt];
    try {
      return await ai.models.generateContent({
        model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          ...(params.tools ? { tools: params.tools } : {}),
        },
      });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (!isTransientError(msg) || attempt === modelsToTry.length - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
    }
  }
  throw lastError;
}

const agentTools: FunctionDeclaration[] = [
  {
    name: 'delegate_task_agent_create',
    description:
      'Delegate to the Task Agent to create one or more actionable tasks with priority, category, dueDate (YYYY-MM-DD), and estimatedMinutes.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tasks: {
          type: Type.ARRAY,
          description: 'Array of tasks to create.',
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Clear, concise task title (max 200 chars).' },
              description: { type: Type.STRING, description: 'Optional context or checklist notes.' },
              priority: { type: Type.STRING, description: 'Must be one of: high, medium, low.' },
              category: { type: Type.STRING, description: 'Must be one of: work, study, personal, health.' },
              dueDate: { type: Type.STRING, description: 'Due date in YYYY-MM-DD format.' },
              estimatedMinutes: { type: Type.NUMBER, description: 'Estimated duration in minutes (10 to 480).' },
            },
            required: ['title', 'priority', 'category', 'dueDate', 'estimatedMinutes'],
          },
        },
      },
      required: ['tasks'],
    },
  },
  {
    name: 'delegate_task_agent_update',
    description:
      'Delegate to the Task Agent to update an existing task status (pending, in_progress, completed), priority, or dueDate.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: { type: Type.STRING, description: 'ID of the task to update.' },
        status: { type: Type.STRING, description: 'New status: pending, in_progress, or completed.' },
        priority: { type: Type.STRING, description: 'Optional new priority: high, medium, or low.' },
        dueDate: { type: Type.STRING, description: 'Optional new dueDate YYYY-MM-DD.' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'delegate_task_agent_query',
    description:
      'Delegate to the Task Agent to inspect and filter the user’s existing tasks by status or priority.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: { type: Type.STRING, description: 'Optional filter: all, pending, in_progress, completed.' },
        priority: { type: Type.STRING, description: 'Optional filter: all, high, medium, low.' },
      },
    },
  },
  {
    name: 'delegate_study_agent_create_plan',
    description:
      'Delegate to the Study Agent to create a structured study plan with ordered modules and revision topics.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        subject: { type: Type.STRING, description: 'Subject name (e.g., Python Programming, Linear Algebra).' },
        topic: { type: Type.STRING, description: 'Specific focus or curriculum scope.' },
        targetDate: { type: Type.STRING, description: 'Target completion date in YYYY-MM-DD.' },
        hoursPerWeek: { type: Type.NUMBER, description: 'Weekly study hours (1 to 40).' },
        modules: {
          type: Type.ARRAY,
          description: 'Ordered study modules (3 to 8 modules).',
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Module title.' },
              estimatedMinutes: { type: Type.NUMBER, description: 'Estimated study minutes for this module.' },
            },
            required: ['title', 'estimatedMinutes'],
          },
        },
      },
      required: ['subject', 'topic', 'targetDate', 'hoursPerWeek', 'modules'],
    },
  },
  {
    name: 'delegate_schedule_agent_plan_day',
    description:
      'Delegate to the Schedule Agent to create time-blocked schedule blocks on a given date (YYYY-MM-DD) with non-overlapping HH:MM times.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        date: { type: Type.STRING, description: 'Schedule date in YYYY-MM-DD format.' },
        blocks: {
          type: Type.ARRAY,
          description: 'Ordered time blocks for the day.',
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Activity or task title.' },
              startTime: { type: Type.STRING, description: '24-hour HH:MM start time (e.g., 09:00).' },
              endTime: { type: Type.STRING, description: '24-hour HH:MM end time (e.g., 10:30).' },
              category: { type: Type.STRING, description: 'One of: deep_work, study, meeting, wellness, break.' },
              priority: { type: Type.STRING, description: 'One of: high, medium, low.' },
              linkedTaskId: { type: Type.STRING, description: 'Optional existing task ID or empty string.' },
            },
            required: ['title', 'startTime', 'endTime', 'category', 'priority'],
          },
        },
      },
      required: ['date', 'blocks'],
    },
  },
  {
    name: 'delegate_goal_agent_create_goal',
    description: 'Delegate to the Goal & Habit Agent to create a measurable goal.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Goal title.' },
        category: { type: Type.STRING, description: 'One of: career, learning, health, personal.' },
        targetValue: { type: Type.NUMBER, description: 'Target numeric value.' },
        unit: { type: Type.STRING, description: 'Measurement unit (e.g., hours, chapters, workouts).' },
        deadline: { type: Type.STRING, description: 'Deadline in YYYY-MM-DD.' },
      },
      required: ['title', 'category', 'targetValue', 'unit', 'deadline'],
    },
  },
  {
    name: 'delegate_habit_agent_create_habit',
    description: 'Delegate to the Goal & Habit Agent to create a daily, weekday, or weekly habit.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Habit name.' },
        frequency: { type: Type.STRING, description: 'One of: daily, weekdays, weekly.' },
        category: { type: Type.STRING, description: 'One of: mindfulness, fitness, learning, productivity.' },
      },
      required: ['title', 'frequency', 'category'],
    },
  },
  {
    name: 'delegate_habit_agent_checkin',
    description: 'Delegate to the Goal & Habit Agent to mark an existing habit completed for today.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        habitId: { type: Type.STRING, description: 'Existing habit ID.' },
      },
      required: ['habitId'],
    },
  },
  {
    name: 'delegate_analytics_insights',
    description:
      'Compute live productivity metrics from the user’s tasks, habits, study plans, goals, and schedule for analysis.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        focusArea: { type: Type.STRING, description: 'Optional focus area: overall, tasks, study, habits.' },
      },
    },
  },
];

function sanitizeEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function executeToolCall(
  name: string,
  args: Record<string, unknown>,
  context: WorkspaceContext
): {
  toolResult: Record<string, unknown>;
  mutation?: AgentActionPayload;
  step: AgentStep;
} {
  const today = context.todayDate || new Date().toISOString().slice(0, 10);

  if (name === 'delegate_task_agent_create') {
    const rawTasks = Array.isArray(args.tasks) ? args.tasks.slice(0, 10) : [];
    const normalized = rawTasks
      .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
      .map((t) => ({
        title: String(t.title ?? 'Untitled Task').trim().slice(0, 200) || 'Untitled Task',
        description: String(t.description ?? '').trim().slice(0, 1000),
        priority: sanitizeEnum(t.priority, ['high', 'medium', 'low'] as const, 'medium'),
        category: sanitizeEnum(t.category, ['work', 'study', 'personal', 'health'] as const, 'work'),
        dueDate: String(t.dueDate ?? today).slice(0, 40),
        estimatedMinutes: Math.max(5, Math.min(480, Number(t.estimatedMinutes) || 30)),
      }));

    const summary =
      normalized.length === 1
        ? `Created task "${normalized[0].title}" (${normalized[0].priority} priority, due ${normalized[0].dueDate})`
        : `Created ${normalized.length} tasks for your queue`;

    return {
      toolResult: { status: 'queued_for_persistence', createdCount: normalized.length, tasks: normalized },
      mutation: {
        id: makeActionId('act'),
        agentName: 'Task Agent',
        type: 'create_tasks',
        summary,
        payload: { tasks: normalized },
      },
      step: {
        agentName: 'Task Agent',
        action: 'Create tasks',
        summary,
        status: 'completed',
      },
    };
  }

  if (name === 'delegate_task_agent_update') {
    const taskId = String(args.taskId ?? '').trim().slice(0, 128);
    const existing = context.tasks.find((t) => t.id === taskId);
    if (!existing) {
      return {
        toolResult: { status: 'not_found', message: `No task found with id ${taskId}` },
        step: {
          agentName: 'Task Agent',
          action: 'Update task',
          summary: `Task ${taskId} was not found`,
          status: 'failed',
        },
      };
    }

    const updates: Record<string, unknown> = { taskId };
    if (args.status) {
      updates.status = sanitizeEnum(args.status, ['pending', 'in_progress', 'completed'] as const, 'completed');
    }
    if (args.priority) {
      updates.priority = sanitizeEnum(args.priority, ['high', 'medium', 'low'] as const, existing.priority as 'high' | 'medium' | 'low');
    }
    if (args.dueDate) {
      updates.dueDate = String(args.dueDate).slice(0, 40);
    }
    const summary = `Updated "${existing.title}" (${Object.keys(updates).filter((k) => k !== 'taskId').join(', ')})`;

    return {
      toolResult: { status: 'queued_for_persistence', taskTitle: existing.title, updates },
      mutation: {
        id: makeActionId('act'),
        agentName: 'Task Agent',
        type: 'update_task',
        summary,
        payload: updates,
      },
      step: {
        agentName: 'Task Agent',
        action: 'Update task',
        summary,
        status: 'completed',
      },
    };
  }

  if (name === 'delegate_task_agent_query') {
    const statusFilter = typeof args.status === 'string' ? args.status : 'all';
    const priorityFilter = typeof args.priority === 'string' ? args.priority : 'all';
    const filtered = context.tasks.filter((t) => {
      const matchStatus = statusFilter === 'all' || t.status === statusFilter;
      const matchPriority = priorityFilter === 'all' || t.priority === priorityFilter;
      return matchStatus && matchPriority;
    });
    const summary = `Retrieved ${filtered.length} matching tasks (status: ${statusFilter}, priority: ${priorityFilter})`;
    return {
      toolResult: { count: filtered.length, tasks: filtered },
      step: {
        agentName: 'Task Agent',
        action: 'Query tasks',
        summary,
        status: 'completed',
      },
    };
  }

  if (name === 'delegate_study_agent_create_plan') {
    const subject = String(args.subject ?? 'Study Plan').trim().slice(0, 140) || 'Study Plan';
    const topic = String(args.topic ?? '').trim().slice(0, 240);
    const targetDate = String(args.targetDate ?? today).slice(0, 40);
    const hoursPerWeek = Math.max(1, Math.min(60, Number(args.hoursPerWeek) || 6));
    const rawModules = Array.isArray(args.modules) ? args.modules.slice(0, 12) : [];
    const modules = rawModules
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m, idx) => ({
        id: `mod_${Date.now()}_${idx}`,
        title: String(m.title ?? `Module ${idx + 1}`).trim().slice(0, 160),
        completed: false,
        estimatedMinutes: Math.max(15, Math.min(300, Number(m.estimatedMinutes) || 45)),
      }));

    const summary = `Created study plan for ${subject} with ${modules.length} modules (${hoursPerWeek} hrs/week)`;
    return {
      toolResult: { status: 'queued_for_persistence', subject, moduleCount: modules.length, modules },
      mutation: {
        id: makeActionId('act'),
        agentName: 'Study Agent',
        type: 'create_study_plan',
        summary,
        payload: { subject, topic, targetDate, hoursPerWeek, modules },
      },
      step: {
        agentName: 'Study Agent',
        action: 'Generate study plan',
        summary,
        status: 'completed',
      },
    };
  }

  if (name === 'delegate_schedule_agent_plan_day') {
    const date = String(args.date ?? today).slice(0, 20);
    const rawBlocks = Array.isArray(args.blocks) ? args.blocks.slice(0, 14) : [];
    const blocks = rawBlocks
      .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === 'object'))
      .map((b) => ({
        title: String(b.title ?? 'Focus Session').trim().slice(0, 160) || 'Focus Session',
        date,
        startTime: String(b.startTime ?? '09:00').slice(0, 10),
        endTime: String(b.endTime ?? '10:00').slice(0, 10),
        category: sanitizeEnum(
          b.category,
          ['deep_work', 'study', 'meeting', 'wellness', 'break'] as const,
          'deep_work'
        ),
        priority: sanitizeEnum(b.priority, ['high', 'medium', 'low'] as const, 'medium'),
        linkedTaskId: String(b.linkedTaskId ?? '').slice(0, 128),
      }));

    const summary = `Scheduled ${blocks.length} time blocks for ${date}`;
    return {
      toolResult: { status: 'queued_for_persistence', date, blockCount: blocks.length, blocks },
      mutation: {
        id: makeActionId('act'),
        agentName: 'Schedule Agent',
        type: 'create_schedule_blocks',
        summary,
        payload: { date, blocks },
      },
      step: {
        agentName: 'Schedule Agent',
        action: 'Build day timeline',
        summary,
        status: 'completed',
      },
    };
  }

  if (name === 'delegate_goal_agent_create_goal') {
    const title = String(args.title ?? 'New Goal').trim().slice(0, 160) || 'New Goal';
    const category = sanitizeEnum(args.category, ['career', 'learning', 'health', 'personal'] as const, 'personal');
    const targetValue = Math.max(1, Math.min(100000, Number(args.targetValue) || 10));
    const unit = String(args.unit ?? 'sessions').trim().slice(0, 40) || 'sessions';
    const deadline = String(args.deadline ?? today).slice(0, 40);
    const summary = `Created goal "${title}" (target: ${targetValue} ${unit})`;

    return {
      toolResult: { status: 'queued_for_persistence', title, targetValue, unit },
      mutation: {
        id: makeActionId('act'),
        agentName: 'Goal & Habit Agent',
        type: 'create_goal',
        summary,
        payload: { title, category, targetValue, unit, deadline },
      },
      step: {
        agentName: 'Goal & Habit Agent',
        action: 'Create goal',
        summary,
        status: 'completed',
      },
    };
  }

  if (name === 'delegate_habit_agent_create_habit') {
    const title = String(args.title ?? 'Daily Habit').trim().slice(0, 120) || 'Daily Habit';
    const frequency = sanitizeEnum(args.frequency, ['daily', 'weekdays', 'weekly'] as const, 'daily');
    const category = sanitizeEnum(
      args.category,
      ['mindfulness', 'fitness', 'learning', 'productivity'] as const,
      'productivity'
    );
    const summary = `Created ${frequency} habit "${title}"`;

    return {
      toolResult: { status: 'queued_for_persistence', title, frequency, category },
      mutation: {
        id: makeActionId('act'),
        agentName: 'Goal & Habit Agent',
        type: 'create_habit',
        summary,
        payload: { title, frequency, category },
      },
      step: {
        agentName: 'Goal & Habit Agent',
        action: 'Create habit',
        summary,
        status: 'completed',
      },
    };
  }

  if (name === 'delegate_habit_agent_checkin') {
    const habitId = String(args.habitId ?? '').trim().slice(0, 128);
    const habit = context.habits.find((h) => h.id === habitId);
    if (!habit) {
      return {
        toolResult: { status: 'not_found', message: `Habit ${habitId} not found` },
        step: {
          agentName: 'Goal & Habit Agent',
          action: 'Check in habit',
          summary: `Habit ${habitId} not found`,
          status: 'failed',
        },
      };
    }
    const summary = `Checked in "${habit.title}" for ${today}`;
    return {
      toolResult: { status: 'queued_for_persistence', habitTitle: habit.title, date: today },
      mutation: {
        id: makeActionId('act'),
        agentName: 'Goal & Habit Agent',
        type: 'checkin_habit',
        summary,
        payload: { habitId, date: today },
      },
      step: {
        agentName: 'Goal & Habit Agent',
        action: 'Habit check-in',
        summary,
        status: 'completed',
      },
    };
  }

  const totalTasks = context.tasks.length;
  const completedTasks = context.tasks.filter((t) => t.status === 'completed').length;
  const pendingHigh = context.tasks.filter((t) => t.status !== 'completed' && t.priority === 'high').length;
  const todayBlocks = context.scheduleBlocks.filter((b) => b.date === today);
  const completedTodayBlocks = todayBlocks.filter((b) => b.completed).length;
  const habitsDoneToday = context.habits.filter((h) => h.completedDates.includes(today)).length;
  const avgStudyProgress =
    context.studyPlans.length > 0
      ? Math.round(context.studyPlans.reduce((acc, p) => acc + p.progressPercent, 0) / context.studyPlans.length)
      : 0;

  const metrics = {
    todayDate: today,
    totalTasks,
    completedTasks,
    pendingTasks: totalTasks - completedTasks,
    taskCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    pendingHighPriorityTasks: pendingHigh,
    todayScheduledBlocks: todayBlocks.length,
    todayCompletedBlocks: completedTodayBlocks,
    habitsTotal: context.habits.length,
    habitsCompletedToday: habitsDoneToday,
    activeGoals: context.goals.filter((g) => g.status === 'active').length,
    averageStudyProgressPercent: avgStudyProgress,
  };

  return {
    toolResult: metrics,
    step: {
      agentName: 'NIA',
      action: 'Analyze productivity metrics',
      summary: `Analyzed ${totalTasks} tasks, ${todayBlocks.length} today blocks, and ${context.habits.length} habits`,
      status: 'completed',
    },
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Force JSON content-type on all /api responses
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    const ai = getGeminiClient();
    res.status(200).json({
      status: 'ok',
      geminiConfigured: Boolean(ai),
      model: PRIMARY_MODEL,
    });
  });

  app.post('/api/nia/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_NOT_CONFIGURED',
        fallbackSuggested: true,
        message: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const body = req.body as {
      message?: unknown;
      history?: Array<{ role?: string; content?: string }>;
      context?: WorkspaceContext;
    };

    if (!body || typeof body.message !== 'string' || !body.message.trim()) {
      res.status(400).json({
        error: 'INVALID_INPUT',
        message: 'A non-empty message string is required.',
      });
      return;
    }

    const userMessage = body.message.trim().slice(0, 4000);
    const context: WorkspaceContext = body.context ?? {
      todayDate: new Date().toISOString().slice(0, 10),
      tasks: [],
      studyPlans: [],
      scheduleBlocks: [],
      goals: [],
      habits: [],
    };

    const systemInstruction = `You are NIA, the central AI assistant for LIFEOS ("One AI. Your Entire Life. Organized.").
Today's date is ${context.todayDate}. User's name: ${context.userName || 'there'}.

You coordinate four specialized agents via function calling:
1. Task Agent (delegate_task_agent_create, delegate_task_agent_update, delegate_task_agent_query)
2. Study Agent (delegate_study_agent_create_plan)
3. Schedule Agent (delegate_schedule_agent_plan_day)
4. Goal & Habit Agent (delegate_goal_agent_create_goal, delegate_habit_agent_create_habit, delegate_habit_agent_checkin)
Plus live productivity analysis via delegate_analytics_insights.

Live workspace snapshot:
- Tasks (${context.tasks.length}): ${JSON.stringify(context.tasks.slice(0, 25))}
- Study Plans (${context.studyPlans.length}): ${JSON.stringify(context.studyPlans.slice(0, 10))}
- Schedule Blocks (${context.scheduleBlocks.length}): ${JSON.stringify(context.scheduleBlocks.slice(0, 25))}
- Goals (${context.goals.length}): ${JSON.stringify(context.goals.slice(0, 15))}
- Habits (${context.habits.length}): ${JSON.stringify(context.habits.slice(0, 15))}

CRITICAL RULES:
- Whenever the user asks to plan their day, organize their schedule, create tasks, add an assignment, make a study schedule, track a goal/habit, or analyze productivity, ALWAYS invoke the appropriate specialized agent tool(s) rather than just describing what they could do.
- For "Plan my day", invoke BOTH delegate_task_agent_create (for any missing key priorities or daily prep items if helpful, or organize existing pending tasks) AND delegate_schedule_agent_plan_day to produce a realistic, non-overlapping time-blocked schedule for ${context.todayDate}.
- For "Create a Python study schedule" (or any subject), invoke delegate_study_agent_create_plan AND optionally delegate_schedule_agent_plan_day to place the first study session on the timeline.
- Never claim an action succeeded unless the tool call was actually invoked.
- Keep your final response crisp, structured, and executive-friendly using clean markdown bullets.`;

    const recentHistory: Content[] = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .filter(
            (m): m is { role: string; content: string } =>
              Boolean(m && typeof m.content === 'string' && m.content.trim() && (m.role === 'user' || m.role === 'assistant'))
          )
          .map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content.slice(0, 2000) }],
          }))
      : [];

    const contents: Content[] = [
      ...recentHistory,
      { role: 'user', parts: [{ text: userMessage }] },
    ];

    const collectedActions: AgentActionPayload[] = [];
    const collectedSteps: AgentStep[] = [];
    const delegatedAgentSet = new Set<'NIA' | 'Task Agent' | 'Study Agent' | 'Schedule Agent' | 'Goal & Habit Agent'>(['NIA']);

    try {
      let finalReply = '';
      for (let round = 0; round < 3; round++) {
        const response = await generateWithRetryAndFallback(ai, {
          contents,
          systemInstruction,
          tools: [{ functionDeclarations: agentTools }],
        });

        const candidateContent = response?.candidates?.[0]?.content;
        const functionCalls = response?.functionCalls;

        if (!functionCalls || functionCalls.length === 0) {
          finalReply = (response?.text ?? '').trim();
          break;
        }

        if (candidateContent) {
          contents.push(candidateContent);
        }

        const fnResponseParts: Part[] = [];
        for (const fnCall of functionCalls) {
          const fnName = fnCall.name ?? '';
          const fnArgs = (fnCall.args ?? {}) as Record<string, unknown>;
          const executed = executeToolCall(fnName, fnArgs, context);
          collectedSteps.push(executed.step);
          delegatedAgentSet.add(executed.step.agentName);
          if (executed.mutation) {
            collectedActions.push(executed.mutation);
          }

          fnResponseParts.push({
            functionResponse: {
              id: fnCall.id,
              name: fnName,
              response: executed.toolResult,
            },
          });
        }

        contents.push({
          role: 'user',
          parts: fnResponseParts,
        });
      }

      if (!finalReply) {
        const fallbackSynthesis = await generateWithRetryAndFallback(ai, {
          contents,
          systemInstruction,
        });
        finalReply = (fallbackSynthesis?.text ?? '').trim();
      }

      res.status(200).json({
        reply: finalReply || 'Completed your request via the delegated LIFEOS agents.',
        delegatedAgents: Array.from(delegatedAgentSet),
        agentSteps: collectedSteps,
        actions: collectedActions,
      });
    } catch (error: unknown) {
      const errMsg = error instanceof Error ? error.message : String(error);
      console.error('NIA Gemini API Error:', errMsg);
      const transient = isTransientError(errMsg);
      const statusCode =
        errMsg.includes('403') || errMsg.includes('PERMISSION_DENIED') || errMsg.includes('API_KEY_INVALID')
          ? 403
          : transient
            ? 503
            : 500;
      res.status(statusCode).json({
        error: transient ? 'GEMINI_TEMPORARILY_UNAVAILABLE' : 'GEMINI_REQUEST_FAILED',
        fallbackSuggested: transient || statusCode === 403,
        message:
          statusCode === 403
            ? 'Gemini API rejected the configured key.'
            : transient
              ? 'Gemini model is experiencing high demand.'
              : `NIA encountered an error communicating with Gemini: ${errMsg}`,
      });
    }
  });

  // Explicit JSON 404 for unknown /api/* routes so HTML is never returned to API callers
  app.all('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      error: 'API_ROUTE_NOT_FOUND',
      message: `API endpoint ${req.method} ${req.originalUrl} was not found.`,
    });
  });

  // Consistent JSON error handler for malformed JSON bodies or Express middleware errors
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      const status = (err as { status?: number })?.status === 400 ? 400 : 500;
      res.status(status).json({
        error: status === 400 ? 'INVALID_JSON_PAYLOAD' : 'INTERNAL_SERVER_ERROR',
        message: err instanceof Error ? err.message : 'Unexpected server error.',
      });
      return;
    }
    next(err);
  });

  const isDev = process.env.NODE_ENV === 'development';
  const distDir = path.resolve(__dirname, 'dist');

  if (isDev || !fs.existsSync(path.join(distDir, 'index.html'))) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIFEOS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LIFEOS server:', err);
  process.exit(1);
});
