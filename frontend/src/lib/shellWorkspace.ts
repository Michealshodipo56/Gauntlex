// Pure helpers for the Shell task workspace. The browser holds the learner's
// files and sends them to the isolated worker; it never runs commands and it
// never decides whether a task passed.

export type WorkspaceEntryType = "file" | "dir" | "symlink";

export interface WorkspaceEntry {
  path: string;
  type: WorkspaceEntryType;
  /** Octal permission bits such as "644" or "755". */
  mode: string;
  content?: string;
  encoding?: "base64";
  size?: number;
  omitted?: boolean;
  /** Symlink target (display only). */
  target?: string;
}

export interface WorkspaceState {
  entries: WorkspaceEntry[];
  /** Working directory relative to the workspace root, "" for the root. */
  cwd: string;
}

// These mirror the server limits; the server enforces them again.
export const MAX_ENTRIES = 100;
export const MAX_FILE_BYTES = 100_000;
export const MAX_TOTAL_BYTES = 400_000;
export const MAX_COMMAND_BYTES = 4000;

const encoder = new TextEncoder();
const byteLength = (value: string) => encoder.encode(value).length;

export interface StarterContent {
  files: Array<{ path: string; mode: string; content: string }>;
  dirs: string[];
}

// Segment-wise so a folder is followed by its children, not by "folder.txt".
export function sortEntries(entries: WorkspaceEntry[]) {
  return [...entries].sort((a, b) => {
    const left = a.path.split("/");
    const right = b.path.split("/");
    for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
      if (left[index] !== right[index]) return left[index] < right[index] ? -1 : 1;
    }
    return left.length - right.length;
  });
}

function parents(path: string) {
  const parts = path.split("/");
  const result: string[] = [];
  for (let index = 1; index < parts.length; index += 1) result.push(parts.slice(0, index).join("/"));
  return result;
}

function withParents(entries: WorkspaceEntry[]) {
  const known = new Set(entries.map((entry) => entry.path));
  const extra: WorkspaceEntry[] = [];
  for (const entry of entries) {
    for (const parent of parents(entry.path)) {
      if (!known.has(parent)) {
        known.add(parent);
        extra.push({ path: parent, type: "dir", mode: "755" });
      }
    }
  }
  return sortEntries([...entries, ...extra]);
}

export function starterWorkspace(starter: StarterContent): WorkspaceState {
  return {
    entries: withParents([
      ...starter.dirs.map((path) => ({ path, type: "dir" as const, mode: "755" })),
      ...starter.files.map((file) => ({
        path: file.path,
        type: "file" as const,
        mode: file.mode || "644",
        content: file.content,
      })),
    ]),
    cwd: "",
  };
}

export function validateWorkspacePath(path: string): string {
  if (!path) return "Enter a path.";
  if (path.startsWith("/")) return "Use a path inside the workspace (no leading /).";
  if (path.length > 160) return "That path is too long (160 characters at most).";
  if (path.includes("\\")) return "Paths cannot contain backslashes.";
  for (let index = 0; index < path.length; index += 1) {
    const code = path.charCodeAt(index);
    if (code < 32 || code === 127) return "Paths cannot contain control characters or newlines.";
  }
  if (path.split("/").some((part) => part === "" || part === "." || part === ".."))
    return "Paths cannot contain empty, . or .. segments.";
  return "";
}

