export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';
export type TaskCategory = 'work' | 'study' | 'personal' | 'health';
export type AgentOrigin = 'user' | 'task_agent' | 'schedule_agent' | 'study_agent';

export interface TaskItem {
  id: string;
  userId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  category: TaskCategory;
  dueDate: string;
  estimatedMinutes: number;
  createdByAgent: AgentOrigin;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyModule {
  id: string;
  title: string;
  completed: boolean;
  estimatedMinutes: number;
}

export interface StudyPlan {
  id: string;
  userId: string;
  subject: string;
  topic: string;
  targetDate: string;
  hoursPerWeek: number;
  progressPercent: number;
  status: 'active' | 'completed' | 'paused';
  modules: StudyModule[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ScheduleCategory = 'deep_work' | 'study' | 'meeting' | 'wellness' | 'break';

export interface ScheduleBlock {
  id: string;
  userId: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: ScheduleCategory;
  priority: TaskPriority;
  completed: boolean;
  linkedTaskId: string;
  createdByAgent: 'user' | 'schedule_agent' | 'study_agent';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GoalItem {
  id: string;
  userId: string;
  title: string;
  category: 'career' | 'learning' | 'health' | 'personal';
  targetValue: number;
  currentValue: number;
  unit: string;
  deadline: string;
  status: 'active' | 'achieved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HabitItem {
  id: string;
  userId: string;
  title: string;
  frequency: 'daily' | 'weekdays' | 'weekly';
  streak: number;
  bestStreak: number;
  completedDates: string[];
  category: 'mindfulness' | 'fitness' | 'learning' | 'productivity';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AgentName =
  | 'NIA'
  | 'Task Agent'
  | 'Study Agent'
  | 'Schedule Agent'
  | 'Goal & Habit Agent';

export interface AgentLogItem {
  id: string;
  userId: string;
  agentName: AgentName;
  action: string;
  summary: string;
  status: 'completed' | 'delegated' | 'failed';
  createdAt?: unknown;
}

export interface ChatMessageItem {
  id: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  delegatedAgents: string[];
  createdAt?: unknown;
}

export interface UserPreferences {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  dailyFocusGoalMinutes: number;
  preferredStartHour: number;
  themeAccent: 'indigo' | 'violet' | 'blue';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NavSection =
  | 'dashboard'
  | 'assistant'
  | 'tasks'
  | 'study'
  | 'schedule'
  | 'goals'
  | 'analytics'
  | 'settings';

export interface AgentMutationAction {
  id: string;
  agentName: AgentName;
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

export interface AgentExecutionStep {
  agentName: AgentName;
  action: string;
  summary: string;
  status: 'completed' | 'delegated' | 'failed';
}

export interface NiaChatResponse {
  reply: string;
  delegatedAgents: AgentName[];
  agentSteps: AgentExecutionStep[];
  actions: AgentMutationAction[];
}

export const FIELD_LIMITS = {
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  TASK_TITLE_MAX: 200,
  TASK_DESC_MAX: 1000,
  STUDY_SUBJECT_MAX: 140,
  STUDY_TOPIC_MAX: 240,
  STUDY_MODULES_MAX: 20,
  SCHEDULE_TITLE_MAX: 160,
  GOAL_TITLE_MAX: 160,
  HABIT_TITLE_MAX: 120,
  HABIT_DATES_MAX: 90,
  CHAT_CONTENT_MAX: 8000,
} as const;
