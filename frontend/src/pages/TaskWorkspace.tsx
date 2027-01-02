/* oxlint-disable react(set-state-in-effect) -- route changes intentionally reset task-scoped editor state */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle, ArrowLeft, ArrowRight, Bell, Check, Circle, Clipboard,
  FileText, Lightbulb, Menu, Plus,
  Send, Settings, Sparkles, Trash2, X,
} from "lucide-react";
import { Logo } from "../components/landing/Logo";
import { getSubject, loadSubjectDetails, subjectStatus } from "../lib/curriculum";
import { useCourseCurriculum, pythonSubjects, taskHref } from "../lib/useCourseCurriculum";
import { getPythonUnit } from "../lib/pythonCourse";
import { loadPythonUnitContent } from "../lib/pythonCourseContent";
import { challengeBriefSections, parsePythonCommand, type ChallengeTab } from "../lib/challengeBrief";
import { useApi } from "../lib/useApi";
import { useAuth } from "../lib/auth";
import { accountStorageKey } from "../lib/accountStorage";
import Editor from "@monaco-editor/react";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { AccountMenu } from "../components/platform/AccountMenu";
import { Dialog } from "../components/platform/Dialog";
import { SelectMenu } from "../components/platform/SelectMenu";
import { CurriculumBrief } from "../components/platform/CurriculumBrief";
import { CURRICULUM_LANGUAGES, languageOption, type ProgrammingLanguage } from "../lib/programmingLanguages";

const C_STARTER = `#include <unistd.h>

int main(void)
{
    // Write your code here

    return 0;
}`;

interface WorkspaceFile { id: string; name: string; content: string; }
interface AuditQuestion { id: string; prompt: string; }
interface AuditSession { id: string; submissionId: string; status: "pending"|"in_progress"|"failed"|"passed"; questions: AuditQuestion[]; answers?: Array<{questionId:string;answer?:string;passed:boolean;feedback:string}>; feedback?: string; passed?: boolean; }
interface SubmissionResult { submission: { id:string; subjectSlug:string; attemptNumber:number; status:string; learnerFeedback:string }; audit?: AuditSession; }

const LANGUAGE_OPTIONS = CURRICULUM_LANGUAGES.map(({ value, label, extension }) => ({ value, label, extension }));

function taskLanguage(subject: ReturnType<typeof getSubject>): ProgrammingLanguage {
  if (subject.language === "web") return "javascript";
  if (languageOption(subject.language)) return subject.language as ProgrammingLanguage;
  if (subject.track === "Go Piscine") return "go";
  if (subject.track === "Java") return "java";
  if (subject.track === "Artificial Intelligence") return "python";
  return "go";
}

function mainFileName(language: ProgrammingLanguage) {
  if (language === "java") return "Main.java";
  return `main.${languageOption(language)?.extension || "txt"}`;
}

function terminalRunCommands(language: ProgrammingLanguage) {
  const commands: Record<ProgrammingLanguage, string[]> = {
    go: ["go run .", "go run ./*.go"],
    javascript: ["node main.js"],
    typescript: ["tsx main.ts", "npx tsx main.ts"],
    python: ["python3 main.py", "python main.py"],
    rust: ["rustc main.rs -o main && ./main", "cargo run"],
    c: ["gcc *.c -o main && ./main", "gcc main.c -o main && ./main"],
    cpp: ["g++ *.cpp -o main && ./main", "g++ main.cpp -o main && ./main"],
    java: ["javac *.java && java Main", "javac Main.java && java Main"],
    dart: ["dart run main.dart"],
    solidity: ["solcjs --bin main.sol"],
    html: ["html-validate main.html"],
    css: ["postcss main.css --no-map"],
    sql: ["sqlite3 :memory: < main.sql"],
    ruby: ["ruby main.rb"],
    php: ["php main.php"],
    lua: ["lua5.4 main.lua", "lua main.lua"],
    perl: ["perl main.pl"],
    shell: ["sh main.sh", "./main.sh"],
  };
  return commands[language];
}

function commandHint(language: ProgrammingLanguage, filename?: string) {
  if (language === "python" && filename) return `python3 ${filename}`;
  return terminalRunCommands(language)[0];
}

function normalizeTerminalCommand(command: string) {
  return command.trim().replace(/\s+/g, " ");
}

function initialWorkspace(subject: ReturnType<typeof getSubject>, userId: string) {
  const language = taskLanguage(subject);
  try {
    const saved = JSON.parse(localStorage.getItem(accountStorageKey(userId, "task-files", subject.slug)) || "null") as { language?: ProgrammingLanguage; taskLanguage?: ProgrammingLanguage; files?: WorkspaceFile[]; activeFileId?: string } | null;
    if (saved?.files?.length && saved.taskLanguage === language && LANGUAGE_OPTIONS.some(option => option.value === saved.language)) {
      return { language: saved.language!, files: saved.files.map(file => ({ ...file, content: file.content === starterFor(saved.language!) ? "" : file.content })), activeFileId: saved.files.some(file => file.id === saved.activeFileId) ? saved.activeFileId! : saved.files[0].id };
    }
  } catch { /* fall back to the legacy single-file workspace */ }
  const savedCode = localStorage.getItem(accountStorageKey(userId, "task-code", subject.slug)) || "";
  const file = { id: "main", name: getPythonUnit(subject.slug)?.filename || mainFileName(language), content: savedCode === starterFor(language) ? "" : savedCode };
  return { language, files: [file], activeFileId: file.id };
}

function starterFor(language: string) {
  if (language === "javascript" || language === "web") return `// Write your solution here\n\nfunction solution() {\n  \n}\n\nconsole.log(solution());`;
  if (language === "go") return `package main\n\nimport "fmt"\n\nfunc main() {\n    // Write your solution here\n    fmt.Println("Hello, Gauntlex!")\n}`;
  if (language === "rust") return `fn main() {\n    // Write your solution here\n    println!("Hello, Gauntlex!");\n}`;
  if (language === "typescript") return `function solution(): string {\n  return "Hello, Gauntlex!";\n}\n\nconsole.log(solution());`;
  if (language === "python") return `# Write your solution here\n\nprint("Hello, Gauntlex!")`;
  if (language === "cpp") return `#include <iostream>\n\nint main() {\n    std::cout << "Hello, Gauntlex!\\n";\n    return 0;\n}`;
  if (language === "java") return `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello, Gauntlex!");\n    }\n}`;
  if (language === "dart") return `void main() {\n  print('Hello, Gauntlex!');\n}`;
  if (language === "solidity") return `// SPDX-License-Identifier: MIT\npragma solidity ^0.8.20;\n\ncontract Main {\n    // Build your contract here\n}`;
  if (language === "html") return `<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>Gauntlex</title>\n</head>\n<body>\n  <h1>Hello, Gauntlex!</h1>\n</body>\n</html>`;
  if (language === "css") return `/* Build your styles here */\n\nbody {\n  font-family: sans-serif;\n}`;
  if (language === "sql") return `-- Write your SQL here\nCREATE TABLE learners (id INTEGER PRIMARY KEY, name TEXT NOT NULL);\nINSERT INTO learners (name) VALUES ('Gauntlex');\nSELECT * FROM learners;`;
  if (language === "ruby") return `# Write your solution here\nputs "Hello, Gauntlex!"`;
  if (language === "php") return `<?php\n// Write your solution here\necho "Hello, Gauntlex!\\n";`;
  if (language === "lua") return `-- Write your solution here\nprint("Hello, Gauntlex!")`;
  if (language === "perl") return `use strict;\nuse warnings;\n\nprint "Hello, Gauntlex!\\n";`;
  if (language === "shell") return `#!/bin/sh\n\n# Write your solution here\necho "Hello, Gauntlex!"`;
  return C_STARTER;
}

