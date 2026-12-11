import { useCourseCurriculum, taskHref } from "../lib/useCourseCurriculum";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  Clock,
  ChevronRight,
  Lock,
  Play,
  Sparkles,
  Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useUser } from "../lib/auth";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { AppShell } from "../components/platform/AppShell";
import { ProgressState } from "../components/platform/ProgressState";
import { LearningJourney, ProgressRing } from "../components/platform/LearningJourney";
import {
  CurvedArrowDown,
  LimeAngledSparks,
  LimeSparks,
} from "../components/landing/Doodles";
import { calculateStreak, formatCodingTime, subjectStatus } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useApi } from "../lib/useApi";
import { useLearningPaths } from "../lib/useLearningPaths";
import { TypeScriptPaused } from "../components/platform/TypeScriptPaused";

type SpecialEvent = { id:string; title:string; description:string; difficulty:string; rewardXp:number; endsAt?:string };

function activityLabel(type:string,title:string){if(type==="task_passed")return `Completed ${title}`;if(type==="task_unlocked")return `Unlocked ${title}`;if(type==="submission_created")return `Submitted ${title}`;return title;}
function timeAgo(value:string){const seconds=Math.max(0,Math.floor((Date.now()-new Date(value).getTime())/1000));if(seconds<60)return "just now";if(seconds<3600)return `${Math.floor(seconds/60)}m ago`;if(seconds<86400)return `${Math.floor(seconds/3600)}h ago`;return `${Math.floor(seconds/86400)}d ago`;}

const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <motion.section
    transition={{ duration: 0.2, ease: "easeOut" }}
    className={`rounded-3xl border border-slate-200/80 shadow-2xs ${
      className.includes("bg-") ? "" : "bg-white"
    } ${className}`}
  >
    {children}
  </motion.section>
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
          <p className="mt-1 text-[11px] font-medium text-slate-500">{label}</p>
        </div>
      </div>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <motion.div
          className={`h-full rounded-full ${progressColor}`}
          initial={{ width: 0 }}
          animate={{ width: progressWidth }}
          transition={{ duration: 0.85, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </Card>
  );
}

function DonutProgress({ completed, total, unlocked }: { completed: number; total: number; unlocked: number }) {
  return (
    <div className="flex items-center gap-3">
      {/* Conic Donut Chart */}
      <ProgressRing completed={completed} total={total}/>

      {/* Legend */}
      <div className="space-y-1.5 text-[10px] font-semibold text-slate-600 whitespace-nowrap">
        <p className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#BDFB47] inline-block shadow-2xs" />
          <span>{completed} Completed</span>
        </p>
        <p className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#6A30FF] inline-block shadow-2xs" />
          <span>{unlocked} Available</span>
        </p>
        <p className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-200 inline-block" />
          <span>{Math.max(0, total - completed - unlocked)} Locked</span>
        </p>
      </div>
    </div>
  );
}

