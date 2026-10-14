// Read-only visual QA fixture. Never imported by the application or deployed.
// Run explicitly with `node tests/preview-api.mjs`, then point the local Vite
// VITE_API_BASE_URL at http://127.0.0.1:8091. This is not a live-backend test.
import { createServer } from "node:http";

const progress = {
  completed: [], submitted: [], attempts: { hello: 0, displayp: 0, displays: 0 },
  auditPassed: [], completedAt: {}, codingSeconds: 0, unlocked: ["hello"],
  locked: ["displayp", "displays"], current: "hello", xp: 0, streak: 0,
  total: 3, recentActivity: [], submissions: {}, achievements: [],
  updatedAt: "2026-10-14T00:00:00Z",
};
const routes = {
  "/api/me/progress": progress,
  "/api/me/profile": { displayName: "Codex E2E Learner", username: "qa-learner", bio: "", avatarUrl: "", publicProfile: false, showProgress: true },
  "/api/me/preferences": { theme: "light", learningNotifications: true, assignmentNotifications: true, mentionNotifications: false, productNotifications: false },
  "/api/special-events/active": { event: null },
  "/api/notes": { notes: [] },
  "/api/notifications": { notifications: [
    { id: "qa-progress", category: "progress", title: "Visual QA: learning update", message: "Synthetic notification for local layout and failure testing only.", href: "/progress", createdAt: "2026-10-14T10:00:00Z" },
    { id: "qa-assignment", category: "assignment", title: "Visual QA: assignment update", message: "Not a production assignment or completion event.", createdAt: "2026-10-14T09:00:00Z" },
  ], unread: 2 },
  "/api/subjects/hello/access": { allowed: true },
};
createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("X-Gauntlex-Fixture", "read-only-visual-qa");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  if (req.method !== "GET") { res.writeHead(503); res.end("Read-only QA fixture: mutations are unavailable."); return; }
  const path = new URL(req.url, "http://localhost").pathname;
  const data = routes[path];
  res.writeHead(data ? 200 : 503, { "Content-Type": data ? "application/json" : "text/plain" });
  res.end(data ? JSON.stringify(data) : "No visual fixture for this endpoint.");
}).listen(8091, "127.0.0.1", () => console.log("READ-ONLY VISUAL QA fixture on http://127.0.0.1:8091 (not production)"));
