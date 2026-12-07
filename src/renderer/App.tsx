import React from 'react';
import { LifeOSProvider, useLifeOS } from './hooks/useLifeOSStore';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { DashboardPage } from './pages/DashboardPage';
import { LiveVoicePage } from './pages/LiveVoicePage';
import { NotesPage } from './pages/NotesPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PlannerPage } from './pages/PlannerPage';
import { ProfileSettingsPage } from './pages/ProfileSettingsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { StudentCenterPage } from './pages/StudentCenterPage';

const LifeOSRouter: React.FC = () => {
  const { loading, route } = useLifeOS();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-primary shadow-[0_0_16px_rgba(115,46,228,0.9)] animate-pulse" />
          <span className="font-headline text-headline-sm text-on-surface">
            Loading LifeOS...
          </span>
        </div>
      </div>
    );
  }

  switch (route) {
    case 'onboarding':
      return <OnboardingPage />;
    case 'dashboard':
      return <DashboardPage />;
    case 'planner':
      return <PlannerPage />;
    case 'projects':
      return <ProjectsPage />;
    case 'ai-assistant':
      return <AiAssistantPage />;
    case 'live-voice':
      return <LiveVoicePage />;
    case 'student-center':
      return <StudentCenterPage />;
    case 'notes':
      return <NotesPage />;
    case 'profile':
      return <ProfileSettingsPage />;
  }
};

export const App: React.FC = () => {
  return (
    <LifeOSProvider>
      <LifeOSRouter />
    </LifeOSProvider>
  );
};

export default App;
