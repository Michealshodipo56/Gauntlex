import { lazy, Suspense } from "react";
import type { ReactNode } from "react";
import { AuthenticateWithRedirectCallback } from "@clerk/clerk-react";
import { Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PageLoader, RouteTransition } from "./components/platform/PageLoader";

const Landing = lazy(() => import("./pages/Landing").then(module => ({ default: module.Landing })));
const AboutPage = lazy(() => import("./pages/AboutPage").then(module => ({ default: module.AboutPage })));
const PlaygroundPage = lazy(() => import("./pages/PlaygroundPage").then(module => ({ default: module.PlaygroundPage })));
const SignInPage = lazy(() => import("./pages/SignIn").then(module => ({ default: module.SignInPage })));
const SignUpPage = lazy(() => import("./pages/SignUp").then(module => ({ default: module.SignUpPage })));
const Dashboard = lazy(() => import("./pages/Dashboard").then(module => ({ default: module.Dashboard })));
const CurriculumBrowser = lazy(() => import("./pages/CurriculumBrowser").then(module => ({ default: module.CurriculumBrowser })));
const ProgressDashboard = lazy(() => import("./pages/ProgressDashboard").then(module => ({ default: module.ProgressDashboard })));
const TaskWorkspace = lazy(() => import("./pages/TaskWorkspace").then(module => ({ default: module.TaskWorkspace })));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage").then(module => ({ default: module.NotificationsPage })));
const NotebookPage = lazy(() => import("./pages/NotebookPage").then(module => ({ default: module.NotebookPage })));
const CommunityPage = lazy(() => import("./pages/CommunityPage").then(module => ({ default: module.CommunityPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then(module => ({ default: module.SettingsPage })));
const platformPages = () => import("./pages/PlatformPages");
const GuidePage = lazy(() => platformPages().then(module => ({ default: module.GuidePage })));
const AuditorPage = lazy(() => platformPages().then(module => ({ default: module.AuditorPage })));

function protectedPage(page: ReactNode) {
  return <ProtectedRoute>{page}</ProtectedRoute>;
}

function App() {
  return (
    <>
      <RouteTransition />
      <Suspense fallback={<PageLoader message="Loading Gauntlex…" />}><Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/playground" element={<PlaygroundPage />} />
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />
        <Route path="/sso-callback" element={<><AuthenticateWithRedirectCallback /><PageLoader message="Signing you into Gauntlex…" /></>} />
        <Route path="/dashboard" element={protectedPage(<Dashboard />)} />
        <Route path="/curriculum" element={protectedPage(<CurriculumBrowser />)} />
        <Route path="/progress" element={protectedPage(<ProgressDashboard />)} />
        <Route path="/ai-guide" element={protectedPage(<GuidePage />)} />
        <Route path="/ai-auditor" element={protectedPage(<AuditorPage />)} />
        <Route path="/community" element={protectedPage(<CommunityPage />)} />
        <Route path="/settings" element={protectedPage(<SettingsPage />)} />
        <Route path="/notifications" element={protectedPage(<NotificationsPage />)} />
        <Route path="/notebook" element={protectedPage(<NotebookPage />)} />
        <Route path="/tasks/:taskSlug" element={protectedPage(<TaskWorkspace />)} />
      </Routes></Suspense>
    </>
  );
}

export default App;
