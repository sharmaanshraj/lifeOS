import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  createInitialDemoState,
  getOffsetDateISO,
  getTodayISO,
  loadDemoState,
  saveDemoState,
} from '../lib/demoData';
import { checkApiHealthWithRetry, safeFetchJson } from '../lib/apiClient';
import { runNiaDemoEngine } from '../lib/niaDemoEngine';
import type {
  AgentExecutionStep,
  AgentLogItem,
  AgentMutationAction,
  AgentName,
  ChatMessageItem,
  GoalItem,
  HabitItem,
  NavSection,
  NiaChatResponse,
  ScheduleBlock,
  ScheduleCategory,
  StudyModule,
  StudyPlan,
  TaskCategory,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UserPreferences,
} from '../types/lifeos';
import { FIELD_LIMITS } from '../types/lifeos';

export type StorageMode = 'firebase' | 'demo';

interface HealthStatus {
  checked: boolean;
  geminiConfigured: boolean;
  firestoreReachable: boolean;
  model: string;
}

interface LifeOsContextValue {
  authReady: boolean;
  user: User | null;
  mode: StorageMode;
  loadingData: boolean;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  health: HealthStatus;
  globalError: string | null;
  clearGlobalError: () => void;

  // Auth actions
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  switchToDemoMode: () => void;
  resetDemoWorkspace: () => void;

  // Data collections
  preferences: UserPreferences;
  tasks: TaskItem[];
  studyPlans: StudyPlan[];
  scheduleBlocks: ScheduleBlock[];
  goals: GoalItem[];
  habits: HabitItem[];
  agentLogs: AgentLogItem[];
  chatMessages: ChatMessageItem[];

  // Computed metrics
  productivityScore: number;
  scoreBreakdown: {
    tasksPoints: number;
    habitsPoints: number;
    schedulePoints: number;
  };
  weeklyAnalytics: Array<{
    day: string;
    date: string;
    tasksCompleted: number;
    habitsCompleted: number;
    focusMinutes: number;
    productivityIndex: number;
  }>;

  // Task CRUD
  createTask: (input: {
    title: string;
    description?: string;
    priority: TaskPriority;
    category: TaskCategory;
    dueDate: string;
    estimatedMinutes: number;
    createdByAgent?: 'user' | 'task_agent' | 'schedule_agent' | 'study_agent';
  }) => Promise<TaskItem>;
  updateTask: (
    taskId: string,
    updates: Partial<Pick<TaskItem, 'title' | 'description' | 'priority' | 'status' | 'category' | 'dueDate' | 'estimatedMinutes'>>
  ) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;

  // Study Plan CRUD
  createStudyPlan: (input: {
    subject: string;
    topic: string;
    targetDate: string;
    hoursPerWeek: number;
    modules: Array<{ title: string; estimatedMinutes: number }>;
  }) => Promise<StudyPlan>;
  toggleStudyModule: (planId: string, moduleId: string) => Promise<void>;
  deleteStudyPlan: (planId: string) => Promise<void>;

  // Schedule CRUD
  createScheduleBlock: (input: {
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    category: ScheduleCategory;
    priority: TaskPriority;
    linkedTaskId?: string;
    createdByAgent?: 'user' | 'schedule_agent' | 'study_agent';
  }) => Promise<ScheduleBlock>;
  toggleScheduleBlock: (blockId: string) => Promise<void>;
  deleteScheduleBlock: (blockId: string) => Promise<void>;

  // Goal & Habit CRUD
  createGoal: (input: {
    title: string;
    category: GoalItem['category'];
    targetValue: number;
    unit: string;
    deadline: string;
  }) => Promise<GoalItem>;
  incrementGoalProgress: (goalId: string, delta: number) => Promise<void>;
  deleteGoal: (goalId: string) => Promise<void>;
  createHabit: (input: {
    title: string;
    frequency: HabitItem['frequency'];
    category: HabitItem['category'];
  }) => Promise<HabitItem>;
  toggleHabitToday: (habitId: string, targetDate?: string) => Promise<void>;
  deleteHabit: (habitId: string) => Promise<void>;

  // Preferences
  updatePreferences: (
    updates: Partial<Pick<UserPreferences, 'displayName' | 'dailyFocusGoalMinutes' | 'preferredStartHour' | 'themeAccent'>>
  ) => Promise<void>;

  // NIA AI Agent Pipeline
  niaBusy: boolean;
  niaEngineMode: 'gemini' | 'demo';
  niaStatusBanner: { tone: 'info' | 'success' | 'error'; text: string } | null;
  niaLiveSteps: AgentExecutionStep[];
  sendNiaPrompt: (prompt: string) => Promise<{ ok: boolean; error?: string }>;
  clearChatHistory: () => Promise<void>;
}

