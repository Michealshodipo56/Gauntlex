/* oxlint-disable react(set-state-in-effect) -- route changes intentionally reset task-scoped state */
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Circle,
  ExternalLink,
  Lightbulb,
  LoaderCircle,
  Menu,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Logo } from "../components/landing/Logo";
import { AccountMenu } from "../components/platform/AccountMenu";
import { renderSafeMarkdown } from "../components/platform/NoteEditor";
import { challengeBriefSections } from "../lib/challengeBrief";
import { FocusedCodeWorkspace } from "../components/typescript-course/TypeScriptCodeWorkspace";
import { type TypeScriptUnit, typescriptUnits } from "../lib/typescriptCourse";
import { loadTypeScriptUnitContent } from "../lib/typescriptCourseContent";
import { type PythonUnit, pythonUnits } from "../lib/pythonCourse";
import {
  loadPythonUnitContent,
  type PythonUnitContent,
} from "../lib/pythonCourseContent";
import { TaskWorkspace } from "./TaskWorkspace";
import { ShellTask } from "./ShellTask";
import { useApi } from "../lib/useApi";
import { useAuth } from "../lib/auth";
import { accountStorageKey } from "../lib/accountStorage";
import { type SavedProgress } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useLearningPaths } from "../lib/useLearningPaths";
import { TypeScriptPaused } from "../components/platform/TypeScriptPaused";

const INFO_TABS = ["Description", "Examples", "Requirements", "Tips"] as const;
type InfoTab = (typeof INFO_TABS)[number];

type FocusedUnit = {
  id: string;
  slug: string;
  title: string;
  objective: string;
  module: number;
  moduleTitle: string;
  order: number;
  source: string;
  sourceDifficulty: string;
  instructionPath: string | null;
  editablePath: string | null;
  instructionUrl: string;
  external: boolean;
};

export function TypeScriptTask() {
  const { courseId } = useParams();
  const { unitSlug } = useParams();
  const { activePath, isLoading } = useLearningPaths();
  if (courseId === "shell") return <ShellTask />;
  if (courseId === "typescript") return <TypeScriptPaused />;
  if (courseId !== "python") return <FocusedTask />;
  if (isLoading) return <div className="p-8 text-slate-400">Loading course…</div>;
  if (activePath !== "python" || !pythonUnits.some(unit => unit.slug === unitSlug)) return <div className="grid min-h-screen place-items-center bg-[#080b12] p-6 text-white"><div><h1 className="text-xl font-bold">Python challenge unavailable</h1><p className="mt-3 text-slate-400">Select Python as your active course and open a challenge from its curriculum.</p><Link to="/curriculum" className="mt-4 inline-block text-violet-300">Return to curriculum</Link></div></div>;
  return <TaskWorkspace key={unitSlug} />;
}

