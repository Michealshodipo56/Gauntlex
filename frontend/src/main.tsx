import { ClerkProvider } from "@clerk/clerk-react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

const root = createRoot(document.getElementById("root")!);

if (!CLERK_PUBLISHABLE_KEY) {
  root.render(
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
        fontFamily: "system-ui, sans-serif",
        background: "#fff",
        color: "#11121B",
      }}
    >
      <div style={{ maxWidth: 440 }}>
        <h1 style={{ fontSize: "1.25rem", marginBottom: "0.75rem" }}>Missing Clerk key</h1>
        <p style={{ lineHeight: 1.5, color: "#4b5563", marginBottom: "1rem" }}>
          Add your publishable key to <code>frontend/.env.local</code>, then restart the
          Vite server.
        </p>
        <pre
          style={{
            background: "#f3f4f6",
            padding: "0.75rem 1rem",
            borderRadius: 8,
            fontSize: "0.85rem",
            overflow: "auto",
          }}
        >
          {`VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_API_BASE_URL=http://localhost:8080`}
        </pre>
      </div>
    </main>,
  );
} else {
  root.render(
    <StrictMode>
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} afterSignOutUrl="/">
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ClerkProvider>
    </StrictMode>,
  );
}
