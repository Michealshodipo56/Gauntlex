import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Clock,
  ChevronRight,
  Lock,
  MoreHorizontal,
  Play,
  Sparkles,
  Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { AppShell } from "../components/platform/AppShell";
import { SoLongGameGraphic } from "../components/platform/SoLongGameGraphic";
import {
  CrownDoodle,
  CurvedArrowDown,
  LimeAngledSparks,
  LimeSparks,
} from "../components/landing/Doodles";
import { calculateStreak, curriculum, formatCodingTime, subjectStatus } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <section
    className={`rounded-3xl border border-slate-200/80 shadow-2xs ${
      className.includes("bg-") ? "" : "bg-white"
    } ${className}`}
  >
    {children}
  </section>
);

function MetricCard({
  icon,
  value,
  label,
  tone,
  progressColor,
  progressWidth,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  tone: string;
  progressColor: string;
  progressWidth: string;
}) {
  return (
    <Card className="p-4 flex flex-col justify-between">
      <div className="flex items-center gap-3">
        <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}>
          {icon}
        </div>
        <div>
          <p className="text-xl font-black text-slate-900 leading-none whitespace-nowrap">{value}</p>
          <p className="mt-1 text-[11px] font-semibold text-slate-500 whitespace-nowrap">{label}</p>
        </div>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${progressColor}`} style={{ width: progressWidth }} />
      </div>
    </Card>
  );
}

function DonutProgress({ completed, total }: { completed: number; total: number }) {
  const degrees = total ? Math.max(2, completed / total * 360) : 0;
  return (
    <div className="flex items-center gap-3">
      {/* Conic Donut Chart */}
      <div className="relative grid h-[102px] w-[102px] shrink-0 place-items-center rounded-full p-3 shadow-2xs" style={{background: `conic-gradient(#BDFB47 0deg ${degrees}deg,#EEEDF5 ${degrees}deg 360deg)`}}>
        <div className="grid h-full w-full place-items-center rounded-full bg-white shadow-inner">
          <div className="text-center">
            <p className="text-xl font-black text-slate-900 leading-none">{completed} / {total}</p>
            <p className="mt-0.5 text-[10px] font-semibold text-slate-400">completed</p>
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="space-y-1.5 text-[10px] font-semibold text-slate-600 whitespace-nowrap">
        <p className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#BDFB47] inline-block shadow-2xs" />
          <span>{completed} Completed</span>
        </p>
        <p className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#6A30FF] inline-block shadow-2xs" />
          <span>1 In Progress</span>
        </p>
        <p className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200 inline-block" />
          <span>{Math.max(0, total - completed - 1)} Locked</span>
        </p>
      </div>
    </div>
  );
}

