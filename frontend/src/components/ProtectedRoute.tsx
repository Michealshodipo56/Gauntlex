import { useAuth } from "../lib/auth";
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { RouteLoader } from "./platform/PageLoader";
import { useLearningPaths } from "../lib/useLearningPaths";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { isLoaded, isSignedIn } = useAuth();
  const learning = useLearningPaths();

  if (!isLoaded) return <RouteLoader message="Loading…" />;
  if (!isSignedIn) {
    return <Navigate to={`/sign-in?redirect_url=${encodeURIComponent(location.pathname)}`} replace />;
  }
  if (learning.isLoading) return <RouteLoader message="Loading your learning paths…" />;
  if (learning.error) return <main className="grid min-h-screen place-items-center bg-slate-50 p-6"><section className="max-w-md text-center"><h1 className="text-2xl font-black">Your learning paths could not be loaded</h1><p role="alert" className="mt-3 text-sm text-slate-600">{learning.error}</p><button onClick={learning.refresh} className="mt-5 rounded-xl bg-violet-bright px-6 py-3 font-bold text-white">Try again</button></section></main>;
  if (!learning.activePath && location.pathname !== "/learn") return <Navigate to="/learn" replace />;
  return children;
}
