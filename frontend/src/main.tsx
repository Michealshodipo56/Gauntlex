import { Component, StrictMode } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { CurriculumProgressProvider } from "./lib/useCurriculumProgress";
import App from "./App.tsx";
import { LearningPathsProvider } from "./lib/useLearningPaths";
import { NEON_AUTH_URL } from "./lib/auth.tsx";
import { warmBackendOnVisit } from "./lib/backendWarmup";
import "./index.css";

function StartupFailure() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#080b12] px-6 text-center text-white">
      <section className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#101522] p-8 shadow-2xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#6A30FF]/15 text-2xl">!</div>
        <h1 className="mt-5 text-2xl font-black">Authentication could not start</h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          Gauntlex is missing its Neon Auth URL. Enable Auth for the production database branch, add
          VITE_NEON_AUTH_URL to the frontend environment, and redeploy.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 rounded-xl bg-[#BDFB47] px-6 py-3 text-sm font-extrabold text-[#080b12] transition hover:-translate-y-0.5"
        >
          Try again
        </button>
      </section>
    </main>
  );
}

// Root-level error boundary so authentication or routing errors never produce a blank screen.
class RootErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh", background: "#080b12", color: "#fff", fontFamily: "sans-serif", padding: "2rem", textAlign: "center" }}>
          <div style={{ fontSize: 48, marginBottom: "1rem" }}>⚠️</div>
          <h1 style={{ fontSize: "1.5rem", fontWeight: 900, marginBottom: "0.5rem" }}>Something went wrong</h1>
          <p style={{ color: "#9ca3af", fontSize: "0.875rem", marginBottom: "1.5rem", maxWidth: 420 }}>
            {this.state.error.message || "An unexpected error occurred. Please try refreshing the page."}
          </p>
          <button
            onClick={() => window.location.reload()}
            style={{ background: "#BDFB47", color: "#080b12", fontWeight: 800, padding: "0.75rem 2rem", borderRadius: 12, border: "none", cursor: "pointer", fontSize: "0.875rem" }}
          >
            Refresh page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Start warming before the React tree mounts, without awaiting the request.
warmBackendOnVisit();

const root = createRoot(document.getElementById("root")!);

root.render(
  <StrictMode>
    <RootErrorBoundary>
      {NEON_AUTH_URL ? <MotionConfig reducedMotion="user"><BrowserRouter><LearningPathsProvider><CurriculumProgressProvider><App /></CurriculumProgressProvider></LearningPathsProvider></BrowserRouter></MotionConfig> : <StartupFailure />}
    </RootErrorBoundary>
  </StrictMode>,
);
