import {
  ArrowRight,
  Bell,
  BookOpen,
  ChevronLeft,
  ExternalLink,
  FileCode2,
  FileText,
  GraduationCap,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  Play,
  Search,
  Trophy,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "../components/landing/Logo";
import { curriculumTracks, getCurriculumStages, specialTasks, subjectStatus } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useUser } from "@clerk/clerk-react";
import { AccountMenu } from "../components/platform/AccountMenu";

// ── Types ──────────────────────────────────────────────────────────────────
type ModStatus = "completed" | "current" | "locked";
interface Mod {
  id: number;
  title: string;
  tasks: number;
  status: ModStatus;
  description: string;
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
      <p className="font-bold text-sm text-white leading-tight truncate">{mod.title}</p>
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

function CompleteNode({ pos }: { pos: NodePosition }) {
  return (
    <div
      style={{ left: pos.x, top: pos.y, width: NW }}
      className="absolute flex items-center gap-3 rounded-2xl border border-white/10 bg-[#0e1220] px-4 py-3"
    >
      <div className="h-8 w-8 rounded-xl bg-amber-400/15 flex items-center justify-center shrink-0">
        <Trophy size={14} className="text-amber-400" />
      </div>
      <div>
        <p className="font-black text-white text-sm leading-none">Complete</p>
        <p className="text-[11px] text-slate-400 mt-0.5">You did it!</p>
      </div>
    </div>
  );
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
          <Logo size={26} showWordmark />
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
        <label className="hidden sm:flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-slate-400 w-52">
          <Search size={13} className="shrink-0" />
          <input
            className="w-full bg-transparent text-xs outline-none placeholder:text-slate-500"
            placeholder="Search lessons, topics..."
          />
        </label>
        <Link to="/notifications" aria-label="Open notifications" className="relative grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/5 text-slate-400 hover:text-white">
          <Bell size={14} />
          <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#6A30FF]" />
        </Link>
        {isSignedIn && <AccountMenu dark />}
      </div>
    </header>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────
export function CurriculumBrowser() {
  const navigate = useNavigate();
  const location = useLocation();
  const progress     = useCurriculumProgress();
  const [track, setTrack] = useState(curriculumTracks.includes("Go Piscine") ? "Go Piscine" : curriculumTracks[0]);
  const [selMod, setSelMod] = useState(1);
  const [activeNav, setActiveNav] = useState<"map"|"modules"|"resources"|"certificates">("map");

  const arrangedModules = useMemo(() => getCurriculumStages(track).map(stage => ({
    mod: { id: stage.id, title: stage.title, tasks: stage.tasks.length, description: stage.description },
    tasks: stage.tasks,
  })), [track]);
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
  const nextTask = tasks.find(task => subjectStatus(task, progress) !== "completed" && subjectStatus(task, progress) !== "locked")
    || tasks.find(task => subjectStatus(task, progress) !== "locked")
    || tasks[0];

  const NAV_ITEMS = [
    { key: "map"          as const, Icon: MapIcon,      label: "Learning Map"  },
    { key: "modules"      as const, Icon: LayoutGrid,   label: "Modules"       },
    { key: "resources"    as const, Icon: BookOpen,     label: "Resources"     },
    { key: "certificates" as const, Icon: GraduationCap, label: "Certificates" },
  ];

  return (
    <div className="flex flex-col h-screen bg-[#080b12] text-white font-sans overflow-hidden">
      <TopBar />

      {/* 3-col body */}
      <div className="flex flex-1 min-h-0 overflow-hidden" style={{ display: "grid", gridTemplateColumns: "196px minmax(0,1fr) 295px" }}>

        {/* ── LEFT SIDEBAR ──────────────────────────────── */}
        <aside className="flex flex-col border-r border-white/[0.07] bg-[#0a0c15] px-4 py-5 overflow-y-auto shrink-0">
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
                  style={{ width: `${Math.max(2, pct)}%` }}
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
              {curriculumTracks.slice(0, 6).map(name => (
                <button
                  key={name}
                  onClick={() => { setTrack(name); setSelMod(1); }}
                  className={`w-full text-left truncate rounded-lg px-3 py-1.5 text-[11px] font-medium transition-all ${
                    track === name
                      ? "bg-[#6A30FF]/20 text-[#b89fff]"
                      : "text-slate-500 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 border-t border-white/[0.07] pt-4">
            <p className="mb-2 px-1 text-[9px] font-bold uppercase tracking-widest text-slate-600">Special Tasks</p>
            <div className="rounded-xl border border-violet-500/20 bg-violet-500/[.07] p-3">
              <div className="flex items-center justify-between"><span className="text-[11px] font-bold text-violet-200">Shell challenges</span><span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[9px] font-bold text-violet-200">{specialTasks.length}</span></div>
              <p className="mt-1 text-[10px] leading-4 text-slate-500">Optional command-line practice. These tasks do not block your Go path.</p>
              {specialTasks.slice(0, 2).map(task => <Link key={task.slug} to={`/tasks/${task.slug}`} className="mt-2 flex items-center gap-2 rounded-lg bg-white/[.04] px-2.5 py-2 text-[10px] text-slate-300 hover:bg-white/[.08]"><Zap size={11} className="text-violet-300"/><span className="truncate">{task.title}</span></Link>)}
            </div>
          </div>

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
        <section className="relative bg-[#080b12] overflow-y-auto flex flex-col">
          {/* Header strip */}
          <div className="px-8 pt-6 pb-4 shrink-0">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">01-edu</p>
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
          <div className="flex-1 flex items-start justify-center px-4 pb-8">
            <div className="relative" style={{ width: 500, height: mapHeight }}>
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
                  onClick={() => setSelMod(mod.id)}
                />
              ))}

              {/* Complete */}
              <CompleteNode pos={nodePositions.get("complete")!} />
            </div>
          </div>
        </section>

        {/* ── RIGHT PANEL ───────────────────────────────── */}
        <aside className="border-l border-white/[0.07] bg-[#0a0c15] flex flex-col overflow-y-auto shrink-0">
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
              onClick={() => nextTask && navigate(`/tasks/${nextTask.slug}`)}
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
                  to={`/tasks/${task.slug}`}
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
                { Icon: FileText,     clr: "bg-emerald-500/20 text-emerald-400", title: "Subject PDF",     sub: "Official 01-edu subject"      },
                { Icon: FileCode2,    clr: "bg-blue-500/20 text-blue-400",       title: "Examples",        sub: "Sample solutions (read-only)" },
                { Icon: ExternalLink, clr: "bg-violet-500/20 text-violet-400",   title: "External Links",  sub: "Helpful documentation"        },
              ].map(({ Icon, clr, title, sub }) => (
                <button key={title} className="flex w-full items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3 text-left hover:bg-white/[0.06] transition-all group">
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
        </aside>
      </div>
    </div>
  );
}
