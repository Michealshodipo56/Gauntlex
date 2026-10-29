import { ArrowRight, BookOpen, Check, Clock, Flame, Lock, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { AppShell } from "../components/platform/AppShell";
import { ProgressState } from "../components/platform/ProgressState";
import { useUser } from "../lib/auth";
import { calculateStreak, formatCodingTime } from "../lib/curriculum";
import {
  getTypeScriptUnit,
  typescriptUnits,
  typeScriptTaskHref,
  typeScriptUnitStatus,
} from "../lib/typescriptCourse";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function TypeScriptDashboard() {
  const { user } = useUser();
  const progress = useCurriculumProgress();
  if (progress.isLoading || progress.error)
    return (
      <AppShell>
        <ProgressState progress={progress} />
      </AppShell>
    );

  const current =
    getTypeScriptUnit(progress.current) ||
    typescriptUnits.find((unit) => typeScriptUnitStatus(unit, progress) === "current");
  const currentIndex = current ? current.order - 1 : 0;
  const nearby = typescriptUnits.slice(
    Math.max(0, currentIndex - 2),
    Math.max(0, currentIndex - 2) + 7,
  );
  const percent = progress.total
    ? Math.round((progress.completed.length / progress.total) * 100)
    : 0;

  return (
    <AppShell>
      <main className="mx-auto max-w-[1500px] p-4 sm:p-7">
        <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#3178C6]">
          TypeScript learning studio
        </p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
          Welcome back, {user?.firstName || user?.username || "Learner"}.
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Your TypeScript course is active. Your other course progress remains saved.
        </p>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { Icon: BookOpen, value: `${progress.completed.length} / ${progress.total}`, label: "Units completed", color: "bg-[#EAF4FF] text-[#3178C6]" },
            { Icon: Flame, value: `${calculateStreak(progress)} days`, label: "Learning streak", color: "bg-yellow" },
            { Icon: Check, value: `${percent}%`, label: "Course complete", color: "bg-lime" },
            { Icon: Clock, value: formatCodingTime(progress.codingSeconds), label: "Coding time", color: "bg-violet-soft text-violet-strong" },
          ].map(({ Icon, value, label, color }) => (
            <section key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <span className={`grid h-11 w-11 place-items-center rounded-xl ${color}`}><Icon size={20} /></span>
                <div><p className="font-black">{value}</p><p className="text-xs text-slate-500">{label}</p></div>
              </div>
            </section>
          ))}
        </div>

        {current ? (
          <section className="mt-5 overflow-hidden rounded-3xl bg-[#0b1120] p-6 text-white shadow-xl sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#75B8F5]">Continue learning</p>
              <span className="flex items-center gap-2 text-xs font-bold text-lime"><span className="h-2 w-2 animate-pulse rounded-full bg-lime" /> In progress</span>
            </div>
            <div className="mt-6 max-w-3xl">
              <p className="font-mono text-xs text-[#75B8F5]">{current.id} · Module {current.module}</p>
              <h2 className="mt-2 text-3xl font-black">{current.title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-300">{current.objective}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to={typeScriptTaskHref(current)} className="inline-flex items-center gap-2 rounded-xl bg-lime px-5 py-3 text-sm font-black text-ink">Open unit <ArrowRight size={16} /></Link>
                <Link to="/curriculum" className="rounded-xl border border-white/20 px-5 py-3 text-sm font-bold">View learning map</Link>
              </div>
            </div>
          </section>
        ) : (
          <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-10 text-center"><Check className="mx-auto text-lime" size={36} /><h2 className="mt-4 text-2xl font-black">TypeScript course complete</h2></section>
        )}

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-black">Your current sequence</h2><p className="text-xs text-slate-500">Units unlock in the authored order.</p></div><Link to="/learn" className="text-xs font-bold text-[#3178C6]">Switch course →</Link></div>
          <div className="mt-5 space-y-2">
            {nearby.map((unit) => {
              const status = typeScriptUnitStatus(unit, progress);
              return <Link key={unit.slug} to={status === "locked" ? "#" : typeScriptTaskHref(unit)} onClick={(event) => { if (status === "locked") event.preventDefault(); }} className={`flex items-center gap-3 rounded-xl border p-3 ${status === "current" ? "border-[#3178C6]/30 bg-[#EAF4FF]" : "border-slate-100"}`}><span className="w-12 font-mono text-[10px] text-slate-400">{unit.id}</span>{status === "completed" ? <Check size={18} className="text-emerald-600" /> : status === "current" ? <Play size={16} className="text-[#3178C6]" fill="currentColor" /> : <Lock size={15} className="text-slate-400" />}<b className="min-w-0 flex-1 truncate text-sm">{unit.title}</b></Link>;
            })}
          </div>
        </section>
      </main>
    </AppShell>
  );
}