function FocusedTask() {
  const { courseId: routeCourseId, unitSlug } = useParams();
  const { userId } = useAuth();
  const owner = userId || "anonymous";
  const courseId = routeCourseId === "python" ? "python" : "typescript";
  const isPython = courseId === "python";
  const courseName = isPython ? "Python" : "TypeScript";
  const language = isPython ? "python" : "typescript";
  const pythonUnit = isPython ? pythonUnits.find((item) => item.slug === unitSlug) : undefined;
  const filename = isPython ? (pythonUnit?.filename || "main.py") : "main.ts";
  const commandHint = isPython ? `python ${filename}` : "npx tsx main.ts";
  const courseUnits: readonly FocusedUnit[] = (isPython
    ? pythonUnits
    : typescriptUnits) as unknown as readonly FocusedUnit[];
  const unit = courseUnits.find((item) => item.slug === unitSlug);
  const api = useApi();
  const navigate = useNavigate();
  const progress = useCurriculumProgress();
  const learning = useLearningPaths();
  const [content, setContent] = useState<PythonUnitContent | null>(null);
  const [contentError, setContentError] = useState("");
  const [successfulRun, setSuccessfulRun] = useState(false);
  const [sourceOpened, setSourceOpened] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completionError, setCompletionError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [activeInfo, setActiveInfo] = useState<InfoTab>("Description");
  const [rightTab, setRightTab] = useState<"guide" | "notes">("guide");
  const [code, setCode] = useState("");
  const [latestOutput, setLatestOutput] = useState("");
  const [guideInput, setGuideInput] = useState("");
  const [guideMessages, setGuideMessages] = useState<string[]>([]);
  const [guideSending, setGuideSending] = useState(false);
  const [notes, setNotes] = useState("");
  const taskNav = useRef<HTMLElement>(null);

  useEffect(() => {
    let mounted = true;
    setContent(null);
    setContentError("");
    setSuccessfulRun(false);
    setSourceOpened(false);
    setLatestOutput("");
    setCompletionError("");
    setActiveInfo("Description");
    setGuideMessages([]);
    if (!unit) return;
    setNotes(localStorage.getItem(accountStorageKey(owner, "task-note", unit.slug)) || "");
    const contentRequest = isPython
      ? loadPythonUnitContent(unit as PythonUnit)
      : loadTypeScriptUnitContent(unit as TypeScriptUnit);
    void contentRequest
      .then((value) => {
        if (!mounted) return;
        setContent(value);
        setCode(
          localStorage.getItem(
            accountStorageKey(owner, "focused-code", courseId, unit.slug, filename),
          ) || value.starterCode,
        );
      })
      .catch((error) => {
        if (mounted)
          setContentError(
            error instanceof Error
              ? error.message
              : "The authored exercise could not be loaded.",
          );
      });
    return () => {
      mounted = false;
    };
  }, [courseId, filename, isPython, unit, owner]);

  useEffect(() => {
    if (!mobileNav) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    taskNav.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      document.body.style.overflow = overflow;
    };
  }, [mobileNav]);

  if (progress.isLoading || learning.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#080a12] text-slate-400">
        <LoaderCircle className="animate-spin text-violet-400" />
      </div>
    );
  }

  if (!unit || learning.activePath !== courseId) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#080a12] px-5 text-center text-white">
        <div className="max-w-lg">
          <h1 className="text-2xl font-black">
            {learning.activePath === courseId ? "Challenge unavailable" : `${courseName} course not active`}
          </h1>
          <p className="mt-3 text-sm text-slate-400">
            {learning.activePath === courseId
              ? "This challenge is no longer in the current curriculum. Open the updated curriculum to continue."
              : `Select ${courseName} from Explore courses before opening this unit.`}
          </p>
          <Link
            to={learning.activePath === courseId ? "/curriculum" : "/learn"}
            className="mt-6 inline-flex rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold"
          >
            {learning.activePath === courseId ? "Open curriculum" : "Explore courses"}
          </Link>
        </div>
      </div>
    );
  }

  const unitStatus = (item: { slug: string }) => {
    if (progress.completed.includes(item.slug)) return "completed" as const;
    if (progress.current === item.slug || progress.unlocked.includes(item.slug))
      return "current" as const;
    return "locked" as const;
  };
  const status = unitStatus(unit);
  const moduleUnits = courseUnits.filter((item) => item.module === unit.module);
  const module = {
    title: unit.moduleTitle,
  };
  const moduleCompleted = moduleUnits.filter((item) =>
    progress.completed.includes(item.slug),
  ).length;
  const next = courseUnits[unit.order];
  const previous = courseUnits[unit.order - 2];
  const taskHref = (item: { slug: string }) =>
    `/courses/${courseId}/tasks/${item.slug}`;

  if (status === "locked") {
    return (
      <div className="grid min-h-screen place-items-center bg-[#080a12] p-6 text-center text-white">
        <div className="max-w-md">
          <Circle className="mx-auto text-slate-500" size={44} />
          <h1 className="mt-5 text-2xl font-black">
            This task is still locked
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-400">
            Complete the current {courseName} task before opening this one.
          </p>
          <Link
            to="/curriculum"
            className="mt-6 inline-flex rounded-xl bg-lime px-5 py-3 text-sm font-bold text-slate-950"
          >
            Return to curriculum
          </Link>
        </div>
      </div>
    );
  }

  const complete = async () => {
    if (completing) return;
    if (status === "completed") {
      if (next) navigate(taskHref(next));
      else navigate("/progress");
      return;
    }
    setCompleting(true);
    setCompletionError("");
    try {
      const verifiedProgress = await api<Partial<SavedProgress>>(`/api/courses/${courseId}/units/${unit.slug}/complete`, {
        method: "POST",
        body: JSON.stringify({ files: { [filename]: code } }),
      });
      progress.acceptVerifiedProgress(verifiedProgress);
      window.dispatchEvent(new Event("gauntlex-progress"));
      if (next) navigate(taskHref(next));
      else navigate("/progress");
    } catch (error) {
      setCompletionError(
        error instanceof Error
          ? error.message
          : "Could not complete this unit.",
      );
    } finally {
      setCompleting(false);
    }
  };

  const askGuide = async (prompt = guideInput) => {
    if (!prompt.trim() || guideSending) return;
    const question = prompt.trim();
    setGuideMessages((items) => [...items, `You: ${question}`]);
    setGuideInput("");
    setGuideSending(true);
    try {
      const message = [
        `I am working on the ${courseName} exercise "${unit.title}".`,
        `Objective: ${unit.objective}`,
        isPython && content ? `Challenge requirements:\n${content.instructions.slice(0, 14000)}` : "",
        question,
        `Current ${filename}:\n${code.slice(-16000)}`,
        latestOutput
          ? `Latest terminal output:\n${latestOutput.slice(-4000)}`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      const response = await api<{ message: string }>("/api/guide", {
        method: "POST",
        body: JSON.stringify({ message, subjectSlug: unit.slug }),
      });
      const reply = response.message?.trim();
      if (!reply) throw new Error("The AI Guide returned an empty response.");
      setGuideMessages((items) => [...items, `Guide: ${reply}`]);
    } catch (error) {
      setGuideMessages((items) => [
        ...items,
        `Guide error: ${error instanceof Error ? error.message : "The AI Guide is unavailable. Please retry."}`,
      ]);
    } finally {
      setGuideSending(false);
    }
  };

  const ready = status === "completed" || (isPython ? (unit.external ? sourceOpened : successfulRun) : Boolean(code.trim()));

  return (
    <div
      className="task-workspace min-h-screen bg-[#080a12] font-sans text-slate-200"
      style={{ colorScheme: "dark" }}
    >
      <header className="sticky top-0 z-50 flex h-[58px] items-center border-b border-white/10 bg-[#0b0d16]/95 px-4 backdrop-blur-xl lg:px-8">
        <button
          aria-label="Open task navigation"
          onClick={() => setMobileNav(true)}
          className="mr-3 lg:hidden"
        >
          <Menu />
        </button>
        <Link to="/dashboard">
          <Logo size={30} showWordmark dark />
        </Link>
        <nav className="ml-10 hidden gap-5 text-sm font-semibold lg:flex">
          <Link to="/dashboard">Learn</Link>
          <Link to="/curriculum">Curriculum</Link>
          <Link to="/playground">Playground</Link>
          <Link to="/progress">Progress</Link>
          <Link to="/community">Community</Link>
        </nav>
        <div className="ml-auto flex items-center gap-5">
          <Link to="/notifications" aria-label="Open notifications">
            <Bell size={18} />
          </Link>
          <AccountMenu dark />
        </div>
      </header>

      {mobileNav && (
        <button
          aria-label="Close task navigation"
          onClick={() => setMobileNav(false)}
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <div className="grid min-h-[calc(100vh-58px)] lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[220px_minmax(0,1fr)_300px]">
        <aside
          ref={taskNav}
          role={mobileNav ? "dialog" : undefined}
          aria-modal={mobileNav || undefined}
          aria-label="Task navigation"
          className={`${mobileNav ? "fixed inset-y-0 left-0 z-[60] flex w-[min(300px,88vw)] flex-col" : "hidden"} border-r border-white/10 bg-[#0d0f1a] p-5 lg:sticky lg:top-[58px] lg:row-span-2 lg:flex lg:h-[calc(100vh-58px)] lg:flex-col`}
        >
          <button
            aria-label="Close task list"
            onClick={() => setMobileNav(false)}
            className="absolute right-4 top-4 lg:hidden"
          >
            <X />
          </button>
          <Link
            to="/curriculum"
            className="flex items-center gap-3 text-sm text-slate-300"
          >
            <ArrowLeft size={17} /> Back to curriculum
          </Link>
          <p className="mt-8 text-sm text-[#75B8F5]">{courseName} Curriculum</p>
          <h2 className="mt-2 text-xl font-black">
            Module {String(unit.module).padStart(2, "0")}
          </h2>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
            {module?.title}
          </p>
          <div className="mt-5 flex items-center gap-3 text-xs">
            <span>{moduleCompleted} completed</span>
            <div className="h-2 flex-1 rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-lime"
                style={{
                  width: `${moduleUnits.length ? (moduleCompleted / moduleUnits.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
          <div className="mt-7 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
            {moduleUnits.map((item, index) => {
              const itemStatus = unitStatus(item);
              const locked = itemStatus === "locked";
              return (
                <Link
                  to={locked ? "#" : taskHref(item)}
                  key={item.slug}
                  aria-disabled={locked}
                  tabIndex={locked ? -1 : undefined}
                  onClick={(event) => {
                    if (locked) event.preventDefault();
                    else setMobileNav(false);
                  }}
                  className={`flex items-center gap-3 rounded-lg px-2 py-2.5 text-xs ${item.slug === unit.slug ? "border-l-2 border-violet-400 bg-violet-500/15 pl-3 text-white" : "text-slate-400"}`}
                >
                  {itemStatus === "completed" ? (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-400 text-[#08120c]">
                      <Check size={12} />
                    </span>
                  ) : item.slug === unit.slug ? (
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-bright">
                      <Circle size={7} fill="white" />
                    </span>
                  ) : (
                    <Circle size={20} />
                  )}
                  <span className="w-6 text-[10px] text-slate-600">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </div>
          <div className="mt-4 shrink-0 rounded-xl border border-white/10 bg-white/[.03] p-4">
            <p className="font-bold">Keep going!</p>
            <p className="mt-1 text-xs text-slate-500">
              One type at a time. Real progress.
            </p>
          </div>
        </aside>

        <main className="min-w-0 p-4 lg:p-5">
          {contentError ? (
            <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-5 text-sm text-red-200">
              {contentError}
            </div>
          ) : !content ? (
            <div className="grid min-h-[70vh] place-items-center">
              <LoaderCircle className="animate-spin text-violet-400" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-2xl font-black text-white">
                      {unit.title}
                    </h1>
                    <span className="rounded-full border border-[#3178C6]/40 bg-[#3178C6]/10 px-3 py-1 text-xs uppercase text-[#75B8F5]">
                      {courseName}
                    </span>
                  </div>
                  <p className="mt-3 max-w-2xl text-sm text-slate-400">
                    {unit.objective}
                  </p>
                </div>
                <div className="flex gap-2">
                  {previous && (
                    <Link
                      to={taskHref(previous)}
                      className="rounded-lg border border-white/20 px-4 py-2 text-sm"
                    >
                      <ArrowLeft className="mr-2 inline" size={14} /> Previous
                    </Link>
                  )}
                  {status === "completed" && next ? (
                    <Link
                      to={taskHref(next)}
                      className="rounded-lg bg-violet-bright px-4 py-2 text-sm font-bold"
                    >
                      Next <ArrowRight className="ml-2 inline" size={14} />
                    </Link>
                  ) : (
                    <button
                      disabled
                      title="Complete this task to unlock the next one"
                      className="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-slate-500"
                    >
                      Next <ArrowRight className="ml-2 inline" size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div
                className="mt-6 flex overflow-x-auto border-b border-white/10"
                aria-label="Task information"
              >
                {INFO_TABS.map((tab) => (
                  <button
                    key={tab}
                    aria-pressed={activeInfo === tab}
                    onClick={() => setActiveInfo(tab)}
                    className={`shrink-0 px-4 py-3 text-sm ${activeInfo === tab ? "border-b-2 border-violet-400 bg-violet-500/10 text-white" : "text-slate-400"}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              <section className="min-h-44 px-1 py-5 text-sm leading-6 text-slate-300">
                {isPython ? (
                  <div className="space-y-3 [&_code]:rounded [&_code]:bg-white/5 [&_code]:px-1 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-black/30 [&_pre]:p-4 [&_ul]:list-disc [&_ul]:pl-5"
                    dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(challengeBriefSections(content.instructions)[activeInfo]) }} />
                ) : activeInfo === "Description" && (
                  <>
                    <h2 className="text-base font-bold text-white">
                      {unit.title}
                    </h2>
                    <p className="mt-3">{unit.objective}</p>
                    {!unit.external && content.instructions && (
                      <details className="mt-4 rounded-xl border border-white/10 bg-white/[.025] p-4">
                        <summary className="cursor-pointer text-xs font-bold text-violet-200">
                          View the complete authored exercise
                        </summary>
                        <pre className="mt-4 max-h-72 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-5 text-slate-400">
                          {content.instructions}
                        </pre>
                      </details>
                    )}
                  </>
                )}
                {!isPython && activeInfo === "Examples" && (
                  <>
                    <h2 className="font-bold text-white">
                      Exercise information
                    </h2>
                    <p className="mt-3">Language: {courseName}</p>
                    <p>Module: {unit.module}</p>
                    <p>Exercise ID: {unit.id}</p>
                  </>
                )}
                {!isPython && activeInfo === "Requirements" && (
                  <p>
                    Complete the authored exercise in <code>{filename}</code>,
                    then run it successfully from the terminal before completing
                    the unit.
                  </p>
                )}
                {!isPython && activeInfo === "Tips" && (
                  <p>
                    <Lightbulb className="mr-2 inline text-yellow" size={17} />
                    Read compiler errors from top to bottom. Fix the first
                    mismatch, run again, and ask the AI Guide for a hint when
                    needed.
                  </p>
                )}
                {unit.external && (
                  <a
                    href={content.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setSourceOpened(true)}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200"
                  >
                    Open authored exercise <ExternalLink size={13} />
                  </a>
                )}
              </section>

              <FocusedCodeWorkspace
                courseId={courseId}
                language={language}
                filename={filename}
                commandHint={commandHint}
                languageLabel={courseName}
                unitSlug={unit.slug}
                starterCode={content.starterCode}
                onSuccessfulRun={() => setSuccessfulRun(true)}
                onCheckResult={isPython ? setSuccessfulRun : undefined}
                onSourceChange={isPython ? () => setSuccessfulRun(false) : undefined}
                onCodeChange={setCode}
                onOutputChange={setLatestOutput}
              />
            </>
          )}
        </main>

        <aside className="border-t border-white/10 bg-[#0b0d16] p-4 lg:col-start-2 xl:col-start-auto xl:border-l xl:border-t-0">
          <div className="grid grid-cols-2 rounded-xl border border-white/10 bg-white/[.02] p-1">
            <button
              onClick={() => setRightTab("guide")}
              className={`rounded-lg py-2.5 text-sm ${rightTab === "guide" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}
            >
              AI Guide
            </button>
            <button
              onClick={() => setRightTab("notes")}
              className={`rounded-lg py-2.5 text-sm ${rightTab === "notes" ? "border border-violet-500 bg-violet-500/10 text-white" : "text-slate-400"}`}
            >
              My Notes
            </button>
          </div>

          {rightTab === "guide" ? (
            <section className="mt-4 rounded-xl border border-white/10 bg-white/[.025] p-4">
              <div className="flex items-center gap-3">
                <Sparkles className="text-lime" />
                <div>
                  <h2 className="font-bold text-white">Gauntlex Guide</h2>
                  <p className="text-xs text-slate-500">
                    Always here to guide, not give answers.
                  </p>
                </div>
              </div>
              <div className="mt-5 rounded-xl bg-white/[.04] p-3 text-xs leading-6 text-slate-300">
                Think, explore, and build. I’ll help with {courseName} concepts
                and questions about {unit.title} without giving away the
                solution.
              </div>
              <div className="mt-4 max-h-80 min-w-0 space-y-2 overflow-y-auto overflow-x-hidden">
                {guideMessages.map((message, index) => (
                  <p
                    key={`${message}-${index}`}
                    className={`whitespace-pre-wrap break-words rounded-lg p-2 text-xs leading-5 ${message.startsWith("You:") ? "ml-5 bg-violet-500/20" : "mr-5 bg-white/5"}`}
                  >
                    {message}
                  </p>
                ))}
                {guideSending && (
                  <p className="mr-5 rounded-lg bg-white/5 p-2 text-xs text-slate-500">
                    Guide is thinking…
                  </p>
                )}
              </div>
              <div className="mt-4 space-y-2">
                {[
                  "What should I do first?",
                  "Explain this type error.",
                  "Help me reason about this type.",
                  "Give me a hint",
                ].map((question) => (
                  <button
                    key={question}
                    onClick={() => void askGuide(question)}
                    className="w-full rounded-xl border border-white/10 bg-violet-500/[.06] px-3 py-2.5 text-left text-xs text-slate-300 hover:border-violet-500/60"
                  >
                    ✧ &nbsp; {question}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void askGuide();
                }}
                className="mt-5 flex rounded-xl border border-white/10 bg-white/[.03] p-2"
              >
                <input
                  aria-label="Ask the AI Guide"
                  value={guideInput}
                  onChange={(event) => setGuideInput(event.target.value)}
                  className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none"
                  placeholder="Ask a question..."
                />
                <button
                  aria-label="Send question"
                  disabled={guideSending}
                  className="text-violet-400 disabled:opacity-40"
                >
                  <Send size={19} />
                </button>
              </form>
            </section>
          ) : (
            <section className="mt-4">
              <textarea
                aria-label="Task notes"
                value={notes}
                onChange={(event) => {
                  setNotes(event.target.value);
                  localStorage.setItem(
                    accountStorageKey(owner, "task-note", unit.slug),
                    event.target.value,
                  );
                }}
                className="h-80 w-full resize-none rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm outline-none focus:border-violet-500"
                placeholder="Write your notes for this task..."
              />
              <p className="mt-2 text-xs text-slate-500">
                Notes save automatically on this device.
              </p>
            </section>
          )}

          <section className="mt-4 rounded-xl border border-white/15 bg-[radial-gradient(circle_at_top_right,#2c1764,#0f101a_55%)] p-5">
            <h2 className="font-bold text-white">
              {status === "completed" ? "Unit completed" : "Complete Unit"}
            </h2>
            <p className="mt-3 text-xs leading-5 text-slate-400">
              {status === "completed"
                ? "Your progress is saved. Continue whenever you are ready."
                : !isPython
                  ? "Submit your code for the server's task-specific checks. A successful Run alone does not complete a unit."
                : unit.external
                  ? "Open the authored exercise before continuing."
                  : isPython ? "Pass the challenge checks before continuing." : "Run your solution successfully from the terminal before continuing."}
            </p>
            <button
              type="button"
              onClick={() => void complete()}
              disabled={!ready || completing}
              className="mt-5 w-full rounded-lg bg-violet-bright py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-600"
            >
              {completing ? (
                <LoaderCircle className="mr-2 inline animate-spin" size={15} />
              ) : (
                <Check className="mr-2 inline" size={15} />
              )}
              {status === "completed" ? "Continue" : "Complete and continue"}
            </button>
            {completionError && (
              <p className="mt-3 text-xs leading-5 text-red-300">
                {completionError}
              </p>
            )}
            <p className="mt-3 text-[11px] text-slate-500">
              Your progress is saved to this {courseName} course only.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
