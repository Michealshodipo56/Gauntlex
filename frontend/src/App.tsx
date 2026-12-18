import { lazy, Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PageLoader, RouteTransition } from "./components/platform/PageLoader";
import { useAuth } from "./lib/auth";
import { playgroundOwner } from "./lib/playgroundWorkspace";
import { preloadDashboard } from "./lib/loadDashboard";

const Landing = lazy(() =>
  import("./pages/Landing").then((module) => ({ default: module.Landing })),
);
const AboutPage = lazy(() =>
  import("./pages/AboutPage").then((module) => ({ default: module.AboutPage })),
);
const PlaygroundPage = lazy(() =>
  import("./pages/PlaygroundPage").then((module) => ({
    default: module.PlaygroundPage,
  })),
);
const SignInPage = lazy(() =>
  import("./pages/SignIn").then((module) => ({ default: module.SignInPage })),
);
const SignUpPage = lazy(() =>
  import("./pages/SignUp").then((module) => ({ default: module.SignUpPage })),
);
const LearningPathsPage = lazy(() =>
  import("./pages/LearningPaths").then((module) => ({
    default: module.LearningPathsPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import("./pages/ResetPassword").then((module) => ({
    default: module.ResetPasswordPage,
  })),
);
const Dashboard = lazy(() =>
  preloadDashboard().then((module) => ({ default: module.Dashboard })),
);
const CurriculumBrowser = lazy(() =>
  import("./pages/CurriculumBrowser").then((module) => ({
    default: module.CurriculumBrowser,
  })),
);
const ProgressDashboard = lazy(() =>
  import("./pages/ProgressDashboard").then((module) => ({
    default: module.ProgressDashboard,
  })),
);
const TaskWorkspace = lazy(() =>
  import("./pages/TaskWorkspace").then((module) => ({
    default: module.TaskWorkspace,
  })),
);
const FocusedCourseTask = lazy(() =>
  import("./pages/TypeScriptTask").then((module) => ({
    default: module.TypeScriptTask,
  })),
);
const NotificationsPage = lazy(() =>
  import("./pages/NotificationsPage").then((module) => ({
    default: module.NotificationsPage,
  })),
);
const NotebookPage = lazy(() =>
  import("./pages/NotebookPage").then((module) => ({
    default: module.NotebookPage,
  })),
);
const CommunityPage = lazy(() =>
  import("./pages/CommunityPage").then((module) => ({
    default: module.CommunityPage,
  })),
);
const SettingsPage = lazy(() =>
  import("./pages/SettingsPage").then((module) => ({
    default: module.SettingsPage,
  })),
);
const platformPages = () => import("./pages/PlatformPages");
const GuidePage = lazy(() =>
  platformPages().then((module) => ({ default: module.GuidePage })),
);
const AuditorPage = lazy(() =>
  platformPages().then((module) => ({ default: module.AuditorPage })),
);

function protectedPage(page: ReactNode) {
  return <ProtectedRoute>{page}</ProtectedRoute>;
}

function NotFoundPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#080b12] px-6 text-center text-white">
      <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#101522] p-8 shadow-2xl">
        <p className="text-xs font-black uppercase tracking-[.2em] text-[#BDFB47]">
          Page not found
        </p>
        <h1 className="mt-3 text-3xl font-black">
          This task is no longer available.
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Return to your dashboard to open the current task in your learning
          path.
        </p>
        <Link
          to="/dashboard"
          className="mt-6 inline-flex rounded-xl bg-[#BDFB47] px-6 py-3 text-sm font-extrabold text-[#080b12]"
        >
          Back to dashboard
        </Link>
      </section>
    </main>
  );
}

function PersistentPlayground() {
  const location = useLocation();
  const { isLoaded, userId } = useAuth();
  const visible = /^\/playground\/?$/i.test(location.pathname);
  const share = new URLSearchParams(location.search).get("share");
  const candidate = new URLSearchParams(location.hash.slice(1)).get("room");
  const room = candidate?.match(/^[A-Za-z0-9_-]{20,128}$/) ? candidate : null;
  const [last, setLast] = useState<{share:string|null;room:string|null} | null>(null);
  useEffect(() => { if (visible) setLast({share,room}); }, [visible,share,room]);
  const workspace = visible ? {share,room} : last;
  if (!workspace) return null;
  if (!isLoaded) return visible ? <PageLoader message="Loading Playground…" /> : null;
  const owner = playgroundOwner(userId);
  const routeScope = workspace.room ? "room:" + workspace.room : "share:" + (workspace.share || "");
  // Remount editor, ZIP/export state and terminals when the principal changes.
  const key = owner + "/" + routeScope;
  return <div hidden={!visible}>
    <Suspense fallback={visible ? <PageLoader message="Loading Playground…" /> : null}>
      <PlaygroundPage key={key} owner={owner} isVisible={visible} shareId={workspace.room ? null : workspace.share} roomId={workspace.room}/>
    </Suspense>
  </div>;
}

function App() {
  const location = useLocation();
  return (
    <>
      <RouteTransition />
      <PersistentPlayground />
      <Suspense key={/^\/playground\/?$/i.test(location.pathname) ? "playground" : "platform"} fallback={<PageLoader message="Loading Gauntlex…" />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/playground" element={null} />
          <Route path="/sign-in/*" element={<SignInPage />} />
          <Route path="/sign-up/*" element={<SignUpPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/learn" element={protectedPage(<LearningPathsPage />)} />
          <Route path="/dashboard" element={protectedPage(<Dashboard />)} />
          <Route
            path="/curriculum"
            element={protectedPage(<CurriculumBrowser />)}
          />
          <Route
            path="/progress"
            element={protectedPage(<ProgressDashboard />)}
          />
          <Route path="/ai-guide" element={protectedPage(<GuidePage />)} />
          <Route path="/ai-auditor" element={protectedPage(<AuditorPage />)} />
          <Route path="/community" element={protectedPage(<CommunityPage />)} />
          <Route path="/settings" element={protectedPage(<SettingsPage />)} />
          <Route
            path="/notifications"
            element={protectedPage(<NotificationsPage />)}
          />
          <Route path="/notebook" element={protectedPage(<NotebookPage />)} />
          <Route
            path="/tasks/:taskSlug"
            element={protectedPage(<TaskWorkspace />)}
          />
          <Route
            path="/courses/:courseId/tasks/:unitSlug"
            element={protectedPage(<FocusedCourseTask />)}
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default App;
