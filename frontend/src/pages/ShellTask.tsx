/* oxlint-disable react(set-state-in-effect) -- route changes intentionally reset task-scoped state */
import Editor from "@monaco-editor/react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Circle,
  FlaskConical,
  LoaderCircle,
  LockKeyhole,
  Menu,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Logo } from "../components/landing/Logo";
import { AccountMenu } from "../components/platform/AccountMenu";
import { CurriculumBrief } from "../components/platform/CurriculumBrief";
import { Dialog } from "../components/platform/Dialog";
import { Confetti } from "../components/shell-course/Confetti";
import { ShellAuditDialog, type AuditSession } from "../components/shell-course/ShellAuditDialog";
import { ShellFiles } from "../components/shell-course/ShellFiles";
import { ShellTerminal } from "../components/shell-course/ShellTerminal";
import { useAuth } from "../lib/auth";
import type { SavedProgress } from "../lib/curriculum";
import {
  getShellModuleUnits,
  getShellUnit,
  nextShellUnit,
  previousShellUnit,
  shellBriefSections,
  shellGateReason,
  shellModules,
  shellTaskHref,
  shellUnitStatus,
  type ShellBriefTab,
  type ShellUnit,
} from "../lib/shellCourse";
import { loadShellUnitContent, type ShellUnitContent } from "../lib/shellCourseContent";
import {
  HELP_LINES,
  appendLines,
  applySnapshot,
  builtinCommand,
  createDirectory,
  createFile,
  deleteEntry,
  deliverablePayload,
  findEntry,
  formatTerminalResult,
  isBinary,
  isExecutableMode,
  parseSavedWorkspace,
  promptPath,
  renameEntry,
  serializeWorkspace,
  starterWorkspace,
  toSnapshot,
  toggleExecutable,
  updateFileContent,
  validateCommand,
  type TerminalLine,
  type TerminalResponse,
  type SnapshotFromServer,
  type WorkspaceState,
} from "../lib/shellWorkspace";
import { useApi } from "../lib/useApi";
import { accountStorageKey } from "../lib/accountStorage";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useLearningPaths } from "../lib/useLearningPaths";

interface SubmissionResult {
  submission: { id: string; subjectSlug: string; attemptNumber: number; status: string; learnerFeedback: string };
  audit?: AuditSession;
}

const TABS: Array<ShellBriefTab | "Workspace"> = ["Description", "Requirements", "Tips", "Example", "Workspace"];

function Centered({ title, children, action }: { title: string; children?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#080a12] p-6 text-center text-white">
      <div className="max-w-md">
        <h1 className="text-2xl font-black">{title}</h1>
        {children && <div className="mt-3 text-sm leading-6 text-slate-400">{children}</div>}
        {action && <div className="mt-6">{action}</div>}
      </div>
    </div>
  );
}

const primaryLink = "inline-flex rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white";

/** Route entry: resolves the unit, the active course and the server's view of progress. */
export function ShellTask() {
  const { unitSlug } = useParams();
  const learning = useLearningPaths();
  const progress = useCurriculumProgress();
  const unit = getShellUnit(unitSlug);

  if (learning.isLoading || (progress.isLoading && !progress.error))
    return <div className="grid min-h-screen place-items-center bg-[#080a12] text-slate-400">Loading course…</div>;
  if (!unit)
    return (
      <Centered title="Task not found" action={<Link to="/curriculum" className={primaryLink}>Open curriculum</Link>}>
        This task is not part of the Shell curriculum.
      </Centered>
    );
  if (learning.activePath !== "shell")
    return (
      <Centered title="Shell course not active" action={<Link to="/learn" className={primaryLink}>Explore courses</Link>}>
        Select Shell from Explore courses before opening this task. Your progress in other courses is kept.
      </Centered>
    );
  if (progress.error)
    return (
      <Centered title="Progress could not be loaded" action={<Link to="/dashboard" className={primaryLink}>Back to dashboard</Link>}>
        {progress.error}
      </Centered>
    );
  // Until the Shell snapshot arrives the provider may still hold another course.
  if (!Object.hasOwn(progress.attempts, unit.slug))
    return <div className="grid min-h-screen place-items-center bg-[#080a12] text-slate-400">Loading Shell progress…</div>;
  return <ShellTaskView key={unit.slug} unit={unit} progress={progress} />;
}

function ShellTaskView({ unit, progress }: { unit: ShellUnit; progress: SavedProgress }) {
  const status = shellUnitStatus(unit, progress);
  const gateReason = shellGateReason(unit, progress);
  if (gateReason)
    return (
      <Centered title="This task is not available yet" action={<Link to="/curriculum" className={primaryLink}>Return to curriculum</Link>}>
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-slate-300"><AlertTriangle /></div>
        {gateReason}
      </Centered>
    );
  if (status === "locked")
    return (
      <Centered title="This task is still locked" action={<Link to="/curriculum" className={primaryLink}>Return to curriculum</Link>}>
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-white/10 text-slate-300"><LockKeyhole /></div>
        Complete and pass the audit for the current task before opening this one.
      </Centered>
    );
  return <ShellWorkspace unit={unit} progress={progress} />;
}

function languageFor(path: string, content: string | undefined) {
  if (/\.(sh|bash)$/.test(path) || (content || "").startsWith("#!")) return "shell";
  if (/\.json$/.test(path)) return "json";
  if (/\.(md|markdown)$/.test(path)) return "markdown";
  if (/\.py$/.test(path)) return "python";
  return "plaintext";
}

