import { ClerkLoaded, ClerkLoading, ClerkProvider } from "@clerk/clerk-react";
import { Component, StrictMode } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import { PageLoader } from "./components/platform/PageLoader.tsx";
import "./index.css";

const CLERK_PUBLISHABLE_KEY =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  "pk_live_Y2xlcmsuZ2F1bnRsZXgudmVyY2VsLmFwcCQ";

// Root-level error boundary so Clerk or routing errors never produce a blank screen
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

const root = createRoot(document.getElementById("root")!);

root.render(
  <StrictMode>
    <RootErrorBoundary>
      <ClerkProvider
        publishableKey={CLERK_PUBLISHABLE_KEY}
        signInUrl="/sign-in"
        signUpUrl="/sign-up"
        afterSignOutUrl="/"
      >
        <ClerkLoading>
          <PageLoader message="Preparing your Gauntlex workspace…" />
        </ClerkLoading>
        <ClerkLoaded>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </ClerkLoaded>
      </ClerkProvider>
    </RootErrorBoundary>
  </StrictMode>,
);
