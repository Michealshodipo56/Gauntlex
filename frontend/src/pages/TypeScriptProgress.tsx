import { Check, Clock3, Code2, Flame, Lock, Play } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { AppShell } from "../components/platform/AppShell";
import { calculateStreak, formatCodingTime } from "../lib/curriculum";
import {
  typescriptModules,
  typescriptUnits,
  typeScriptTaskHref,
  typeScriptUnitStatus,
} from "../lib/typescriptCourse";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function TypeScriptProgress() {
  const progress = useCurriculumProgress();
  const completed = progress.completed.length;
  const percent = progress.total
    ? Math.round((completed / progress.total) * 100)
    : 0;
  const currentIndex = Math.max(
    0,
    typescriptUnits.findIndex((unit) => unit.slug === progress.current),
  );
  const visibleUnits = typescriptUnits.slice(
    Math.max(0, currentIndex - 3),
    Math.max(0, currentIndex - 3) + 12,
  );
  const recentCompleted = progress.completed
    .slice(-8)
    .reverse()
    .map((slug) => typescriptUnits.find((unit) => unit.slug === slug))
    .filter(Boolean);
  const activeModule = typescriptUnits.find(
    (unit) => unit.slug === progress.current,
  )?.module;
  const stats = [
    {
      icon: Check,
      value: `${completed} / ${progress.total}`,
      label: "Units completed",
      color: "bg-lime",
    },
    {
      icon: Flame,
      value: `${calculateStreak(progress)} days`,
      label: "Learning streak",
      color: "bg-yellow",
    },
    {
      icon: Code2,
      value: `${activeModule || 1} / ${typescriptModules.length}`,
      label: "Current module",
      color: "bg-[#EAF4FF] text-[#3178C6]",
    },
    {
      icon: Clock3,
      value: formatCodingTime(progress.codingSeconds),
      label: "Coding time",
      color: "bg-[#3178C6] text-white",
    },
  ];

  return (
    <AppShell>
      <main className="mx-auto max-w-[1500px] p-4 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#3178C6]">
              TypeScript progress
            </p>
            <h1 className="mt-2 text-4xl font-black tracking-tight">
              Your focused learning path.
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              Progress here belongs only to TypeScript and stays saved when you
              switch courses.
            </p>
          </div>
          <Link
            to="/learn"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700"
          >
            Switch course
          </Link>
        </div>

        <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ icon: Icon, value, label, color }, index) => (
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * index, duration: 0.38 }}
              key={label}
              className="rounded-2xl border border-border bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span className={`grid h-11 w-11 place-items-center rounded-xl ${color}`}>
                  <Icon size={20} />
                </span>
                <div>
                  <p className="font-black">{value}</p>
                  <p className="text-xs text-slate-500">{label}</p>
                </div>
              </div>
            </motion.section>
          ))}
        </div>

        <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="rounded-2xl border border-border bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-black">TypeScript curriculum</h2>
                <p className="text-xs text-slate-500">{percent}% complete</p>
              </div>
              <Link to="/curriculum" className="text-xs font-bold text-[#3178C6]">
                Open learning map →
              </Link>
            </div>
            <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${percent}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#3178C6] to-lime"
              />
            </div>
            <div className="mt-6 space-y-2">
              {visibleUnits.map((unit) => {
                const status = typeScriptUnitStatus(unit, progress);
                return (
                  <div
                    key={unit.slug}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${
                      status === "current"
                        ? "border-[#3178C6]/30 bg-[#EAF4FF]"
                        : "border-border"
                    }`}
                  >
                    <span className="w-8 font-mono text-[10px] text-slate-400">
                      {unit.id}
                    </span>
                    {status === "completed" ? (
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-lime">
                        <Check size={14} />
                      </span>
                    ) : status === "current" ? (
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-[#3178C6] text-white">
                        <Play size={11} fill="currentColor" />
                      </span>
                    ) : (
                      <Lock size={16} className="text-slate-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{unit.title}</p>
                      <p className="text-[11px] text-slate-400">
                        Module {unit.module} · {unit.sourceDifficulty}
                      </p>
                    </div>
                    {status !== "locked" && (
                      <Link
                        to={typeScriptTaskHref(unit)}
                        className="rounded-lg border border-border px-3 py-2 text-xs font-bold"
                      >
                        {status === "completed" ? "Review" : "Continue"}
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <aside className="space-y-5">
            <section className="rounded-2xl bg-[#0b1120] p-5 text-white">
              <h2 className="font-bold">Course completion</h2>
              <div
                className="mx-auto mt-6 grid h-40 w-40 place-items-center rounded-full"
                style={{
                  background: `conic-gradient(#75B8F5 ${percent * 3.6}deg,#273247 0)`,
                }}
              >
                <div className="grid h-32 w-32 place-items-center rounded-full bg-[#0b1120] text-center">
                  <div>
                    <p className="text-2xl font-black">{percent}%</p>
                    <p className="text-xs text-slate-400">{completed} complete</p>
                  </div>
                </div>
              </div>
            </section>
            <section className="rounded-2xl border border-border bg-white p-5">
              <h2 className="font-bold">Recent completions</h2>
              <div className="mt-4 space-y-3">
                {recentCompleted.length ? (
                  recentCompleted.map(
                    (unit) =>
                      unit && (
                        <p key={unit.slug} className="flex items-center gap-2 text-xs">
                          <Check className="rounded-full bg-lime p-1" size={20} />
                          <span className="truncate">{unit.title}</span>
                        </p>
                      ),
                  )
                ) : (
                  <p className="text-xs leading-5 text-slate-500">
                    Complete your first TypeScript unit to begin this history.
                  </p>
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </AppShell>
  );
}
