import { useCourseCurriculum, taskHref } from "../lib/useCourseCurriculum";
import { Check, Clock3, Code2, Flame, Lock, Play, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { AppShell } from "../components/platform/AppShell";
import { learnerAchievements } from "../lib/achievements";
import { calculateStreak, formatCodingTime, subjectStatus } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { ProgressState } from "../components/platform/ProgressState";
import { useLearningPaths } from "../lib/useLearningPaths";
import { TypeScriptProgress } from "./TypeScriptProgress";

function CoreProgressDashboard() {
  const { curriculum } = useCourseCurriculum();
  const progress = useCurriculumProgress();
  if (progress.isLoading || progress.error) return <AppShell><ProgressState progress={progress}/></AppShell>;
  const releasedCurriculum = progress.total > 0
    ? curriculum.filter(subject => Object.prototype.hasOwnProperty.call(progress.attempts, subject.slug))
    : [];
  const completed = releasedCurriculum.filter(subject => progress.completed.includes(subject.slug)).length;
  const current = releasedCurriculum.find(subject => subjectStatus(subject, progress) === "current");
  const auditing = releasedCurriculum.filter(subject => subjectStatus(subject, progress) === "auditing");
  const percent = progress.total ? Math.round(completed / progress.total * 100) : 0;
  const recentCompleted = progress.completed.slice(-8).reverse().map(slug => curriculum.find(subject => subject.slug === slug)).filter(Boolean);
  const achievements = learnerAchievements(progress);
  const earnedCount = achievements.filter(item => item.earned).length;
  const stats = [
    { icon: Check, value: `${completed} / ${progress.total}`, label: "Projects completed", color: "bg-lime" },
    { icon: Flame, value: `${calculateStreak(progress)} days`, label: "Learning streak", color: "bg-yellow" },
    { icon: Code2, value: String(Object.values(progress.attempts).reduce((sum, value) => sum + value, 0)), label: "Submissions", color: "bg-violet-soft text-violet-strong" },
    { icon: Clock3, value: formatCodingTime(progress.codingSeconds), label: "Coding time", color: "bg-violet-bright text-white" },
  ];

  return <AppShell><main className="gauntlex-page mx-auto max-w-[1500px] p-4 sm:p-7">
    <p className="font-hand text-lg font-bold text-violet-strong">~ YOUR PROGRESS ~</p>
    <h1 className="text-4xl font-black tracking-tight">Real progress. <span className="rounded-xl bg-lime px-2">Real skills.</span></h1>
    <p className="mt-3 text-slate-500">Every completed audit moves your curriculum forward.</p>
    <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({icon: Icon, value, label, color}, index) => <motion.section initial={{opacity:0,y:14}} animate={{opacity:1,y:0}} transition={{delay:.08 * index,duration:.38}} key={label} className="rounded-2xl border border-border bg-white p-4 shadow-sm"><div className="flex items-center gap-3"><motion.span className={`grid h-11 w-11 place-items-center rounded-xl ${color}`}><Icon size={20}/></motion.span><div><p className="font-black">{value}</p><p className="text-xs text-slate-500">{label}</p></div></div></motion.section>)}</div>

    <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="rounded-2xl border border-border bg-white p-5">
        <div className="flex items-center justify-between"><div><h2 className="font-black">Curriculum progress</h2><p className="text-xs text-slate-500">{percent}% of the currently released curriculum</p></div><Link to="/curriculum" className="text-xs font-bold text-violet-strong">Explore curriculum →</Link></div>
        <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100"><motion.div initial={{width:0}} animate={{width:`${percent}%`}} transition={{duration:1,delay:.2,ease:[.22,1,.36,1]}} className="h-full rounded-full bg-gradient-to-r from-violet-bright to-lime" /></div>
        <div className="mt-6 space-y-2">{releasedCurriculum.slice(Math.max(0, releasedCurriculum.indexOf(current || releasedCurriculum[0]) - 3), Math.max(0, releasedCurriculum.indexOf(current || releasedCurriculum[0]) - 3) + 12).map((subject, index) => {
          const status = subjectStatus(subject, progress);
          return <div key={subject.slug} className={`flex items-center gap-3 rounded-xl border p-3 ${status === "current" ? "border-violet-300 bg-violet-soft" : "border-border"}`}><span className="w-7 text-xs text-slate-400">{String(index + 1).padStart(2, "0")}</span>{status === "completed" ? <span className="grid h-6 w-6 place-items-center rounded-full bg-lime"><Check size={14}/></span> : status === "current" ? <span className="grid h-6 w-6 place-items-center rounded-full bg-violet-bright text-white"><Play size={11} fill="currentColor"/></span> : status === "auditing" ? <span className="grid h-6 w-6 place-items-center rounded-full bg-yellow"><Trophy size={13}/></span> : <Lock size={16} className="text-slate-400"/>}<div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{subject.title}</p><p className="text-[11px] text-slate-400">{subject.track} · {subject.language}</p></div>{status !== "locked" && <Link to={taskHref(subject.slug)} className="rounded-lg border border-border px-3 py-2 text-xs font-bold">{status === "completed" ? "Review" : status === "auditing" ? "Audit" : "Continue"}</Link>}</div>;
        })}</div>
      </section>

      <aside className="space-y-5"><section className="rounded-2xl bg-[#121620] p-5 text-white"><h2 className="font-bold">Overall Progress</h2><div className="mx-auto mt-6 grid h-40 w-40 place-items-center rounded-full" style={{background:`conic-gradient(#bdfb47 ${percent * 3.6}deg,#282d3a 0)`}}><div className="grid h-32 w-32 place-items-center rounded-full bg-[#121620] text-center"><div><p className="text-2xl font-black">{percent}%</p><p className="text-xs text-slate-400">{completed} complete</p></div></div></div><div className="mt-6 space-y-2 text-xs text-slate-300"><p className="flex justify-between"><span>Completed</span><b className="text-lime">{completed}</b></p><p className="flex justify-between"><span>Awaiting audit</span><b className="text-yellow">{auditing.length}</b></p><p className="flex justify-between"><span>Remaining</span><b>{Math.max(0, progress.total - completed)}</b></p></div></section>
      <section className="rounded-2xl border border-border bg-white p-5"><h2 className="font-bold">Recent completions</h2><div className="mt-4 space-y-3">{recentCompleted.length ? recentCompleted.map(subject => subject && <p key={subject.slug} className="flex items-center gap-2 text-xs"><Check className="rounded-full bg-lime p-1" size={20}/><span className="truncate">{subject.title}</span></p>) : <p className="text-xs leading-5 text-slate-500">Complete your first project and pass its audit to begin your activity history.</p>}</div></section></aside>
    </div>

    <section className="mt-5 rounded-2xl border border-border bg-white p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-black">Achievements</h2>
          <p className="text-xs text-slate-500">{earnedCount} of {achievements.length} unlocked from your learning progress.</p>
        </div>
        <Link to="/community" className="text-xs font-bold text-violet-strong">View all in community →</Link>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {achievements.map(({name, detail, earned, icon: Icon}) => (
          <article key={name} className={`rounded-2xl border p-4 ${earned ? "border-lime bg-lime-soft/40" : "border-border bg-slate-50"}`}>
            <span className={`grid h-11 w-11 place-items-center rounded-xl ${earned ? "bg-lime text-emerald-900" : "bg-slate-200 text-slate-400"}`}>
              {earned ? <Icon size={20}/> : <Lock size={18}/>}
            </span>
            <h3 className="mt-3 text-sm font-black">{name}</h3>
            <p className="mt-1 text-[11px] leading-5 text-slate-500">{detail}</p>
            {earned && <p className="mt-2 text-[11px] font-bold text-emerald-700"><Check className="mr-1 inline" size={13}/>Earned</p>}
          </article>
        ))}
      </div>
    </section>
  </main></AppShell>;
}

export function ProgressDashboard() {
  const { activePath } = useLearningPaths();
  return activePath === "typescript" ? (
    <TypeScriptProgress />
  ) : (
    <CoreProgressDashboard key={activePath} />
  );
}