function checkLines(message: string): TerminalLine[] {
  return message
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => ({ kind: /^FAIL\b/.test(line) ? ("fail" as const) : /^PASS\b/.test(line) ? ("ok" as const) : ("stdout" as const), text: line }));
}

type NameDialog = { kind: "file" | "folder" | "rename"; from?: string } | null;

function ShellWorkspace({ unit, progress }: { unit: ShellUnit; progress: SavedProgress }) {
  const api = useApi();
  const { userId } = useAuth();
  const [content, setContent] = useState<ShellUnitContent | null>(null);
  const [contentError, setContentError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let mounted = true;
    loadShellUnitContent(unit)
      .then((value) => {
        if (!mounted) return;
        setContentError("");
        setContent(value);
      })
      .catch((error) => mounted && setContentError(error instanceof Error ? error.message : "The authored task could not be loaded."));
    return () => {
      mounted = false;
    };
  }, [unit, reload]);

  if (contentError)
    return (
      <Centered title="This task could not be loaded" action={<button onClick={() => { setContentError(""); setReload((value) => value + 1); }} className={primaryLink}>Try again</button>}>
        {contentError}
      </Centered>
    );
  if (!content) return <div className="grid min-h-screen place-items-center bg-[#080a12] text-slate-400">Loading task…</div>;
  if (!userId) return null;
  return <WorkspaceBody key={`${userId}:${unit.slug}`} api={api} userId={userId} unit={unit} content={content} progress={progress} />;
}