export function Dashboard() {
  const progress = useCurriculumProgress();
  const streak = calculateStreak(progress);
  const completedPercent = curriculum.length ? progress.completed.length / curriculum.length * 100 : 0;
  const auditPercent = curriculum.length ? progress.auditPassed.length / curriculum.length * 100 : 0;
  const codingPercent = Math.min(100, progress.codingSeconds / (40 * 3600) * 100);
  const currentSubject = curriculum.find(subject => subjectStatus(subject, progress) === "current") || curriculum[0];
  const currentIndex = Math.max(0, curriculum.indexOf(currentSubject));
  const LEARNING_PATH = curriculum.slice(Math.max(0, currentIndex - 3), Math.max(0, currentIndex - 3) + 7).map((subject, index) => ({
    id: String(Math.max(0, currentIndex - 3) + index + 1).padStart(2, "0"),
    title: subject.title,
    slug: subject.slug,
    status: subjectStatus(subject, progress) === "completed" ? "done" : subject.slug === currentSubject.slug ? "current" : "locked",
  }));
  const nextSubject = curriculum[currentIndex + 1];

  return (
    <AppShell>
      <main className="mx-auto max-w-[1600px] p-4 sm:px-[26px] sm:pt-[22px] sm:pb-7">
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_280px]">
          {/* Main Left Column */}
          <div className="space-y-5">
            {/* Header section with hand-drawn note */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start justify-between gap-4"
            >
              <div>
                <h1 className="text-4xl sm:text-[38px] sm:leading-[1.05] font-black tracking-tight text-slate-900 flex items-center gap-2">
                  <span>Welcome back, Alex!</span>
                  <LimeSparks className="w-7 h-7 shrink-0 select-none" />
                </h1>
                <p className="mt-2 text-base font-medium text-slate-500">
                  Keep going. Real skills take real work.
                </p>
              </div>

              {/* Hand-drawn note: Build Think Solve Repeat */}
              <div className="hidden sm:flex flex-col items-center select-none pt-1">
                <div className="font-hand font-extrabold text-base text-slate-900 leading-tight rotate-[-3deg] text-center">
                  Build
                  <br />
                  Think
                  <br />
                  Solve
                  <br />
                  Repeat
                </div>
                <CurvedArrowDown className="w-10 h-7 text-slate-900 -mt-1 ml-4" />
              </div>
            </motion.section>

            {/* 4 Stat Metric Cards */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                icon={<BookOpen size={22} className="text-[#11121B]" />}
                value={`${progress.completed.length} / ${curriculum.length}`}
                label="Projects completed"
                tone="bg-[#EAFFA9]"
                progressColor="bg-[#BDFB47]"
                progressWidth={`${completedPercent}%`}
              />
              <MetricCard
                icon={<Zap size={22} className="text-[#11121B]" />}
                value={`${streak} ${streak === 1 ? "day" : "days"}`}
                label="Learning streak"
                tone="bg-[#FFF3B3]"
                progressColor="bg-[#FFD928]"
                progressWidth={`${Math.min(100, streak / 7 * 100)}%`}
              />
              <MetricCard
                icon={<BarChart3 size={22} className="text-[#6A30FF]" />}
                value={String(progress.auditPassed.length)}
                label="Audits passed"
                tone="bg-[#EEE9FF]"
                progressColor="bg-[#6A30FF]"
                progressWidth={`${auditPercent}%`}
              />
              <MetricCard
                icon={<Clock size={22} className="text-[#6A30FF]" />}
                value={formatCodingTime(progress.codingSeconds)}
                label="Total coding time"
                tone="bg-[#EEE9FF]"
                progressColor="bg-[#6A30FF]"
                progressWidth={`${codingPercent}%`}
              />
            </div>

            {/* Current Project Card */}
            <Card className="overflow-hidden bg-[#111420] border-0 p-6 text-white rounded-3xl shadow-xl relative">
              <div className="flex items-center justify-between">
                <h2 className="text-xl sm:text-2xl font-extrabold text-white">Current Project</h2>
                <span className="flex items-center gap-2 text-xs font-bold text-[#BDFB47]">
                  <span className="h-2 w-2 rounded-full bg-[#BDFB47] animate-pulse" />
                  In Progress
                </span>
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr] items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-lg bg-[#6A30FF] px-2.5 py-1 text-sm font-extrabold text-white">
                      04
                    </span>
                    <h3 className="text-2xl font-black text-white tracking-tight">{currentSubject.title}</h3>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-300">
                      {currentSubject.track}
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-300">
                      {currentSubject.language}
                    </span>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-slate-300">
                      {currentSubject.hasAutomatedTests ? "Tests" : "AI Audit"}
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-300 font-normal max-w-xl">
                    {currentSubject.description}
                  </p>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      to={`/tasks/${currentSubject.slug}`}
                      className="flex items-center gap-2 rounded-xl bg-[#BDFB47] px-5 py-3 text-sm font-extrabold text-[#11121B] shadow-md hover:bg-[#b0f538] transition-all"
                    >
                      Open task <ArrowRight size={17} strokeWidth={2.5} />
                    </Link>
                    <Link
                      to="/curriculum"
                      className="rounded-xl border border-slate-600/90 px-5 py-3 text-sm font-semibold text-white hover:border-slate-400 hover:bg-white/5 transition-all"
                    >
                      View subject
                    </Link>
                  </div>
                </div>

                {/* Game Viewport Graphic */}
                <div className="pt-2 lg:pt-0">
                  <SoLongGameGraphic />
                </div>
              </div>
            </Card>

            {/* Bottom 2 Cards Grid */}
            <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
              {/* Your Learning Path */}
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">Your Learning Path</h2>
                    <p className="text-xs font-medium text-slate-400 mt-0.5">
                      Projects unlock in order. One step at a time.
                    </p>
                  </div>
                  <Link
                    to="/curriculum"
                    className="text-xs font-bold text-[#6A30FF] hover:underline flex items-center gap-1"
                  >
                    View full curriculum <ArrowRight size={14} />
                  </Link>
                </div>

                <div className="mt-5 space-y-1.5">
                  {LEARNING_PATH.map((t) => {
                    const isCurrent = t.status === "current";
                    const isDone = t.status === "done";

                    return (
                      <Link
                        key={t.id}
                        to={t.status === "locked" ? "#" : `/tasks/${t.slug}`}
                        className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all ${
                          isCurrent
                            ? "bg-[#F3EFFF] border border-[#6A30FF]/30 text-slate-900 shadow-2xs"
                            : "hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            isCurrent
                              ? "bg-[#6A30FF] text-white"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {t.id}
                        </span>
                        <b className="flex-1 font-bold">{t.title}</b>
                        {isDone ? (
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-[#BDFB47] text-[#11121B]">
                            <Check size={13} strokeWidth={3} />
                          </span>
                        ) : isCurrent ? (
                          <div className="flex items-center gap-2">
                            <span className="grid h-5 w-5 place-items-center rounded-full bg-[#6A30FF] text-white">
                              <Play size={10} fill="currentColor" />
                            </span>
                            <span className="text-[11px] font-bold text-[#6A30FF]">In Progress</span>
                            <ArrowRight size={14} className="text-[#6A30FF]" />
                          </div>
                        ) : (
                          <Lock size={15} className="text-slate-400" />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </Card>

              {/* AI Guide Card */}
              <Card className="p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="rounded-xl bg-[#6A30FF] p-2.5 text-white shadow-2xs">
                        <Sparkles size={18} />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-extrabold text-slate-900">AI Guide</h2>
                          <span className="rounded-md bg-[#EEE9FF] px-2 py-0.5 text-[11px] font-bold text-[#6A30FF]">
                            Beta
                          </span>
                        </div>
                      </div>
                    </div>
                    <button className="text-slate-400 hover:text-slate-600 p-1">
                      <MoreHorizontal size={18} />
                    </button>
                  </div>

                  <p className="mt-3 text-xs text-slate-500 font-medium leading-relaxed">
                    Stuck? Get hints, explanations, and guidance without spoiling the solution.
                  </p>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center gap-2 rounded-xl bg-[#F8F7FC] p-3 text-xs font-semibold text-slate-600">
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-[#11121B] text-white text-[10px] font-bold">
                        ?
                      </span>
                      <span>How can I help you today?</span>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <button className="w-full text-left rounded-xl border border-slate-200/80 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F3EFFF] hover:border-[#6A30FF]/30 transition-all">
                        Give me a hint about {currentSubject.title}
                      </button>
                      <button className="w-full text-left rounded-xl border border-slate-200/80 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F3EFFF] hover:border-[#6A30FF]/30 transition-all">
                        Explain this error message
                      </button>
                      <button className="w-full text-left rounded-xl border border-slate-200/80 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-[#F3EFFF] hover:border-[#6A30FF]/30 transition-all">
                        Help me understand MiniLibX
                      </button>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200/80 bg-[#F8F7FC] px-3.5 py-2 text-xs font-medium text-slate-400">
                  <span>Ask a question...</span>
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#6A30FF] text-white">
                    <ChevronRight size={16} />
                  </span>
                </div>
              </Card>
            </div>
          </div>

          {/* Right Sidebar Widgets */}
          <aside className="space-y-5">
            {/* Your Progress */}
            <Card className="p-5 relative overflow-hidden">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900">Your Progress</h2>
                <Link
                  to="/progress"
                  className="text-xs font-bold text-[#6A30FF] hover:underline flex items-center gap-1"
                >
                  View all <ArrowRight size={14} />
                </Link>
              </div>

              {/* Progress Donut & Doodle note */}
              <div className="relative flex items-center justify-between">
                <DonutProgress completed={progress.completed.length} total={curriculum.length} />

                {/* Hand-drawn note: Progress compounds keep going */}
                <div className="relative select-none text-right pr-1">
                  <CrownDoodle className="w-5 h-4 text-[#11121B] ml-auto mb-0.5 rotate-[12deg]" />
                  <p className="font-hand font-extrabold text-base leading-tight text-slate-900 rotate-[3deg]">
                    Progress
                    <br />
                    compounds
                    <br />
                    keep going.
                  </p>
                  <div className="absolute -bottom-2 right-1 text-[#BDFB47] text-xs font-bold">
                    \ | /
                  </div>
                </div>
              </div>

              {/* Next Unlock Section */}
              <div className="mt-5 rounded-2xl bg-[#F8F7FC] border border-slate-200/70 p-3.5">
                <p className="text-xs font-extrabold text-slate-800">Next Unlock</p>
                <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-2xs">
                  <Lock size={16} className="text-slate-400" />
                  <b className="text-sm font-extrabold text-slate-900">{nextSubject?.title || "Curriculum complete"}</b>
                </div>

                <ul className="mt-3.5 space-y-2 text-xs font-medium text-slate-500">
                  <li className="flex items-center gap-2">
                    <span className="text-slate-400">○</span>
                    <span>
                      Complete <u className="font-bold text-slate-800">{currentSubject.title}</u>
                    </span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-slate-400">○</span>
                    <span>Pass all tests</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-slate-400">○</span>
                    <span>Answer audit questions</span>
                  </li>
                </ul>
              </div>
            </Card>

            {/* Practice anytime in Playground */}
            <Card className="bg-[#6A30FF] border-0 p-5 text-white rounded-3xl relative overflow-hidden shadow-md">
              <div className="h-9 w-9 rounded-xl bg-[#11121B] grid place-items-center font-mono text-sm font-extrabold text-white mb-4">
                &gt;_
              </div>

              <h2 className="text-lg font-extrabold text-white leading-tight">
                Practice anytime
                <br />
                in Playground
              </h2>
              <p className="mt-2 text-xs font-medium text-purple-100/90 leading-relaxed max-w-[240px]">
                Write, run, and experiment with code in multiple languages.
              </p>

              <Link
                to="/playground"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#11121B] shadow-xs hover:bg-slate-100 transition-all"
              >
                Open Playground <ArrowRight size={15} strokeWidth={2.5} />
              </Link>

              {/* Decorative angled sparks */}
              <LimeAngledSparks className="w-12 h-12 absolute top-4 right-3 rotate-12 select-none opacity-90" />
            </Card>

            {/* Recent Activity */}
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-extrabold text-slate-900">Recent Activity</h2>
                <Link
                  to="/progress"
                  className="text-xs font-bold text-[#6A30FF] hover:underline flex items-center gap-1"
                >
                  View all <ArrowRight size={14} />
                </Link>
              </div>

              <div className="space-y-3.5">
                <div className="flex items-center gap-3 text-xs">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#BDFB47] text-[#11121B] font-bold">
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <span className="flex-1 font-semibold text-slate-800">
                    Passed tests for get_next_line
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">2 days ago</span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#6A30FF] text-white">
                    <Play size={10} fill="currentColor" />
                  </span>
                  <span className="flex-1 font-semibold text-slate-800">Started {currentSubject.title}</span>
                  <span className="text-[11px] font-medium text-slate-400">3 days ago</span>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#BDFB47] text-[#11121B] font-bold">
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <span className="flex-1 font-semibold text-slate-800">
                    Completed born2beroot
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">4 days ago</span>
                </div>
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </AppShell>
  );
}
