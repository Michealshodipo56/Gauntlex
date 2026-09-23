/* oxlint-disable react(set-state-in-effect) -- route changes intentionally reset task-scoped editor state */
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Bell, Check, ChevronDown, Circle, Clipboard,
  FileText, Lightbulb, Menu, Moon, Play, Plus,
  Send, Settings, Sparkles, Trash2, X,
} from "lucide-react";
import { Logo } from "../components/landing/Logo";
import { addCodingSeconds, curriculum, getSubject, loadSubjectDetails, markAttempt, markAuditPassed, readProgress, specialTasks, subjectStatus } from "../lib/curriculum";
import { useApi } from "../lib/useApi";
import Editor from "@monaco-editor/react";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

const C_STARTER = `#include <unistd.h>

int main(void)
{
    // Write your code here

    return 0;
}`;

function starterFor(language: string) {
  if (language === "javascript" || language === "web") return `// Write your solution here\n\nfunction solution() {\n  \n}\n\nconsole.log(solution());`;
  if (language === "go") return `package main\n\nimport "fmt"\n\nfunc main() {\n    // Write your solution here\n    fmt.Println("Hello, Gauntlex!")\n}`;
  if (language === "rust") return `fn main() {\n    // Write your solution here\n    println!("Hello, Gauntlex!");\n}`;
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
  const api = useApi();
  const authoritativeProgress = useCurriculumProgress();
  const { taskSlug } = useParams();
  const subject = getSubject(taskSlug);
  const isSpecialTask = specialTasks.some(item => item.slug === subject.slug);
  const taskPool = isSpecialTask ? specialTasks : curriculum;
  const subjectIndex = taskPool.findIndex(item => item.slug === subject.slug);
  const nextSubject = taskPool[subjectIndex + 1];
  const trackTasks = taskPool.filter(item => item.track === subject.track);
  const expected = subject.slug === "printreversealphabet" ? "zyxwvutsrqponmlkjihgfedcba" : "";
  const [details, setDetails] = useState({ content: "", auditContent: "" });
  const extractedQuestions = details.auditContent.split("\n").map(line => line.replace(/^[-*#\d.()\s]+/, "").trim()).filter(line => line.endsWith("?") && line.length > 18).slice(0, 3);
  const auditQuestions = extractedQuestions.length === 3 ? extractedQuestions : [
    "Explain the main idea behind your solution and why you chose this approach?",
    "What input or edge case could cause your solution to fail, and how did you handle it?",
    "How did you verify the result and what would you improve with more time?",
  ];
  const [mobileNav, setMobileNav] = useState(false);
  const [activeInfo, setActiveInfo] = useState("Description");
  const [rightTab, setRightTab] = useState<"guide" | "notes">("guide");
  const [code, setCode] = useState(() => localStorage.getItem(`gauntlex-code-${subject.slug}`) || starterFor(subject.language));
  const [terminal, setTerminal] = useState(["Ready. Run your program to see its output."]);
  const [running, setRunning] = useState(false);
  const [guideInput, setGuideInput] = useState("");
  const [guideMessages, setGuideMessages] = useState<string[]>([]);
  const [guideSending, setGuideSending] = useState(false);
  const [notes, setNotes] = useState(() => localStorage.getItem(`gauntlex-notes-${subject.slug}`) || "");
  const [showSuccess, setShowSuccess] = useState(false);
  const [showAudit, setShowAudit] = useState(false);
  const [submitted, setSubmitted] = useState(() => readProgress().submitted.includes(subject.slug));
  const [auditStep, setAuditStep] = useState(0);
  const [auditAnswers, setAuditAnswers] = useState(["", "", ""]);
  const [auditChecking, setAuditChecking] = useState(false);
  const [auditFeedback, setAuditFeedback] = useState("");
  const [auditPassed, setAuditPassed] = useState(() => readProgress().completed.includes(subject.slug));
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    let active = true;
    // The route reuses this workspace component; reset its task-scoped UI when the subject changes.
    setDetails({ content: "", auditContent: "" });
    void loadSubjectDetails(subject).then(value => { if (active) setDetails(value); });
    setCode(localStorage.getItem(`gauntlex-code-${subject.slug}`) || starterFor(subject.language));
    setNotes(localStorage.getItem(`gauntlex-notes-${subject.slug}`) || "");
    setSubmitted(readProgress().submitted.includes(subject.slug));
    setAuditPassed(readProgress().completed.includes(subject.slug));
    setTerminal(["Ready. Run your program to see its output."]);
    setGuideMessages([]);
    setAuditStep(0);
    setAuditAnswers(["", "", ""]);
    setAuditFeedback("");
    setSubmitError("");
    return () => { active = false; };
  }, [subject]);

  useEffect(() => {
    let activeSince = document.visibilityState === "visible" ? Date.now() : 0;
    const flush = () => {
      if (!activeSince) return;
      addCodingSeconds((Date.now() - activeSince) / 1000);
      activeSince = Date.now();
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") activeSince = Date.now();
      else { flush(); activeSince = 0; }
    };
    const interval = window.setInterval(flush, 30_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flush();
    };
  }, []);

  const normalizedLanguage = subject.language === "general" ? "c" : subject.language;
  const executionLanguage = (["c","go","javascript","rust","shell"] as const).find(language => language === normalizedLanguage);
  const sourceName = normalizedLanguage === "go" ? "main.go" : normalizedLanguage === "javascript" ? "main.js" : normalizedLanguage === "rust" ? "main.rs" : normalizedLanguage === "c" ? "main.c" : "main.sh";
  const runCode = async () => {
    if (!executionLanguage) { setTerminal([`Secure execution for ${subject.language.toUpperCase()} is not configured on this deployment.`]); setSubmitError("This language needs a configured sandbox image before code can run."); return false; }
    setRunning(true);setSubmitError("");setTerminal(["gauntlex@workspace$ running in isolated sandbox…"]);
    try { const result=await api<{stdout:string;stderr:string;exitCode:number;timedOut:boolean;durationMS:number}>("/api/execute",{method:"POST",body:JSON.stringify({language:executionLanguage,files:{[sourceName]:code}})});const output=[result.stdout,result.stderr].filter(Boolean).join("\n").split("\n").filter(Boolean);setTerminal([`gauntlex@workspace$ ${executionLanguage} ${sourceName}`,...(output.length?output:["Program finished with no output."]),`Process finished with exit code ${result.exitCode} (${result.durationMS}ms)`]);return result.exitCode===0&&!result.timedOut;}catch(error){setTerminal([error instanceof Error?error.message:"Execution service is unavailable."]);return false;}finally{setRunning(false);}
  };
  const submit = async () => {
    setSubmitError("");markAttempt(subject.slug);
    const ran=await runCode();
    if (!ran) { setSubmitError("The program must compile and run successfully before formal evaluation."); return; }
    setSubmitError("Formal curriculum tests for this task are not configured on the server yet. Your code was run, but Gauntlex will not claim that it passed hidden tests.");
  };
  const askGuide = async (prompt = guideInput) => {
    if (!prompt.trim() || guideSending) return;
    const question = prompt.trim();
    setGuideMessages(items => [...items, `You: ${question}`]);
    setGuideInput("");
    setGuideSending(true);
    try {
      const response = await api<{message: string}>("/api/guide", { method: "POST", body: JSON.stringify({ message: question, subjectSlug: subject.slug, subjectContent: details.content.slice(0, 12000), attempts: readProgress().attempts[subject.slug] || 0 }) });
      setGuideMessages(items => [...items, `Guide: ${response.message}`]);
    } catch {
      setGuideMessages(items => [...items, "Guide: Break the task into one observable step. What input do you have, what exact output is required, and which smallest part can you verify first?"]);
    } finally { setGuideSending(false); }
  };
  const finishAudit = async () => {
    if (auditAnswers.some(answer => answer.trim().length < 12)) return;
    setAuditChecking(true); setAuditFeedback("");
    try {
      const result = await api<{passed: boolean; feedback: string}>("/api/audit", { method: "POST", body: JSON.stringify({ subjectSlug: subject.slug, subjectContent: details.content.slice(0, 12000), auditContent: details.auditContent.slice(0, 12000), code, questions: auditQuestions, answers: auditAnswers }) });
      if (!result.passed) { setAuditFeedback(result.feedback.replace(/^FAIL\s*/i, "")); return; }
      markAuditPassed(subject.slug); setAuditPassed(true); setShowAudit(false); setAuditStep(0);
    } catch {
      setAuditFeedback("The auditor is temporarily unavailable. Your answers have been kept; please try again.");
    } finally { setAuditChecking(false); }
  };

  if (subjectStatus(subject,authoritativeProgress) === "locked") return <div className="grid min-h-screen place-items-center bg-[#080a12] p-6 text-center text-white"><div className="max-w-md"><div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white/10"><Circle/></div><h1 className="mt-5 text-2xl font-black">This task is still locked</h1><p className="mt-3 text-sm leading-6 text-slate-400">Complete and pass the audit for the current task before opening this one.</p><Link to="/curriculum" className="mt-6 inline-flex rounded-xl bg-lime px-5 py-3 text-sm font-bold text-slate-950">Return to curriculum</Link></div></div>;

  return <div className="min-h-screen bg-[#080a12] text-slate-200 font-sans">
    <header className="sticky top-0 z-40 flex h-[58px] items-center border-b border-white/10 bg-[#0b0d16]/95 px-4 backdrop-blur-xl lg:px-8">
      <button onClick={() => setMobileNav(true)} className="mr-3 lg:hidden"><Menu /></button>
      <Link to="/dashboard"><Logo size={30} showWordmark dark /></Link>
      <nav className="ml-28 hidden gap-10 text-sm font-semibold lg:flex"><Link to="/dashboard">Learn</Link><Link to="/curriculum">Curriculum</Link><Link to="/playground">Playground</Link><Link to="/progress">Progress</Link><Link to="/community">Community</Link></nav>
      <div className="ml-auto flex items-center gap-5"><Link to="/notifications" aria-label="Open notifications"><Bell size={18}/></Link><span className="grid h-8 w-8 place-items-center rounded-full bg-violet-bright text-sm font-bold">M</span><ChevronDown size={15}/></div>
    </header>

    <div className="grid min-h-[calc(100vh-58px)] lg:grid-cols-[260px_minmax(0,1fr)_360px]">
      <aside className={`${mobileNav ? "fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col" : "hidden"} border-r border-white/10 bg-[#0d0f1a] p-5 lg:sticky lg:top-[58px] lg:flex lg:h-[calc(100vh-58px)] lg:flex-col`}>
        <button onClick={() => setMobileNav(false)} className="absolute right-4 top-4 lg:hidden"><X/></button>
        <Link to="/curriculum" className="flex items-center gap-3 text-sm text-slate-300"><ArrowLeft size={17}/> Back to curriculum</Link>
        <p className="mt-8 text-sm text-violet-300">{isSpecialTask ? "Special Task" : "01 Curriculum"}</p><h2 className="mt-2 text-xl font-black">{subject.track}</h2>
        <div className="mt-5 flex items-center gap-3 text-xs"><span>{readProgress().completed.length} completed</span><div className="h-2 flex-1 rounded-full bg-white/10"><div className="h-full rounded-full bg-lime" style={{width: `${Math.max(1, readProgress().completed.length / curriculum.length * 100)}%`}}/></div></div>
        <div className="mt-7 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">{trackTasks.map((task, index) => { const status = subjectStatus(task); return <Link to={status === "locked" ? "#" : `/tasks/${task.slug}`} key={task.slug} className={`flex items-center gap-3 rounded-lg px-2 py-2.5 text-xs ${task.slug === subject.slug ? "border-l-2 border-violet-400 bg-violet-500/15 pl-3 text-white" : "text-slate-400"}`}>{status === "completed" ? <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-400 text-[#08120c]"><Check size={12}/></span> : task.slug === subject.slug ? <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-bright"><Circle size={7} fill="white"/></span> : <Circle size={20}/>}<span className="w-6 text-[10px] text-slate-600">{String(index + 1).padStart(2, "0")}</span><span className="truncate">{task.title}</span></Link>;})}</div>
        <div className="mt-4 shrink-0 rounded-xl border border-white/10 bg-white/[.03] p-4"><p className="font-bold">Keep going!</p><p className="mt-1 text-xs text-slate-500">You’re making great progress.</p></div>
      </aside>

      <main className="min-w-0 p-4 lg:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-3"><h1 className="text-2xl font-black text-white">{subject.title}</h1><span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">{subject.language}</span></div><p className="mt-3 max-w-2xl text-sm text-slate-400">{subject.description}</p></div><div className="flex gap-2">{subjectIndex > 0 && <Link to={`/tasks/${curriculum[subjectIndex - 1].slug}`} className="rounded-lg border border-white/20 px-4 py-2 text-sm"><ArrowLeft className="mr-2 inline" size={14}/>Previous</Link>}{auditPassed && nextSubject ? <Link to={`/tasks/${nextSubject.slug}`} className="rounded-lg bg-violet-bright px-4 py-2 text-sm font-bold">Next <ArrowRight className="ml-2 inline" size={14}/></Link> : <button disabled title="Pass the audit to unlock the next task" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-slate-500">Next <ArrowRight className="ml-2 inline" size={14}/></button>}</div></div>

        <div className="mt-6 flex border-b border-white/10">{["Description", "Examples", "Requirements", "Tips"].map(tab => <button key={tab} onClick={() => setActiveInfo(tab)} className={`px-6 py-3 text-sm ${activeInfo === tab ? "border-b-2 border-violet-400 bg-violet-500/10 text-white" : "text-slate-400"}`}>{tab}</button>)}</div>
        <section className="min-h-44 px-1 py-5 text-sm leading-6 text-slate-300">
          {activeInfo === "Description" && <><h2 className="text-base font-bold text-white">Subject brief</h2><pre className="mt-3 max-h-72 overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-6 text-slate-300">{details.content || "Loading the project brief…"}</pre>{expected && <><h3 className="mt-4 font-bold text-white">Expected output</h3><div className="mt-2 flex items-center justify-between rounded-lg border border-white/15 bg-black/20 px-4 py-3 font-mono"><span>{expected}</span><button onClick={() => navigator.clipboard.writeText(expected)} className="flex items-center gap-2 rounded-md border border-white/10 px-3 py-1 text-xs"><Clipboard size={13}/>Copy</button></div></>}</>}
          {activeInfo === "Examples" && <><h2 className="font-bold text-white">Project information</h2><p className="mt-3">Language: {subject.language}</p><p>Track: {subject.track}</p><p>Automated tests: {subject.hasAutomatedTests ? "Available" : "AI and audit evaluation"}</p></>}
          {activeInfo === "Requirements" && <pre className="max-h-72 overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-6">{details.auditContent || "Complete the subject brief, produce a working implementation, and explain your decisions during the audit."}</pre>}
          {activeInfo === "Tips" && <p><Lightbulb className="mr-2 inline text-yellow" size={17}/>Break the problem into smaller pieces, test each piece independently, and ask the AI Guide for a Socratic hint when you are stuck.</p>}
        </section>

        <section className="overflow-hidden rounded-xl border border-white/15 bg-[#0c0f18]">
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[.025] px-3 py-2"><div className="flex items-center gap-2"><span className="rounded-md bg-violet-500/10 px-3 py-2 text-xs font-bold"><FileText className="mr-2 inline" size={14}/>{subject.language === "javascript" ? "solution.js" : subject.language === "go" ? "main.go" : subject.language === "rust" ? "main.rs" : subject.language === "shell" ? "solution.sh" : "main.c"}</span><X size={14}/><Plus size={15}/></div><div className="flex items-center gap-2"><Moon size={16}/><button className="rounded-lg border border-white/15 px-3 py-2 text-xs">{subject.language.toUpperCase()} <ChevronDown className="ml-2 inline" size={13}/></button><button onClick={runCode} disabled={running} className="rounded-lg bg-violet-bright px-5 py-2 text-xs font-bold"><Play className="mr-2 inline" size={13} fill="currentColor"/>{running ? "Running..." : "Run"}</button></div></div>
        <div className="h-[360px] overflow-hidden bg-[#0a0d15]"><Editor path={`${subject.slug}.${subject.language === "javascript" ? "js" : subject.language === "shell" ? "sh" : subject.language === "go" ? "go" : subject.language === "rust" ? "rs" : "c"}`} language={subject.language === "general" ? "c" : subject.language === "web" ? "javascript" : subject.language} value={code} onChange={value => {const next=value||"";setCode(next);localStorage.setItem(`gauntlex-code-${subject.slug}`,next);}} theme="vs-dark" options={{automaticLayout:true,fontFamily:"JetBrains Mono, monospace",fontSize:13,lineHeight:22,minimap:{enabled:false},bracketPairColorization:{enabled:true},tabSize:4,insertSpaces:true,scrollBeyondLastLine:false,padding:{top:14,bottom:14}}}/></div>
        </section>

        <section className="mt-3 overflow-hidden rounded-xl border border-white/15 bg-[#050811]"><div className="flex items-center justify-between border-b border-white/10 px-3"><div className="flex"><button className="border-b-2 border-violet-400 px-4 py-3 text-xs font-bold text-white">Terminal</button><button className="px-4 py-3 text-xs text-slate-500">Output</button></div><div className="flex gap-4"><Settings size={16}/><button onClick={() => setTerminal([])} className="flex items-center gap-2 text-xs"><Trash2 size={14}/>Clear</button></div></div><div className="h-40 overflow-y-auto p-4 font-mono text-xs leading-6">{terminal.map((line, i) => <div key={i} className={line.includes("success") || (expected && line.includes(expected)) || line.includes("exit code 0") ? "text-lime" : "text-slate-300"}>{line}</div>)}</div></section>
      </main>

      <aside className="border-l border-white/10 bg-[#0b0d16] p-4">
        <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-white/[.02] p-1"><button onClick={() => setRightTab("guide")} className={`rounded-lg py-2.5 text-sm ${rightTab === "guide" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}>AI Guide</button><button onClick={() => setRightTab("notes")} className={`rounded-lg py-2.5 text-sm ${rightTab === "notes" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}>My Notes</button></div>
        {rightTab === "guide" ? <section className="mt-4 rounded-xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-center gap-3"><Sparkles className="text-lime"/><div><h2 className="font-bold text-white">Gauntlex Guide</h2><p className="text-xs text-slate-500">Always here to guide, not give answers.</p></div></div><div className="mt-5 rounded-xl bg-white/[.04] p-3 text-xs leading-6 text-slate-300">Think, explore, and build. I’ll help you with hints, concepts, and questions about {subject.title} — but I won’t give you the solution directly.</div><div className="mt-4 max-h-40 space-y-2 overflow-y-auto">{guideMessages.map((m, i) => <p key={i} className={`rounded-lg p-2 text-xs ${m.startsWith("You:") ? "ml-5 bg-violet-500/20" : "mr-5 bg-white/5"}`}>{m}</p>)}{guideSending && <p className="mr-5 rounded-lg bg-white/5 p-2 text-xs text-slate-500">Guide is thinking…</p>}</div><div className="mt-4 space-y-2">{["What should I do first?", "Explain the logic, not the code.", "Why isn’t my output correct?", "Give me a hint"].map(q => <button key={q} onClick={() => void askGuide(q)} className="w-full rounded-xl border border-white/10 bg-violet-500/[.06] px-3 py-2.5 text-left text-xs text-slate-300 hover:border-violet-500/60">✧ &nbsp; {q}</button>)}</div><form onSubmit={e => {e.preventDefault(); void askGuide();}} className="mt-5 flex rounded-xl border border-white/10 bg-white/[.03] p-2"><input value={guideInput} onChange={e => setGuideInput(e.target.value)} className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none" placeholder="Ask a question..."/><button disabled={guideSending} className="text-violet-400 disabled:opacity-40"><Send size={19}/></button></form></section> : <section className="mt-4"><textarea value={notes} onChange={e => { setNotes(e.target.value); localStorage.setItem(`gauntlex-notes-${subject.slug}`, e.target.value); }} className="h-80 w-full resize-none rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm outline-none focus:border-violet-500" placeholder="Write your notes for this task..."/><p className="mt-2 text-xs text-slate-500">Notes save automatically on this device.</p></section>}
        <section className="mt-4 rounded-xl border border-white/15 bg-[radial-gradient(circle_at_top_right,#2c1764,#0f101a_55%)] p-5"><h2 className="font-bold text-white">Submit Solution</h2><p className="mt-3 text-xs leading-5 text-slate-400">Ready? Submit your solution to check if it passes the tests.</p><button onClick={submit} className="mt-5 w-full rounded-lg bg-violet-bright py-3 text-sm font-bold text-white"><Check className="mr-2 inline" size={16}/>Submit for Evaluation</button>{submitted && !auditPassed && <button onClick={() => setShowAudit(true)} className="mt-3 w-full rounded-lg border border-violet-400 py-3 text-sm font-bold text-violet-200">Proceed with pending Audit <ArrowRight className="ml-2 inline" size={15}/></button>}{submitError && <p className="mt-3 text-xs leading-5 text-red-300">{submitError}</p>}{auditPassed && <p className="mt-3 text-xs font-bold text-lime">✓ Audit passed. The next task is unlocked.</p>}<p className="mt-3 text-[11px] text-slate-500">You can still make changes after submitting.</p></section>
      </aside>
    </div>

    {showSuccess && <><Confetti/><div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 p-4 backdrop-blur-sm"><div className="w-full max-w-md rounded-3xl border border-violet-500/50 bg-[#121421] p-8 text-center shadow-2xl"><div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-lime text-[#10130a]"><Check size={34} strokeWidth={3}/></div><h2 className="mt-5 text-2xl font-black text-white">All tests passed!</h2><p className="mt-3 text-sm leading-6 text-slate-400">Excellent work. Your solution produced the expected output. Pass the audit to unlock the next task.</p><button onClick={() => {setShowSuccess(false); setShowAudit(true);}} className="mt-6 w-full rounded-xl bg-violet-bright py-3 font-bold text-white">Proceed with Audit <ArrowRight className="ml-2 inline" size={17}/></button><button onClick={() => setShowSuccess(false)} className="mt-3 text-sm text-slate-400 hover:text-white">I’ll come back later</button></div></div></>}
    {showAudit && <div className="fixed inset-0 z-[90] grid place-items-center bg-black/80 p-4 backdrop-blur-sm"><div className="w-full max-w-xl rounded-3xl border border-white/15 bg-[#11131e] p-7"><div className="flex justify-between"><div><p className="text-xs font-bold text-violet-300">AUDIT {auditStep + 1} OF 3</p><h2 className="mt-2 text-xl font-black text-white">Explain your solution</h2></div><button onClick={() => setShowAudit(false)}><X/></button></div><p className="mt-6 text-sm leading-6 text-slate-300">{auditQuestions[auditStep]}</p><textarea value={auditAnswers[auditStep]} onChange={e => setAuditAnswers(items => items.map((item, i) => i === auditStep ? e.target.value : item))} className="mt-4 h-36 w-full rounded-xl border border-white/15 bg-black/20 p-4 text-sm outline-none focus:border-violet-500" placeholder="Explain in your own words..."/><p className="mt-2 text-xs text-slate-500">Give a clear answer of at least 12 characters.</p>{auditFeedback && <p className="mt-3 rounded-lg border border-red-400/20 bg-red-500/10 p-3 text-xs leading-5 text-red-200">{auditFeedback}</p>}<div className="mt-6 flex justify-between"><button onClick={() => setAuditStep(Math.max(0, auditStep - 1))} disabled={auditStep === 0 || auditChecking} className="text-sm disabled:text-slate-700">Previous</button>{auditStep < 2 ? <button disabled={auditAnswers[auditStep].trim().length < 12} onClick={() => setAuditStep(auditStep + 1)} className="rounded-lg bg-violet-bright px-5 py-2.5 text-sm font-bold disabled:bg-white/10 disabled:text-slate-600">Next question</button> : <button disabled={auditChecking || auditAnswers.some(a => a.trim().length < 12)} onClick={() => void finishAudit()} className="rounded-lg bg-lime px-5 py-2.5 text-sm font-bold text-[#10130a] disabled:bg-white/10 disabled:text-slate-600">{auditChecking ? "Evaluating…" : "Pass audit & unlock next"}</button>}</div></div></div>}
  </div>;
}