function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 54 }, (_, i) => ({
    left: `${(i * 37) % 100}%`, delay: `${(i % 9) * 0.08}s`,
    color: ["#BDFB47", "#6A30FF", "#FFD928", "#ff65b3", "#45d8ff"][i % 5],
    rotate: `${(i * 53) % 360}deg`, duration: `${1.7 + (i % 5) * 0.18}s`,
  })), []);
  return <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">{pieces.map((piece, i) => <i key={i} className="gauntlex-confetti absolute -top-5 block h-3 w-2 rounded-sm" style={{ left: piece.left, background: piece.color, animationDelay: piece.delay, animationDuration: piece.duration, rotate: piece.rotate }} />)}</div>;
}

export function TaskWorkspace() {
  const { userId } = useAuth();
  if (!userId) return null;
  return <TaskWorkspaceBody key={userId} userId={userId}/>;
}

function TaskWorkspaceBody({ userId }: { userId: string }) {
  const api = useApi();
  const authoritativeProgress = useCurriculumProgress();
  const { taskSlug, unitSlug } = useParams();
  const { curriculum, specialTasks } = useCourseCurriculum();
  const pythonUnit = getPythonUnit(unitSlug || taskSlug);
  const subject = pythonUnit ? pythonSubjects.find(item => item.slug === pythonUnit.slug)! : getSubject(taskSlug);
  const isSpecialTask = specialTasks.some(item => item.slug === subject.slug);
  const taskPool = isSpecialTask ? specialTasks : curriculum;
  const subjectIndex = taskPool.findIndex(item => item.slug === subject.slug);
  const nextSubject = taskPool[subjectIndex + 1];
  const trackTasks = isSpecialTask ? specialTasks : taskPool.filter(item => item.track === subject.track);
  const expected = subject.slug === "printreversealphabet" ? "zyxwvutsrqponmlkjihgfedcba" : "";
  const [details, setDetails] = useState({ content: "" });
  const [mobileNav, setMobileNav] = useState(false);
  const taskNav = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!mobileNav) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    taskNav.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const closeOnWideScreen = () => { if (window.innerWidth >= 1024) setMobileNav(false); };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNav(false);
      if (event.key !== "Tab") return;
      const targets = Array.from(taskNav.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]:not([tabindex="-1"])') || []);
      const first = targets[0], last = targets.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", keydown);
    window.addEventListener("resize", closeOnWideScreen);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", keydown); window.removeEventListener("resize", closeOnWideScreen); previous?.focus(); };
  }, [mobileNav]);
  const [activeInfo, setActiveInfo] = useState<ChallengeTab>("Description");
  const [rightTab, setRightTab] = useState<"guide" | "notes">("guide");
  const initialEditor = useMemo(() => initialWorkspace(subject, userId), [subject, userId]);
  const [workspaceLanguage, setWorkspaceLanguage] = useState<ProgrammingLanguage>(initialEditor.language);
  const [files, setFiles] = useState<WorkspaceFile[]>(initialEditor.files);
  const [activeFileId, setActiveFileId] = useState(initialEditor.activeFileId);
  const [terminal, setTerminal] = useState<string[]>([]);
  const [terminalCommand, setTerminalCommand] = useState("");
  const terminalInput = useRef<HTMLInputElement>(null);
  const [programOutput, setProgramOutput] = useState<string[]>([]);
  const [terminalTab, setTerminalTab] = useState<"terminal" | "output">("terminal");
  const [showTerminalSettings, setShowTerminalSettings] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(13);
  const [wordWrap, setWordWrap] = useState(false);
  const [showNewFile, setShowNewFile] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [newFileError, setNewFileError] = useState("");
  const [running, setRunning] = useState(false);
  const [guideInput, setGuideInput] = useState("");
  const [guideMessages, setGuideMessages] = useState<string[]>([]);
  const [guideSending, setGuideSending] = useState(false);
  const [notes, setNotes] = useState(() => localStorage.getItem(accountStorageKey(userId, "task-note", subject.slug)) || "");
  const [showSuccess, setShowSuccess] = useState(false);
  const [successfulSubmissionId, setSuccessfulSubmissionId] = useState("");
  const [failureFeedback, setFailureFeedback] = useState("");
  const [showAudit, setShowAudit] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [auditSession, setAuditSession] = useState<AuditSession|null>(null);
  const [auditStep, setAuditStep] = useState(0);
  const [auditAnswers, setAuditAnswers] = useState<string[]>([]);
  const [auditChecking, setAuditChecking] = useState(false);
  const [auditFeedback, setAuditFeedback] = useState("");
  const [auditPassed, setAuditPassed] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [accessRetry, setAccessRetry] = useState(0);
 const [accessError,setAccessError] = useState("");
  const [accessState, setAccessState] = useState<"checking"|"allowed"|"locked"|"error">("checking");
  const activeFile = files.find(file => file.id === activeFileId) || files[0];
  const code = activeFile?.content || "";

  const persistWorkspace = (nextFiles: WorkspaceFile[], language = workspaceLanguage, nextActiveFileId = activeFileId) => {
    localStorage.setItem(accountStorageKey(userId, "task-files", subject.slug), JSON.stringify({ language, taskLanguage: taskLanguage(subject), files: nextFiles, activeFileId: nextActiveFileId }));
    const primary = nextFiles.find(file => file.id === "main") || nextFiles[0];
    if (primary) localStorage.setItem(accountStorageKey(userId, "task-code", subject.slug), primary.content);
  };

  const updateActiveFile = (content: string) => {
    const next = files.map(file => file.id === activeFileId ? { ...file, content } : file);
    setFiles(next);
    persistWorkspace(next);
  };

  const openNewFileDialog = () => {
    const extension = LANGUAGE_OPTIONS.find(option => option.value === workspaceLanguage)?.extension || "txt";
    setNewFileName(`untitled-${files.length + 1}.${extension}`);
    setNewFileError("");
    setShowNewFile(true);
  };

  const addFile = () => {
    const requested = newFileName.trim();
    if (!requested) { setNewFileError("Enter a file name to continue."); return; }
    const extension = LANGUAGE_OPTIONS.find(option => option.value === workspaceLanguage)?.extension || "txt";
    const sanitized = requested.replace(/[^a-zA-Z0-9._-]/g, "-");
    const safeName = sanitized.includes(".") ? sanitized : `${sanitized}.${extension}`;
    if (files.some(file => file.name === safeName)) {
      setNewFileError(`A file named ${safeName} already exists.`);
      return;
    }
    const initialContent = workspaceLanguage === "go" ? "package main\n" : workspaceLanguage === "shell" ? "#!/bin/sh\n" : "";
    const newFile = { id: `${Date.now()}-${safeName}`, name: safeName, content: initialContent };
    const next = [...files, newFile];
    setFiles(next); setActiveFileId(newFile.id); persistWorkspace(next, workspaceLanguage, newFile.id);
    setShowNewFile(false); setNewFileName(""); setNewFileError("");
  };

  const closeFile = (fileId: string) => {
    if (files.length === 1) {
      setTerminal(items => [...items, "The workspace must keep at least one source file open."]);
      setTerminalTab("terminal");
      return;
    }
    const closingIndex = files.findIndex(file => file.id === fileId);
    const closingFile = files[closingIndex];
    const next = files.filter(file => file.id !== fileId);
    if (closingFile?.name === mainFileName(workspaceLanguage) && next[0]) next[0] = { ...next[0], name: mainFileName(workspaceLanguage) };
    const nextActive = fileId === activeFileId ? next[Math.max(0, closingIndex - 1)]?.id || next[0].id : activeFileId;
    setFiles(next); setActiveFileId(nextActive); persistWorkspace(next, workspaceLanguage, nextActive);
  };

  const changeLanguage = (language: ProgrammingLanguage) => {
    const nextMainName = mainFileName(language);
    const nextExtension = LANGUAGE_OPTIONS.find(option => option.value === language)?.extension || "txt";
    const next = files.map((file, index) => {
      if (file.id === "main" || index === 0) return { ...file, name: nextMainName };
      return { ...file, name: `${file.name.replace(/\.[^.]+$/, "")}.${nextExtension}` };
    });
    setWorkspaceLanguage(language); setFiles(next); persistWorkspace(next, language);
    setTerminal([`Language changed to ${LANGUAGE_OPTIONS.find(option => option.value === language)?.label}.`]);
    setTerminalCommand("");
    setProgramOutput([]); setTerminalTab("terminal");
  };

  useEffect(() => {
    let active = true;
    // The route reuses this workspace component; reset its task-scoped UI when the subject changes.
    setDetails({ content: "" });
    if (pythonUnit) {
      void loadPythonUnitContent(pythonUnit).then(value => {
        if (!active) return;
        setDetails({ content: value.instructions });
        if (!localStorage.getItem(accountStorageKey(userId, "task-files", subject.slug))) {
          const saved = localStorage.getItem(accountStorageKey(userId, "focused-code", "python", subject.slug, pythonUnit.filename));
          setFiles([{ id: "main", name: pythonUnit.filename, content: saved ?? value.starterCode }]);
        }
      }).catch(error => { if (active) setSubmitError(String(error)); });
    } else void loadSubjectDetails(subject).then(value => { if (active) setDetails(value); });
    const workspace = initialWorkspace(subject, userId);
    setWorkspaceLanguage(workspace.language);
    setFiles(workspace.files);
    setActiveFileId(workspace.activeFileId);
    setNotes(localStorage.getItem(accountStorageKey(userId, "task-note", subject.slug)) || "");
    setSubmitted(false);
    setAuditSession(null);
    setAuditPassed(false);
    setTerminal([]);
    setTerminalCommand("");
    setProgramOutput([]);
    setTerminalTab("terminal");
    setShowTerminalSettings(false);
    setShowNewFile(false);
    setShowSuccess(false);
    setSuccessfulSubmissionId("");
    setFailureFeedback("");
    setGuideMessages([]);
    setAuditStep(0);
    setAuditAnswers([]);
    setAuditFeedback("");
    setSubmitError("");
    return () => { active = false; };
  }, [subject, pythonUnit, userId]);

  useEffect(() => {
    let active=true;setAccessState("checking");
    if (pythonUnit) {
      void api<{unlocked:string[];completed:string[];current:string}>("/api/me/progress").then(progress => {
        if(active) setAccessState(progress.current === subject.slug || progress.unlocked.includes(subject.slug) || progress.completed.includes(subject.slug) ? "allowed" : "locked");
      }).catch(error => { if(active){setAccessError(error instanceof Error ? error.message : "Task access could not be checked. Please retry.");setAccessState("error");} });
      return () => {active=false;};
    }
    api<{allowed:boolean}>(`/api/subjects/${encodeURIComponent(subject.slug)}/access`).then(()=>{if(active)setAccessState("allowed");}).catch((error)=>{if(!active)return;setAccessState(error instanceof Error&&"status" in error&&(error as {status:number}).status===403?"locked":"error");});
    return()=>{active=false;};
  }, [api,subject.slug,accessRetry,pythonUnit]);

  const loadAuditSessionState = (session: AuditSession) => {
    setAuditSession(session);
    const existing = session.answers?.map(a => a.answer) || [];
    const answers = session.questions.map((_, i) => existing[i] || "");
    setAuditAnswers(answers);
    const nextStep = Math.min(session.answers?.length || 0, session.questions.length - 1);
    setAuditStep(nextStep);
  };

  useEffect(()=>{
    const summary=authoritativeProgress.submissions[subject.slug];
    setAuditPassed(authoritativeProgress.completed.includes(subject.slug));
    setSubmitted(Boolean(summary?.auditId&&["awaiting_audit","audit_in_progress"].includes(summary.status)));
    if(summary?.auditId&&!auditSession){void api<AuditSession>(`/api/audit-sessions/${summary.auditId}`).then(session=>{loadAuditSessionState(session);}).catch(()=>undefined);}
  },[api,auditSession,authoritativeProgress,subject.slug]);

  const executionLanguage = workspaceLanguage;
  const runCode = async (enteredCommand: string) => {
    const command = pythonUnit ? enteredCommand.trim() : normalizeTerminalCommand(enteredCommand);
    let pythonCommand: ReturnType<typeof parsePythonCommand> | null = null;
    if (!command || running) return false;
    if (command === "clear") {
      setTerminal([]); setProgramOutput([]); setTerminalCommand("");
      return true;
    }
    if (command === "help") {
      setTerminal(items => [...items, "gauntlex@workspace$ help", `Run this ${LANGUAGE_OPTIONS.find(option => option.value === executionLanguage)?.label} workspace with: ${terminalRunCommands(executionLanguage).join("  or  ")}`, "Other commands: ls, pwd, clear, help"]);
      setTerminalCommand("");
      return true;
    }
    if (command === "ls") {
      setTerminal(items => [...items, "gauntlex@workspace$ ls", files.map(file => file.name).join("  ")]);
      setTerminalCommand("");
      return true;
    }
    if (command === "pwd") {
      setTerminal(items => [...items, "gauntlex@workspace$ pwd", "/home/user/submission"]);
      setTerminalCommand("");
      return true;
    }
    if (pythonUnit) {
      try { pythonCommand = parsePythonCommand(command, pythonUnit.filename); }
      catch (error) { setTerminal(items => [...items, String(error)]); setTerminalCommand(""); return false; }
      if (pythonCommand.check) {
        setRunning(true);
        try {
          const result = await api<{passed:boolean;stdout:string}>(`/api/courses/python/units/${subject.slug}/check`, { method:"POST", body:JSON.stringify({files:Object.fromEntries(files.map(file=>[file.name,file.content]))}) });
          setTerminal(items=>[...items,result.stdout]); return result.passed;
        } catch(error) { setTerminal(items=>[...items,String(error)]); return false; }
        finally { setRunning(false); }
      }
    }
    if (pythonUnit ? !pythonCommand : !terminalRunCommands(executionLanguage).some(allowed => normalizeTerminalCommand(allowed) === command)) {
      setTerminal(items => [...items, `gauntlex@workspace$ ${command}`, `Command not available in this secure workspace. Use: ${commandHint(executionLanguage, pythonUnit?.filename)}`]);
      setTerminalCommand("");
      return false;
    }
    setRunning(true); setSubmitError(""); setTerminalTab("terminal"); setProgramOutput([]); setTerminal(items => [...items, `gauntlex@workspace$ ${command}`]); setTerminalCommand("");
    try {
      const result = await api<{stdout:string;stderr:string;exitCode:number;timedOut:boolean;durationMS:number}>("/api/execute", { method: "POST", body: JSON.stringify({ language: executionLanguage, files: Object.fromEntries(files.map(file => [file.name, file.content])), ...(pythonUnit ? { runFile: pythonUnit.filename, args: pythonCommand?.args || [] } : {}) }) });
      const output = [result.stdout, result.stderr].filter(Boolean).join("\n").split("\n").filter(Boolean);
      setProgramOutput(output.length ? output : ["Program finished with no output."]);
      setTerminal(items => [...items, ...(output.length ? output : ["Program finished with no output."]), `Process finished with exit code ${result.exitCode} (${result.durationMS}ms)`]);
      return result.exitCode === 0 && !result.timedOut;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Execution service is unavailable.";
      setProgramOutput([message]); setTerminal(items => [...items, message]); return false;
    } finally { setRunning(false); }
  };
  const submit = async () => {
    if(running)return;setRunning(true);setSubmitError("");setFailureFeedback("");setTerminal(["gauntlex@workspace$ submitting for formal evaluation…"]);setTerminalTab("terminal");
    try{
      const result=await api<SubmissionResult>("/api/submissions",{method:"POST",body:JSON.stringify({subjectSlug:subject.slug,files:Object.fromEntries(files.map(file=>[file.name,file.content]))})});
      setSubmitted(Boolean(result.audit));
      setTerminal([result.submission.learnerFeedback]);setProgramOutput([result.submission.learnerFeedback]);
      if(result.submission.status==="test_failed"){setFailureFeedback(result.submission.learnerFeedback);window.dispatchEvent(new CustomEvent("gauntlex-progress"));return;}
      if(!result.audit){setSubmitError("Evaluation is in progress or the audit is being prepared. Your attempt is saved; check back shortly.");window.dispatchEvent(new CustomEvent("gauntlex-progress"));return;}
      setSuccessfulSubmissionId(result.submission.id);
      if(result.audit){loadAuditSessionState(result.audit);}else{setAuditSession(null);}
      setShowSuccess(true);
      window.dispatchEvent(new CustomEvent("gauntlex-progress"));
    }catch(error){setSubmitError(error instanceof Error?error.message:"Formal evaluation is unavailable. Please retry.");}
    finally{setRunning(false);}
  };
  const askGuide = async (prompt = guideInput) => {
    if (!prompt.trim() || guideSending) return;
    const question = prompt.trim();
    setGuideMessages(items => [...items, `You: ${question}`]);
    setGuideInput("");
    setGuideSending(true);
    try {
      const workspace = files.map(file => `File: ${file.name}\n${file.content}`).join("\n\n").slice(-18000);
      const context = `${question}\n\nHere is my current workspace:\n${workspace}${programOutput.length ? `\n\nLatest output:\n${programOutput.slice(-8).join("\n")}` : ""}`;
      if (pythonUnit && !details.content) throw new Error("The challenge instructions are still loading. Please retry in a moment.");
      const request = pythonUnit
        ? { mode: "playground", message: `Help me reason about this Python programming question with conceptual hints and questions. Do not provide a complete solution.\n\nReference specification (${subject.title}):\n${details.content.slice(0, 11000)}\n\n${context}`.slice(0, 32000) }
        : { message: context, subjectSlug: subject.slug };
      let response: {message: string};
      try {
        response = await api("/api/guide", { method: "POST", body: JSON.stringify({ message: context, subjectSlug: subject.slug }) });
      } catch (error) {
        // Older deployed catalogs do not resolve authored Python task slugs.
        // General code guidance can still use the public brief and workspace.
        if (!pythonUnit || !(error instanceof Error) || !("status" in error) || error.status !== 404) throw error;
        response = await api("/api/guide", { method: "POST", body: JSON.stringify(request) });
      }
      const reply = typeof response.message === "string" ? response.message.trim() : "";
      if (!reply) throw new Error("The AI Guide returned an empty response. Please retry.");
      setGuideMessages(items => [...items, `Guide: ${reply}`]);
    } catch (error) {
      setGuideMessages(items => [...items, `Guide error: ${error instanceof Error ? error.message : "The AI Guide is unavailable. Please retry."}`]);
    } finally { setGuideSending(false); }
  };
  const openAudit = async (submissionId = "") => {
    setAuditFeedback("");
    if(auditSession){loadAuditSessionState(auditSession);setShowAudit(true);return;}
    const id=submissionId||successfulSubmissionId||authoritativeProgress.submissions[subject.slug]?.id;
    if(!id){setSubmitError("No server-approved submission is awaiting audit.");return;}
    try{const session=await api<AuditSession>(`/api/submissions/${id}/audit-session`,{method:"POST"});loadAuditSessionState(session);setShowAudit(true);}catch(error){setSubmitError(error instanceof Error?error.message:"The audit could not be prepared.");}
  };
  const finishAudit = async () => {
    if(!auditSession)return;const question=auditSession.questions[auditStep];const answer=auditAnswers[auditStep]||"";if(answer.trim().length<12)return;
    setAuditChecking(true); setAuditFeedback("");
    try {
      const result=await api<AuditSession>(`/api/audit-sessions/${auditSession.id}/answers`,{method:"POST",body:JSON.stringify({questionId:question.id,answer})});loadAuditSessionState(result);
      const latest=result.answers?.at(-1);if(result.status==="failed"){setAuditFeedback(latest?.feedback||result.feedback||"The audit was not passed. Return to the solution and try again.");setSubmitted(false);window.dispatchEvent(new CustomEvent("gauntlex-progress"));return;}
      if(result.status==="passed"){setAuditPassed(true);setSubmitted(false);setShowAudit(false);setAuditStep(0);window.dispatchEvent(new CustomEvent("gauntlex-progress"));window.dispatchEvent(new CustomEvent("gauntlex-notifications-changed"));return;}
      setAuditFeedback(latest?.feedback||"");
    } catch (error) {
      setAuditFeedback(error instanceof Error?error.message:"The auditor is temporarily unavailable. Your answer has been kept locally; please retry.");
    } finally { setAuditChecking(false); }
  };

  if(accessState==="checking")return <div className="grid min-h-screen place-items-center bg-[#080a12] text-slate-400">Verifying task access…</div>;
  if (accessState === "locked") return <div className="grid min-h-screen place-items-center bg-[#080a12] p-6 text-center text-white"><div className="max-w-md"><div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/10"><Circle/></div><h1 className="mt-5 text-2xl font-black">This task is still locked</h1><p className="mt-3 text-sm leading-6 text-slate-400">Complete and pass the audit for the current task before opening this one.</p><Link to="/curriculum" className="mt-6 inline-flex rounded-xl bg-lime px-5 py-3 text-sm font-bold text-slate-950">Return to curriculum</Link></div></div>;
  if(accessState==="error")return <div className="grid min-h-screen place-items-center bg-[#080a12] p-6 text-center text-white"><div><h1 className="text-xl font-black">Task access could not be verified</h1><p className="mt-3 text-sm text-slate-400">{accessError || "Task access could not be checked. Please retry. Your work has not been submitted."}</p><button onClick={() => setAccessRetry(value => value + 1)} className="studio-action mt-6 rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white">Try again</button><Link to="/dashboard" className="mt-4 block text-xs text-slate-400">Back to dashboard</Link></div></div>;

  return <div className="task-workspace min-h-screen bg-[#080a12] text-slate-200 font-sans" style={{colorScheme:"dark"}}>
    {showNewFile && <Dialog label="Create a source file" dark onClose={() => setShowNewFile(false)}>
      <form onSubmit={event => { event.preventDefault(); addFile(); }}>
        <div className="border-b border-white/[.07] px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-500/15 text-violet-300"><FileText size={18}/></span><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[#BDFB47]">Workspace</p><h2 id="new-file-title" className="mt-0.5 text-lg font-black text-white">Create a source file</h2></div></div>
            <button type="button" onClick={() => setShowNewFile(false)} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-white/10 hover:text-white"><X size={17}/></button>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-400">Add another {LANGUAGE_OPTIONS.find(option => option.value === workspaceLanguage)?.label} file to this task. It will be saved with your workspace.</p>
        </div>
        <div className="px-6 py-5">
          <label htmlFor="new-source-file" className="text-[11px] font-bold text-slate-300">File name</label>
          <div className={`mt-2 flex items-center rounded-xl border bg-[#090c14] px-3 ${newFileError ? "border-red-400/60" : "border-white/10 focus-within:border-violet-500"}`}><FileText size={15} className="mr-2 shrink-0 text-slate-600"/><input id="new-source-file" autoFocus value={newFileName} onFocus={event => event.currentTarget.select()} onChange={event => { setNewFileName(event.target.value); setNewFileError(""); }} className="min-w-0 flex-1 bg-transparent py-3 text-sm font-semibold text-white outline-none placeholder:text-slate-700" placeholder={mainFileName(workspaceLanguage)} /></div>
          {newFileError ? <p className="mt-2 text-[11px] font-medium text-red-400">{newFileError}</p> : <p className="mt-2 text-[10px] text-slate-600">Letters, numbers, dots, underscores, and hyphens are supported.</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-white/[.07] bg-black/10 px-6 py-4"><button type="button" onClick={() => setShowNewFile(false)} className="rounded-xl border border-white/10 px-4 py-2.5 text-xs font-bold text-slate-300 hover:bg-white/[.06]">Cancel</button><button type="submit" className="rounded-xl bg-violet-bright px-5 py-2.5 text-xs font-black text-white shadow-[0_10px_30px_rgba(106,48,255,.25)] hover:bg-violet-500"><Plus size={14} className="mr-1.5 inline"/>Create file</button></div>
      </form>
    </Dialog>}
    <header className="sticky top-0 z-50 flex h-[58px] items-center border-b border-white/10 bg-[#0b0d16]/95 px-4 backdrop-blur-xl lg:px-8">
      <button aria-label="Open task navigation" onClick={() => setMobileNav(true)} className="mr-3 lg:hidden"><Menu /></button>
      <Link to="/dashboard"><Logo size={30} showWordmark dark /></Link>
      <nav className="ml-10 hidden gap-5 text-sm font-semibold lg:flex"><Link to="/dashboard">Learn</Link><Link to="/curriculum">Curriculum</Link><Link to="/playground">Playground</Link><Link to="/progress">Progress</Link><Link to="/community">Community</Link></nav>
      <div className="ml-auto flex items-center gap-5"><Link to="/notifications" aria-label="Open notifications"><Bell size={18}/></Link><AccountMenu dark/></div>
    </header>

    {mobileNav && <button aria-label="Close task navigation" onClick={() => setMobileNav(false)} className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"/>}
    <div className="grid min-h-[calc(100vh-58px)] lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_300px]">
      <aside ref={taskNav} role={mobileNav ? "dialog" : undefined} aria-modal={mobileNav || undefined} aria-label="Task navigation" className={`${mobileNav ? "fixed inset-y-0 left-0 z-[60] flex w-[min(300px,88vw)] flex-col" : "hidden"} border-r border-white/10 bg-[#0d0f1a] p-5 lg:row-span-2 lg:sticky lg:top-[58px] lg:flex lg:h-[calc(100vh-58px)] lg:flex-col`}>
        <button aria-label="Close task list" onClick={() => setMobileNav(false)} className="absolute right-4 top-4 lg:hidden"><X/></button>
        <Link to="/curriculum" className="flex items-center gap-3 text-sm text-slate-300"><ArrowLeft size={17}/> Back to curriculum</Link>
        <p className="mt-8 text-sm text-violet-300">{isSpecialTask ? "Special Task" : pythonUnit ? "Python Curriculum" : "01 Curriculum"}</p><h2 className="mt-2 text-xl font-black">{subject.track}</h2>
        <div className="mt-5 flex items-center gap-3 text-xs"><span>{authoritativeProgress.completed.length} completed</span><div className="h-2 flex-1 rounded-full bg-white/10"><div className="h-full rounded-full bg-lime" style={{width: `${authoritativeProgress.total ? authoritativeProgress.completed.length / authoritativeProgress.total * 100 : 0}%`}}/></div></div>
        <div className="mt-7 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">{trackTasks.map((task, index) => { const status = subjectStatus(task,authoritativeProgress); return <Link to={status === "locked" ? "#" : taskHref(task.slug)} key={task.slug} aria-disabled={status === "locked"} tabIndex={status === "locked" ? -1 : undefined} onClick={event => { if (status === "locked") event.preventDefault(); else setMobileNav(false); }} className={`flex items-center gap-3 rounded-lg px-2 py-2.5 text-xs ${task.slug === subject.slug ? "border-l-2 border-violet-400 bg-violet-500/15 pl-3 text-white" : "text-slate-400"}`}>{status === "completed" ? <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-400 text-[#08120c]"><Check size={12}/></span> : task.slug === subject.slug ? <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-bright"><Circle size={7} fill="white"/></span> : <Circle size={20}/>}<span className="w-6 text-[10px] text-slate-600">{String(index + 1).padStart(2, "0")}</span><span className="truncate">{task.title}</span></Link>;})}</div>
        <div className="mt-4 shrink-0 rounded-xl border border-white/10 bg-white/[.03] p-4"><p className="font-bold">Keep going!</p><p className="mt-1 text-xs text-slate-500">You’re making great progress.</p></div>
      </aside>

      <main className="min-w-0 p-4 lg:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-3"><h1 className="text-2xl font-black text-white">{subject.title}</h1><span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs uppercase text-emerald-300">{workspaceLanguage}</span></div><p className="mt-3 max-w-2xl text-sm text-slate-400">{subject.description}</p></div><div className="flex gap-2">{subjectIndex > 0 && <Link to={taskHref(taskPool[subjectIndex - 1].slug)} className="rounded-lg border border-white/20 px-4 py-2 text-sm"><ArrowLeft className="mr-2 inline" size={14}/>Previous</Link>}{auditPassed && nextSubject ? <Link to={taskHref(nextSubject.slug)} className="rounded-lg bg-violet-bright px-4 py-2 text-sm font-bold">Next <ArrowRight className="ml-2 inline" size={14}/></Link> : <button disabled title="Pass the audit to unlock the next task" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-slate-500">Next <ArrowRight className="ml-2 inline" size={14}/></button>}</div></div>

        <div className="mt-6 flex overflow-x-auto border-b border-white/10" aria-label="Task information">{["Description", "Examples", "Requirements", "Tips"].map(tab => <button key={tab} aria-pressed={activeInfo === tab} onClick={() => setActiveInfo(tab as ChallengeTab)} className={`shrink-0 px-4 py-3 text-sm ${activeInfo === tab ? "border-b-2 border-violet-400 bg-violet-500/10 text-white" : "text-slate-400"}`}>{tab}</button>)}</div>
        <section className="min-h-44 px-1 py-5 text-sm leading-6 text-slate-300">
          {pythonUnit ? <CurriculumBrief markdown={challengeBriefSections(details.content)[activeInfo]} taskTitle={subject.title} fallback="Loading challenge information…"/> : <>
          {activeInfo === "Description" && <><h2 className="text-base font-bold text-white">{subject.title}</h2><CurriculumBrief markdown={details.content} taskTitle={subject.title} fallback={subject.description}/>{expected && <><h3 className="mt-4 font-bold text-white">Expected output</h3><div className="mt-2 flex items-center justify-between rounded-lg border border-white/15 bg-black/20 px-4 py-3 font-mono"><span>{expected}</span><button onClick={() => navigator.clipboard.writeText(expected)} className="flex items-center gap-2 rounded-md border border-white/10 px-3 py-1 text-xs"><Clipboard size={13}/>Copy</button></div></>}</>}
          {activeInfo === "Examples" && <><h2 className="font-bold text-white">Project information</h2><p className="mt-3">Language: {subject.language}</p><p>Track: {subject.track}</p><p>Automated tests: {subject.hasAutomatedTests ? "Available" : "AI and audit evaluation"}</p></>}
          {activeInfo === "Requirements" && <p>Complete the subject brief, pass the server-owned formal tests, and demonstrate your understanding during the private AI audit.</p>}
          {activeInfo === "Tips" && <p><Lightbulb className="mr-2 inline text-yellow" size={17}/>Break the problem into smaller pieces, test each piece independently, and ask the AI Guide for a Socratic hint when you are stuck.</p>}
          </>}
        </section>

        <section className="overflow-visible rounded-xl border border-white/15 bg-[#0c0f18]">
          <div className="relative z-10 flex min-h-12 items-center justify-between gap-3 border-b border-white/10 bg-white/[.025] px-3 py-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5">
              {files.map(file => <div key={file.id} className={`group flex shrink-0 items-center rounded-lg border text-xs font-bold ${file.id === activeFileId ? "border-violet-500/30 bg-violet-500/10 text-white" : "border-transparent text-slate-500 hover:bg-white/5 hover:text-slate-300"}`}>
                <button type="button" onClick={() => setActiveFileId(file.id)} className="flex items-center gap-2 py-2 pl-3"><FileText size={14} className={file.id === activeFileId ? "text-violet-300" : "text-slate-600"}/><span>{file.name}</span></button>
                <button type="button" aria-label={`Close ${file.name}`} title={files.length === 1 ? "At least one file must remain open" : `Close ${file.name}`} onClick={() => closeFile(file.id)} className="mx-1.5 rounded p-0.5 text-slate-500 hover:bg-white/10 hover:text-white"><X size={12}/></button>
              </div>)}
              <button type="button" onClick={openNewFileDialog} title="Add source file" aria-label="Add source file" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-white/10 hover:text-white"><Plus size={15}/></button>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <SelectMenu value={workspaceLanguage} options={pythonUnit ? LANGUAGE_OPTIONS.filter(option => option.value === "python") : LANGUAGE_OPTIONS} onChange={changeLanguage} ariaLabel="Execution language" dark align="right" className="w-36" />
            </div>
          </div>
          <div className="relative z-0 h-[360px] overflow-hidden rounded-b-xl bg-[#0a0d15]">
            <Editor
              path={`${subject.slug}/${activeFile?.name || mainFileName(workspaceLanguage)}`}
              language={languageOption(workspaceLanguage)?.monaco || workspaceLanguage}
              value={code}
              onChange={value => updateActiveFile(value || "")}
              theme="vs-dark"
              options={{automaticLayout:true,fontFamily:"JetBrains Mono, monospace",fontSize:editorFontSize,lineHeight:Math.round(editorFontSize * 1.7),wordWrap:wordWrap?"on":"off",minimap:{enabled:false},bracketPairColorization:{enabled:true},tabSize:4,insertSpaces:true,scrollBeyondLastLine:false,padding:{top:14,bottom:14}}}
            />
          </div>
        </section>

        <section className="mt-3 overflow-visible rounded-xl border border-white/15 bg-[#050811]">
          <div className="relative flex items-center justify-between border-b border-white/10 px-3">
            <div className="flex">
              <button type="button" onClick={() => setTerminalTab("terminal")} className={`px-4 py-3 text-xs font-bold ${terminalTab === "terminal" ? "border-b-2 border-violet-400 text-white" : "text-slate-500 hover:text-slate-300"}`}>Terminal</button>
              <button type="button" onClick={() => setTerminalTab("output")} className={`px-4 py-3 text-xs font-bold ${terminalTab === "output" ? "border-b-2 border-violet-400 text-white" : "text-slate-500 hover:text-slate-300"}`}>Output {programOutput.length > 0 && <span className="ml-1 rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[9px] text-violet-200">{programOutput.length}</span>}</button>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowTerminalSettings(value => !value)} aria-expanded={showTerminalSettings} title="Editor settings" aria-label="Editor settings" className={`rounded-lg p-2 ${showTerminalSettings ? "bg-violet-500/20 text-violet-200" : "text-slate-500 hover:bg-white/10 hover:text-white"}`}><Settings size={16}/></button>
              <button type="button" onClick={() => { setTerminal([]); setProgramOutput([]); }} className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-slate-400 hover:bg-white/10 hover:text-white"><Trash2 size={14}/>Clear</button>
            </div>
            {showTerminalSettings && <div className="absolute right-3 top-12 z-30 w-56 rounded-xl border border-white/10 bg-[#111522] p-4 shadow-2xl">
              <div className="flex items-center justify-between"><span className="text-xs font-bold text-white">Editor settings</span><button type="button" onClick={() => setShowTerminalSettings(false)} className="text-slate-500 hover:text-white"><X size={14}/></button></div>
              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400"><span>Word wrap</span><button type="button" role="switch" aria-label="Word wrap" aria-checked={wordWrap} onClick={() => setWordWrap(value => !value)} className={`relative h-5 w-9 rounded-full transition-colors ${wordWrap ? "bg-violet-500" : "bg-white/10"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${wordWrap ? "translate-x-[18px]" : "translate-x-0.5"}`} /></button></div>
              <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-slate-400"><span>Font size</span><SelectMenu value={String(editorFontSize)} options={[12,13,14,15,16].map(size => ({ value: String(size), label: `${size}px` }))} onChange={value => setEditorFontSize(Number(value))} ariaLabel="Editor font size" dark align="right" className="w-20" /></div>
              <p className="mt-4 border-t border-white/10 pt-3 text-[10px] leading-4 text-slate-600">Settings apply immediately to every open file.</p>
            </div>}
          </div>
          <div onClick={() => { if (terminalTab === "terminal" && !window.getSelection()?.toString()) terminalInput.current?.focus(); }} className="h-40 cursor-text overflow-y-auto rounded-b-xl px-4 py-4 font-mono text-xs leading-6">
              {(terminalTab === "terminal" ? terminal : programOutput).map((line, i) => <div key={`${terminalTab}-${i}`} className={line.includes("success") || (expected && line.includes(expected)) || line.includes("exit code 0") ? "text-lime" : /error|failed|unavailable|not available/i.test(line) ? "text-red-400" : "text-slate-300"}>{line}</div>)}
              {terminalTab === "output" && programOutput.length === 0 && <div className="grid h-full place-items-center text-slate-600">No output yet.</div>}
            {terminalTab === "terminal" && <form onSubmit={event => { event.preventDefault(); void runCode(terminalCommand); }} className="flex items-center">
              <span className="mr-2 select-none text-lime">gauntlex@workspace$</span>
              <input ref={terminalInput} autoComplete="off" spellCheck={false} aria-label="Terminal command" value={terminalCommand} onChange={event => setTerminalCommand(event.target.value)} disabled={running} placeholder={running ? "Running…" : ""} className="min-w-0 flex-1 bg-transparent text-slate-100 caret-violet-400 border-0 outline-none focus-visible:outline-none focus:ring-0 placeholder:text-slate-700 disabled:cursor-wait" />
            </form>}
          </div>
        </section>
      </main>

      <aside className="lg:col-start-2 xl:col-start-auto border-t xl:border-t-0 xl:border-l border-white/10 bg-[#0b0d16] p-4">
        <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-white/[.02] p-1"><button onClick={() => setRightTab("guide")} className={`rounded-lg py-2.5 text-sm ${rightTab === "guide" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}>AI Guide</button><button onClick={() => setRightTab("notes")} className={`rounded-lg py-2.5 text-sm ${rightTab === "notes" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}>My Notes</button></div>
        {rightTab === "guide" ? <section className="mt-4 rounded-xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-center gap-3"><Sparkles className="text-lime"/><div><h2 className="font-bold text-white">Gauntlex Guide</h2><p className="text-xs text-slate-500">Always here to guide, not give answers.</p></div></div><div className="mt-5 rounded-xl bg-white/[.04] p-3 text-xs leading-6 text-slate-300">Think, explore, and build. I’ll help you with hints, concepts, and questions about {subject.title} — but I won’t give you the solution directly.</div><div className="mt-4 max-h-80 min-w-0 space-y-2 overflow-y-auto overflow-x-hidden">{guideMessages.map((m, i) => <p key={i} className={`whitespace-pre-wrap break-words rounded-lg p-2 text-xs leading-5 ${m.startsWith("You:") ? "ml-5 bg-violet-500/20" : "mr-5 bg-white/5"}`}>{m}</p>)}{guideSending && <p className="mr-5 rounded-lg bg-white/5 p-2 text-xs text-slate-500">Guide is thinking…</p>}</div><div hidden={guideMessages.length > 0} className="mt-4 space-y-2">{["What should I do first?", "Explain the logic, not the code.", "Why isn’t my output correct?", "Give me a hint"].map(q => <button key={q} onClick={() => void askGuide(q)} className="w-full rounded-xl border border-white/10 bg-violet-500/[.06] px-3 py-2.5 text-left text-xs text-slate-300 hover:border-violet-500/60">✧ &nbsp; {q}</button>)}</div><form onSubmit={e => {e.preventDefault(); void askGuide();}} className="mt-5 flex rounded-xl border border-white/10 bg-white/[.03] p-2"><input aria-label="Ask the AI Guide" value={guideInput} onChange={e => setGuideInput(e.target.value)} className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none" placeholder="Ask a question..."/><button aria-label="Send question" disabled={guideSending} className="text-violet-400 disabled:opacity-40"><Send size={19}/></button></form></section> : <section className="mt-4"><textarea aria-label="Task notes" value={notes} onChange={e => { setNotes(e.target.value); localStorage.setItem(accountStorageKey(userId, "task-note", subject.slug), e.target.value); }} className="h-80 w-full resize-none rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm outline-none focus:border-violet-500" placeholder="Write your notes for this task..."/><p className="mt-2 text-xs text-slate-500">Notes save automatically on this device.</p></section>}
        <section className="mt-4 rounded-xl border border-white/15 bg-[radial-gradient(circle_at_top_right,#2c1764,#0f101a_55%)] p-5"><h2 className="font-bold text-white">Submit Solution</h2><p className="mt-3 text-xs leading-5 text-slate-400">Ready? Submit your solution to check if it passes the tests.</p><button onClick={submit} disabled={running} className="mt-5 w-full rounded-lg bg-violet-bright py-3 text-sm font-bold text-white disabled:opacity-50"><Check className="mr-2 inline" size={16}/>{running?"Evaluating…":"Submit for Evaluation"}</button>{submitted && !auditPassed && <button onClick={() => void openAudit()} className="mt-3 w-full rounded-lg border border-violet-400 py-3 text-sm font-bold text-violet-200">Proceed with pending Audit <ArrowRight className="ml-2 inline" size={15}/></button>}{submitError && <p className="mt-3 text-xs leading-5 text-red-300">{submitError}</p>}{auditPassed && <div className="mt-4"><p className="text-xs font-bold text-lime">✓ Audit passed. {nextSubject ? "The next task is unlocked." : "You completed the final task in this sequence."}</p><Link to={nextSubject ? taskHref(nextSubject.slug) : "/curriculum"} className="mt-4 flex w-full items-center justify-center rounded-lg bg-lime py-3 text-sm font-black text-[#10130a] transition hover:bg-[#caff68] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime focus-visible:ring-offset-2 focus-visible:ring-offset-[#12121d]">{nextSubject ? "Next task" : "Back to curriculum"}<ArrowRight className="ml-2" size={16}/></Link></div>}<p className="mt-3 text-[11px] text-slate-500">Each submission creates a new formal attempt.</p></section>
      </aside>
    </div>

    {authoritativeProgress.submissions[subject.slug]?.status === "awaiting_audit" && !authoritativeProgress.submissions[subject.slug]?.auditId && !auditPassed && <button onClick={() => void openAudit()} className="fixed bottom-5 right-5 z-40 rounded-lg border border-violet-400 bg-[#121421] px-4 py-3 text-sm text-violet-200">Prepare audit questions</button>}
    {failureFeedback && <Dialog label="Tests did not pass" dark onClose={() => setFailureFeedback("")}><div className="w-full max-w-md rounded-3xl border border-red-400/35 bg-[#15131d] p-8 text-center shadow-2xl"><div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-500/15 text-red-300"><AlertTriangle size={34} strokeWidth={2.5}/></div><h2 className="mt-5 text-2xl font-black text-white">Tests didn’t pass</h2><p className="mt-3 text-sm leading-6 text-slate-300">{failureFeedback}</p><button onClick={() => setFailureFeedback("")} className="mt-6 w-full rounded-xl bg-violet-bright py-3 font-bold text-white">Back to solution</button></div></Dialog>}
    {showSuccess && <><Confetti/><Dialog label="Tests passed" dark onClose={() => setShowSuccess(false)}><div className="w-full max-w-md rounded-3xl border border-violet-500/50 bg-[#121421] p-8 text-center shadow-2xl"><div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-lime text-[#10130a]"><Check size={34} strokeWidth={3}/></div><h2 className="mt-5 text-2xl font-black text-white">All tests passed!</h2><p className="mt-3 text-sm leading-6 text-slate-400">Excellent work. Your solution passed the formal tests. Pass the audit to unlock the next task.</p><button onClick={() => {setShowSuccess(false);void openAudit(successfulSubmissionId);}} className="mt-6 w-full rounded-xl bg-violet-bright py-3 font-bold text-white">Proceed with Audit <ArrowRight className="ml-2 inline" size={17}/></button><button onClick={() => setShowSuccess(false)} className="mt-3 text-sm text-slate-400 hover:text-white">Back to task</button></div></Dialog></>}
    {showAudit && auditSession && <Dialog label="AI audit" dark wide onClose={() => { if (!auditChecking) setShowAudit(false); }}><div className="w-full max-w-xl rounded-3xl border border-white/15 bg-[#11131e] p-7"><div className="flex justify-between"><div><p className="text-xs font-bold text-violet-300">AUDIT {Math.min(auditStep + 1,auditSession.questions.length)} OF {auditSession.questions.length}</p><h2 className="mt-2 text-xl font-black text-white">Explain your solution</h2></div><button aria-label="Close audit" onClick={() => setShowAudit(false)}><X/></button></div>{auditSession.status==="failed"?<><p className="mt-6 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm leading-6 text-red-200">{auditFeedback||auditSession.feedback||"The audit was not passed. Review your implementation and submit a new attempt."}</p><button onClick={()=>setShowAudit(false)} className="mt-6 w-full rounded-lg bg-violet-bright py-3 text-sm font-bold">Return to Solve mode</button></>:<><p className="mt-6 text-sm leading-6 text-slate-300">{auditSession.questions[auditStep]?.prompt}</p><textarea aria-label="Your audit answer" value={auditAnswers[auditStep]||""} onChange={e => setAuditAnswers(items => items.map((item, i) => i === auditStep ? e.target.value : item))} className="mt-4 h-36 w-full rounded-xl border border-white/15 bg-black/20 p-4 text-sm outline-none focus:border-violet-500" placeholder="Explain in your own words..."/><p className="mt-2 text-xs text-slate-500">Your answer is evaluated securely against this submission.</p>{auditFeedback && <p className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3 text-xs leading-5 text-slate-300">{auditFeedback}</p>}<div className="mt-6 flex justify-end"><button disabled={auditChecking || (auditAnswers[auditStep]||"").trim().length < 12} onClick={() => void finishAudit()} className="rounded-lg bg-lime px-5 py-2.5 text-sm font-bold text-[#10130a] disabled:bg-white/10 disabled:text-slate-600">{auditChecking ? "Evaluating…" : auditStep + 1 === auditSession.questions.length ? "Complete audit" : "Submit answer"}</button></div></>}</div></Dialog>}
  </div>;
}
