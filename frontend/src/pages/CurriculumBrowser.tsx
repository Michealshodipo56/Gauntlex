import { useCourseCurriculum, taskHref } from "../lib/useCourseCurriculum";
import {
  ArrowRight,
  Bell,
  Blocks,
  BookOpen,
  BrainCircuit,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  Code2,
  Database,
  ExternalLink,
  FileCode2,
  FileText,
  Globe2,
  GraduationCap,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Play,
  Puzzle,
  Search,
  ShieldCheck,
  Sparkles,
  TerminalSquare,
  Trophy,
  Type,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "../components/landing/Logo";
import { subjectStatus, type CurriculumSubject } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useUser } from "../lib/auth";
import { AccountMenu } from "../components/platform/AccountMenu";
import { SelectMenu } from "../components/platform/SelectMenu";
import { ProgressState } from "../components/platform/ProgressState";
import { useLearningPaths } from "../lib/useLearningPaths";
import { TypeScriptPaused } from "../components/platform/TypeScriptPaused";

// ── Types ──────────────────────────────────────────────────────────────────
type ModStatus = "completed" | "current" | "locked";
interface Mod {
  id: number;
  title: string;
  tasks: number;
  status: ModStatus;
  description: string;
}

interface TaskCategory {
  id: string;
  title: string;
  description: string;
  Icon: LucideIcon;
  accent: string;
  tasks: CurriculumSubject[];
  status: ModStatus;
}

const CATEGORY_DEFINITIONS: Array<Omit<TaskCategory, "tasks" | "status"> & { matches: RegExp }> = [
  { id: "algorithms", title: "Algorithms", description: "Search, sort, recursion, optimization, and step-by-step solutions.", Icon: BrainCircuit, accent: "#BDFB47", matches: /algorithm|sort|search|recurs|path|range|optimizer|combin|fibonacci/ },
  { id: "maths", title: "Maths & Numbers", description: "Arithmetic, primes, powers, statistics, and number transformations.", Icon: Calculator, accent: "#FFD928", matches: /math|number|nbr|digit|prime|factor|power|sqrt|square|sum|div|mod|gcd|lcm|stat/ },
  { id: "logic", title: "Logic & Problem Solving", description: "Conditions, validation, puzzles, and reasoning challenges.", Icon: Puzzle, accent: "#A47FFF", matches: /logic|boolean|check|condition|bracket|sudoku|queen|collatz|match|compare|if|is[a-z]/ },
  { id: "data", title: "Data Structures", description: "Arrays, slices, maps, linked lists, trees, stacks, and queues.", Icon: Database, accent: "#31D6B5", matches: /array|slice|map|list|tree|btree|stack|queue|node|data structure/ },
  { id: "text", title: "Text & Strings", description: "Strings, runes, words, formatting, parsing, and text output.", Icon: Type, accent: "#60A5FA", matches: /string|rune|word|text|print|alpha|ascii|concat|split|case|character|letter/ },
  { id: "web", title: "Web & APIs", description: "HTTP, APIs, servers, browser experiences, and full applications.", Icon: Globe2, accent: "#F472B6", matches: /web|api|http|server|forum|groupie|request|response|html|css|dom/ },
  { id: "systems", title: "Systems & Tools", description: "Files, memory, bits, terminals, Git, and developer tooling.", Icon: TerminalSquare, accent: "#FB923C", matches: /file|memory|bit|terminal|shell|git|system|process|pointer|docker|tool/ },
  { id: "foundations", title: "Programming Foundations", description: "Core syntax, functions, variables, loops, and essential practice.", Icon: Code2, accent: "#6A30FF", matches: /.*/ },
];

function buildTaskCategories(tasks: CurriculumSubject[], progress: ReturnType<typeof useCurriculumProgress>) {
  const buckets = new Map(CATEGORY_DEFINITIONS.map(category => [category.id, [] as CurriculumSubject[]]));
  tasks.forEach(task => {
    const searchable = `${task.slug} ${task.title} ${task.description} ${task.sourcePath}`.toLowerCase();
    const category = CATEGORY_DEFINITIONS.find(definition => definition.matches.test(searchable)) || CATEGORY_DEFINITIONS.at(-1)!;
    buckets.get(category.id)!.push(task);
  });

  return CATEGORY_DEFINITIONS.map(definition => {
    const categoryTasks = buckets.get(definition.id) || [];
    const statuses = categoryTasks.map(task => subjectStatus(task, progress));
    const status: ModStatus = categoryTasks.length > 0 && statuses.every(value => value === "completed")
      ? "completed"
      : statuses.some(value => value === "completed" || value === "current" || value === "submitted" || value === "auditing")
        ? "current"
        : "locked";
    return { ...definition, tasks: categoryTasks, status };
  }).filter(category => category.tasks.length > 0);
}

// ── Node geometry ─────────────────────────────────────────────────────────
type NodeKey = number | "start" | "complete";
type NodePosition = { x: number; y: number };
const NW = 156;
const NH = 82;

function buildNodePositions(moduleCount: number) {
  const positions = new Map<NodeKey, NodePosition>();
  positions.set("start", { x: 172, y: 8 });
  Array.from({ length: moduleCount }, (_, index) => {
    const x = index === 0 ? 172 : index % 2 === 1 ? 48 : 297;
    positions.set(index + 1, { x, y: 126 + index * 124 });
  });
  positions.set("complete", { x: 172, y: 126 + moduleCount * 124 });
  return positions;
}

// ── SVG Map Connections ────────────────────────────────────────────────────
function MapConnectors({ modules, positions, height }: { modules: Mod[]; positions: Map<NodeKey, NodePosition>; height: number }) {
  const lime   = "#BDFB47";
  const purple = "#6A30FF";
  const dim    = "rgba(255,255,255,0.15)";
  const centerX = (key: NodeKey) => (positions.get(key)?.x || 0) + NW / 2;
  const top = (key: NodeKey) => positions.get(key)?.y || 0;
  const bottom = (key: NodeKey) => top(key) + (key === "start" ? 58 : NH);
  const keys: NodeKey[] = ["start", ...modules.map(module => module.id), "complete"];

  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none"
      viewBox={`0 0 500 ${height}`}
      preserveAspectRatio="none"
    >
      {keys.slice(0, -1).map((key, index) => {
        const next = keys[index + 1];
        const completed = key === "start" || (typeof key === "number" && modules[key - 1]?.status === "completed");
        const current = typeof next === "number" && modules[next - 1]?.status === "current";
        return <path key={`${key}-${next}`}
          d={`M${centerX(key)} ${bottom(key)} C${centerX(key)} ${bottom(key) + 28} ${centerX(next)} ${top(next) - 28} ${centerX(next)} ${top(next)}`}
          stroke={completed ? lime : current ? purple : dim} strokeWidth={completed || current ? 2 : 1.5}
          fill="none" opacity={completed || current ? .8 : 1} strokeDasharray="5 4" />;
      })}

      {/* Connector dots */}
      {modules.map(mod => (
        <circle key={mod.id} cx={centerX(mod.id)} cy={top(mod.id)} r="4"
          fill={mod.status === "completed" ? lime : mod.status === "current" ? purple : "#2a2d3e"}
          stroke={mod.status === "completed" ? lime : mod.status === "current" ? purple : "#444"}
          strokeWidth="1.5" />
      ))}
    </svg>
  );
}