const LifeOsContext = createContext<LifeOsContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function computeHabitStreak(completedDates: string[], today: string): number {
  const set = new Set(completedDates);
  let streak = 0;
  let cursor = new Date(`${today}T12:00:00`);
  // If today is not yet completed, check from yesterday so active streaks stay visible
  if (!set.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  for (let i = 0; i < 90; i++) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    const iso = `${y}-${m}-${d}`;
    if (set.has(iso)) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function LifeOsProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<StorageMode>('demo');
  const [loadingData, setLoadingData] = useState(false);
  const [activeNav, setActiveNav] = useState<NavSection>('dashboard');
  const [globalError, setGlobalError] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthStatus>({
    checked: false,
    geminiConfigured: false,
    firestoreReachable: isFirebaseConfigured,
    model: 'gemini-4-hydrogen',
  });

  // Demo state fallback
  const [demoState, setDemoState] = useState(() => loadDemoState());

  // Firebase live state
  const [fbPrefs, setFbPrefs] = useState<UserPreferences | null>(null);
  const [fbTasks, setFbTasks] = useState<TaskItem[]>([]);
  const [fbPlans, setFbPlans] = useState<StudyPlan[]>([]);
  const [fbBlocks, setFbBlocks] = useState<ScheduleBlock[]>([]);
  const [fbGoals, setFbGoals] = useState<GoalItem[]>([]);
  const [fbHabits, setFbHabits] = useState<HabitItem[]>([]);
  const [fbLogs, setFbLogs] = useState<AgentLogItem[]>([]);
  const [fbChats, setFbChats] = useState<ChatMessageItem[]>([]);

  // NIA state
  const [niaBusy, setNiaBusy] = useState(false);
  const [niaEngineMode, setNiaEngineMode] = useState<'gemini' | 'demo'>('gemini');
  const [niaStatusBanner, setNiaStatusBanner] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [niaLiveSteps, setNiaLiveSteps] = useState<AgentExecutionStep[]>([]);

  // Persist demo changes to localStorage
  useEffect(() => {
    if (mode === 'demo') {
      saveDemoState(demoState);
    }
  }, [demoState, mode]);

  // Check server Gemini health & Firestore connectivity on boot without blind .json()
  useEffect(() => {
    let cancelled = false;
    async function verifyServices() {
      const [fbCheck, apiCheck] = await Promise.all([
        testFirestoreConnection(),
        checkApiHealthWithRetry(),
      ]);
      if (!cancelled) {
        const geminiOk = Boolean(apiCheck.ok && apiCheck.data?.geminiConfigured);
        setHealth({
          checked: true,
          geminiConfigured: geminiOk,
          firestoreReachable: fbCheck.ok,
          model: String(apiCheck.data?.model || 'gemini-4-hydrogen'),
        });
        setNiaEngineMode(geminiOk ? 'gemini' : 'demo');
      }
    }
    verifyServices();
    return () => {
      cancelled = true;
    };
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setMode('firebase');
      } else {
        setMode('demo');
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Ensure user profile exists & attach real-time Firestore listeners
  useEffect(() => {
    if (!authReady || !user || mode !== 'firebase') {
      return;
    }

    const uid = user.uid;
    setLoadingData(true);
    let active = true;

    async function ensureUserProfile() {
      const userPath = `users/${uid}`;
      const userRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          const initialPrefs: Omit<UserPreferences, 'createdAt' | 'updatedAt'> & {
            createdAt: unknown;
            updatedAt: unknown;
          } = {
            uid,
            displayName: clampStr(user?.displayName || user?.email?.split('@')[0] || 'LIFEOS Member', 100) || 'LIFEOS Member',
            email: clampStr(user?.email || '', 200),
            photoURL: clampStr(user?.photoURL || '', 500),
            dailyFocusGoalMinutes: 240,
            preferredStartHour: 8,
            themeAccent: 'indigo',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, initialPrefs);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, userPath);
      }
    }

    ensureUserProfile().catch((err) => {
      if (active) {
        setGlobalError(err instanceof Error ? err.message : 'Failed to initialize user profile.');
      }
    });

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          if (snap.exists()) {
            setFbPrefs(snap.data() as UserPreferences);
          }
          setLoadingData(false);
        },
        (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
      )
    );

    const tasksQ = query(
      collection(db, 'users', uid, 'tasks'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    unsubs.push(
      onSnapshot(
        tasksQ,
        (snap) => {
          setFbTasks(snap.docs.map((d) => d.data() as TaskItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/tasks`)
      )
    );

    const plansQ = query(
      collection(db, 'users', uid, 'studyPlans'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    unsubs.push(
      onSnapshot(
        plansQ,
        (snap) => {
          setFbPlans(snap.docs.map((d) => d.data() as StudyPlan));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/studyPlans`)
      )
    );

    const blocksQ = query(
      collection(db, 'users', uid, 'scheduleBlocks'),
      where('userId', '==', uid),
      orderBy('startTime', 'asc')
    );
    unsubs.push(
      onSnapshot(
        blocksQ,
        (snap) => {
          setFbBlocks(snap.docs.map((d) => d.data() as ScheduleBlock));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/scheduleBlocks`)
      )
    );

    const goalsQ = query(
      collection(db, 'users', uid, 'goals'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    unsubs.push(
      onSnapshot(
        goalsQ,
        (snap) => {
          setFbGoals(snap.docs.map((d) => d.data() as GoalItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/goals`)
      )
    );

    const habitsQ = query(
      collection(db, 'users', uid, 'habits'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    unsubs.push(
      onSnapshot(
        habitsQ,
        (snap) => {
          setFbHabits(snap.docs.map((d) => d.data() as HabitItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/habits`)
      )
    );

    const logsQ = query(
      collection(db, 'users', uid, 'agentLogs'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc')
    );
    unsubs.push(
      onSnapshot(
        logsQ,
        (snap) => {
          setFbLogs(snap.docs.map((d) => d.data() as AgentLogItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/agentLogs`)
      )
    );

    const chatQ = query(
      collection(db, 'users', uid, 'chatMessages'),
      where('userId', '==', uid),
      orderBy('createdAt', 'asc')
    );
    unsubs.push(
      onSnapshot(
        chatQ,
        (snap) => {
          setFbChats(snap.docs.map((d) => d.data() as ChatMessageItem));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/chatMessages`)
      )
    );

    return () => {
      active = false;
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, user, mode]);

  const activeUid = mode === 'firebase' && user ? user.uid : 'demo_user';
  const preferences: UserPreferences =
    mode === 'firebase'
      ? fbPrefs ?? {
          uid: activeUid,
          displayName: user?.displayName || 'LIFEOS Member',
          email: user?.email || '',
          photoURL: user?.photoURL || '/src/assets/images/user_profile_avatar_1795870983822.jpg',
          dailyFocusGoalMinutes: 240,
          preferredStartHour: 8,
          themeAccent: 'indigo',
        }
      : demoState.preferences;

  const tasks = mode === 'firebase' ? fbTasks : demoState.tasks;
  const studyPlans = mode === 'firebase' ? fbPlans : demoState.studyPlans;
  const scheduleBlocks = mode === 'firebase' ? fbBlocks : demoState.scheduleBlocks;
  const goals = mode === 'firebase' ? fbGoals : demoState.goals;
  const habits = mode === 'firebase' ? fbHabits : demoState.habits;
  const agentLogs = mode === 'firebase' ? fbLogs : demoState.agentLogs;
  const chatMessages = mode === 'firebase' ? fbChats : demoState.chatMessages;

  const logAgentActivity = useCallback(
    async (agentName: AgentName, action: string, summary: string, status: AgentLogItem['status'] = 'completed') => {
      const id = makeId('log');
      const cleanAction = clampStr(action, 140) || 'Agent Action';
      const cleanSummary = clampStr(summary, 500) || 'Completed action';

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/agentLogs/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'agentLogs', id), {
            id,
            userId: user.uid,
            agentName,
            action: cleanAction,
            summary: cleanSummary,
            status,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        const logItem: AgentLogItem = {
          id,
          userId: 'demo_user',
          agentName,
          action: cleanAction,
          summary: cleanSummary,
          status,
          createdAt: new Date().toISOString(),
        };
        setDemoState((prev) => ({
          ...prev,
          agentLogs: [logItem, ...prev.agentLogs].slice(0, 50),
        }));
      }
    },
    [mode, user]
  );

  // Auth actions
  const signInWithGoogle = useCallback(async () => {
    setGlobalError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setGlobalError(msg);
      throw err;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setMode('demo');
  }, []);

  const switchToDemoMode = useCallback(() => {
    setMode('demo');
    setGlobalError(null);
  }, []);

  const resetDemoWorkspace = useCallback(() => {
    const fresh = createInitialDemoState();
    setDemoState(fresh);
    saveDemoState(fresh);
  }, []);

  // Task CRUD
  const createTask = useCallback(
    async (input: {
      title: string;
      description?: string;
      priority: TaskPriority;
      category: TaskCategory;
      dueDate: string;
      estimatedMinutes: number;
      createdByAgent?: 'user' | 'task_agent' | 'schedule_agent' | 'study_agent';
    }): Promise<TaskItem> => {
      const id = makeId('task');
      const payload: TaskItem = {
        id,
        userId: activeUid,
        title: clampStr(input.title, FIELD_LIMITS.TASK_TITLE_MAX) || 'Untitled Task',
        description: clampStr(input.description, FIELD_LIMITS.TASK_DESC_MAX),
        priority: input.priority,
        status: 'pending',
        category: input.category,
        dueDate: clampStr(input.dueDate || getTodayISO(), 40),
        estimatedMinutes: Math.max(0, Math.min(1440, Math.round(input.estimatedMinutes || 30))),
        createdByAgent: input.createdByAgent ?? 'user',
      };

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/tasks/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'tasks', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          tasks: [{ ...payload, createdAt: new Date().toISOString() }, ...prev.tasks],
        }));
      }
      return payload;
    },
    [activeUid, mode, user]
  );

  const updateTask = useCallback(
    async (
      taskId: string,
      updates: Partial<Pick<TaskItem, 'title' | 'description' | 'priority' | 'status' | 'category' | 'dueDate' | 'estimatedMinutes'>>
    ) => {
      const clean: Record<string, unknown> = {};
      if (updates.title !== undefined) clean.title = clampStr(updates.title, FIELD_LIMITS.TASK_TITLE_MAX) || 'Untitled Task';
      if (updates.description !== undefined) clean.description = clampStr(updates.description, FIELD_LIMITS.TASK_DESC_MAX);
      if (updates.priority !== undefined) clean.priority = updates.priority;
      if (updates.status !== undefined) clean.status = updates.status;
      if (updates.category !== undefined) clean.category = updates.category;
      if (updates.dueDate !== undefined) clean.dueDate = clampStr(updates.dueDate, 40);
      if (updates.estimatedMinutes !== undefined) {
        clean.estimatedMinutes = Math.max(0, Math.min(1440, Math.round(updates.estimatedMinutes)));
      }

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/tasks/${taskId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'tasks', taskId), {
            ...clean,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, ...clean } : t)),
        }));
      }
    },
    [mode, user]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/tasks/${taskId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'tasks', taskId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== taskId),
        }));
      }
    },
    [mode, user]
  );

  // Study Plans
  const createStudyPlan = useCallback(
    async (input: {
      subject: string;
      topic: string;
      targetDate: string;
      hoursPerWeek: number;
      modules: Array<{ title: string; estimatedMinutes: number }>;
    }): Promise<StudyPlan> => {
      const id = makeId('plan');
      const normalizedModules: StudyModule[] = input.modules
        .slice(0, FIELD_LIMITS.STUDY_MODULES_MAX)
        .map((m, idx) => ({
          id: makeId(`mod${idx}`),
          title: clampStr(m.title, 160) || `Module ${idx + 1}`,
          completed: false,
          estimatedMinutes: Math.max(5, Math.min(600, Math.round(m.estimatedMinutes || 45))),
        }));

      const payload: StudyPlan = {
        id,
        userId: activeUid,
        subject: clampStr(input.subject, FIELD_LIMITS.STUDY_SUBJECT_MAX) || 'Study Subject',
        topic: clampStr(input.topic, FIELD_LIMITS.STUDY_TOPIC_MAX),
        targetDate: clampStr(input.targetDate || getOffsetDateISO(14), 40),
        hoursPerWeek: Math.max(1, Math.min(100, Math.round(input.hoursPerWeek || 6))),
        progressPercent: 0,
        status: 'active',
        modules: normalizedModules,
      };

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/studyPlans/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'studyPlans', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          studyPlans: [payload, ...prev.studyPlans],
        }));
      }
      return payload;
    },
    [activeUid, mode, user]
  );

  const toggleStudyModule = useCallback(
    async (planId: string, moduleId: string) => {
      const existing = studyPlans.find((p) => p.id === planId);
      if (!existing) return;
      const updatedModules = existing.modules.map((m) =>
        m.id === moduleId ? { ...m, completed: !m.completed } : m
      );
      const completedCount = updatedModules.filter((m) => m.completed).length;
      const progressPercent =
        updatedModules.length > 0 ? Math.round((completedCount / updatedModules.length) * 100) : 0;
      const status = progressPercent === 100 ? 'completed' : 'active';

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/studyPlans/${planId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'studyPlans', planId), {
            modules: updatedModules,
            progressPercent,
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          studyPlans: prev.studyPlans.map((p) =>
            p.id === planId ? { ...p, modules: updatedModules, progressPercent, status } : p
          ),
        }));
      }
    },
    [mode, studyPlans, user]
  );

  const deleteStudyPlan = useCallback(
    async (planId: string) => {
      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/studyPlans/${planId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'studyPlans', planId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          studyPlans: prev.studyPlans.filter((p) => p.id !== planId),
        }));
      }
    },
    [mode, user]
  );

  // Schedule Blocks
  const createScheduleBlock = useCallback(
    async (input: {
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      category: ScheduleCategory;
      priority: TaskPriority;
      linkedTaskId?: string;
      createdByAgent?: 'user' | 'schedule_agent' | 'study_agent';
    }): Promise<ScheduleBlock> => {
      const id = makeId('blk');
      const payload: ScheduleBlock = {
        id,
        userId: activeUid,
        title: clampStr(input.title, FIELD_LIMITS.SCHEDULE_TITLE_MAX) || 'Focus Session',
        date: clampStr(input.date || getTodayISO(), 20),
        startTime: clampStr(input.startTime || '09:00', 10),
        endTime: clampStr(input.endTime || '10:00', 10),
        category: input.category,
        priority: input.priority,
        completed: false,
        linkedTaskId: clampStr(input.linkedTaskId ?? '', FIELD_LIMITS.ID_MAX),
        createdByAgent: input.createdByAgent ?? 'user',
      };

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/scheduleBlocks/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'scheduleBlocks', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          scheduleBlocks: [...prev.scheduleBlocks, payload].sort((a, b) =>
            a.startTime.localeCompare(b.startTime)
          ),
        }));
      }
      return payload;
    },
    [activeUid, mode, user]
  );

  const toggleScheduleBlock = useCallback(
    async (blockId: string) => {
      const existing = scheduleBlocks.find((b) => b.id === blockId);
      if (!existing) return;
      const completed = !existing.completed;

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/scheduleBlocks/${blockId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'scheduleBlocks', blockId), {
            completed,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          scheduleBlocks: prev.scheduleBlocks.map((b) =>
            b.id === blockId ? { ...b, completed } : b
          ),
        }));
      }
    },
    [mode, scheduleBlocks, user]
  );

  const deleteScheduleBlock = useCallback(
    async (blockId: string) => {
      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/scheduleBlocks/${blockId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'scheduleBlocks', blockId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          scheduleBlocks: prev.scheduleBlocks.filter((b) => b.id !== blockId),
        }));
      }
    },
    [mode, user]
  );

  // Goals & Habits
  const createGoal = useCallback(
    async (input: {
      title: string;
      category: GoalItem['category'];
      targetValue: number;
      unit: string;
      deadline: string;
    }): Promise<GoalItem> => {
      const id = makeId('goal');
      const payload: GoalItem = {
        id,
        userId: activeUid,
        title: clampStr(input.title, FIELD_LIMITS.GOAL_TITLE_MAX) || 'New Goal',
        category: input.category,
        targetValue: Math.max(1, Math.min(100000, Math.round(input.targetValue || 10))),
        currentValue: 0,
        unit: clampStr(input.unit || 'steps', 40) || 'steps',
        deadline: clampStr(input.deadline || getOffsetDateISO(30), 40),
        status: 'active',
      };

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/goals/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'goals', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          goals: [payload, ...prev.goals],
        }));
      }
      return payload;
    },
    [activeUid, mode, user]
  );

  const incrementGoalProgress = useCallback(
    async (goalId: string, delta: number) => {
      const existing = goals.find((g) => g.id === goalId);
      if (!existing) return;
      const nextValue = Math.max(0, Math.min(existing.targetValue, existing.currentValue + delta));
      const status: GoalItem['status'] = nextValue >= existing.targetValue ? 'achieved' : 'active';

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/goals/${goalId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'goals', goalId), {
            currentValue: nextValue,
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          goals: prev.goals.map((g) =>
            g.id === goalId ? { ...g, currentValue: nextValue, status } : g
          ),
        }));
      }
    },
    [goals, mode, user]
  );

  const deleteGoal = useCallback(
    async (goalId: string) => {
      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/goals/${goalId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'goals', goalId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          goals: prev.goals.filter((g) => g.id !== goalId),
        }));
      }
    },
    [mode, user]
  );

  const createHabit = useCallback(
    async (input: {
      title: string;
      frequency: HabitItem['frequency'];
      category: HabitItem['category'];
    }): Promise<HabitItem> => {
      const id = makeId('hab');
      const payload: HabitItem = {
        id,
        userId: activeUid,
        title: clampStr(input.title, FIELD_LIMITS.HABIT_TITLE_MAX) || 'Daily Habit',
        frequency: input.frequency,
        streak: 0,
        bestStreak: 0,
        completedDates: [],
        category: input.category,
      };

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/habits/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'habits', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          habits: [payload, ...prev.habits],
        }));
      }
      return payload;
    },
    [activeUid, mode, user]
  );

  const toggleHabitToday = useCallback(
    async (habitId: string, targetDate?: string) => {
      const existing = habits.find((h) => h.id === habitId);
      if (!existing) return;
      const dateStr = targetDate || getTodayISO();
      const exists = existing.completedDates.includes(dateStr);
      const nextDates = (
        exists
          ? existing.completedDates.filter((d) => d !== dateStr)
          : [...existing.completedDates, dateStr]
      )
        .sort()
        .slice(-FIELD_LIMITS.HABIT_DATES_MAX);
      const streak = computeHabitStreak(nextDates, getTodayISO());
      const bestStreak = Math.max(existing.bestStreak, streak);

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/habits/${habitId}`;
        try {
          await updateDoc(doc(db, 'users', user.uid, 'habits', habitId), {
            completedDates: nextDates,
            streak,
            bestStreak,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          habits: prev.habits.map((h) =>
            h.id === habitId ? { ...h, completedDates: nextDates, streak, bestStreak } : h
          ),
        }));
      }
    },
    [habits, mode, user]
  );

  const deleteHabit = useCallback(
    async (habitId: string) => {
      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/habits/${habitId}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'habits', habitId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          habits: prev.habits.filter((h) => h.id !== habitId),
        }));
      }
    },
    [mode, user]
  );

  // Preferences
  const updatePreferences = useCallback(
    async (
      updates: Partial<
        Pick<UserPreferences, 'displayName' | 'dailyFocusGoalMinutes' | 'preferredStartHour' | 'themeAccent'>
      >
    ) => {
      const clean: Record<string, unknown> = {};
      if (updates.displayName !== undefined) {
        clean.displayName = clampStr(updates.displayName, 100) || 'LIFEOS Member';
      }
      if (updates.dailyFocusGoalMinutes !== undefined) {
        clean.dailyFocusGoalMinutes = Math.max(15, Math.min(960, Math.round(updates.dailyFocusGoalMinutes)));
      }
      if (updates.preferredStartHour !== undefined) {
        clean.preferredStartHour = Math.max(4, Math.min(14, Math.round(updates.preferredStartHour)));
      }
      if (updates.themeAccent !== undefined) {
        clean.themeAccent = updates.themeAccent;
      }

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            ...clean,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, ...clean },
        }));
      }
    },
    [mode, user]
  );

  const persistChatMessage = useCallback(
    async (role: 'user' | 'assistant', content: string, delegatedAgents: string[]) => {
      const id = makeId('msg');
      const cleanContent = clampStr(content, FIELD_LIMITS.CHAT_CONTENT_MAX) || '...';
      const cleanAgents = delegatedAgents.slice(0, 10).map((a) => clampStr(a, 60));

      if (mode === 'firebase' && user) {
        const path = `users/${user.uid}/chatMessages/${id}`;
        try {
          await setDoc(doc(db, 'users', user.uid, 'chatMessages', id), {
            id,
            userId: user.uid,
            role,
            content: cleanContent,
            delegatedAgents: cleanAgents,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, path);
        }
      } else {
        setDemoState((prev) => ({
          ...prev,
          chatMessages: [
            ...prev.chatMessages,
            {
              id,
              userId: 'demo_user',
              role,
              content: cleanContent,
              delegatedAgents: cleanAgents,
              createdAt: new Date().toISOString(),
            },
          ],
        }));
      }
    },
    [mode, user]
  );

  const clearChatHistory = useCallback(async () => {
    if (mode === 'firebase' && user) {
      for (const msg of fbChats) {
        const path = `users/${user.uid}/chatMessages/${msg.id}`;
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'chatMessages', msg.id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, path);
        }
      }
    } else {
      setDemoState((prev) => ({
        ...prev,
        chatMessages: [createInitialDemoState().chatMessages[0]],
      }));
    }
  }, [fbChats, mode, user]);

  // Execute returned agent mutations against Firestore or Demo storage BEFORE confirming
  const applyAgentMutations = useCallback(
    async (actions: AgentMutationAction[]): Promise<AgentExecutionStep[]> => {
      const results: AgentExecutionStep[] = [];
      for (const act of actions) {
        try {
          if (act.type === 'create_tasks') {
            const list = (act.payload.tasks as Array<Record<string, unknown>>) || [];
            for (const item of list) {
              await createTask({
                title: String(item.title ?? 'Task'),
                description: String(item.description ?? ''),
                priority: (item.priority as TaskPriority) ?? 'medium',
                category: (item.category as TaskCategory) ?? 'work',
                dueDate: String(item.dueDate ?? getTodayISO()),
                estimatedMinutes: Number(item.estimatedMinutes) || 30,
                createdByAgent: 'task_agent',
              });
            }
            await logAgentActivity('Task Agent', 'Created tasks', act.summary, 'completed');
          } else if (act.type === 'update_task') {
            const taskId = String(act.payload.taskId ?? '');
            await updateTask(taskId, {
              status: act.payload.status as TaskStatus | undefined,
              priority: act.payload.priority as TaskPriority | undefined,
              dueDate: act.payload.dueDate as string | undefined,
            });
            await logAgentActivity('Task Agent', 'Updated task', act.summary, 'completed');
          } else if (act.type === 'create_study_plan') {
            await createStudyPlan({
              subject: String(act.payload.subject ?? 'Study Plan'),
              topic: String(act.payload.topic ?? ''),
              targetDate: String(act.payload.targetDate ?? getOffsetDateISO(14)),
              hoursPerWeek: Number(act.payload.hoursPerWeek) || 6,
              modules: ((act.payload.modules as Array<{ title: string; estimatedMinutes: number }>) || []),
            });
            await logAgentActivity('Study Agent', 'Generated study plan', act.summary, 'completed');
          } else if (act.type === 'create_schedule_blocks') {
            const blocks = (act.payload.blocks as Array<Record<string, unknown>>) || [];
            for (const b of blocks) {
              await createScheduleBlock({
                title: String(b.title ?? 'Focus Block'),
                date: String(b.date ?? act.payload.date ?? getTodayISO()),
                startTime: String(b.startTime ?? '09:00'),
                endTime: String(b.endTime ?? '10:00'),
                category: (b.category as ScheduleCategory) ?? 'deep_work',
                priority: (b.priority as TaskPriority) ?? 'medium',
                linkedTaskId: String(b.linkedTaskId ?? ''),
                createdByAgent: 'schedule_agent',
              });
            }
            await logAgentActivity('Schedule Agent', 'Built daily timeline', act.summary, 'completed');
          } else if (act.type === 'create_goal') {
            await createGoal({
              title: String(act.payload.title ?? 'Goal'),
              category: (act.payload.category as GoalItem['category']) ?? 'personal',
              targetValue: Number(act.payload.targetValue) || 10,
              unit: String(act.payload.unit ?? 'units'),
              deadline: String(act.payload.deadline ?? getOffsetDateISO(30)),
            });
            await logAgentActivity('Goal & Habit Agent', 'Created goal', act.summary, 'completed');
          } else if (act.type === 'create_habit') {
            await createHabit({
              title: String(act.payload.title ?? 'Habit'),
              frequency: (act.payload.frequency as HabitItem['frequency']) ?? 'daily',
              category: (act.payload.category as HabitItem['category']) ?? 'productivity',
            });
            await logAgentActivity('Goal & Habit Agent', 'Created habit', act.summary, 'completed');
          } else if (act.type === 'checkin_habit') {
            const habitId = String(act.payload.habitId ?? '');
            const targetDate = String(act.payload.date ?? getTodayISO());
            await toggleHabitToday(habitId, targetDate);
            await logAgentActivity('Goal & Habit Agent', 'Checked in habit', act.summary, 'completed');
          }

          results.push({
            agentName: act.agentName,
            action: 'Saved to workspace',
            summary: act.summary,
            status: 'completed',
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Persistence failed';
          await logAgentActivity(act.agentName, 'Persistence failed', msg, 'failed').catch(() => {});
          results.push({
            agentName: act.agentName,
            action: 'Save failed',
            summary: msg,
            status: 'failed',
          });
          throw new Error(`Failed executing ${act.agentName}: ${msg}`);
        }
      }
      return results;
    },
    [
      createGoal,
      createHabit,
      createScheduleBlock,
      createStudyPlan,
      createTask,
      logAgentActivity,
      toggleHabitToday,
      updateTask,
    ]
  );

  // Send prompt to NIA server endpoint -> safe JSON check -> Demo Mode fallback if needed -> persist real mutations
  const sendNiaPrompt = useCallback(
    async (prompt: string): Promise<{ ok: boolean; error?: string }> => {
      const trimmed = prompt.trim();
      if (!trimmed) {
        setNiaStatusBanner({ tone: 'error', text: 'Please enter a message for NIA.' });
        return { ok: false, error: 'Prompt cannot be empty.' };
      }
      if (niaBusy) {
        return { ok: false, error: 'NIA is already processing a request.' };
      }

      setNiaBusy(true);
      setGlobalError(null);
      setNiaStatusBanner({ tone: 'info', text: 'NIA is analyzing your request and routing to specialized agents...' });
      setNiaLiveSteps([
        {
          agentName: 'NIA',
          action: 'Analyzing intent & workspace state',
          summary: 'Evaluating prompt and selecting specialized LIFEOS agents...',
          status: 'delegated',
        },
      ]);

      try {
        await persistChatMessage('user', trimmed, []);

        let niaPayload: NiaChatResponse | null = null;
        let usedDemoFallback = health.checked && !health.geminiConfigured;
        let fallbackReason = usedDemoFallback
          ? 'Gemini API key is not configured on the server.'
          : '';

        if (!usedDemoFallback) {
          const apiRes = await safeFetchJson<
            NiaChatResponse & { fallbackSuggested?: boolean }
          >('/api/nia/chat', {
            method: 'POST',
            body: JSON.stringify({
              message: trimmed,
              history: chatMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
              context: {
                todayDate: getTodayISO(),
                userName: preferences.displayName,
                tasks: tasks.map((t) => ({
                  id: t.id,
                  title: t.title,
                  priority: t.priority,
                  status: t.status,
                  category: t.category,
                  dueDate: t.dueDate,
                  estimatedMinutes: t.estimatedMinutes,
                })),
                studyPlans: studyPlans.map((p) => ({
                  id: p.id,
                  subject: p.subject,
                  topic: p.topic,
                  targetDate: p.targetDate,
                  hoursPerWeek: p.hoursPerWeek,
                  progressPercent: p.progressPercent,
                  modules: p.modules,
                })),
                scheduleBlocks: scheduleBlocks.map((b) => ({
                  id: b.id,
                  title: b.title,
                  date: b.date,
                  startTime: b.startTime,
                  endTime: b.endTime,
                  category: b.category,
                  completed: b.completed,
                })),
                goals: goals.map((g) => ({
                  id: g.id,
                  title: g.title,
                  category: g.category,
                  currentValue: g.currentValue,
                  targetValue: g.targetValue,
                  unit: g.unit,
                  status: g.status,
                })),
                habits: habits.map((h) => ({
                  id: h.id,
                  title: h.title,
                  frequency: h.frequency,
                  streak: h.streak,
                  completedDates: h.completedDates,
                })),
              },
            }),
          });

          if (apiRes.ok && apiRes.data) {
            niaPayload = apiRes.data;
            setNiaEngineMode('gemini');
          } else {
            const shouldFallback =
              apiRes.isNonJson ||
              apiRes.status === 503 ||
              apiRes.status === 403 ||
              apiRes.errorCode === 'GEMINI_NOT_CONFIGURED' ||
              apiRes.errorCode === 'GEMINI_TEMPORARILY_UNAVAILABLE' ||
              Boolean(apiRes.data?.fallbackSuggested);

            if (!shouldFallback) {
              const errorMessage =
                apiRes.errorMessage || 'NIA could not process your request.';
              setNiaLiveSteps([
                {
                  agentName: 'NIA',
                  action: 'Request failed',
                  summary: errorMessage,
                  status: 'failed',
                },
              ]);
              setNiaStatusBanner({ tone: 'error', text: errorMessage });
              await persistChatMessage('assistant', `Error: ${errorMessage}`, ['NIA']);
              await logAgentActivity('NIA', 'Assistant error', errorMessage, 'failed');
              setGlobalError(errorMessage);
              return { ok: false, error: errorMessage };
            }

            usedDemoFallback = true;
            fallbackReason =
              apiRes.errorMessage || 'Gemini endpoint returned an unavailable or non-JSON response.';
          }
        }

        if (usedDemoFallback || !niaPayload) {
          setNiaEngineMode('demo');
          const today = getTodayISO();
          const tPts =
            tasks.length > 0
              ? Math.round((tasks.filter((t) => t.status === 'completed').length / tasks.length) * 40)
              : 0;
          const hPts =
            habits.length > 0
              ? Math.round(
                  (habits.filter((h) => h.completedDates.includes(today)).length / habits.length) * 30
                )
              : 0;
          const tBlocks = scheduleBlocks.filter((b) => b.date === today);
          const sPts =
            tBlocks.length > 0
              ? Math.round((tBlocks.filter((b) => b.completed).length / tBlocks.length) * 30)
              : 0;
          niaPayload = runNiaDemoEngine(trimmed, {
            preferences,
            tasks,
            studyPlans,
            scheduleBlocks,
            goals,
            habits,
            productivityScore: Math.min(100, tPts + hPts + sPts),
            scoreBreakdown: { tasksPoints: tPts, habitsPoints: hPts, schedulePoints: sPts },
          });
        }

        const steps = Array.isArray(niaPayload.agentSteps) ? niaPayload.agentSteps : [];
        const actions = Array.isArray(niaPayload.actions) ? niaPayload.actions : [];
        const delegatedAgents = Array.isArray(niaPayload.delegatedAgents)
          ? niaPayload.delegatedAgents
          : (['NIA'] as AgentName[]);

        if (actions.length > 0) {
          setNiaLiveSteps(
            steps.map((s) => ({
              ...s,
              status: 'delegated',
            }))
          );
          const savedSteps = await applyAgentMutations(actions);
          // Merge query/non-mutation steps with verified saved mutation steps
          const nonMutationSteps = steps.filter(
            (s) => !savedSteps.some((sv) => sv.agentName === s.agentName && sv.summary === s.summary)
          );
          setNiaLiveSteps([...nonMutationSteps, ...savedSteps]);
        } else if (steps.length > 0) {
          setNiaLiveSteps(steps);
          await logAgentActivity(
            delegatedAgents.find((a) => a !== 'NIA') ?? 'NIA',
            steps[0].action,
            steps.map((s) => s.summary).join(' · '),
            'completed'
          );
        }

        const finalReply = niaPayload.reply || 'Completed.';
        await persistChatMessage(
          'assistant',
          finalReply,
          usedDemoFallback ? [...delegatedAgents, 'Demo Mode'] : delegatedAgents
        );

        setNiaStatusBanner({
          tone: 'success',
          text: usedDemoFallback
            ? `Completed in Demo Mode (${fallbackReason ? `${fallbackReason} ` : ''}Executed locally via ${delegatedAgents.join(', ')}).`
            : `Executed via Gemini (${delegatedAgents.join(', ')}).`,
        });
        return { ok: true };
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Unexpected error communicating with NIA.';
        setNiaLiveSteps([
          {
            agentName: 'NIA',
            action: 'Execution failed',
            summary: errorMessage,
            status: 'failed',
          },
        ]);
        setNiaStatusBanner({ tone: 'error', text: errorMessage });
        await persistChatMessage('assistant', `Action did not complete: ${errorMessage}`, ['NIA']).catch(() => {});
        setGlobalError(errorMessage);
        return { ok: false, error: errorMessage };
      } finally {
        setNiaBusy(false);
      }
    },
    [
      applyAgentMutations,
      chatMessages,
      goals,
      habits,
      health.checked,
      health.geminiConfigured,
      logAgentActivity,
      niaBusy,
      persistChatMessage,
      preferences,
      scheduleBlocks,
      studyPlans,
      tasks,
    ]
  );

  // Compute deterministic Productivity Score & 7-day analytics from real data
  const { productivityScore, scoreBreakdown, weeklyAnalytics } = useMemo(() => {
    const today = getTodayISO();
    const totalTasksCount = tasks.length;
    const completedTasksCount = tasks.filter((t) => t.status === 'completed').length;
    const tasksPoints =
      totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 40) : 0;

    const totalHabitsCount = habits.length;
    const habitsDoneToday = habits.filter((h) => h.completedDates.includes(today)).length;
    const habitsPoints =
      totalHabitsCount > 0 ? Math.round((habitsDoneToday / totalHabitsCount) * 30) : 0;

    const todayBlocks = scheduleBlocks.filter((b) => b.date === today);
    const todayCompletedBlocks = todayBlocks.filter((b) => b.completed).length;
    const schedulePoints =
      todayBlocks.length > 0 ? Math.round((todayCompletedBlocks / todayBlocks.length) * 30) : 0;

    const score = Math.min(100, tasksPoints + habitsPoints + schedulePoints);

    // Build 7-day rolling series ending today
    const series = [];
    for (let offset = -6; offset <= 0; offset++) {
      const iso = getOffsetDateISO(offset);
      const dt = new Date(`${iso}T12:00:00`);
      const dayLabel = dt.toLocaleDateString('en-US', { weekday: 'short' });

      const dayTasksCompleted = tasks.filter(
        (t) => t.status === 'completed' && t.dueDate === iso
      ).length;
      const dayHabitsCompleted = habits.filter((h) => h.completedDates.includes(iso)).length;
      const dayBlocks = scheduleBlocks.filter((b) => b.date === iso);
      const dayFocusMinutes = dayBlocks
        .filter((b) => b.completed)
        .reduce((acc, b) => {
          const [sh, sm] = b.startTime.split(':').map(Number);
          const [eh, em] = b.endTime.split(':').map(Number);
          const diff = eh * 60 + em - (sh * 60 + sm);
          return acc + (diff > 0 ? diff : 30);
        }, 0);

      const index = Math.min(
        100,
        dayTasksCompleted * 20 + dayHabitsCompleted * 15 + Math.round(dayFocusMinutes / 4)
      );

      series.push({
        day: dayLabel,
        date: iso,
        tasksCompleted: dayTasksCompleted,
        habitsCompleted: dayHabitsCompleted,
        focusMinutes: dayFocusMinutes,
        productivityIndex: index,
      });
    }

    return {
      productivityScore: score,
      scoreBreakdown: { tasksPoints, habitsPoints, schedulePoints },
      weeklyAnalytics: series,
    };
  }, [habits, scheduleBlocks, tasks]);

  const value: LifeOsContextValue = {
    authReady,
    user,
    mode,
    loadingData,
    activeNav,
    setActiveNav,
    health,
    globalError,
    clearGlobalError: () => setGlobalError(null),
    signInWithGoogle,
    signOutUser,
    switchToDemoMode,
    resetDemoWorkspace,
    preferences,
    tasks,
    studyPlans,
    scheduleBlocks,
    goals,
    habits,
    agentLogs,
    chatMessages,
    productivityScore,
    scoreBreakdown,
    weeklyAnalytics,
    createTask,
    updateTask,
    deleteTask,
    createStudyPlan,
    toggleStudyModule,
    deleteStudyPlan,
    createScheduleBlock,
    toggleScheduleBlock,
    deleteScheduleBlock,
    createGoal,
    incrementGoalProgress,
    deleteGoal,
    createHabit,
    toggleHabitToday,
    deleteHabit,
    updatePreferences,
    niaBusy,
    niaEngineMode,
    niaStatusBanner,
    niaLiveSteps,
    sendNiaPrompt,
    clearChatHistory,
  };

  return <LifeOsContext.Provider value={value}>{children}</LifeOsContext.Provider>;
}

export function useLifeOs(): LifeOsContextValue {
  const ctx = useContext(LifeOsContext);
  if (!ctx) {
    throw new Error('useLifeOs must be used within LifeOsProvider');
  }
  return ctx;
}