function CoreDashboard() {
  const { curriculum, specialTasks } = useCourseCurriculum();
  const { user } = useUser();
  const api = useApi();
  const [specialEvent,setSpecialEvent]=useState<SpecialEvent|null>(null);
  useEffect(()=>{api<{event:SpecialEvent|null}>("/api/special-events/active").then(data=>setSpecialEvent(data.event)).catch(()=>setSpecialEvent(null));},[api]);
  const progress = useCurriculumProgress();
  if (progress.isLoading || progress.error) return <AppShell><ProgressState progress={progress}/></AppShell>;

  const currentSubject = curriculum.find(subject => subject.slug === progress.current)
    || curriculum.find(subject => subjectStatus(subject, progress) === "current");
  if (!currentSubject) {
    return <AppShell><main className="gauntlex-page mx-auto grid min-h-[70vh] max-w-[900px] place-items-center p-6 text-center"><section className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm"><BookOpen className="mx-auto text-violet-bright" size={36}/><h1 className="mt-5 text-2xl font-black text-slate-900">{progress.error ? "Your progress could not be loaded" : "Your learning path is complete"}</h1><p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-500">{progress.error || "There is no unfinished released task on your learning path right now."}</p>{progress.error && <button type="button" onClick={() => window.location.reload()} className="mt-6 rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white">Try again</button>}</section></main></AppShell>;
  }
  const streak = calculateStreak(progress);
  const completedCount = curriculum.filter(subject => progress.completed.includes(subject.slug)).length;
  const auditCount = curriculum.filter(subject => progress.auditPassed.includes(subject.slug)).length;
  const totalTasks = progress.total;
  const releasedCurriculum = curriculum.filter(subject => Object.hasOwn(progress.attempts, subject.slug));
  const completedPercent = totalTasks ? completedCount / totalTasks * 100 : 0;
  const auditPercent = totalTasks ? auditCount / totalTasks * 100 : 0;
  const codingPercent = Math.min(100, progress.codingSeconds / (40 * 3600) * 100);
  const currentIndex = Math.max(0, releasedCurriculum.indexOf(currentSubject));
  const LEARNING_PATH = releasedCurriculum.slice(Math.max(0, currentIndex - 3), Math.max(0, currentIndex - 3) + 7).map((subject, index) => ({
    id: String(Math.max(0, currentIndex - 3) + index + 1).padStart(2, "0"),
    title: subject.title,
    slug: subject.slug,
    status: subjectStatus(subject, progress) === "completed" ? "done" : subject.slug === currentSubject.slug ? "current" : "locked",
  }));
  const nextSubject = releasedCurriculum[currentIndex + 1];
  const featuredSpecialTask = specialTasks[0];

  return (
    <AppShell>
      <main className="gauntlex-page mx-auto max-w-[1600px] p-4 sm:px-[26px] sm:pt-[22px] sm:pb-7">
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          {/* Main Left Column */}
          <div className="flex min-w-0 flex-col gap-5">
            {/* Header section with hand-drawn note */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-start justify-between gap-4"
            >
              <div>
                <p className="studio-eyebrow mb-2">Your learning studio</p>
                <h1 className="text-3xl sm:text-[38px] sm:leading-[1.1] font-black tracking-tight text-slate-900 flex items-center gap-2">
                  <span>Welcome back, {user?.firstName || user?.username || "Learner"}!</span>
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
            <div className="dashboard-metrics order-2">
              <MetricCard
                icon={<BookOpen size={22} className="text-[#11121B]" />}
                value={`${completedCount} / ${totalTasks}`}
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
                value={String(auditCount)}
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
            <Card className="order-1 overflow-hidden bg-[#111420] border-0 p-5 sm:p-6 text-white rounded-3xl shadow-xl relative">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-bold uppercase tracking-[.2em] text-slate-400">Continue your journey</h2>
                <span className="flex items-center gap-2 text-xs font-bold text-[#BDFB47]">
                  <span className="h-2 w-2 rounded-full bg-[#BDFB47] animate-pulse" />
                  {progress.submitted.includes(currentSubject.slug) ? "Audit ready" : "In Progress"}
                </span>
              </div>

              <div className="mt-6 grid gap-6 2xl:grid-cols-[1.2fr_1fr] items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-lg bg-[#6A30FF] px-2.5 py-1 text-sm font-extrabold text-white">
                      {String(currentIndex + 1).padStart(2,"0")}
                    </span>
                    <h3 className="text-3xl font-black text-white tracking-tight">{currentSubject.title}</h3>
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
                      to={taskHref(currentSubject.slug)}
                      className="studio-action flex items-center gap-2 rounded-xl bg-[#BDFB47] px-5 py-3 text-sm font-extrabold text-[#11121B] shadow-md hover:bg-[#b0f538]"
                    >
                      {progress.submitted.includes(currentSubject.slug) ? "Continue to audit" : "Open task"} <ArrowRight size={17} strokeWidth={2.5} />
                    </Link>
                    <Link
                      to={`/curriculum?task=${encodeURIComponent(currentSubject.slug)}`}
                      className="rounded-xl border border-slate-600/90 px-5 py-3 text-sm font-semibold text-white hover:border-slate-400 hover:bg-white/5 transition-all"
                    >
                      View learning map
                    </Link>
                  </div>
                </div>

                {/* Game Viewport Graphic */}
                <div className="hidden 2xl:block">
                  <LearningJourney language={currentSubject.language} awaitingAudit={progress.submitted.includes(currentSubject.slug)}/>
                </div>
              </div>
              <div className="2xl:hidden"><LearningJourney compact language={currentSubject.language} awaitingAudit={progress.submitted.includes(currentSubject.slug)}/></div>
            </Card>

            {/* Bottom 2 Cards Grid */}
            <div className="order-3 grid gap-5 2xl:grid-cols-[1.3fr_1fr]">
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
                        to={t.status === "locked" ? "#" : taskHref(t.slug)}
                        aria-disabled={t.status === "locked"}
                        tabIndex={t.status === "locked" ? -1 : undefined}
                        onClick={event => { if (t.status === "locked") event.preventDefault(); }}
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

              {/* Special task / bonus event */}
              <Card className="p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="rounded-xl bg-[#6A30FF] p-2.5 text-white shadow-2xs">
                        <Sparkles size={18} />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-extrabold text-slate-900">Special Task</h2>
                          <span className="rounded-md bg-[#EEE9FF] px-2 py-0.5 text-[11px] font-bold text-[#6A30FF]">
                            Bonus
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {specialEvent ? <div className="mt-4"><h3 className="font-black text-slate-900">{specialEvent.title}</h3><p className="mt-2 text-xs leading-5 text-slate-500">{specialEvent.description}</p><div className="mt-4 flex gap-2"><span className="rounded-full bg-violet-soft px-3 py-1 text-[10px] font-bold text-violet-strong">{specialEvent.difficulty}</span><span className="rounded-full bg-lime-soft px-3 py-1 text-[10px] font-bold">+{specialEvent.rewardXp} XP</span></div></div> : featuredSpecialTask ? <div className="mt-4"><h3 className="font-black text-slate-900">{featuredSpecialTask.title}</h3><p className="mt-2 text-xs leading-5 text-slate-500">{featuredSpecialTask.description}</p><div className="mt-4 flex gap-2"><span className="rounded-full bg-violet-soft px-3 py-1 text-[10px] font-bold text-violet-strong">Shell</span><span className="rounded-full bg-lime-soft px-3 py-1 text-[10px] font-bold">Optional</span></div></div> : <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-[#F8F7FC] p-5 text-center"><p className="text-sm font-bold text-slate-700">No active challenge</p><p className="mt-2 text-xs leading-5 text-slate-400">New optional challenges will appear here when they are published.</p></div>}
                </div>
                {specialEvent ? <Link to={`/special-events/${specialEvent.id}`} className="mt-4 flex items-center justify-between rounded-xl bg-violet-bright px-4 py-3 text-xs font-bold text-white">View challenge <ChevronRight size={16}/></Link> : featuredSpecialTask && <Link to={taskHref(featuredSpecialTask.slug)} className="mt-4 flex items-center justify-between rounded-xl bg-violet-bright px-4 py-3 text-xs font-bold text-white">Open Shell challenge <ChevronRight size={16}/></Link>}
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

              <div className="relative flex items-center">
                <DonutProgress completed={completedCount} total={totalTasks} unlocked={progress.unlocked.filter(slug => !progress.completed.includes(slug)).length} />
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
                {progress.recentActivity.slice(0,3).map(activity=><div key={`${activity.type}-${activity.slug}-${activity.createdAt}`} className="flex items-center gap-3 text-xs"><span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${activity.type==="task_passed"?"bg-[#BDFB47] text-[#11121B]":"bg-[#6A30FF] text-white"}`}>{activity.type==="task_passed"?<Check size={14} strokeWidth={3}/>:<Play size={10} fill="currentColor"/>}</span><span className="flex-1 font-semibold text-slate-800">{activityLabel(activity.type,activity.title)}</span><span className="text-[11px] font-medium text-slate-400">{timeAgo(activity.createdAt)}</span></div>)}
                {progress.recentActivity.length===0&&<p className="text-xs leading-5 text-slate-400">Your submissions and completed tasks will appear here.</p>}
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </AppShell>
  );
}

export function Dashboard() {
  const { activePath } = useLearningPaths();
  return activePath === "typescript" ? (
    <TypeScriptPaused />
  ) : (
    <CoreDashboard key={activePath} />
  );
}
