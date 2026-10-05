import { ClerkLoaded, ClerkLoading, ClerkProvider } from "@clerk/clerk-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import { PageLoader } from "./components/platform/PageLoader.tsx";
import "./index.css";

const CLERK_PUBLISHABLE_KEY =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  "pk_test_bW9jay1jbGVyay1rZXktZm9yLWRldmVsb3BtZW50LWdhdW50bGV4JD";

const root = createRoot(document.getElementById("root")!);

root.render(
  <StrictMode>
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
  </StrictMode>,
);
