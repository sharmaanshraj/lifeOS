import type {
  AgentLogItem,
  ChatMessageItem,
  GoalItem,
  HabitItem,
  ScheduleBlock,
  StudyPlan,
  TaskItem,
  UserPreferences,
} from '../types/lifeos';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateISO(offsetDays: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + offsetDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DemoStoreState {
  preferences: UserPreferences;
  tasks: TaskItem[];
  studyPlans: StudyPlan[];
  scheduleBlocks: ScheduleBlock[];
  goals: GoalItem[];
  habits: HabitItem[];
  agentLogs: AgentLogItem[];
  chatMessages: ChatMessageItem[];
}

export function createInitialDemoState(): DemoStoreState {
  const today = getTodayISO();
  const tomorrow = getOffsetDateISO(1);
  const dayAfter = getOffsetDateISO(2);
  const yesterday = getOffsetDateISO(-1);
  const twoDaysAgo = getOffsetDateISO(-2);

  return {
    preferences: {
      uid: 'demo_user',
      displayName: 'Alex Mercer',
      email: 'demo@lifeos.local',
      photoURL: '/src/assets/images/user_profile_avatar_1795870983822.jpg',
      dailyFocusGoalMinutes: 240,
      preferredStartHour: 8,
      themeAccent: 'indigo',
    },
    tasks: [
      {
        id: 'task_demo_1',
        userId: 'demo_user',
        title: 'Finalize Q4 system architecture proposal',
        description: 'Review API gateway latency targets and prepare executive summary deck.',
        priority: 'high',
        status: 'in_progress',
        category: 'work',
        dueDate: today,
        estimatedMinutes: 90,
        createdByAgent: 'user',
      },
      {
        id: 'task_demo_2',
        userId: 'demo_user',
        title: 'Complete Graph Algorithms problem set',
        description: 'Implement Dijkstra and Bellman-Ford with complexity analysis.',
        priority: 'high',
        status: 'pending',
        category: 'study',
        dueDate: tomorrow,
        estimatedMinutes: 75,
        createdByAgent: 'study_agent',
      },
      {
        id: 'task_demo_3',
        userId: 'demo_user',
        title: 'Morning mobility & 5km tempo run',
        description: 'Keep heart rate in Zone 3 for steady aerobic endurance.',
        priority: 'medium',
        status: 'completed',
        category: 'health',
        dueDate: today,
        estimatedMinutes: 45,
        createdByAgent: 'user',
      },
      {
        id: 'task_demo_4',
        userId: 'demo_user',
        title: 'Prepare sprint retrospective notes',
        description: 'Collect metrics on cycle time and engineering blockers.',
        priority: 'low',
        status: 'pending',
        category: 'work',
        dueDate: dayAfter,
        estimatedMinutes: 30,
        createdByAgent: 'task_agent',
      },
    ],
    studyPlans: [
      {
        id: 'plan_demo_1',
        userId: 'demo_user',
        subject: 'Distributed Systems & Algorithms',
        topic: 'Consensus protocols, Raft, and Graph Optimization',
        targetDate: getOffsetDateISO(14),
        hoursPerWeek: 8,
        progressPercent: 50,
        status: 'active',
        modules: [
          { id: 'm_1', title: 'Time, Clocks & Ordering of Events', completed: true, estimatedMinutes: 60 },
          { id: 'm_2', title: 'Leader Election & Raft Log Replication', completed: true, estimatedMinutes: 90 },
          { id: 'm_3', title: 'Shortest Path & Flow Networks', completed: false, estimatedMinutes: 75 },
          { id: 'm_4', title: 'Byzantine Fault Tolerance Practice', completed: false, estimatedMinutes: 60 },
        ],
      },
    ],
    scheduleBlocks: [
      {
        id: 'blk_demo_1',
        userId: 'demo_user',
        title: 'Morning Mobility & Tempo Run',
        date: today,
        startTime: '07:30',
        endTime: '08:15',
        category: 'wellness',
        priority: 'medium',
        completed: true,
        linkedTaskId: 'task_demo_3',
        createdByAgent: 'user',
      },
      {
        id: 'blk_demo_2',
        userId: 'demo_user',
        title: 'Deep Work: System Architecture Proposal',
        date: today,
        startTime: '09:00',
        endTime: '10:30',
        category: 'deep_work',
        priority: 'high',
        completed: false,
        linkedTaskId: 'task_demo_1',
        createdByAgent: 'schedule_agent',
      },
      {
        id: 'blk_demo_3',
        userId: 'demo_user',
        title: 'Algorithms Revision & Problem Set',
        date: today,
        startTime: '14:00',
        endTime: '15:15',
        category: 'study',
        priority: 'high',
        completed: false,
        linkedTaskId: 'task_demo_2',
        createdByAgent: 'study_agent',
      },
    ],
    goals: [
      {
        id: 'goal_demo_1',
        userId: 'demo_user',
        title: 'Complete 20 Deep Work Sprints',
        category: 'career',
        targetValue: 20,
        currentValue: 13,
        unit: 'sprints',
        deadline: getOffsetDateISO(21),
        status: 'active',
      },
      {
        id: 'goal_demo_2',
        userId: 'demo_user',
        title: 'Master Distributed Systems Syllabus',
        category: 'learning',
        targetValue: 12,
        currentValue: 6,
        unit: 'modules',
        deadline: getOffsetDateISO(30),
        status: 'active',
      },
    ],
    habits: [
      {
        id: 'hab_demo_1',
        userId: 'demo_user',
        title: 'Zero-distraction morning focus block',
        frequency: 'daily',
        streak: 5,
        bestStreak: 12,
        completedDates: [twoDaysAgo, yesterday, today],
        category: 'productivity',
      },
      {
        id: 'hab_demo_2',
        userId: 'demo_user',
        title: '30m Technical Reading',
        frequency: 'daily',
        streak: 3,
        bestStreak: 9,
        completedDates: [twoDaysAgo, yesterday],
        category: 'learning',
      },
      {
        id: 'hab_demo_3',
        userId: 'demo_user',
        title: 'Evening Shutdown & Next-Day Review',
        frequency: 'weekdays',
        streak: 4,
        bestStreak: 7,
        completedDates: [twoDaysAgo, yesterday],
        category: 'mindfulness',
      },
    ],
    agentLogs: [
      {
        id: 'log_demo_1',
        userId: 'demo_user',
        agentName: 'Schedule Agent',
        action: 'Organized morning deep work block',
        summary: 'Scheduled 90m focus block for Q4 system architecture proposal at 09:00.',
        status: 'completed',
      },
      {
        id: 'log_demo_2',
        userId: 'demo_user',
        agentName: 'Study Agent',
        action: 'Created Distributed Systems module plan',
        summary: 'Structured 4 study modules targeting 8 hrs/week pacing.',
        status: 'completed',
      },
    ],
    chatMessages: [
      {
        id: 'msg_demo_welcome',
        userId: 'demo_user',
        role: 'assistant',
        content:
          'Welcome to **LIFEOS**. I am **NIA**, your central orchestration assistant. Ask me to plan your day, generate a study schedule, add assignments with deadlines, or analyze your productivity.',
        delegatedAgents: ['NIA'],
      },
    ],
  };
}

const DEMO_STORAGE_KEY = 'lifeos_demo_workspace_v1';

export function loadDemoState(): DemoStoreState {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createInitialDemoState();
    const parsed = JSON.parse(raw) as Partial<DemoStoreState>;
    const fallback = createInitialDemoState();
    return {
      preferences: parsed.preferences ?? fallback.preferences,
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
      studyPlans: Array.isArray(parsed.studyPlans) ? parsed.studyPlans : fallback.studyPlans,
      scheduleBlocks: Array.isArray(parsed.scheduleBlocks) ? parsed.scheduleBlocks : fallback.scheduleBlocks,
      goals: Array.isArray(parsed.goals) ? parsed.goals : fallback.goals,
      habits: Array.isArray(parsed.habits) ? parsed.habits : fallback.habits,
      agentLogs: Array.isArray(parsed.agentLogs) ? parsed.agentLogs : fallback.agentLogs,
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : fallback.chatMessages,
    };
  } catch {
    return createInitialDemoState();
  }
}

export function saveDemoState(state: DemoStoreState): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in demo mode
  }
}