function WorkspaceBody({
  api,
  userId,
  unit,
  content,
  progress,
}: {
  api: ReturnType<typeof useApi>;
  userId: string;
  unit: ShellUnit;
  content: ShellUnitContent;
  progress: SavedProgress;
}) {
  const storageKey = `gauntlex:shell:${userId || "anonymous"}:${unit.slug}`;
  const notesKey = accountStorageKey(userId, "task-note", unit.slug);
  const sections = useMemo(() => shellBriefSections(content.brief), [content.brief]);
  const starter = useMemo(() => starterWorkspace(content.starter), [content.starter]);

  const initial = useMemo(() => {
    try {
      return parseSavedWorkspace(localStorage.getItem(storageKey));
    } catch {
      return null;
    }
  }, [storageKey]);
  const [workspace, setWorkspace] = useState<WorkspaceState>(initial?.state ?? starter);
  const [activePath, setActivePath] = useState(
    initial?.activePath && findEntry(initial.state, initial.activePath)
      ? initial.activePath
      : content.deliverables[0] || starter.entries.find((entry) => entry.type === "file")?.path || "",
  );
  const [history, setHistory] = useState<string[]>(initial?.history ?? []);
  const [lines, setLines] = useState<TerminalLine[]>([
    { kind: "info", text: `Shell workspace for ${unit.id} — ${unit.title}.` },
    { kind: "info", text: `Graded file${content.deliverables.length > 1 ? "s" : ""}: ${content.deliverables.join(", ")}. Type help for tips.` },
  ]);
  const [busy, setBusy] = useState<"" | "terminal" | "check" | "submit">("");
  const [editorNotice, setEditorNotice] = useState("");
  const [nameDialog, setNameDialog] = useState<NameDialog>(null);
  const [nameValue, setNameValue] = useState("");
  const [nameError, setNameError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState("");
  const [activeInfo, setActiveInfo] = useState<ShellBriefTab | "Workspace">("Description");
  const [rightTab, setRightTab] = useState<"guide" | "notes">("guide");
  const [notes, setNotes] = useState(() => localStorage.getItem(notesKey) || "");
  const [guideInput, setGuideInput] = useState("");
  const [guideMessages, setGuideMessages] = useState<string[]>([]);
  const [guideSending, setGuideSending] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [checkPassed, setCheckPassed] = useState<boolean | null>(null);
  const [submitError, setSubmitError] = useState("");
  const [failureFeedback, setFailureFeedback] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [successfulSubmissionId, setSuccessfulSubmissionId] = useState("");
  const [showAudit, setShowAudit] = useState(false);
  const [auditSession, setAuditSession] = useState<AuditSession | null>(null);
  const [auditStep, setAuditStep] = useState(0);
  const [auditAnswers, setAuditAnswers] = useState<string[]>([]);
  const [auditChecking, setAuditChecking] = useState(false);
  const [auditFeedback, setAuditFeedback] = useState("");
  const terminalInput = useRef<HTMLInputElement>(null);
  // Edits and results from an older request must never overwrite newer state.
  const stateRef = useRef(workspace);
  useEffect(() => {
    stateRef.current = workspace;
  }, [workspace]);

  const completed = progress.completed.includes(unit.slug);
  const summary = progress.submissions[unit.slug];
  const awaitingAudit = !completed && Boolean(summary?.auditId && ["awaiting_audit", "audit_in_progress"].includes(summary.status));
  const next = nextShellUnit(unit);
  const previous = previousShellUnit(unit);
  const activeEntry = findEntry(workspace, activePath);
  const working = busy !== "";

  // Persist the learner's files locally; the server never relies on this copy.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(storageKey, serializeWorkspace({ version: 1, state: workspace, activePath, history }));
      } catch {
        /* storage may be full or blocked; the workspace still works for this visit */
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [workspace, activePath, history, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(notesKey, notes);
    } catch {
      /* notes are best-effort */
    }
  }, [notes, notesKey]);

  const loadAuditSessionState = useCallback((session: AuditSession) => {
    setAuditSession(session);
    const existing = session.answers?.map((answer) => answer.answer) || [];
    setAuditAnswers(session.questions.map((_, index) => existing[index] || ""));
    setAuditStep(Math.min(session.answers?.length || 0, Math.max(0, session.questions.length - 1)));
  }, []);

  useEffect(() => {
    if (summary?.auditId && !auditSession && !completed) {
      void api<AuditSession>(`/api/audit-sessions/${summary.auditId}`)
        .then(loadAuditSessionState)
        .catch(() => undefined);
    }
  }, [api, auditSession, completed, loadAuditSessionState, summary?.auditId]);

  const say = (added: TerminalLine[]) => setLines((current) => appendLines(current, added));

  const runCommand = async (raw: string) => {
    if (working) return;
    const command = raw.trim();
    const prompt = `learner@gauntlex:${promptPath(workspace.cwd)}$ ${raw}`;
    if (!command) {
      say([{ kind: "command", text: prompt }]);
      return;
    }
    say([{ kind: "command", text: prompt }]);
    setHistory((current) => [...current.filter((item) => item !== command), command].slice(-100));
    const builtin = builtinCommand(command);
    if (builtin === "clear") return setLines([]);
    if (builtin === "help") return say(HELP_LINES);
    if (builtin === "check") return void runChecks(true);
    const invalid = validateCommand(command);
    if (invalid) return say([{ kind: "fail", text: invalid }]);
    setBusy("terminal");
    try {
      const sent = stateRef.current;
      const result = await api<TerminalResponse & { snapshot?: SnapshotFromServer }>(`/api/courses/shell/units/${unit.slug}/terminal`, {
        method: "POST",
        body: JSON.stringify({ command, cwd: sent.cwd, workspace: toSnapshot(sent) }),
      });
      const applied = applySnapshot(sent, result.snapshot);
      setWorkspace(applied.state);
      setActivePath((current) => (findEntry(applied.state, current) ? current : ""));
      setCheckPassed(null);
      say([
        ...formatTerminalResult(result),
        ...applied.notices.map((text) => ({ kind: "info" as const, text })),
      ]);
    } catch (error) {
      say([{ kind: "fail", text: error instanceof Error ? error.message : "The terminal is unavailable. Please retry." }]);
    } finally {
      setBusy("");
    }
  };

  const runChecks = async (fromTerminal = false) => {
    if (working && !fromTerminal) return;
    const payload = deliverablePayload(stateRef.current, content.deliverables);
    if (!fromTerminal) say([{ kind: "command", text: `learner@gauntlex:${promptPath(stateRef.current.cwd)}$ check` }]);
    if (payload.missing.length) {
      say([{ kind: "fail", text: `Create ${payload.missing.join(", ")} before running the checks.` }]);
      return;
    }
    setBusy("check");
    try {
      const result = await api<{ passed: boolean; stdout: string; durationMS?: number }>(`/api/courses/shell/units/${unit.slug}/check`, {
        method: "POST",
        body: JSON.stringify({ files: payload.files, modes: payload.modes }),
      });
      setCheckPassed(result.passed);
      say([
        ...checkLines(result.stdout),
        { kind: result.passed ? "ok" : "fail", text: result.passed ? "Checks passed (the server decides; submit for evaluation to finish)." : "Checks did not pass." },
      ]);
    } catch (error) {
      say([{ kind: "fail", text: error instanceof Error ? error.message : "Checks are unavailable. Please retry." }]);
    } finally {
      setBusy("");
    }
  };

  const submit = async () => {
    if (working) return;
    const payload = deliverablePayload(stateRef.current, content.deliverables);
    setSubmitError("");
    setFailureFeedback("");
    if (payload.missing.length) {
      setSubmitError(`Create ${payload.missing.join(", ")} before submitting.`);
      return;
    }
    setBusy("submit");
    say([{ kind: "info", text: "Submitting for formal evaluation…" }]);
    try {
      const result = await api<SubmissionResult>("/api/submissions", {
        method: "POST",
        body: JSON.stringify({ subjectSlug: unit.slug, files: payload.files, modes: payload.modes }),
      });
      const feedback = result.submission.learnerFeedback || "";
      say(checkLines(feedback));
      window.dispatchEvent(new CustomEvent("gauntlex-progress"));
      if (result.submission.status === "test_failed") {
        setFailureFeedback(feedback || "The server checks did not pass.");
        return;
      }
      if (!result.audit) {
        setSubmitError("Evaluation is in progress or the audit is being prepared. Your attempt is saved; check back shortly.");
        return;
      }
      setSuccessfulSubmissionId(result.submission.id);
      if (result.audit) loadAuditSessionState(result.audit);
      else setAuditSession(null);
      setShowSuccess(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Formal evaluation is unavailable. Please retry.");
    } finally {
      setBusy("");
    }
  };

  const openAudit = async (submissionId = "") => {
    setAuditFeedback("");
    if (auditSession) {
      loadAuditSessionState(auditSession);
      setShowAudit(true);
      return;
    }
    const id = submissionId || successfulSubmissionId || summary?.id;
    if (!id) {
      setSubmitError("No server-approved submission is awaiting audit.");
      return;
    }
    try {
      const session = await api<AuditSession>(`/api/submissions/${id}/audit-session`, { method: "POST" });
      loadAuditSessionState(session);
      setShowAudit(true);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "The audit could not be prepared.");
    }
  };

  const finishAudit = async () => {
    if (!auditSession) return;
    const question = auditSession.questions[auditStep];
    const answer = auditAnswers[auditStep] || "";
    if (answer.trim().length < 12) return;
    setAuditChecking(true);
    setAuditFeedback("");
    try {
      const result = await api<AuditSession>(`/api/audit-sessions/${auditSession.id}/answers`, {
        method: "POST",
        body: JSON.stringify({ questionId: question.id, answer }),
      });
      loadAuditSessionState(result);
      const latest = result.answers?.at(-1);
      if (result.status === "failed") {
        setAuditFeedback(latest?.feedback || result.feedback || "The audit was not passed. Return to the task and try again.");
        window.dispatchEvent(new CustomEvent("gauntlex-progress"));
        return;
      }
      if (result.status === "passed") {
        setShowAudit(false);
        setAuditStep(0);
        window.dispatchEvent(new CustomEvent("gauntlex-progress"));
        window.dispatchEvent(new CustomEvent("gauntlex-notifications-changed"));
        return;
      }
      setAuditFeedback(latest?.feedback || "");
    } catch (error) {
      setAuditFeedback(error instanceof Error ? error.message : "The auditor is temporarily unavailable. Your answer is kept; please retry.");
    } finally {
      setAuditChecking(false);
    }
  };

  const askGuide = async () => {
    const question = guideInput.trim();
    if (!question || guideSending) return;
    setGuideMessages((items) => [...items, `You: ${question}`]);
    setGuideInput("");
    setGuideSending(true);
    try {
      const files = workspace.entries
        .filter((entry) => entry.type === "file" && !isBinary(entry))
        .map((entry) => `File: ${entry.path}${isExecutableMode(entry.mode) ? " (executable)" : ""}\n${entry.content ?? ""}`)
        .join("\n\n")
        .slice(-14000);
      const recent = lines
        .filter((line) => line.kind !== "info")
        .slice(-30)
        .map((line) => line.text)
        .join("\n")
        .slice(-4000);
      const message = `${question.slice(0, 3000)}\n\nHere is my current workspace:\n${files}${recent ? `\n\nLatest terminal output:\n${recent}` : ""}`;
      const response = await api<{ message: string }>("/api/guide", { method: "POST", body: JSON.stringify({ message, subjectSlug: unit.slug }) });
      const reply = typeof response.message === "string" ? response.message.trim() : "";
      if (!reply) throw new Error("The AI Guide returned an empty response. Please retry.");
      setGuideMessages((items) => [...items, `Guide: ${reply}`]);
    } catch (error) {
      setGuideMessages((items) => [...items, `Guide error: ${error instanceof Error ? error.message : "The AI Guide is unavailable. Please retry."}`]);
    } finally {
      setGuideSending(false);
    }
  };

  const submitName = () => {
    if (!nameDialog) return;
    const result =
      nameDialog.kind === "file"
        ? createFile(workspace, nameValue)
        : nameDialog.kind === "folder"
          ? createDirectory(workspace, nameValue)
          : renameEntry(workspace, nameDialog.from || "", nameValue);
    if (result.error) {
      setNameError(result.error);
      return;
    }
    setWorkspace(result.state);
    setEditorNotice("");
    const target = nameValue.trim().replace(/^\.\//, "").replace(/\/+$/, "");
    if (nameDialog.kind === "file") setActivePath(target);
    if (nameDialog.kind === "rename" && activePath === nameDialog.from) setActivePath(target);
    setNameDialog(null);
  };

  const openNameDialog = (dialog: NonNullable<NameDialog>) => {
    setNameDialog(dialog);
    setNameError("");
    setNameValue(dialog.kind === "rename" ? dialog.from || "" : workspace.cwd ? `${workspace.cwd}/` : "");
  };

  const resetWorkspace = () => {
    setWorkspace(starter);
    setActivePath(content.deliverables[0] || "");
    setCheckPassed(null);
    setEditorNotice("");
    setConfirmReset(false);
    say([{ kind: "info", text: "Workspace reset to the task's starter files." }]);
  };

  const moduleUnits = getShellModuleUnits(unit.module);
  const [openModule, setOpenModule] = useState<number>(unit.module);
  const editable = activeEntry?.type === "file" && !isBinary(activeEntry) && !working;
  const statusFor = (item: ShellUnit) => shellUnitStatus(item, progress);

  const infoBody = (tab: ShellBriefTab | "Workspace") => {
    if (tab === "Workspace")
      return (
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-bold text-white">Workspace contract</h3>
            <p className="mt-2 text-sm leading-6 text-slate-300">{content.contract}</p>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Graded file{content.deliverables.length > 1 ? "s" : ""}</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {content.deliverables.map((name) => (
                <li key={name} className="rounded-lg border border-lime/30 bg-lime/10 px-3 py-1 font-mono text-xs text-lime">{name}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs leading-5 text-slate-500">
            The checker copies only the graded file(s) into a fresh sandbox. Other files you create are for experimenting in the terminal and are not graded.
            Commands you type run in an isolated sandbox against your files; only the server can complete a task.
          </p>
        </div>
      );
    return <CurriculumBrief markdown={sections[tab] || (tab === "Example" ? "This task has no worked example." : "")} taskTitle={unit.title} fallback="" />;
  };

  return (
    <div className="task-workspace min-h-screen bg-[#080a12] font-sans text-slate-200" style={{ colorScheme: "dark" }}>
      <header className="sticky top-0 z-50 flex h-[58px] items-center border-b border-white/10 bg-[#0b0d16]/95 px-4 backdrop-blur-xl lg:px-8">
        <button aria-label="Open task navigation" onClick={() => setMobileNav(true)} className="mr-3 lg:hidden"><Menu /></button>
        <Link to="/dashboard"><Logo size={30} showWordmark dark /></Link>
        <nav className="ml-10 hidden gap-5 text-sm font-semibold lg:flex"><Link to="/dashboard">Learn</Link><Link to="/curriculum">Curriculum</Link><Link to="/playground">Playground</Link><Link to="/progress">Progress</Link><Link to="/community">Community</Link></nav>
        <div className="ml-auto flex items-center gap-5"><Link to="/notifications" aria-label="Open notifications"><Bell size={18} /></Link><AccountMenu dark /></div>
      </header>

      {mobileNav && <button aria-label="Close task navigation" onClick={() => setMobileNav(false)} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden" />}
      <div className="grid min-h-[calc(100vh-58px)] lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_300px]">
        <aside
          role={mobileNav ? "dialog" : undefined}
          aria-modal={mobileNav || undefined}
          aria-label="Task navigation"
          className={`${mobileNav ? "fixed inset-y-0 left-0 z-[60] flex w-[min(300px,88vw)] flex-col" : "hidden"} border-r border-white/10 bg-[#0d0f1a] p-5 lg:row-span-2 lg:sticky lg:top-[58px] lg:flex lg:h-[calc(100vh-58px)] lg:flex-col`}
        >
          <button aria-label="Close task list" onClick={() => setMobileNav(false)} className="absolute right-4 top-4 lg:hidden"><X /></button>
          <Link to="/curriculum" className="flex items-center gap-3 text-sm text-slate-300"><ArrowLeft size={17} /> Back to curriculum</Link>
          <p className="mt-8 text-sm text-violet-300">Shell Curriculum</p>
          <h2 className="mt-2 text-xl font-black">Module {unit.module}: {unit.moduleTitle}</h2>
          <div className="mt-5 flex items-center gap-3 text-xs">
            <span>{progress.completed.length} completed</span>
            <div className="h-2 flex-1 rounded-full bg-white/10"><div className="h-full rounded-full bg-lime" style={{ width: `${progress.total ? (progress.completed.length / progress.total) * 100 : 0}%` }} /></div>
          </div>
          <div className="mt-6 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            {shellModules.map((module) => {
              const open = openModule === module.number;
              const units = module.number === unit.module ? moduleUnits : getShellModuleUnits(module.number);
              return (
                <div key={module.number}>
                  <button type="button" aria-expanded={open} onClick={() => setOpenModule(open ? 0 : module.number)} className="flex w-full items-center justify-between text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-300">
                    <span>{module.number}. {module.title}</span>
                  </button>
                  {open && (
                    <div className="mt-1 space-y-1">
                      {units.map((item) => {
                        const itemStatus = statusFor(item);
                        const reason = shellGateReason(item, progress);
                        const disabled = itemStatus === "locked";
                        return (
                          <Link
                            to={disabled ? "#" : shellTaskHref(item)}
                            key={item.slug}
                            aria-disabled={disabled}
                            aria-current={item.slug === unit.slug ? "page" : undefined}
                            tabIndex={disabled ? -1 : undefined}
                            title={reason || undefined}
                            onClick={(event) => {
                              if (disabled) event.preventDefault();
                              else setMobileNav(false);
                            }}
                            className={`flex items-center gap-3 rounded-lg px-2 py-2.5 text-xs ${item.slug === unit.slug ? "border-l-2 border-violet-400 bg-violet-500/15 pl-3 text-white" : disabled ? "text-slate-600" : "text-slate-400"}`}
                          >
                            {itemStatus === "completed" ? (
                              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400 text-[#08120c]"><Check size={12} /></span>
                            ) : item.slug === unit.slug ? (
                              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-violet-bright"><Circle size={7} fill="white" /></span>
                            ) : disabled ? (
                              <LockKeyhole size={13} className="shrink-0" />
                            ) : (
                              <Circle size={13} className="shrink-0" />
                            )}
                            <span className="min-w-0 flex-1 truncate">{String(item.order).padStart(2, "0")} {item.title}</span>
                            {reason && <span className="text-[9px] uppercase text-amber-300">soon</span>}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        <main className="min-w-0 p-4 lg:p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-lg bg-violet-bright px-2.5 py-1 text-xs font-extrabold text-white">{unit.id}</span>
                <h1 className="text-2xl font-black text-white">{unit.title}</h1>
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs uppercase text-emerald-300">Bash</span>
                {completed && <span className="rounded-full border border-lime/40 bg-lime/10 px-3 py-1 text-xs font-bold text-lime">Completed</span>}
              </div>
              <p className="mt-3 max-w-2xl text-sm text-slate-400">{unit.objective}</p>
            </div>
            <div className="flex gap-2">
              {previous && <Link to={shellTaskHref(previous)} className="rounded-lg border border-white/20 px-4 py-2 text-sm"><ArrowLeft className="mr-2 inline" size={14} />Previous</Link>}
              {completed && next ? (
                <Link to={shellTaskHref(next)} className="rounded-lg bg-violet-bright px-4 py-2 text-sm font-bold">Next <ArrowRight className="ml-2 inline" size={14} /></Link>
              ) : next ? (
                <button disabled title="Pass the audit to unlock the next task" className="rounded-lg border border-white/10 px-4 py-2 text-sm text-slate-600"><LockKeyhole className="mr-2 inline" size={14} />Next</button>
              ) : null}
            </div>
          </div>

          <div role="tablist" aria-label="Task information" className="mt-6 flex overflow-x-auto border-b border-white/10">
            {TABS.map((tab) => (
              <button key={tab} role="tab" aria-selected={activeInfo === tab} onClick={() => setActiveInfo(tab)} className={`shrink-0 px-4 py-3 text-sm ${activeInfo === tab ? "border-b-2 border-violet-400 bg-violet-500/10 text-white" : "text-slate-400"}`}>
                {tab}
              </button>
            ))}
          </div>
          <section className="min-h-32 px-1 py-4 text-sm leading-6 text-slate-300" role="tabpanel">{infoBody(activeInfo)}</section>

          <div className="mt-2 grid gap-3 lg:grid-cols-[230px_minmax(0,1fr)]">
            <ShellFiles
              entries={workspace.entries}
              activePath={activePath}
              deliverables={content.deliverables}
              disabled={working}
              onSelect={setActivePath}
              onNewFile={() => openNameDialog({ kind: "file" })}
              onNewFolder={() => openNameDialog({ kind: "folder" })}
              onRename={(path) => openNameDialog({ kind: "rename", from: path })}
              onDelete={(path) => setConfirmDelete(path)}
            />
            <section aria-label="Editor" className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#0a0d15]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2 text-xs">
                  <span className="truncate font-mono font-bold text-white">{activeEntry?.path || "No file selected"}</span>
                  {activeEntry?.type === "file" && <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-400" title="Permission bits">{activeEntry.mode}</span>}
                </div>
                <div className="flex items-center gap-2">
                  {activeEntry?.type === "file" && (
                    <button
                      type="button"
                      disabled={working}
                      onClick={() => setWorkspace((state) => toggleExecutable(state, activeEntry.path))}
                      aria-pressed={isExecutableMode(activeEntry.mode)}
                      title="The same as chmod +x / chmod -x in the terminal"
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold disabled:opacity-40 ${isExecutableMode(activeEntry.mode) ? "border-lime/40 bg-lime/10 text-lime" : "border-white/15 text-slate-300 hover:bg-white/5"}`}
                    >
                      {isExecutableMode(activeEntry.mode) ? "Executable" : "Make executable"}
                    </button>
                  )}
                  <button type="button" disabled={working} onClick={() => setConfirmReset(true)} className="flex items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-bold text-slate-300 hover:bg-white/5 disabled:opacity-40">
                    <RotateCcw size={12} />Reset workspace
                  </button>
                </div>
              </div>
              {editorNotice && <p role="alert" className="border-b border-white/10 bg-red-500/10 px-3 py-2 text-xs text-red-200">{editorNotice}</p>}
              <div className="relative h-[300px] bg-[#0a0d15]">
                {activeEntry?.type === "file" && !isBinary(activeEntry) ? (
                  <Editor
                    path={`${unit.slug}/${activeEntry.path}`}
                    language={languageFor(activeEntry.path, activeEntry.content)}
                    value={activeEntry.content ?? ""}
                    onChange={(value) => {
                      const result = updateFileContent(stateRef.current, activeEntry.path, value ?? "");
                      if (result.error) setEditorNotice(result.error);
                      else {
                        setEditorNotice("");
                        setWorkspace(result.state);
                        setCheckPassed(null);
                      }
                    }}
                    theme="vs-dark"
                    options={{ automaticLayout: true, readOnly: !editable, fontFamily: "JetBrains Mono, monospace", fontSize: 14, lineHeight: 22, minimap: { enabled: false }, tabSize: 2, insertSpaces: true, scrollBeyondLastLine: false, padding: { top: 14, bottom: 14 } }}
                  />
                ) : (
                  <div className="grid h-full place-items-center px-6 text-center text-sm text-slate-500">
                    {activeEntry?.type === "dir"
                      ? `${activeEntry.path}/ is a folder. Create files inside it with the New file button or use the terminal.`
                      : activeEntry?.type === "symlink"
                        ? `${activeEntry.path} is a symbolic link to ${activeEntry.target || "another path"}.`
                        : activeEntry
                          ? `${activeEntry.path} is a binary file and cannot be edited here.`
                          : "Select a file to edit it, or create the file this task needs."}
                  </div>
                )}
              </div>
            </section>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" disabled={working} onClick={() => void runChecks(false)} className="flex items-center gap-2 rounded-lg border border-violet-400/60 bg-violet-500/10 px-4 py-2 text-xs font-bold text-violet-100 hover:bg-violet-500/20 disabled:opacity-50">
              {busy === "check" ? <LoaderCircle size={14} className="animate-spin" /> : <FlaskConical size={14} />}
              {busy === "check" ? "Running checks…" : "Run challenge checks"}
            </button>
            <span className="text-[11px] text-slate-500">
              {checkPassed === true ? "Last checks passed. Submit for evaluation to finish." : checkPassed === false ? "Last checks did not pass." : "Checks run the graded file(s) in a fresh sandbox."}
            </span>
          </div>

          <div className="mt-3">
            <ShellTerminal
              lines={lines}
              cwd={workspace.cwd}
              busy={working}
              history={history}
              inputRef={terminalInput}
              onSubmit={(command) => void runCommand(command)}
              onClear={() => setLines([])}
            />
          </div>
        </main>

        <aside className="border-t border-white/10 bg-[#0b0d16] p-4 lg:col-start-2 xl:col-start-auto xl:border-l xl:border-t-0">
          <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-white/[.02] p-1">
            <button onClick={() => setRightTab("guide")} className={`rounded-lg py-2.5 text-sm ${rightTab === "guide" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}>AI Guide</button>
            <button onClick={() => setRightTab("notes")} className={`rounded-lg py-2.5 text-sm ${rightTab === "notes" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}>My Notes</button>
          </div>
          {rightTab === "guide" ? (
            <section className="mt-4 rounded-xl border border-white/10 bg-white/[.025] p-4">
              <div className="flex items-center gap-3"><Sparkles className="text-lime" /><div><h2 className="font-bold text-white">Gauntlex Guide</h2><p className="text-xs text-slate-500">Here to guide, not give answers.</p></div></div>
              <div className="mt-5 rounded-xl bg-white/[.04] p-3 text-xs leading-6 text-slate-300">Ask about quoting, redirection, permissions, or why a check failed. I can see your files and recent terminal output.</div>
              <div className="mt-4 max-h-80 min-w-0 space-y-2 overflow-y-auto overflow-x-hidden">
                {guideMessages.map((message, index) => (
                  <p key={index} className={`whitespace-pre-wrap break-words rounded-lg p-2 text-xs leading-5 ${message.startsWith("You:") ? "ml-5 bg-violet-500/20" : "mr-5 bg-white/5"}`}>{message}</p>
                ))}
                {guideSending && <p className="mr-5 rounded-lg bg-white/5 p-2 text-xs text-slate-400">Guide is thinking…</p>}
              </div>
              <form onSubmit={(event) => { event.preventDefault(); void askGuide(); }} className="mt-4 flex gap-2">
                <input aria-label="Ask the guide" value={guideInput} onChange={(event) => setGuideInput(event.target.value)} placeholder="Ask for a hint…" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/20 px-3 py-2 text-xs outline-none focus:border-violet-500" />
                <button type="submit" disabled={guideSending || !guideInput.trim()} aria-label="Send" className="grid h-9 w-9 place-items-center rounded-lg bg-violet-bright disabled:opacity-40"><Send size={14} /></button>
              </form>
            </section>
          ) : (
            <section className="mt-4 rounded-xl border border-white/10 bg-white/[.025] p-4">
              <h2 className="font-bold text-white">My Notes</h2>
              <textarea aria-label="Task notes" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Write what you learned…" className="mt-3 h-64 w-full rounded-lg border border-white/15 bg-black/20 p-3 text-xs leading-5 outline-none focus:border-violet-500" />
              <p className="mt-2 text-[10px] text-slate-600">Notes stay in this browser.</p>
            </section>
          )}

          <section className="mt-4 rounded-xl border border-white/15 bg-[radial-gradient(circle_at_top_right,#2c1764,#0f101a_55%)] p-5">
            <h2 className="font-bold text-white">Submit Solution</h2>
            <p className="mt-3 text-xs leading-5 text-slate-400">Ready? Submit to have the server run its own checks in a fresh sandbox. Passing them starts the audit that completes the task.</p>
            {completed ? (
              <p className="mt-4 rounded-lg border border-lime/30 bg-lime/10 p-3 text-xs font-bold text-lime">Task completed. The next task is unlocked.</p>
            ) : (
              <button onClick={() => void submit()} disabled={working} className="mt-5 w-full rounded-lg bg-violet-bright py-3 text-sm font-bold text-white disabled:opacity-50">
                <Check className="mr-2 inline" size={16} />{busy === "submit" ? "Evaluating…" : "Submit for Evaluation"}
              </button>
            )}
            {awaitingAudit && (
              <button onClick={() => void openAudit()} className="mt-3 w-full rounded-lg border border-violet-400 py-3 text-sm font-bold text-violet-200">
                Proceed with pending Audit <ArrowRight className="ml-2 inline" size={15} />
              </button>
            )}
            {!completed && summary?.status === "awaiting_audit" && !summary.auditId && (
              <button onClick={() => void openAudit()} className="mt-3 w-full rounded-lg border border-violet-400 py-3 text-sm font-bold text-violet-200">Prepare audit questions</button>
            )}
            {submitError && <p role="alert" className="mt-3 text-xs leading-5 text-red-300">{submitError}</p>}
            {completed && next && <Link to={shellTaskHref(next)} className="mt-3 block w-full rounded-lg bg-lime py-3 text-center text-sm font-bold text-[#10130a]">Continue to {next.id}</Link>}
          </section>
        </aside>
      </div>

      {nameDialog && (
        <Dialog label={nameDialog.kind === "rename" ? "Rename or move" : nameDialog.kind === "folder" ? "Create a folder" : "Create a file"} dark onClose={() => setNameDialog(null)}>
          <form onSubmit={(event) => { event.preventDefault(); submitName(); }} className="w-full">
            <div className="px-6 py-5">
              <h2 className="text-lg font-black text-white">{nameDialog.kind === "rename" ? "Rename or move" : nameDialog.kind === "folder" ? "Create a folder" : "Create a file"}</h2>
              <label htmlFor="shell-path" className="mt-4 block text-[11px] font-bold text-slate-300">Path inside the workspace</label>
              <input id="shell-path" autoFocus value={nameValue} onChange={(event) => { setNameValue(event.target.value); setNameError(""); }} onFocus={(event) => event.currentTarget.select()} placeholder={nameDialog.kind === "folder" ? "logs" : "solution.sh"} className={`mt-2 w-full rounded-xl border bg-[#090c14] px-3 py-3 font-mono text-sm text-white outline-none ${nameError ? "border-red-400/60" : "border-white/10 focus:border-violet-500"}`} />
              {nameError ? <p className="mt-2 text-[11px] text-red-400">{nameError}</p> : <p className="mt-2 text-[10px] text-slate-600">Use slashes for folders, for example <span className="font-mono">scripts/run.sh</span>. Spaces are allowed.</p>}
            </div>
            <div className="flex justify-end gap-2 border-t border-white/[.07] bg-black/10 px-6 py-4">
              <button type="button" onClick={() => setNameDialog(null)} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/[.06]">Cancel</button>
              <button type="submit" className="rounded-xl bg-violet-bright px-5 py-2.5 text-xs font-black text-white">{nameDialog.kind === "rename" ? "Rename" : "Create"}</button>
            </div>
          </form>
        </Dialog>
      )}

      {confirmReset && (
        <Dialog label="Reset workspace" dark onClose={() => setConfirmReset(false)}>
          <div className="w-full p-6">
            <h2 className="text-lg font-black text-white">Reset the workspace?</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">This replaces every file and folder with the task's starter files. Your progress on other tasks is not affected.</p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirmReset(false)} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">Cancel</button>
              <button onClick={resetWorkspace} className="rounded-xl bg-red-500 px-5 py-2.5 text-xs font-black text-white">Reset workspace</button>
            </div>
          </div>
        </Dialog>
      )}

      {confirmDelete && (
        <Dialog label="Delete" dark onClose={() => setConfirmDelete("")}>
          <div className="w-full p-6">
            <h2 className="text-lg font-black text-white">Delete {confirmDelete}?</h2>
            <p className="mt-3 text-sm leading-6 text-slate-400">
              {findEntry(workspace, confirmDelete)?.type === "dir" ? "The folder and everything inside it will be removed." : "The file will be removed from your workspace."}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirmDelete("")} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300">Cancel</button>
              <button
                onClick={() => {
                  const removed = confirmDelete;
                  setWorkspace((state) => deleteEntry(state, removed));
                  setActivePath((current) => (current === removed || current.startsWith(`${removed}/`) ? "" : current));
                  setConfirmDelete("");
                  setCheckPassed(null);
                }}
                className="rounded-xl bg-red-500 px-5 py-2.5 text-xs font-black text-white"
              >
                Delete
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {failureFeedback && (
        <Dialog label="Checks did not pass" dark onClose={() => setFailureFeedback("")}>
          <div className="w-full max-w-md rounded-3xl border border-red-400/35 bg-[#15131d] p-8 text-center shadow-2xl">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-500/15 text-red-300"><AlertTriangle size={34} strokeWidth={2.5} /></div>
            <h2 className="mt-5 text-2xl font-black text-white">Checks didn’t pass</h2>
            <pre className="mt-3 max-h-60 overflow-y-auto whitespace-pre-wrap break-words text-left font-mono text-xs leading-5 text-slate-300">{failureFeedback}</pre>
            <button onClick={() => setFailureFeedback("")} className="mt-6 w-full rounded-xl bg-violet-bright py-3 font-bold text-white">Back to the task</button>
          </div>
        </Dialog>
      )}

      {showSuccess && (
        <>
          <Confetti />
          <Dialog label="Checks passed" dark onClose={() => setShowSuccess(false)}>
            <div className="w-full max-w-md rounded-3xl border border-violet-500/50 bg-[#121421] p-8 text-center shadow-2xl">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-lime text-[#10130a]"><Check size={34} strokeWidth={3} /></div>
              <h2 className="mt-5 text-2xl font-black text-white">All checks passed!</h2>
              <p className="mt-3 text-sm leading-6 text-slate-400">The server verified your script. Pass the audit to complete this task and unlock the next one.</p>
              <button onClick={() => { setShowSuccess(false); void openAudit(successfulSubmissionId); }} className="mt-6 w-full rounded-xl bg-violet-bright py-3 font-bold text-white">
                Proceed with Audit <Play className="ml-2 inline" size={15} />
              </button>
              <button onClick={() => setShowSuccess(false)} className="mt-3 text-sm text-slate-400 hover:text-white">Back to task</button>
            </div>
          </Dialog>
        </>
      )}

      {showAudit && auditSession && (
        <ShellAuditDialog
          session={auditSession}
          step={auditStep}
          answers={auditAnswers}
          feedback={auditFeedback}
          checking={auditChecking}
          onAnswer={(value) => setAuditAnswers((items) => items.map((item, index) => (index === auditStep ? value : item)))}
          onSubmit={() => void finishAudit()}
          onClose={() => setShowAudit(false)}
        />
      )}
    </div>
  );
}