// ── Module Node ────────────────────────────────────────────────────────────
function ModuleNode({
  mod, pos, isSelected, onClick,
}: { mod: Mod; pos: NodePosition; isSelected: boolean; onClick: () => void }) {
  const s   = mod.status;

  const borderCls =
    isSelected ? "border-[#6A30FF] shadow-[0_0_0_3px_rgba(106,48,255,0.3)]" :
    s === "completed" ? "border-[#BDFB47]/25" :
    s === "current"   ? "border-[#6A30FF]/60" :
                        "border-white/10";
  const bgCls =
    isSelected ? "bg-[#150d35]" :
    s === "current"  ? "bg-[#12092e]" :
    s === "completed"? "bg-[#0e1420]" :
                       "bg-[#0e1220]";

  return (
    <button
      onClick={onClick}
      style={{ left: pos.x, top: pos.y, width: NW, height: NH }}
      className={`absolute rounded-2xl border ${borderCls} ${bgCls} p-3.5 text-left transition-all hover:scale-[1.03] hover:border-[#6A30FF]/50`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
          Module {mod.id}
        </span>
        {s === "completed" && (
          <div className="h-5 w-5 rounded-full bg-[#BDFB47] flex items-center justify-center shrink-0">
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M2 5l2.5 2.5L8 2.5" stroke="#11121B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
        )}
        {s === "current" && (
          <div className="relative h-5 w-5 shrink-0">
            <div className="absolute inset-0 rounded-full bg-[#6A30FF]/50 animate-ping" />
            <div className="relative h-5 w-5 rounded-full bg-[#6A30FF] flex items-center justify-center">
              <Play size={9} fill="white" className="text-white ml-0.5" />
            </div>
          </div>
        )}
        {s === "locked" && (
          <div className="h-5 w-5 rounded-full bg-white/10 flex items-center justify-center shrink-0">
            <Lock size={9} className="text-slate-500" />
          </div>
        )}
      </div>
      <p className="font-bold text-xs text-white leading-tight" title={mod.title}>{mod.title}</p>
      <p className="text-[11px] text-slate-500 mt-0.5">{mod.tasks} tasks</p>
    </button>
  );
}

// ── Start / Complete nodes ─────────────────────────────────────────────────
function StartNode({ pos }: { pos: NodePosition }) {
  return (
    <div
      style={{ left: pos.x, top: pos.y, width: NW }}
      className="absolute flex items-center gap-3 rounded-2xl border border-[#BDFB47]/40 bg-[#BDFB47]/10 px-4 py-3"
    >
      <div className="h-8 w-8 rounded-xl bg-[#BDFB47]/20 flex items-center justify-center shrink-0">
        <Play size={14} fill="#BDFB47" className="text-[#BDFB47] ml-0.5" />
      </div>
      <div>
        <p className="font-black text-white text-sm leading-none">Start</p>
        <p className="text-[11px] text-slate-400 mt-0.5">Get Started</p>
      </div>
    </div>
  );
}

function TrackEndNode({ pos, nextTrack, onNext }: { pos: NodePosition; nextTrack?: string; onNext: () => void }) {
  const nextLabel = nextTrack?.replace(/ Piscine$/, "");
  return (
    <button
      type="button"
      onClick={onNext}
      disabled={!nextTrack}
      style={{ left: pos.x, top: pos.y, width: NW }}
      className="absolute flex items-center gap-3 rounded-2xl border border-[#6A30FF]/40 bg-[#150d35] px-4 py-3 text-left transition hover:border-[#A47FFF] hover:bg-[#1c1044] disabled:border-white/10 disabled:bg-[#0e1220]"
    >
      <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${nextTrack ? "bg-[#6A30FF]/25" : "bg-amber-400/15"}`}>
        {nextTrack ? <ArrowRight size={14} className="text-[#A47FFF]" /> : <Trophy size={14} className="text-amber-400" />}
      </div>
      <div>
        <p className="font-black text-white text-sm leading-none">{nextTrack ? "Next" : "Complete"}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">{nextLabel || "You did it!"}</p>
      </div>
    </button>
  );
}

const CATEGORY_POSITIONS: NodePosition[] = [
  { x: 172, y: 18 }, { x: 28, y: 160 }, { x: 316, y: 160 }, { x: 28, y: 330 },
  { x: 316, y: 330 }, { x: 28, y: 500 }, { x: 316, y: 500 }, { x: 172, y: 650 },
];

function CategoryGraph({ categories, selected, onSelect }: { categories: TaskCategory[]; selected: string; onSelect: (id: string) => void }) {
  const height = 760;
  const hub = { x: 250, y: 408 };
  return (
    <div className="relative w-[500px] max-w-full" style={{ height }}>
      <svg viewBox={`0 0 500 ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        {categories.map((category, index) => {
          const pos = CATEGORY_POSITIONS[index] || { x: index % 2 ? 28 : 316, y: 650 + index * 125 };
          const endX = pos.x + NW / 2;
          const endY = pos.y + NH / 2;
          return <line key={category.id} x1={hub.x} y1={hub.y} x2={endX} y2={endY} stroke={category.status === "completed" ? "#BDFB47" : category.status === "current" ? "#6A30FF" : "rgba(255,255,255,.13)"} strokeWidth={category.status === "locked" ? 1.2 : 2} strokeDasharray="5 5" />;
        })}
      </svg>
      <div className="absolute left-[214px] top-[372px] z-10 grid h-[72px] w-[72px] place-items-center rounded-full border border-[#6A30FF]/50 bg-[#12092e] shadow-[0_0_40px_rgba(106,48,255,.24)]">
        <Blocks size={26} className="text-[#BDFB47]" />
      </div>
      {categories.map((category, index) => {
        const pos = CATEGORY_POSITIONS[index] || { x: index % 2 ? 28 : 316, y: 650 + index * 125 };
        const active = selected === category.id;
        const { Icon } = category;
        return (
          <button
            key={category.id}
            onClick={() => onSelect(category.id)}
            style={{ left: pos.x, top: pos.y, width: NW, height: NH, borderColor: active ? category.accent : undefined }}
            className={`absolute z-20 rounded-2xl border p-3 text-left transition-all hover:-translate-y-1 ${active ? "bg-[#15102b] shadow-[0_0_0_3px_rgba(106,48,255,.2)]" : "border-white/10 bg-[#0e1220] hover:border-white/25"}`}
          >
            <div className="flex items-center justify-between">
              <span className="grid h-7 w-7 place-items-center rounded-lg" style={{ color: category.accent, backgroundColor: `${category.accent}18` }}><Icon size={14} /></span>
              {category.status === "completed" ? <CheckCircle2 size={15} className="text-[#BDFB47]" /> : category.status === "current" ? <Play size={14} fill="#A47FFF" className="text-[#A47FFF]" /> : <Lock size={13} className="text-slate-600" />}
            </div>
            <p className="mt-2 truncate text-xs font-extrabold text-white">{category.title}</p>
            <p className="text-[10px] text-slate-500">{category.tasks.length} tasks</p>
          </button>
        );
      })}
    </div>
  );
}

const RESOURCE_GROUPS: Array<{ title: string; description: string; Icon: LucideIcon; accent: string; items: Array<{ name: string; detail: string; href?: string }> }> = [
  {
    title: "Learning resources", description: "Everything provided with each curriculum task.", Icon: BookOpen, accent: "#BDFB47",
    items: [
      { name: "01-edu subject briefs", detail: "The official task description, examples, and expected behavior." },
      { name: "Audit checklists", detail: "The verification criteria used by Gauntlex AI Auditor." },
      { name: "Automated test suites", detail: "Available for supported JavaScript, DOM, and shell exercises." },
      { name: "AI Guide", detail: "Contextual hints and explanations without revealing the complete answer." },
      { name: "AI Auditor", detail: "Audit questions and evidence checks required before the next task unlocks." },
    ],
  },
  {
    title: "Workspace tools", description: "The tools available while learning and building.", Icon: Wrench, accent: "#A47FFF",
    items: [
      { name: "Monaco code editor", detail: "Syntax highlighting, language support, and familiar editor controls.", href: "https://microsoft.github.io/monaco-editor/" },
      { name: "Secure execution sandbox", detail: "Runs supported code away from the browser in an isolated environment." },
      { name: "Integrated terminal", detail: "Shows compiler output, program output, test results, and execution time." },
      { name: "Notebook", detail: "Save course notes, snippets, questions, and key takeaways." },
      { name: "Git & GitHub workflow", detail: "Version and share project work using the standard developer workflow.", href: "https://docs.github.com/en/get-started/start-your-journey/about-github-and-git" },
    ],
  },
  {
    title: "Platform services", description: "Services that keep identity, learning history, and collaboration connected.", Icon: Sparkles, accent: "#F472B6",
    items: [
      { name: "Account and social sign-in", detail: "Secure email, Google, and GitHub authentication with synced profile details." },
      { name: "Progress and streak tracking", detail: "Completed work, audits, coding time, XP, and active learning days." },
      { name: "Notifications", detail: "Task, audit, progress, mention, and platform updates." },
      { name: "Community and achievements", detail: "Leaderboard progress, earned achievements, and learner discovery." },
    ],
  },
  {
    title: "Developer references", description: "Primary documentation for the technologies used in the curriculum.", Icon: FileCode2, accent: "#60A5FA",
    items: [
      { name: "Go documentation", detail: "Language tour, packages, standard library, and tooling.", href: "https://go.dev/doc/" },
      { name: "MDN Web Docs", detail: "JavaScript, browser APIs, HTML, and CSS references.", href: "https://developer.mozilla.org/" },
      { name: "Git documentation", detail: "Version control concepts, commands, and reference material.", href: "https://git-scm.com/doc" },
      { name: "Rust documentation", detail: "The Rust Book, standard library, and Cargo guidance.", href: "https://www.rust-lang.org/learn" },
    ],
  },
  {
    title: "Platform requirements", description: "What learners need for the best experience.", Icon: ShieldCheck, accent: "#31D6B5",
    items: [
      { name: "Modern browser", detail: "Latest Chrome, Firefox, Edge, or Safari with JavaScript enabled." },
      { name: "Stable internet", detail: "Required for sign-in, saving progress, AI guidance, and code execution." },
      { name: "Gauntlex account", detail: "Required to sync progress, notes, submissions, and audit history." },
      { name: "No local compiler required", detail: "Supported languages run through the hosted secure execution service." },
    ],
  },
];

function ResourceLibrary() {
 const { activePath } = useLearningPaths();
 const groups = activePath === "python" ? RESOURCE_GROUPS.map(group => group.title === "Learning resources" ? {...group, items: [
 {name:"Gauntlex Python challenge briefs",detail:"Authored descriptions, requirements, examples, and tips for all 409 Python challenges."},
 {name:"Python starter files",detail:"Each challenge provides its main.py or solution.py starting point."},
 {name:"Automated Python checks",detail:"Server-owned checks verify the authored requirements before the private audit."},
 {name:"AI Guide and Auditor",detail:"Get contextual hints, then explain your submitted implementation in the audit."}
 ]} : group.title === "Developer references" ? {...group,items:[
 {name:"Python tutorial",detail:"Language foundations and practical examples.",href:"https://docs.python.org/3/tutorial/"},
 {name:"Python standard library",detail:"Built-in modules, data types, and tools.",href:"https://docs.python.org/3/library/"},
 {name:"pytest documentation",detail:"Understand assertions, fixtures, and test results.",href:"https://docs.pytest.org/"}
 ]} : group) : activePath === "shell" ? RESOURCE_GROUPS.map(group => group.title === "Learning resources" ? {...group, items: [
 {name:"Gauntlex Shell task briefs",detail:"Authored descriptions, requirements, examples, and tips for all 76 Shell tasks, in their authored order."},
 {name:"Task workspace and terminal",detail:"Create the files each task needs, run permitted commands in an isolated sandbox, and read stdout, stderr, and exit status."},
 {name:"Server-owned Shell checks",detail:"Your deliverable files are checked by the server in a fresh sandbox before the private audit; a clean exit alone never completes a task."},
 {name:"AI Guide and Auditor",detail:"Get contextual hints, then explain your submitted script in the audit."}
 ]} : group.title === "Developer references" ? {...group,items:[
 {name:"GNU Bash manual",detail:"The reference for quoting, expansion, redirection, and scripting.",href:"https://www.gnu.org/software/bash/manual/bash.html"},
 {name:"GNU Coreutils manual",detail:"ls, cp, sort, cut, and the other everyday commands.",href:"https://www.gnu.org/software/coreutils/manual/coreutils.html"},
 {name:"ShellCheck wiki",detail:"Explanations of common scripting mistakes.",href:"https://www.shellcheck.net/wiki/"}
 ]} : group) : RESOURCE_GROUPS;
  return (
    <div className="grid gap-4 px-8 pb-10 md:grid-cols-2">
      {groups.map(group => {
        const { Icon } = group;
        return <article key={group.title} className="rounded-2xl border border-white/[.08] bg-[#0d111b] p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ color: group.accent, backgroundColor: `${group.accent}18` }}><Icon size={19} /></span>
            <div><h3 className="text-sm font-black text-white">{group.title}</h3><p className="mt-1 text-[11px] leading-5 text-slate-500">{group.description}</p></div>
          </div>
          <div className="mt-4 space-y-2">
            {group.items.map(item => {
              const content = <><span><span className="block text-xs font-bold text-slate-200">{item.name}</span><span className="mt-0.5 block text-[10px] leading-4 text-slate-500">{item.detail}</span></span>{item.href && <ExternalLink size={13} className="shrink-0 text-slate-600" />}</>;
              return item.href ? <a key={item.name} href={item.href} target="_blank" rel="noreferrer" className="flex items-start justify-between gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-3 hover:border-white/15 hover:bg-white/[.05]">{content}</a> : <div key={item.name} className="flex items-start justify-between gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-3">{content}</div>;
            })}
          </div>
        </article>;
      })}
    </div>
  );
}

function CertificateComingSoon() {
  return <div className="flex flex-1 items-center justify-center px-8 pb-12">
    <div className="relative w-full max-w-xl overflow-hidden rounded-3xl border border-[#6A30FF]/30 bg-gradient-to-br from-[#17102f] via-[#0e1220] to-[#10170f] p-9 text-center shadow-[0_30px_90px_rgba(0,0,0,.35)]">
      <div className="absolute -right-14 -top-14 h-40 w-40 rounded-full bg-[#BDFB47]/10 blur-3xl" />
      <div className="absolute -bottom-16 -left-12 h-44 w-44 rounded-full bg-[#6A30FF]/20 blur-3xl" />
      <span className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-[#BDFB47]/25 bg-[#BDFB47]/10"><GraduationCap size={30} className="text-[#BDFB47]" /></span>
      <p className="relative mt-6 text-[10px] font-bold uppercase tracking-[.28em] text-[#BDFB47]">Coming soon</p>
      <h3 className="relative mt-2 text-3xl font-black">Gauntlex Certificates</h3>
      <p className="relative mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">Verified certificates will recognize completed learning paths, successful submissions, and passed AI audits.</p>
      <div className="relative mt-7 grid gap-2 text-left sm:grid-cols-3">
        {["Finish the path", "Pass every audit", "Verify your skills"].map((label, index) => <div key={label} className="rounded-xl border border-white/[.07] bg-white/[.035] p-3"><span className="text-[10px] font-black text-[#A47FFF]">0{index + 1}</span><p className="mt-1 text-[11px] font-bold text-slate-300">{label}</p></div>)}
      </div>
    </div>
  </div>;
}

// ── Top Nav ────────────────────────────────────────────────────────────────
function TopBar() {
  const { isSignedIn } = useUser();
  const location = useLocation();
  const NAV = [
    { label: "Learn",      to: "/dashboard" },
    { label: "Curriculum", to: "/curriculum" },
    { label: "Playground", to: "/playground" },
    { label: "Progress",   to: "/progress"   },
    { label: "Community",  to: "/community"  },
  ];
  return (
    <header className="sticky top-0 z-40 flex h-[52px] w-full items-center justify-between border-b border-white/[0.07] bg-[#080b12]/95 backdrop-blur-md px-6 shrink-0">
      <div className="flex items-center gap-8">
        <Link to="/" className="shrink-0">
          <Logo size={26} showWordmark dark />
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          {NAV.map(({ label, to }) => {
            const active = location.pathname === to;
            return (
              <Link
                key={label}
                to={to}
                className={`relative px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  active ? "text-white" : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                {label}
                {active && (
                  <span className="absolute bottom-0 left-3 right-3 h-[2px] rounded-full bg-[#BDFB47]" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <Link to="/dashboard" className="hidden sm:flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-400 hover:text-white">
          <Search size={13} className="shrink-0" />
          Find a task
        </Link>
        <Link to="/notifications" aria-label="Open notifications" className="relative grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-white">
          <Bell size={14} />
        </Link>
        {isSignedIn && <AccountMenu dark />}
      </div>
    </header>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
function CoreCurriculumBrowser() {
  const { curriculum, curriculumTracks, getCurriculumStages, specialTasks } = useCourseCurriculum();
  const navigate = useNavigate();
  const location = useLocation();
  const progress     = useCurriculumProgress();
  const [track, setTrack] = useState(curriculumTracks.includes("Go Piscine") ? "Go Piscine" : curriculumTracks[0]);
  const [selMod, setSelMod] = useState(1);
 const [moduleOpen, setModuleOpen] = useState(false);
  const [selCategory, setSelCategory] = useState("algorithms");
  const [activeNav, setActiveNav] = useState<"map"|"modules"|"resources"|"certificates">("map");
  const initialized = useRef(false);
  const detailRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (progress.isLoading || progress.error || initialized.current) return;
    const slug = new URLSearchParams(location.search).get("task") || progress.current;
    const task = curriculum.find(item => item.slug === slug);
    if (task) {
      setTrack(task.track);
      const stage = getCurriculumStages(task.track).find(item => item.tasks.some(subject => subject.slug === slug));
      if (stage) setSelMod(stage.id);
    }
    initialized.current = true;
  }, [location.search, progress, curriculum, getCurriculumStages]);
  const showModule = (id: number) => {
    setModuleOpen(true);
    setActiveNav("map");
    setSelMod(id);
    window.requestAnimationFrame(() => document.getElementById("curriculum-section-tasks")?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }));
  };

  const arrangedModules = useMemo(() => getCurriculumStages(track).map(stage => ({
    mod: { id: stage.id, title: stage.title, tasks: stage.tasks.length, description: stage.description },
    tasks: stage.tasks,
  })), [track, getCurriculumStages]);
  const courseTasks = useMemo(() => arrangedModules.flatMap(stage => stage.tasks), [arrangedModules]);
  const modules = arrangedModules.map(({ mod, tasks }) => {
    const statuses = tasks.map(task => subjectStatus(task, progress));
    const status: ModStatus = tasks.length > 0 && statuses.every(value => value === "completed")
      ? "completed"
      : statuses.some(value => value === "current" || value === "submitted" || value === "auditing")
        ? "current"
        : "locked";
    return { ...mod, tasks: tasks.length, status };
  });
  const totalInTrack = courseTasks.length;
  const completedCount = courseTasks.filter(task => progress.completed.includes(task.slug)).length;
  const pct = totalInTrack > 0 ? Math.round((completedCount / totalInTrack) * 100) : 0;

  const activeMod = modules.find(m => m.id === selMod) || modules[0];
  const selectedModuleId = activeMod?.id || 1;
  const tasks = arrangedModules.find(item => item.mod.id === selectedModuleId)?.tasks || [];
  const completedInModule = tasks.filter(task => progress.completed.includes(task.slug)).length;
  const modulePct = tasks.length ? Math.round(completedInModule / tasks.length * 100) : 0;
  const nodePositions = buildNodePositions(modules.length);
  const mapHeight = 126 + modules.length * 124 + 100;
  const trackIndex = curriculumTracks.indexOf(track);
  const nextTrack = curriculumTracks[trackIndex + 1];
  const nextTask = tasks.find(task => subjectStatus(task, progress) !== "completed" && subjectStatus(task, progress) !== "locked")
    || tasks.find(task => subjectStatus(task, progress) !== "locked")
    || tasks[0];
  const categories = buildTaskCategories(courseTasks, progress);
  const activeCategory = categories.find(category => category.id === selCategory) || categories[0];
  const categoryTasks = activeCategory?.tasks || [];
  const completedInCategory = categoryTasks.filter(task => subjectStatus(task, progress) === "completed").length;
  const availableInCategory = categoryTasks.filter(task => subjectStatus(task, progress) !== "locked").length;

  const NAV_ITEMS = [
    { key: "map"          as const, Icon: MapIcon,      label: "Learning Map"  },
    { key: "modules"      as const, Icon: LayoutGrid,   label: "Modules"       },
    { key: "resources"    as const, Icon: BookOpen,     label: "Resources"     },
    { key: "certificates" as const, Icon: GraduationCap, label: "Certificates" },
  ];

  if (progress.isLoading || progress.error) return <div className="min-h-dvh bg-[#080b12] text-white"><TopBar/><ProgressState progress={progress} dark/></div>;

  return (
    <div className="curriculum-studio flex flex-col min-h-dvh lg:h-dvh bg-[#080b12] text-white font-sans lg:overflow-hidden">
      <TopBar />
      <div className="border-b border-white/10 p-4 lg:hidden">
        <div className="flex items-center justify-between gap-4"><Link to="/dashboard" className="text-xs text-slate-400">← Dashboard</Link><span className="font-hand text-lg text-lime">Small steps. Real skills.</span></div>
        <div className="mt-4"><SelectMenu value={track} onChange={value => { setTrack(value); setSelMod(1); }} options={curriculumTracks.map(value => ({ value, label: value }))} ariaLabel="Curriculum track" dark/></div>
        <nav aria-label="Curriculum sections" className="mt-3 flex gap-2 overflow-x-auto pb-1">{NAV_ITEMS.map(({ key, label, Icon }) => <button key={key} aria-pressed={activeNav === key} onClick={() => setActiveNav(key)} className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${activeNav === key ? "bg-lime text-ink" : "bg-white/5 text-slate-400"}`}><Icon size={14}/>{label}</button>)}</nav>
        <details className="mt-3 rounded-xl border border-white/10 p-3 text-xs"><summary className="cursor-pointer font-bold text-violet-200">Special tasks · Shell challenges</summary><p className="mt-2 text-slate-400">Optional practice, separate from your main path.</p><div className="mt-3 max-h-56 space-y-1 overflow-y-auto">{specialTasks.map(task => <Link key={task.slug} to={taskHref(task.slug)} className="block rounded-lg bg-white/5 px-3 py-2.5 text-slate-300">{task.title}</Link>)}</div></details>
      </div>

      {/* 3-col body */}
      <div className="curriculum-columns grid flex-1 min-h-0 lg:overflow-hidden">

        {/* ── LEFT SIDEBAR ──────────────────────────────── */}
        <aside className="hidden lg:flex flex-col border-r border-white/[0.07] bg-[#0a0c15] px-4 py-5 overflow-y-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              if (location.key !== "default") navigate(-1);
              else navigate("/dashboard");
            }}
            className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-white transition-colors mb-6"
          >
            <ChevronLeft size={13} /> back
          </button>

          {/* Curriculum Info */}
          <div className="mb-5">
            <h1 className="text-lg font-black text-white">{track}</h1>
            <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
              Master the fundamentals. Build real problem-solving skills.
            </p>
            <div className="mt-3">
              <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                <span>{completedCount} / {totalInTrack} completed</span>
                <span className="text-[#BDFB47] font-bold">{pct}%</span>
              </div>
              <div className="h-[5px] w-full rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#BDFB47] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav className="space-y-0.5 flex-1">
            {NAV_ITEMS.map(({ key, Icon, label }) => (
              <button
                key={key}
                onClick={() => setActiveNav(key)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                  activeNav === key
                    ? "bg-[#BDFB47]/10 text-[#BDFB47] border border-[#BDFB47]/20"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon size={15} className={activeNav === key ? "text-[#BDFB47]" : "text-slate-600"} />
                {label}
              </button>
            ))}
          </nav>

          {/* Track list */}
          <div className="mt-4">
            <p className="text-[9px] uppercase tracking-widest text-slate-600 mb-2 font-bold px-1">Tracks</p>
            <div className="space-y-0.5">
              {curriculumTracks.map(name => (
                <button
                  key={name}
                  onClick={() => { setTrack(name); setSelMod(1); }}
                  className={`w-full text-left truncate rounded-lg px-3 py-1.5 text-[11px] font-medium transition-all ${
                    track === name
                      ? "bg-[#6A30FF]/20 text-[#b89fff]"
                      : "text-slate-500 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center justify-between gap-2"><span className="truncate">{name}</span><span className="shrink-0 text-[9px] text-slate-600">{curriculum.filter(task => task.track === name).length}</span></span>
                </button>
              ))}
            </div>
          </div>

          {specialTasks.length > 0 && <div className="mt-4 border-t border-white/[0.07] pt-4">
            <p className="mb-2 px-1 text-[9px] font-bold uppercase tracking-widest text-slate-600">Special Tasks</p>
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/[.07] p-3">
              <div className="flex items-center justify-between"><span className="text-[11px] font-bold text-violet-200">Shell challenges</span><span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[9px] font-bold text-violet-200">{specialTasks.length}</span></div>
              <p className="mt-1 text-[10px] leading-4 text-slate-500">Optional command-line practice. These tasks do not block your Go path.</p>
              <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-0.5">
                {specialTasks.map(task => (
                  <Link key={task.slug} to={taskHref(task.slug)} className="flex items-center gap-2 rounded-lg bg-white/[.04] px-2.5 py-2 text-[10px] text-slate-300 hover:bg-white/[.08]">
                    <Zap size={11} className="shrink-0 text-violet-300"/>
                    <span className="truncate">{task.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>}

          {/* Motivational card */}
          <div className="mt-5 rounded-2xl border border-white/[0.07] bg-[#0d1021] p-4">
            <Zap size={16} className="text-[#BDFB47] mb-2" />
            <p className="text-[11px] font-extrabold text-white leading-snug">
              Discipline today,{" "}
              <span className="text-slate-300">options tomorrow.</span>
            </p>
            <p className="mt-1 text-[10px] text-slate-500">Keep going.</p>
          </div>
        </aside>

        {/* ── CENTER: MAP ───────────────────────────────── */}
        <section className="relative min-w-0 bg-[#080b12] lg:overflow-y-auto flex flex-col">
          {activeNav === "map" && moduleOpen ? <div id="curriculum-section-tasks" className="p-5 sm:p-8">
 <button onClick={() => setModuleOpen(false)} className="mb-6 text-sm font-bold text-violet-300">← Back to learning map</button>
 <p className="text-xs text-slate-500">Section {activeMod?.id}</p><h2 className="mt-2 text-3xl font-black">{activeMod?.title}</h2><p className="mt-3 text-sm text-slate-400">{activeMod?.description}</p>
 <div className="mt-6 grid gap-3 sm:grid-cols-2">{tasks.map((task,index) => {
 const status = subjectStatus(task,progress);
 const content = <><span className="text-xs text-violet-300">{String(index+1).padStart(2,"0")}</span><h3 className="mt-2 font-bold text-white">{task.title}</h3><p className="mt-2 text-xs leading-5 text-slate-400">{task.description}</p><p className="mt-4 text-xs font-bold text-violet-300">{status === "locked" ? "Complete earlier tasks to unlock" : status === "completed" ? "Review task →" : "Open task →"}</p></>;
 const style="rounded-2xl border border-white/10 bg-[#0e1220] p-5";
 return status === "locked" ? <div key={task.slug} aria-disabled="true" className={style}>{content}</div> : <Link key={task.slug} to={taskHref(task.slug)} className={style+" hover:border-violet-400"}>{content}</Link>;
 })}</div></div> : activeNav === "map" ? <>
          {/* Header strip */}
          <div className="px-8 pt-6 pb-4 shrink-0">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">{track === "Python" ? "Gauntlex Python" : track === "Shell" ? "Gauntlex Shell" : "Gauntlex Core"}</p>
            <h2 className="text-3xl font-black text-white leading-tight">{track}</h2>
            <p className="mt-0.5 text-xs text-slate-400">A hands-on journey to make you a better developer.</p>

            {/* Legend */}
            <div className="flex items-center gap-5 mt-4">
              {[
                { color: "bg-[#BDFB47]",  label: "Completed" },
                { color: "bg-[#6A30FF]",  label: "Current"   },
                { color: "bg-white/20",   label: "Locked"    },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <div className={`h-2 w-2 rounded-full ${color}`} />
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Map viewport */}
          <div className="lg:hidden px-5 pb-7"><div className="relative space-y-3 border-l border-white/10 pl-5">{modules.map(mod => <button key={mod.id} onClick={() => showModule(mod.id)} aria-pressed={selMod === mod.id} className={`relative flex w-full items-center gap-3 rounded-2xl border p-4 text-left ${selMod === mod.id ? "border-violet-400 bg-violet-bright/15" : "border-white/10 bg-white/[.025]"}`}><span className={`absolute -left-[25px] h-2 w-2 rounded-full ${mod.status === "completed" ? "bg-lime" : mod.status === "current" ? "bg-violet-bright" : "bg-slate-600"}`}/><span className="font-mono text-xs text-slate-500">{String(mod.id).padStart(2,"0")}</span><span className="min-w-0 flex-1"><b className="block text-sm">{mod.title}</b><small className="mt-1 block text-[10px] text-slate-400">{mod.tasks} tasks · {mod.status === "current" ? "Your current stage" : mod.status}</small></span>{mod.status === "completed" ? <CheckCircle2 size={18} className="text-lime"/> : <ArrowRight size={16} className="text-violet-300"/>}</button>)}</div>{nextTrack && <button className="mt-5 flex w-full items-center justify-between rounded-xl border border-lime/20 bg-lime/5 p-4 text-sm text-lime" onClick={() => { setTrack(nextTrack); setSelMod(1); }}>Next: {nextTrack}<ArrowRight size={16}/></button>}</div>
          <div className="hidden lg:flex flex-1 items-start justify-start xl:justify-center overflow-x-auto px-4 pb-8">
            <div className="relative shrink-0" style={{ width: 500, height: mapHeight }}>
              <MapConnectors modules={modules} positions={nodePositions} height={mapHeight} />

              {/* Start */}
              <StartNode pos={nodePositions.get("start")!} />

              {/* Doodle: "Small steps. Real progress." */}
              <div
                className="absolute select-none pointer-events-none"
                style={{ left: 347, top: 25, fontFamily: "'Caveat', cursive", fontSize: 13, color: "rgba(255,255,255,0.35)", transform: "rotate(2deg)", lineHeight: 1.4 }}
              >
                Small steps.<br />Real progress.
              </div>

              {/* Doodle: "Learn Build Improve Repeat" */}
              <div
                className="absolute select-none pointer-events-none"
                style={{ left: 2, top: 355, fontFamily: "'Caveat', cursive", fontSize: 13, color: "rgba(255,255,255,0.3)", transform: "rotate(-3deg)", lineHeight: 1.6 }}
              >
                Learn<br />Build<br />Improve<br />Repeat
              </div>

              {/* "A brighter you." */}
              <div
                className="absolute select-none pointer-events-none"
                style={{ right: 3, bottom: 18, fontFamily: "'Caveat', cursive", fontSize: 13, color: "rgba(255,255,255,0.3)", transform: "rotate(2deg)", lineHeight: 1.4 }}
              >
                A brighter<br />you.
              </div>

              {/* Module nodes */}
              {modules.map(mod => (
                <ModuleNode
                  key={mod.id}
                  mod={mod}
                  pos={nodePositions.get(mod.id)!}
                  isSelected={selMod === mod.id}
                  onClick={() => showModule(mod.id)}
                />
              ))}

              {/* Continue into the next curriculum track; only the final track completes the path. */}
              <TrackEndNode pos={nodePositions.get("complete")!} nextTrack={nextTrack} onNext={() => { if (nextTrack) { setTrack(nextTrack); setSelMod(1); } }} />
            </div>
          </div>
          </> : activeNav === "modules" ? <>
            <div className="px-8 pb-4 pt-6">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#A47FFF]">Skill categories</p>
              <h2 className="mt-1 text-3xl font-black text-white">Explore by concept.</h2>
              <p className="mt-1 text-xs text-slate-400">See how every {track} task builds algorithms, maths, logic, and practical engineering skills.</p>
              <div className="mt-4 flex items-center gap-5">
                {[{ color: "bg-[#BDFB47]", label: "Completed" }, { color: "bg-[#6A30FF]", label: "In progress" }, { color: "bg-white/20", label: "Not reached" }].map(item => <div key={item.label} className="flex items-center gap-1.5 text-[11px] text-slate-400"><span className={`h-2 w-2 rounded-full ${item.color}`} />{item.label}</div>)}
              </div>
            </div>
            <div className="hidden lg:flex flex-1 items-start justify-start xl:justify-center overflow-x-auto px-4 pb-10">
              <CategoryGraph categories={categories} selected={activeCategory?.id || ""} onSelect={setSelCategory} />
            </div>
            <div className="grid grid-cols-2 gap-3 px-5 pb-6 lg:hidden">{categories.map(category => <button key={category.id} onClick={() => { setSelCategory(category.id); detailRef.current?.scrollIntoView({ block: "start" }); }} className={`rounded-2xl border p-4 text-left ${selCategory === category.id ? "border-violet-400 bg-violet-bright/15" : "border-white/10 bg-white/5"}`}><b className="text-sm">{category.title}</b><small className="mt-2 block text-slate-500">{category.tasks.length} tasks</small></button>)}</div>
          </> : activeNav === "resources" ? <>
            <div className="px-8 pb-6 pt-6">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#BDFB47]">Gauntlex toolkit</p>
              <h2 className="mt-1 text-3xl font-black text-white">Resources, tools & requirements.</h2>
              <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-400">Everything learners use to understand tasks, write code, test solutions, complete audits, and keep their work moving.</p>
            </div>
            <ResourceLibrary />
          </> : <>
            <div className="px-8 pb-6 pt-6">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#A47FFF]">Recognition</p>
              <h2 className="mt-1 text-3xl font-black text-white">Certificates.</h2>
              <p className="mt-1 text-xs text-slate-400">Proof of the skills you build and demonstrate on Gauntlex.</p>
            </div>
            <CertificateComingSoon />
          </>}
        </section>

        {/* ── RIGHT PANEL ───────────────────────────────── */}
        <aside ref={detailRef} className="scroll-mt-4 border-t lg:border-t-0 lg:border-l border-white/[0.07] bg-[#0a0c15] flex flex-col lg:overflow-y-auto shrink-0">
          {activeNav === "map" ? <>
          {/* Module header */}
          <div className="p-5 border-b border-white/[0.07] shrink-0">
            <div className="flex items-center gap-3 mb-3">
              <div className="h-11 w-11 rounded-xl bg-[#6A30FF]/20 flex items-center justify-center shrink-0">
                {activeMod?.status === "completed"
                  ? <div className="h-6 w-6 rounded-full bg-[#BDFB47] flex items-center justify-center">
                      <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6l3 3 5-6" stroke="#11121B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>
                    </div>
                  : activeMod?.status === "current"
                  ? <Play size={18} fill="#a47fff" className="text-[#a47fff] ml-0.5" />
                  : <Lock size={18} className="text-[#7a6a9e]" />
                }
              </div>
              <div>
                <p className="text-[10px] text-slate-500 font-semibold tracking-wide">Stage {activeMod?.id}</p>
                <h3 className="font-extrabold text-sm text-white leading-tight">{activeMod?.title}</h3>
              </div>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {activeMod?.description}
            </p>
            <div className="mt-3 flex justify-between text-[10px] text-slate-500 mb-1">
              <span>{completedInModule} / {activeMod?.tasks || 0} tasks</span>
              <span>{modulePct}%</span>
            </div>
            <div className="h-1 w-full rounded-full bg-white/10">
              <div className="h-full rounded-full bg-[#6A30FF]/70 transition-all" style={{ width: `${modulePct}%` }} />
            </div>
            <button
              disabled={!nextTask || subjectStatus(nextTask, progress) === "locked"}
              onClick={() => nextTask && navigate(taskHref(nextTask.slug))}
              className="mt-4 w-full flex items-center justify-center gap-2 rounded-xl bg-[#6A30FF] py-2.5 text-xs font-extrabold text-white hover:bg-[#7c42ff] transition-all disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-500"
            >
              Continue Module <ArrowRight size={13} />
            </button>
          </div>

          {/* Task list */}
          <div className="p-4 border-b border-white/[0.07] space-y-1.5">
            {tasks.length > 0 ? (
              tasks.map((task, i) => {
                const status = subjectStatus(task, progress);
                const available = status !== "locked";
                const taskLabel = `${String(i + 1).padStart(2, "0")} · ${task.title}`;
                return available ? (
                <Link
                  to={taskHref(task.slug)}
                  key={task.slug}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 border text-[11px] font-medium transition-all ${
                    status === "current" || status === "auditing" || status === "submitted"
                      ? "border-[#6A30FF]/50 bg-[#6A30FF]/15 text-white"
                      : "border-white/[0.06] bg-white/[0.025] text-slate-400 hover:text-white hover:bg-white/[0.05]"
                  }`}
                >
                  {status === "completed"
                    ? <span className="grid h-4 w-4 place-items-center rounded-full bg-[#BDFB47] text-[9px] font-black text-[#11121B]">✓</span>
                    : <Play size={11} fill="#a47fff" className="text-[#a47fff] shrink-0 ml-0.5" />}
                  <span className="truncate">{taskLabel}</span>
                </Link>
                ) : (
                <div key={task.slug} className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-[11px] font-medium text-slate-500">
                  <Lock size={11} className="shrink-0 text-slate-600" />
                  <span className="truncate">{taskLabel}</span>
                </div>
                );
              })
            ) : (
              Array.from({ length: activeMod?.tasks || 0 }).map((_, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 border border-white/[0.06] bg-white/[0.025] text-[11px] text-slate-500"
                >
                  <Lock size={11} className="text-slate-600 shrink-0" />
                  <span>ex{String(i).padStart(2,"0")} — locked</span>
                </div>
              ))
            )}
          </div>

          {/* Resources */}
          <div className="p-4 border-b border-white/[0.07]">
            <h4 className="text-xs font-extrabold text-white mb-3">Module Resources</h4>
            <div className="space-y-2">
              {[
                { Icon: FileText,     clr: "bg-emerald-500/20 text-emerald-400", title: "Learning tools",     sub: "Tools for your workspace"      },
                { Icon: FileCode2,    clr: "bg-blue-500/20 text-blue-400",       title: "Language references",        sub: "Explore official documentation" },
                { Icon: ExternalLink, clr: "bg-violet-500/20 text-violet-400",   title: "External Links",  sub: "Helpful documentation"        },
              ].map(({ Icon, clr, title, sub }) => (
                <button key={title} onClick={() => setActiveNav("resources")} className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 text-left hover:bg-white/[0.06] transition-all group">
                  <div className={`h-9 w-9 shrink-0 rounded-lg ${clr} flex items-center justify-center`}>
                    <Icon size={14} />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-white group-hover:text-[#BDFB47] transition-colors">{title}</p>
                    <p className="text-[10px] text-slate-500">{sub}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Quote */}
          <div className="p-4">
            <div className="rounded-2xl border border-white/[0.07] bg-[#0d1021] p-4">
              <div className="text-4xl text-[#6A30FF] font-black leading-none mb-3 select-none">"</div>
              <p className="text-sm font-bold text-white leading-relaxed">
                Consistency turns effort into mastery.{" "}
                <span className="text-[#6A30FF] text-lg">"</span>
              </p>
            </div>
          </div>
          </> : activeNav === "modules" ? <>
            <div className="border-b border-white/[0.07] p-5">
              <div className="flex items-center gap-3">
                {activeCategory && <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ color: activeCategory.accent, backgroundColor: `${activeCategory.accent}18` }}><activeCategory.Icon size={20} /></span>}
                <div><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Skill category</p><h3 className="text-sm font-extrabold text-white">{activeCategory?.title}</h3></div>
              </div>
              <p className="mt-3 text-[11px] leading-5 text-slate-400">{activeCategory?.description}</p>
              <div className="mt-4 flex items-center justify-between text-[10px] text-slate-500"><span>{completedInCategory} completed</span><span>{availableInCategory} available</span></div>
              <div className="mt-1.5 h-1.5 rounded-full bg-white/10"><div className="h-full rounded-full bg-[#6A30FF] transition-all" style={{ width: `${categoryTasks.length ? completedInCategory / categoryTasks.length * 100 : 0}%` }} /></div>
            </div>
            <div className="p-4">
              <div className="mb-3 flex items-center justify-between"><h4 className="text-xs font-extrabold text-white">Tasks</h4><span className="rounded-full bg-white/5 px-2 py-1 text-[9px] font-bold text-slate-500">{categoryTasks.length}</span></div>
              <div className="space-y-1.5">
                {categoryTasks.map((task, index) => {
                  const status = subjectStatus(task, progress);
                  const available = status !== "locked";
                  const item = <>{status === "completed" ? <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#BDFB47] text-[10px] font-black text-[#11121B]">✓</span> : available ? <Play size={12} fill="#A47FFF" className="shrink-0 text-[#A47FFF]" /> : <Lock size={12} className="shrink-0 text-slate-600" />}<span className="min-w-0 flex-1"><span className="block truncate">{String(index + 1).padStart(2, "0")} · {task.title}</span><span className="mt-0.5 block text-[9px] font-normal text-slate-600">{status === "completed" ? "Completed · open to review" : available ? "Current task · open workspace" : "Complete earlier tasks to unlock"}</span></span></>;
                  return available
                    ? <Link key={task.slug} to={taskHref(task.slug)} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[11px] font-semibold ${status === "completed" ? "border-[#BDFB47]/15 bg-[#BDFB47]/[.04] text-slate-300 hover:border-[#BDFB47]/35" : "border-[#6A30FF]/40 bg-[#6A30FF]/10 text-white hover:bg-[#6A30FF]/20"}`}>{item}</Link>
                    : <div key={task.slug} aria-disabled="true" className="flex cursor-not-allowed items-center gap-2.5 rounded-xl border border-white/[.05] bg-white/[.02] px-3 py-2.5 text-[11px] font-semibold text-slate-600">{item}</div>;
                })}
              </div>
            </div>
          </> : activeNav === "resources" ? <>
            <div className="border-b border-white/[.07] p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#BDFB47]/10 text-[#BDFB47]"><BookOpen size={20} /></span>
              <h3 className="mt-4 text-base font-black text-white">Everything in one place.</h3>
              <p className="mt-2 text-[11px] leading-5 text-slate-400">Resources are organized around what you need before, during, and after each task.</p>
            </div>
            <div className="space-y-3 p-4">
              {[{ label: "Resource groups", value: RESOURCE_GROUPS.length, Icon: LayoutGrid }, { label: "Reference libraries", value: RESOURCE_GROUPS.flatMap(group => group.items).filter(item => item.href).length, Icon: ExternalLink }, { label: "Local compiler", value: "Not required", Icon: CheckCircle2 }].map(stat => <div key={stat.label} className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.025] p-3"><span className="grid h-9 w-9 place-items-center rounded-lg bg-[#6A30FF]/10 text-[#A47FFF]"><stat.Icon size={15} /></span><div><p className="text-[10px] text-slate-500">{stat.label}</p><p className="text-xs font-extrabold text-white">{stat.value}</p></div></div>)}
            </div>
            <div className="mx-4 rounded-2xl border border-[#31D6B5]/15 bg-[#31D6B5]/[.05] p-4"><ShieldCheck size={18} className="text-[#31D6B5]" /><p className="mt-2 text-xs font-extrabold text-white">Safe execution</p><p className="mt-1 text-[10px] leading-4 text-slate-500">Learner code runs through the configured execution service, not directly in the browser.</p></div>
          </> : <>
            <div className="border-b border-white/[.07] p-5">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[#6A30FF]/15 text-[#A47FFF]"><GraduationCap size={21} /></span>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-[#BDFB47]">Coming soon</p>
              <h3 className="mt-1 text-base font-black text-white">Certification is being prepared.</h3>
              <p className="mt-2 text-[11px] leading-5 text-slate-400">Your existing progress and audit results will be used when certificates launch.</p>
            </div>
            <div className="space-y-2 p-4">
              {["Path completion verification", "Audit-backed skill evidence", "Shareable certificate profile"].map(item => <div key={item} className="flex items-center gap-3 rounded-xl border border-white/[.05] bg-white/[.02] p-3 text-[11px] font-semibold text-slate-400"><Sparkles size={13} className="shrink-0 text-[#A47FFF]" />{item}</div>)}
              <button disabled className="mt-3 flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-white/[.06] py-3 text-xs font-extrabold text-slate-500"><Lock size={13} /> Not available yet</button>
            </div>
          </>}
        </aside>
      </div>
    </div>
  );
}

export function CurriculumBrowser() {
  const { activePath } = useLearningPaths();
  return activePath === "typescript" ? (
    <TypeScriptPaused />
  ) : (
    <CoreCurriculumBrowser key={activePath} />
  );
}
