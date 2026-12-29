import { lazy, Suspense, type ReactNode } from 'react';
import { useClean } from '@/lib/clean';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { AppShell } from './components/layout/AppShell';
import { Watchers } from './components/layout/Watchers';
import { FeedbackProvider } from './components/ui/Feedback';
import Dashboard from './pages/Dashboard';
import WorkoutPage from './pages/WorkoutPage';
import PlansPage from './pages/PlansPage';
import PlanEditor from './pages/PlanEditor';
import ExercisesPage from './pages/ExercisesPage';
import HistoryPage from './pages/HistoryPage';
import WorkoutDetail from './pages/WorkoutDetail';
import SettingsPage from './pages/SettingsPage';
import NotFound from './pages/NotFound';
import { OnboardingGate } from './onboarding/OnboardingGate';
import { FEATURES } from './config/features';

// hosted as a single page in a sub-folder (artifact preview): routes live in the #hash
const Router = import.meta.env.MODE === 'artifact' ? HashRouter : BrowserRouter;

// chart-heavy pages are split into their own chunk (precached for offline use)
const StatsPage = lazy(() => import('./pages/StatsPage'));
const ExerciseDetail = lazy(() => import('./pages/ExerciseDetail'));
const RecordsPage = lazy(() => import('./pages/RecordsPage'));
const ActivityPage = lazy(() => import('./pages/health/ActivityPage'));
const BodyPage = lazy(() => import('./pages/health/BodyPage'));
const SourcesPage = lazy(() => import('./pages/health/SourcesPage'));
const SocialPage = lazy(() => import('./pages/social/SocialPage'));
const PetPage = lazy(() => import('./pages/PetPage'));
const RecapPage = lazy(() => import('./recap/RecapPage'));
const SharePage = lazy(() => import('./share/SharePage'));
const ProfilePage = lazy(() => import('./profile/ProfilePage'));
const PublicProfilePage = lazy(() => import('./profile/PublicProfilePage'));
const CoachPage = lazy(() => import('./pages/CoachPage'));
const ProgramPage = lazy(() => import('./pages/ProgramPage'));
const SleepPage = lazy(() => import('./pages/SleepPage'));
const HabitsPage = lazy(() => import('./habits/HabitsPage'));
const MedsPage = lazy(() => import('./meds/MedsPage'));
const DayPage = lazy(() => import('./day/DayPage'));
const CalendarPage = lazy(() => import('./day/CalendarPage'));
const TrackPage = lazy(() => import('./pages/TrackPage'));
const ProgressPage = lazy(() => import('./pages/ProgressPage'));
const DuelPage = lazy(() => import('./pages/social/DuelPage'));
const ChallengePage = lazy(() => import('./pages/social/ChallengePage'));
const AccountPage = lazy(() => import('./pages/social/AccountPage'));
const NutritionPage = lazy(() => import('./pages/nutrition/NutritionPage'));
const FoodsPage = lazy(() => import('./pages/nutrition/FoodsPage'));
const NutritionProfilePage = lazy(() => import('./pages/nutrition/NutritionProfilePage'));
const NutritionStatsPage = lazy(() => import('./pages/nutrition/NutritionStatsPage'));

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <FeedbackProvider>
        <ScrollTop />
        <Watchers />
        <OnboardingGate>
          <Suspense fallback={<div className="page" />}>
            <Routes>
              {/* full-screen story, outside the shell (no bottom bar, no page slide) */}
              <Route path="recap" element={<RecapPage />} />
              <Route path="share" element={<SharePage />} />
              {/* someone's profile by link – also for visitors who never went through the onboarding */}
              <Route path="u/:username" element={<PublicProfilePage />} />
              <Route element={<AppShell />}>
                <Route index element={<Dashboard />} />
                <Route path="workout" element={<WorkoutPage />} />
                <Route path="plans" element={<PlansPage />} />
                <Route path="plans/new" element={<PlanEditor />} />
                <Route path="plans/:id" element={<PlanEditor />} />
                <Route path="exercises" element={<ExercisesPage />} />
                <Route path="exercises/:id" element={<ExerciseDetail />} />
                <Route path="history" element={<HistoryPage />} />
                <Route path="history/:id" element={<WorkoutDetail />} />
                <Route path="stats" element={<StatsPage />} />
                <Route path="records" element={<RecordsPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="health" element={<Navigate to="/activity" replace />} />
                <Route path="health/sources" element={<SourcesPage />} />
                <Route path="activity" element={<ActivityPage />} />
                {FEATURES.social ? (
                  <>
                    <Route path="social" element={<SocialPage />} />
                    <Route path="social/duel/:id" element={<DuelPage />} />
                    <Route path="social/challenge/:id" element={<ChallengePage />} />
                    <Route path="social/account" element={<AccountPage />} />
                  </>
                ) : (
                  <Route path="social/*" element={<Navigate to="/pet" replace />} />
                )}
                <Route path="pet" element={<CleanGate><PetPage /></CleanGate>} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="coach" element={<CoachPage />} />
                <Route path="program" element={<ProgramPage />} />
                <Route path="sleep" element={<SleepPage />} />
                <Route path="habits" element={<HabitsPage />} />
                <Route path="meds" element={<MedsPage />} />
                <Route path="day/:date" element={<DayPage />} />
                <Route path="calendar" element={<CalendarPage />} />
                <Route path="track" element={<TrackPage />} />
                <Route path="progress" element={<ProgressPage />} />
                <Route path="body" element={<BodyPage />} />
                <Route path="nutrition" element={<NutritionPage />} />
                <Route path="nutrition/foods" element={<FoodsPage />} />
                <Route path="nutrition/profile" element={<NutritionProfilePage />} />
                <Route path="nutrition/stats" element={<NutritionStatsPage />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </OnboardingGate>
      </FeedbackProvider>
    </Router>
  );
}

/** Kettli does not exist in clean mode – old links lead to the start page. */
function CleanGate({ children }: { children: ReactNode }) {
  const clean = useClean();
  return clean ? <Navigate to="/" replace /> : <>{children}</>;
}
