import { motion } from "framer-motion";
import { Check, Clock3, Code2, Flame, Lock, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { AppShell } from "../components/platform/AppShell";
import { ProgressState } from "../components/platform/ProgressState";
import { calculateStreak, formatCodingTime } from "../lib/curriculum";
import {
  pythonModules,
  pythonTaskHref,
  pythonUnitStatus,
  pythonUnits,
} from "../lib/pythonCourse";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function PythonProgress() {
  const progress = useCurriculumProgress();
  if (progress.isLoading || progress.error)
    return (
      <AppShell>
        <ProgressState progress={progress} />
      </AppShell>
    );
  const completed = pythonUnits.filter((unit) =>
    progress.completed.includes(unit.slug),
  ).length;
  const percent = Math.round((completed / pythonUnits.length) * 100);
  const currentIndex = Math.max(
    0,
    pythonUnits.findIndex((unit) => unit.slug === progress.current),
  );
  const visible = pythonUnits.slice(
    Math.max(0, currentIndex - 3),
    Math.max(0, currentIndex - 3) + 12,
  );
  const activePhase =
    pythonUnits.find((unit) => unit.slug === progress.current)?.module || 1;
  const recent = progress.completed
    .slice(-8)
    .reverse()
    .map((slug) => pythonUnits.find((unit) => unit.slug === slug))
    .filter(Boolean);
  const stats = [
    [
      Check,
      `${completed} / ${pythonUnits.length}`,
      "Units completed",
      "bg-lime",
    ],
    [
      Flame,
      `${calculateStreak(progress)} days`,
      "Learning streak",
      "bg-yellow",
    ],
    [
      Code2,
      `${activePhase} / ${pythonModules.length}`,
      "Current phase",
      "bg-[#E8F3FA] text-[#3776AB]",
    ],
    [
      Clock3,
      formatCodingTime(progress.codingSeconds),
      "Coding time",
      "bg-[#3776AB] text-white",
    ],
  ] as const;

  return (
    <AppShell>
      <main className="mx-auto max-w-[1500px] p-4 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#3776AB]">
              Python progress
            </p>
            <h1 className="mt-2 text-4xl font-black tracking-tight">
              Your Python journey.
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              This progress belongs only to Python and remains saved when you
              switch courses.
            </p>
          </div>
          <Link
            to="/learn"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold"
          >
            Switch course
          </Link>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(([Icon, value, label, color], index) => (
            <motion.section
              key={label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.07 }}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`grid h-11 w-11 place-items-center rounded-xl ${color}`}
                >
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
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-black">Python curriculum</h2>
                <p className="text-xs text-slate-500">{percent}% complete</p>
              </div>
              <Link
                to="/curriculum"
                className="text-xs font-bold text-[#3776AB]"
              >
                Open learning map →
              </Link>
            </div>
            <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${percent}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#3776AB] to-[#FFD43B]"
              />
            </div>
            <div className="mt-6 space-y-2">
              {visible.map((unit) => {
                const status = pythonUnitStatus(unit, progress);
                return (
                  <div
                    key={unit.slug}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${status === "current" ? "border-[#3776AB]/30 bg-[#E8F3FA]" : "border-slate-200"}`}
                  >
                    <span className="w-12 font-mono text-[10px] text-slate-400">
                      {unit.id}
                    </span>
                    {status === "completed" ? (
                      <Check size={17} className="text-emerald-600" />
                    ) : status === "current" ? (
                      <Play
                        size={15}
                        className="text-[#3776AB]"
                        fill="currentColor"
                      />
                    ) : (
                      <Lock size={15} className="text-slate-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">{unit.title}</p>
                      <p className="text-[10px] text-slate-400">
                        Phase {unit.module} · {unit.sourceDifficulty}
                      </p>
                    </div>
                    {status !== "locked" && (
                      <Link
                        to={pythonTaskHref(unit)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold"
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
            <section className="rounded-2xl bg-[#091421] p-5 text-white">
              <h2 className="font-bold">Course completion</h2>
              <div
                className="mx-auto mt-6 grid h-40 w-40 place-items-center rounded-full"
                style={{
                  background: `conic-gradient(#FFD43B ${percent * 3.6}deg,#273247 0)`,
                }}
              >
                <div className="grid h-32 w-32 place-items-center rounded-full bg-[#091421] text-center">
                  <div>
                    <p className="text-2xl font-black">{percent}%</p>
                    <p className="text-xs text-slate-400">
                      {completed} complete
                    </p>
                  </div>
                </div>
              </div>
            </section>
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-bold">Recent completions</h2>
              <div className="mt-4 space-y-3">
                {recent.length ? (
                  recent.map(
                    (unit) =>
                      unit && (
                        <p
                          key={unit.slug}
                          className="flex items-center gap-2 text-xs"
                        >
                          <Check
                            className="rounded-full bg-lime p-1"
                            size={20}
                          />
                          <span className="truncate">{unit.title}</span>
                        </p>
                      ),
                  )
                ) : (
                  <p className="text-xs leading-5 text-slate-500">
                    Complete your first Python unit to begin this history.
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
