import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SproutProvider, useSprout } from './context/SproutContext';
import { AuthWelcomeView } from './components/AuthWelcomeView';
import { OnboardingView } from './components/OnboardingView';
import { AppShell } from './components/AppShell';
import { SproutLogo } from './components/SproutLogo';

const SproutRoot: React.FC = () => {
  const { authReady, user, isDemo, userProfile, household, loadingData } = useSprout();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F9FAF7] flex flex-col items-center justify-center gap-3">
        <SproutLogo size={42} />
        <p className="text-sm font-medium text-[#54665B]">Loading Sprout...</p>
      </div>
    );
  }

  if (isDemo && household) {
    return <AppShell />;
  }

  if (!user) {
    return <AuthWelcomeView />;
  }

  if (loadingData && !userProfile) {
    return (
      <div className="min-h-screen bg-[#F9FAF7] flex flex-col items-center justify-center gap-3">
        <SproutLogo size={42} />
        <p className="text-sm font-medium text-[#54665B]">Loading your household kitchen...</p>
      </div>
    );
  }

  if (!userProfile?.activeHouseholdId) {
    return <OnboardingView />;
  }

  return <AppShell />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <SproutProvider>
        <SproutRoot />
      </SproutProvider>
    </ErrorBoundary>
  );
}
