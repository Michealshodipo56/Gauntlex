import { Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AuthenticateWithRedirectCallback } from "@clerk/clerk-react";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Dashboard } from "./pages/Dashboard";
import { Landing } from "./pages/Landing";
import { PlaygroundPage } from "./pages/PlaygroundPage";
import { SignInPage } from "./pages/SignIn";
import { SignUpPage } from "./pages/SignUp";
import { AuditorPage, GuidePage } from "./pages/PlatformPages";
import { CurriculumBrowser } from "./pages/CurriculumBrowser";
import { ProgressDashboard } from "./pages/ProgressDashboard";
import { TaskWorkspace } from "./pages/TaskWorkspace";
import { NotificationsPage } from "./pages/NotificationsPage";
import { NotebookPage } from "./pages/NotebookPage";
import { CommunityPage } from "./pages/CommunityPage";
import { SettingsPage } from "./pages/SettingsPage";
import { AboutPage } from "./pages/AboutPage";
import { PageLoader } from "./components/platform/PageLoader";

function App() {
  const location = useLocation();
  const reduceMotion = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
        transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
      >
      <Routes location={location}>
      <Route path="/" element={<Landing />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/playground" element={<PlaygroundPage />} />
      <Route path="/sign-in/*" element={<SignInPage />} />
      <Route path="/sign-up/*" element={<SignUpPage />} />
      <Route path="/sso-callback" element={<><AuthenticateWithRedirectCallback /><PageLoader message="Signing you into Gauntlex…" /></>} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route path="/curriculum" element={<ProtectedRoute><CurriculumBrowser /></ProtectedRoute>} />
      <Route path="/progress" element={<ProtectedRoute><ProgressDashboard /></ProtectedRoute>} />
      <Route path="/ai-guide" element={<ProtectedRoute><GuidePage /></ProtectedRoute>} />
      <Route path="/ai-auditor" element={<ProtectedRoute><AuditorPage /></ProtectedRoute>} />
      <Route path="/community" element={<ProtectedRoute><CommunityPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
      <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
      <Route path="/notebook" element={<ProtectedRoute><NotebookPage /></ProtectedRoute>} />
      <Route path="/tasks/:taskSlug" element={<ProtectedRoute><TaskWorkspace /></ProtectedRoute>} />
      </Routes>
      </motion.div>
    </AnimatePresence>
  );
}

export default App;
