import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { LifeOsProvider, useLifeOs } from './context/LifeOsContext';
import { DashboardView } from './views/DashboardView';
import { NiaAssistantView } from './views/NiaAssistantView';
import { TasksView } from './views/TasksView';
import { StudyPlannerView } from './views/StudyPlannerView';
import { ScheduleView } from './views/ScheduleView';
import { GoalsHabitsView } from './views/GoalsHabitsView';
import { AnalyticsView } from './views/AnalyticsView';
import { SettingsView } from './views/SettingsView';

function LifeOsViewport() {
  const { activeNav } = useLifeOs();

  switch (activeNav) {
    case 'dashboard':
      return <DashboardView />;
    case 'assistant':
      return <NiaAssistantView />;
    case 'tasks':
      return <TasksView />;
    case 'study':
      return <StudyPlannerView />;
    case 'schedule':
      return <ScheduleView />;
    case 'goals':
      return <GoalsHabitsView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'settings':
      return <SettingsView />;
    default:
      return <DashboardView />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <LifeOsProvider>
        <AppShell>
          <LifeOsViewport />
        </AppShell>
      </LifeOsProvider>
    </ErrorBoundary>
  );
}
