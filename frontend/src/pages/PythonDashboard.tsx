import {
  ArrowRight,
  BookOpen,
  Check,
  Clock,
  Flame,
  Lock,
  Play,
} from "lucide-react";
import { Link } from "react-router-dom";
import { AppShell } from "../components/platform/AppShell";
import { ProgressRing } from "../components/platform/LearningJourney";
import { ProgressState } from "../components/platform/ProgressState";
import { useUser } from "../lib/auth";
import { calculateStreak, formatCodingTime } from "../lib/curriculum";
import {
  getPythonUnit,
  pythonTaskHref,
  pythonUnitStatus,
  pythonUnits,
} from "../lib/pythonCourse";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function PythonDashboard() {
  const { user } = useUser();
  const progress = useCurriculumProgress();
  if (progress.isLoading || progress.error) {
    return (
      <AppShell>
        <ProgressState progress={progress} />
      </AppShell>
    );
  }

  const current =
    getPythonUnit(progress.current) ||
    pythonUnits.find((unit) => pythonUnitStatus(unit, progress) === "current");
  const completed = pythonUnits.filter((unit) =>
    progress.completed.includes(unit.slug),
  ).length;
  const available = pythonUnits.filter(
    (unit) => pythonUnitStatus(unit, progress) === "current",
  ).length;
  const locked = Math.max(0, pythonUnits.length - completed - available);
  const percent = Math.round((completed / pythonUnits.length) * 100);
  const currentIndex = current ? current.order - 1 : 0;
  const nearby = pythonUnits.slice(
    Math.max(0, currentIndex - 2),
    Math.max(0, currentIndex - 2) + 7,
  );
  const nextUnlock = current
    ? pythonUnits.find(
        (unit) =>
          unit.order > current.order &&
          pythonUnitStatus(unit, progress) === "locked",
      )
    : undefined;

  return (
    <AppShell>
      <main className="mx-auto max-w-[1500px] p-4 sm:p-7">
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#3776AB]">
              Python learning studio
            </p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
              Welcome back, {user?.firstName || user?.username || "Learner"}.
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Your Python course is active. Progress in every other course stays
              exactly where you left it.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              {[
                [
                  BookOpen,
                  `${completed} / ${pythonUnits.length}`,
                  "Units completed",
                  "bg-[#E8F3FA] text-[#3776AB]",
                ],
                [
                  Flame,
                  `${calculateStreak(progress)} days`,
                  "Learning streak",
                  "bg-yellow",
                ],
                [Check, `${percent}%`, "Course complete", "bg-lime"],
                [
                  Clock,
                  formatCodingTime(progress.codingSeconds),
                  "Coding time",
                  "bg-violet-soft text-violet-strong",
                ],
              ].map(([Icon, value, label, color]) => {
                const MetricIcon = Icon as typeof BookOpen;
                return (
                  <section
                    key={String(label)}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid h-11 w-11 place-items-center rounded-xl ${color}`}
                      >
                        <MetricIcon size={20} />
                      </span>
                      <div>
                        <p className="font-black">{String(value)}</p>
                        <p className="text-xs text-slate-500">
                          {String(label)}
                        </p>
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>

            {current ? (
              <section className="mt-5 overflow-hidden rounded-3xl bg-[#091421] p-6 text-white shadow-xl sm:p-8">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10px] font-black uppercase tracking-[.2em] text-[#75B8E8]">
                    Continue learning
                  </p>
                  <span className="flex items-center gap-2 text-xs font-bold text-lime">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-lime" />{" "}
                    In progress
                  </span>
                </div>
                <p className="mt-7 font-mono text-xs text-[#75B8E8]">
                  {current.id} · Phase {current.module}
                </p>
                <h2 className="mt-2 text-3xl font-black">{current.title}</h2>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">
                  {current.objective}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    to={pythonTaskHref(current)}
                    className="inline-flex items-center gap-2 rounded-xl bg-lime px-5 py-3 text-sm font-black text-ink"
                  >
                    Open unit <ArrowRight size={16} />
                  </Link>
                  <Link
                    to="/curriculum"
                    className="rounded-xl border border-white/20 px-5 py-3 text-sm font-bold"
                  >
                    View learning map
                  </Link>
                </div>
              </section>
            ) : (
              <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-10 text-center">
                <Check className="mx-auto text-lime" size={36} />
                <h2 className="mt-4 text-2xl font-black">
                  Python course complete
                </h2>
              </section>
            )}

            <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-black">Your current sequence</h2>
                  <p className="text-xs text-slate-500">
                    Units unlock in the reviewed easiest-to-hardest order.
                  </p>
                </div>
                <Link to="/learn" className="text-xs font-bold text-[#3776AB]">
                  Switch course →
                </Link>
              </div>
              <div className="mt-5 space-y-2">
                {nearby.map((unit) => {
                  const status = pythonUnitStatus(unit, progress);
                  return (
                    <Link
                      key={unit.slug}
                      to={status === "locked" ? "#" : pythonTaskHref(unit)}
                      onClick={(event) =>
                        status === "locked" && event.preventDefault()
                      }
                      className={`flex items-center gap-3 rounded-xl border p-3 ${status === "current" ? "border-[#3776AB]/30 bg-[#E8F3FA]" : "border-slate-100"}`}
                    >
                      <span className="w-12 font-mono text-[10px] text-slate-400">
                        {unit.id}
                      </span>
                      {status === "completed" ? (
                        <Check size={18} className="text-emerald-600" />
                      ) : status === "current" ? (
                        <Play
                          size={16}
                          className="text-[#3776AB]"
                          fill="currentColor"
                        />
                      ) : (
                        <Lock size={15} className="text-slate-400" />
                      )}
                      <b className="min-w-0 flex-1 truncate text-sm">
                        {unit.title}
                      </b>
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          <aside className="xl:sticky xl:top-24">
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-extrabold">Your Progress</h2>
                <Link
                  to="/progress"
                  className="flex items-center gap-1 text-xs font-bold text-[#3776AB]"
                >
                  View all <ArrowRight size={14} />
                </Link>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <ProgressRing
                  completed={completed}
                  total={pythonUnits.length}
                />
                <div className="space-y-2 text-[10px] font-semibold text-slate-600">
                  <p>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-lime" />
                    {completed} Completed
                  </p>
                  <p>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-[#3776AB]" />
                    {available} Available
                  </p>
                  <p>
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-slate-200" />
                    {locked} Locked
                  </p>
                </div>
              </div>
              <div className="mt-5 rounded-2xl border border-slate-200/70 bg-[#F8F7FC] p-3.5">
                <p className="text-xs font-extrabold">Next Unlock</p>
                <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white p-3 shadow-sm">
                  {nextUnlock ? (
                    <Lock size={16} className="text-slate-400" />
                  ) : (
                    <Check size={16} className="text-emerald-600" />
                  )}
                  <b className="min-w-0 truncate text-sm">
                    {nextUnlock?.title || "Course complete"}
                  </b>
                </div>
                {current && (
                  <ul className="mt-3.5 space-y-2 text-xs text-slate-500">
                    <li>
                      ○ Complete{" "}
                      <b className="text-slate-800">{current.title}</b>
                    </li>
                    <li>○ Run the authored Python exercise</li>
                    <li>○ Unlock the next unit</li>
                  </ul>
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </AppShell>
  );
}