export function normalizeWorkspacePath(input: string) {
  return input.trim().replace(/^\.\//, "").replace(/\/+$/, "");
}

export function findEntry(state: WorkspaceState, path: string) {
  return state.entries.find((entry) => entry.path === path);
}

export function isBinary(entry: WorkspaceEntry) {
  return entry.type === "file" && entry.encoding === "base64";
}

export function totalBytes(entries: WorkspaceEntry[]) {
  return entries.reduce((sum, entry) => sum + (entry.type === "file" && entry.content ? byteLength(entry.content) : 0), 0);
}

export function createFile(state: WorkspaceState, rawPath: string, content = ""): { state: WorkspaceState; error: string } {
  const path = normalizeWorkspacePath(rawPath);
  const invalid = validateWorkspacePath(path);
  if (invalid) return { state, error: invalid };
  const existing = findEntry(state, path);
  if (existing) return { state, error: `${path} already exists.` };
  if (parents(path).some((parent) => findEntry(state, parent)?.type === "file"))
    return { state, error: "A parent of that path is a file, not a directory." };
  const entries = withParents([...state.entries, { path, type: "file", mode: "644", content }]);
  if (entries.length > MAX_ENTRIES) return { state, error: `A workspace can hold at most ${MAX_ENTRIES} files and folders.` };
  return { state: { ...state, entries }, error: "" };
}

export function createDirectory(state: WorkspaceState, rawPath: string): { state: WorkspaceState; error: string } {
  const path = normalizeWorkspacePath(rawPath);
  const invalid = validateWorkspacePath(path);
  if (invalid) return { state, error: invalid };
  if (findEntry(state, path)) return { state, error: `${path} already exists.` };
  if (parents(path).some((parent) => findEntry(state, parent)?.type === "file"))
    return { state, error: "A parent of that path is a file, not a directory." };
  const entries = withParents([...state.entries, { path, type: "dir", mode: "755" }]);
  if (entries.length > MAX_ENTRIES) return { state, error: `A workspace can hold at most ${MAX_ENTRIES} files and folders.` };
  return { state: { ...state, entries }, error: "" };
}

export function updateFileContent(state: WorkspaceState, path: string, content: string): { state: WorkspaceState; error: string } {
  const entry = findEntry(state, path);
  if (!entry || entry.type !== "file") return { state, error: "That file no longer exists." };
  if (isBinary(entry)) return { state, error: "Binary files cannot be edited here." };
  if (byteLength(content) > MAX_FILE_BYTES)
    return { state, error: `Files are limited to ${MAX_FILE_BYTES / 1000} KB.` };
  const entries = state.entries.map((item) => (item.path === path ? { ...item, content, omitted: undefined } : item));
  if (totalBytes(entries) > MAX_TOTAL_BYTES)
    return { state, error: `The whole workspace is limited to ${MAX_TOTAL_BYTES / 1000} KB.` };
  return { state: { ...state, entries }, error: "" };
}

export function deleteEntry(state: WorkspaceState, path: string): WorkspaceState {
  const prefix = `${path}/`;
  const entries = state.entries.filter((entry) => entry.path !== path && !entry.path.startsWith(prefix));
  const cwd = state.cwd === path || state.cwd.startsWith(prefix) ? "" : state.cwd;
  return { entries, cwd };
}

export function renameEntry(state: WorkspaceState, from: string, rawTo: string): { state: WorkspaceState; error: string } {
  const to = normalizeWorkspacePath(rawTo);
  const invalid = validateWorkspacePath(to);
  if (invalid) return { state, error: invalid };
  if (!findEntry(state, from)) return { state, error: "That entry no longer exists." };
  if (from === to) return { state, error: "" };
  if (to.startsWith(`${from}/`)) return { state, error: "You cannot move a folder into itself." };
  if (findEntry(state, to)) return { state, error: `${to} already exists.` };
  if (parents(to).some((parent) => findEntry(state, parent)?.type === "file"))
    return { state, error: "A parent of that path is a file, not a directory." };
  const prefix = `${from}/`;
  const moved = state.entries.map((entry) =>
    entry.path === from ? { ...entry, path: to } : entry.path.startsWith(prefix) ? { ...entry, path: to + entry.path.slice(from.length) } : entry,
  );
  const cwd = state.cwd === from ? to : state.cwd.startsWith(prefix) ? to + state.cwd.slice(from.length) : state.cwd;
  return { state: { entries: withParents(moved), cwd }, error: "" };
}

export function toggleExecutable(state: WorkspaceState, path: string): WorkspaceState {
  return {
    ...state,
    entries: state.entries.map((entry) => {
      if (entry.path !== path || entry.type !== "file") return entry;
      return { ...entry, mode: isExecutableMode(entry.mode) ? "644" : "755" };
    }),
  };
}

export function isExecutableMode(mode: string) {
  const bits = parseInt(mode || "0", 8);
  return Number.isFinite(bits) && (bits & 0o111) !== 0;
}

/** The request body for a terminal command. Omitted entries are never sent. */
export function toSnapshot(state: WorkspaceState) {
  return {
    cwd: state.cwd,
    entries: state.entries
      .filter((entry) => !entry.omitted)
      .map((entry) => ({
        path: entry.path,
        type: entry.type,
        mode: entry.mode,
        ...(entry.type === "file" ? { content: entry.content ?? "", ...(entry.encoding ? { encoding: entry.encoding } : {}) } : {}),
        ...(entry.type === "symlink" ? { content: entry.target ?? entry.content ?? "" } : {}),
      })),
  };
}

export interface SnapshotFromServer {
  entries?: Array<{
    path: string;
    type: WorkspaceEntryType;
    mode?: string;
    content?: string;
    encoding?: "base64";
    size?: number;
    omitted?: boolean;
  }>;
  cwd?: string;
  truncated?: boolean;
}

/**
 * Replaces the workspace with what the sandbox left behind after a command.
 * Files too large to carry between commands are dropped and reported, never
 * silently recreated empty.
 */
export function applySnapshot(state: WorkspaceState, snapshot: SnapshotFromServer | undefined | null) {
  const notices: string[] = [];
  if (!snapshot || !Array.isArray(snapshot.entries)) return { state, notices };
  const entries: WorkspaceEntry[] = [];
  for (const raw of snapshot.entries) {
    if (validateWorkspacePath(raw.path)) continue;
    if (raw.omitted) {
      notices.push(`${raw.path} is larger than ${MAX_FILE_BYTES / 1000} KB, so it was not kept in the workspace.`);
      continue;
    }
    if (raw.type === "dir") entries.push({ path: raw.path, type: "dir", mode: raw.mode || "755" });
    else if (raw.type === "symlink") entries.push({ path: raw.path, type: "symlink", mode: raw.mode || "777", target: raw.content ?? "" });
    else
      entries.push({
        path: raw.path,
        type: "file",
        mode: raw.mode || "644",
        content: raw.content ?? "",
        ...(raw.encoding ? { encoding: raw.encoding } : {}),
        ...(raw.size !== undefined ? { size: raw.size } : {}),
      });
  }
  if (snapshot.truncated)
    notices.push(`The workspace holds more than ${MAX_ENTRIES} entries, so some were not kept.`);
  const known = new Set(entries.map((entry) => entry.path));
  const cwd = typeof snapshot.cwd === "string" && (snapshot.cwd === "" || known.has(snapshot.cwd)) ? snapshot.cwd : "";
  return { state: { entries: withParents(entries), cwd }, notices };
}

/** Deliverable files and modes for a check or formal submission. */
export function deliverablePayload(state: WorkspaceState, deliverables: readonly string[]) {
  const files: Record<string, string> = {};
  const modes: Record<string, string> = {};
  const missing: string[] = [];
  for (const name of deliverables) {
    const entry = findEntry(state, name);
    if (!entry || entry.type !== "file" || isBinary(entry)) {
      missing.push(name);
      continue;
    }
    files[name] = entry.content ?? "";
    modes[name] = entry.mode;
  }
  return { files, modes, missing };
}

export function promptPath(cwd: string) {
  return cwd ? `~/${cwd}` : "~";
}

export type TerminalLineKind = "command" | "stdout" | "stderr" | "ok" | "fail" | "info";
export interface TerminalLine {
  kind: TerminalLineKind;
  text: string;
}

const MAX_TERMINAL_LINES = 2000;

export function appendLines(lines: TerminalLine[], added: TerminalLine[]) {
  const all = [...lines, ...added];
  return all.length > MAX_TERMINAL_LINES ? all.slice(all.length - MAX_TERMINAL_LINES) : all;
}

function splitOutput(kind: TerminalLineKind, text: string): TerminalLine[] {
  if (!text) return [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines[lines.length - 1] === "") lines.pop();
  return lines.map((line) => ({ kind, text: line }));
}

export interface TerminalResponse {
  stdout?: string;
  stderr?: string;
  exitCode?: number;
  timedOut?: boolean;
  durationMS?: number;
}

export function formatTerminalResult(response: TerminalResponse): TerminalLine[] {
  const lines = [...splitOutput("stdout", response.stdout || ""), ...splitOutput("stderr", response.stderr || "")];
  const duration = typeof response.durationMS === "number" ? ` · ${response.durationMS} ms` : "";
  if (response.timedOut) lines.push({ kind: "fail", text: `timed out${duration} — the command was stopped` });
  else lines.push({ kind: response.exitCode === 0 ? "ok" : "fail", text: `exit status ${response.exitCode ?? "?"}${duration}` });
  return lines;
}

export type BuiltinCommand = "clear" | "help" | "check" | null;

/** Commands handled by the page itself; everything else goes to the sandbox. */
export function builtinCommand(input: string): BuiltinCommand {
  const value = input.trim();
  if (value === "clear") return "clear";
  if (value === "help") return "help";
  if (value === "check") return "check";
  return null;
}

export const HELP_LINES: TerminalLine[] = [
  { kind: "info", text: "Type a command and press Enter. It runs in an isolated sandbox against the files in your workspace." },
  { kind: "info", text: "Files and the working directory carry over between commands; shell variables and background processes do not." },
  { kind: "info", text: "The terminal is not interactive: commands that wait for input see end-of-file and stop after 12 seconds." },
  { kind: "info", text: "  check   run the challenge checks for this task (same as the Run challenge checks button)" },
  { kind: "info", text: "  clear   clear this screen" },
  { kind: "info", text: "Use chmod +x script.sh to make a script executable, then ./script.sh to run it." },
  { kind: "info", text: "Submit for evaluation when the checks pass; only the server can complete a task." },
];

export function validateCommand(command: string) {
  if (!command.trim()) return "";
  if (byteLength(command) > MAX_COMMAND_BYTES) return `Commands are limited to ${MAX_COMMAND_BYTES} characters.`;
  return "";
}

// ── persistence ──────────────────────────────────────────────────────────

export interface SavedShellWorkspace {
  version: 1;
  state: WorkspaceState;
  activePath: string;
  history: string[];
}

export function serializeWorkspace(saved: SavedShellWorkspace) {
  return JSON.stringify(saved);
}

/** Returns null for anything that is not a well-formed saved workspace. */
export function parseSavedWorkspace(raw: string | null): SavedShellWorkspace | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<SavedShellWorkspace>;
    if (value.version !== 1 || !value.state || !Array.isArray(value.state.entries)) return null;
    const entries: WorkspaceEntry[] = [];
    for (const entry of value.state.entries) {
      if (!entry || typeof entry.path !== "string" || validateWorkspacePath(entry.path)) return null;
      if (entry.type !== "file" && entry.type !== "dir" && entry.type !== "symlink") return null;
      entries.push({
        path: entry.path,
        type: entry.type,
        mode: typeof entry.mode === "string" ? entry.mode : entry.type === "dir" ? "755" : "644",
        ...(typeof entry.content === "string" ? { content: entry.content } : {}),
        ...(entry.encoding === "base64" ? { encoding: "base64" as const } : {}),
        ...(typeof entry.size === "number" ? { size: entry.size } : {}),
        ...(typeof entry.target === "string" ? { target: entry.target } : {}),
      });
    }
    const cwd = typeof value.state.cwd === "string" ? value.state.cwd : "";
    return {
      version: 1,
      state: { entries: withParents(entries), cwd },
      activePath: typeof value.activePath === "string" ? value.activePath : "",
      history: Array.isArray(value.history) ? value.history.filter((item) => typeof item === "string").slice(-100) : [],
    };
  } catch {
    return null;
  }
}
