import { motion } from "framer-motion";
import { ArrowRight, Check, Lock, Play, Route, Sparkles } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "../components/platform/AppShell";
import { ProgressState } from "../components/platform/ProgressState";
import {
  getPythonModule,
  getPythonModuleUnits,
  getPythonUnit,
  pythonModuleProgress,
  pythonModules,
  pythonTaskHref,
  pythonUnitStatus,
  pythonUnits,
} from "../lib/pythonCourse";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function PythonCurriculum() {
  const progress = useCurriculumProgress();
  const [selected, setSelected] = useState<number | null>(null);
  if (progress.isLoading || progress.error) {
    return (
      <AppShell>
        <ProgressState progress={progress} />
      </AppShell>
    );
  }
  const current = getPythonUnit(progress.current);
  const phaseNumber = selected ?? current?.module ?? 1;
  const phase = getPythonModule(phaseNumber);
  const units = getPythonModuleUnits(phaseNumber);
  const phaseProgress = pythonModuleProgress(phaseNumber, progress);
  const currentUnit = units.find(
    (unit) => pythonUnitStatus(unit, progress) === "current",
  );
  const percent = Math.round(
    (progress.completed.length / pythonUnits.length) * 100,
  );

  return (
    <AppShell>
      <main className="mx-auto max-w-[1480px] px-4 py-5 sm:px-7 sm:py-7">
        <motion.header
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[30px] bg-[#091421] p-7 text-white sm:p-10"
        >
          <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-[#3776AB]/40 blur-[90px]" />
          <div className="pointer-events-none absolute bottom-0 left-1/3 h-32 w-80 rounded-full bg-[#FFD43B]/10 blur-[70px]" />
          <div className="relative grid gap-7 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-end">
            <div>
              <Link
                to="/learn"
                className="text-xs font-bold text-slate-400 hover:text-white"
              >
                ← Explore courses
              </Link>
              <p className="mt-8 flex items-center gap-2 text-[10px] font-black uppercase tracking-[.24em] text-[#75B8E8]">
                <Sparkles size={13} /> Python journey · {pythonModules.length} sections
              </p>
              <h1 className="mt-3 text-4xl font-black leading-[.95] tracking-[-.05em] sm:text-6xl">
                Learn Python.
                <span className="block text-[#FFD43B]">
                  Build useful things.
                </span>
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-6 text-slate-300">
                Follow {pythonUnits.length} authored challenges from your first program through
                automation, APIs, data systems, web services, concurrency,
                architecture, and capstones.
              </p>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[.06] p-5 backdrop-blur">
              <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#75B8E8]">
                Course progress
              </p>
              <p className="mt-3 text-3xl font-black">{percent}%</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <span
                  className="block h-full rounded-full bg-[#FFD43B]"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <p className="mt-3 text-xs text-slate-400">
                {progress.completed.length} of {pythonUnits.length} units
                complete
              </p>
              {current && (
                <Link
                  to={pythonTaskHref(current)}
                  className="mt-5 flex items-center justify-between rounded-xl bg-[#3776AB] px-4 py-3 text-xs font-bold"
                >
                  Continue {current.title}
                  <ArrowRight size={15} />
                </Link>
              )}
            </div>
          </div>
        </motion.header>

        <section className="mt-5 rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 px-1">
            <p className="text-[9px] font-black uppercase tracking-[.22em] text-[#3776AB]">
              Course atlas
            </p>
            <h2 className="mt-1 font-black">Choose a section</h2>
          </div>
          <div className="flex gap-2.5 overflow-x-auto pb-2">
            {pythonModules.map((module) => {
              const state = pythonModuleProgress(module.number, progress);
              const active = module.number === phaseNumber;
              return (
                <button
                  key={module.number}
                  onClick={() => setSelected(module.number)}
                  className={`flex min-h-[110px] w-[210px] shrink-0 flex-col justify-between rounded-2xl border p-4 text-left ${active ? "border-[#3776AB] bg-[#091421] text-white" : state.status === "completed" ? "border-lime-300 bg-lime-50" : "border-slate-200 bg-slate-50"}`}
                >
                  <span className="flex items-center justify-between text-[9px] font-black uppercase tracking-wider">
                    <span
                      className={active ? "text-[#75B8E8]" : "text-slate-400"}
                    >
                      Section {String(module.number).padStart(2, "0")}
                    </span>
                    {state.status === "completed" ? (
                      <Check size={13} />
                    ) : state.status === "current" ? (
                      <Play size={11} fill="currentColor" />
                    ) : (
                      <Lock size={11} />
                    )}
                  </span>
                  <b className="mt-3 line-clamp-2 text-xs leading-5">
                    {module.title}
                  </b>
                  <small className="mt-2 text-[9px] text-slate-400">
                    {state.completed}/{state.total} complete
                  </small>
                </button>
              );
            })}
          </div>
        </section>

        {phase && (
          <section className="mt-5 overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-sm">
            <div className="grid border-b border-slate-200 lg:grid-cols-[minmax(0,1fr)_250px]">
              <div className="p-6 sm:p-8">
                <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[.22em] text-[#3776AB]">
                  <Route size={13} /> Section{" "}
                  {String(phase.number).padStart(2, "0")}
                </p>
                <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
                  {phase.title}
                </h2>
                <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
                  {phase.entry_requirements}
                </p>
              </div>
              <div className="flex items-center gap-4 border-t border-slate-200 bg-[#F6FAFD] p-6 lg:border-l lg:border-t-0">
                <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[#091421] text-xl font-black text-[#75B8E8]">
                  {String(phase.number).padStart(2, "0")}
                </span>
                <div>
                  <p className="text-[9px] font-black uppercase text-slate-400">
                    Section progress
                  </p>
                  <p className="mt-1 text-xl font-black">
                    {phaseProgress.completed}
                    <small className="text-slate-400">
                      {" "}
                      / {phaseProgress.total}
                    </small>
                  </p>
                </div>
              </div>
            </div>
            <div className="p-5 sm:p-8">
              {currentUnit && (
                <Link
                  to={pythonTaskHref(currentUnit)}
                  className="mb-7 flex items-center justify-between gap-4 rounded-3xl bg-[#091421] p-6 text-white"
                >
                  <span>
                    <small className="font-black uppercase tracking-widest text-[#FFD43B]">
                      Your next mission
                    </small>
                    <b className="mt-2 block text-2xl">{currentUnit.title}</b>
                    <span className="mt-2 line-clamp-2 block text-xs text-slate-400">
                      {currentUnit.objective}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-xl bg-[#3776AB] px-4 py-3 text-xs font-black">
                    Start building →
                  </span>
                </Link>
              )}
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {units.map((unit, index) => {
                  const status = pythonUnitStatus(unit, progress);
                  const available = status !== "locked";
                  const card = (
                    <>
                      <span className="flex items-center justify-between">
                        <span
                          className={`grid h-8 w-8 place-items-center rounded-xl ${status === "completed" ? "bg-lime" : status === "current" ? "bg-[#3776AB] text-white" : "border border-slate-200 bg-white text-slate-400"}`}
                        >
                          {status === "completed" ? (
                            <Check size={14} />
                          ) : status === "current" ? (
                            <Play size={12} fill="currentColor" />
                          ) : (
                            <Lock size={12} />
                          )}
                        </span>
                        <small className="font-mono text-[9px] text-slate-400">
                          {unit.id}
                        </small>
                      </span>
                      <b className="mt-5 block text-sm">{unit.title}</b>
                      <span className="mt-2 line-clamp-3 text-[11px] leading-5 text-slate-500">
                        {unit.objective}
                      </span>
                      <span className="mt-auto pt-5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                        {unit.source} · {unit.sourceDifficulty}
                      </span>
                    </>
                  );
                  const classes = `flex min-h-[205px] flex-col rounded-2xl border p-4 text-left ${status === "completed" ? "border-lime-300 bg-lime-50" : status === "current" ? "border-[#3776AB]/40 bg-[#F2F8FC]" : "border-slate-200 bg-slate-50 opacity-75"}`;
                  return (
                    <motion.div
                      key={unit.slug}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index * 0.015, 0.2) }}
                    >
                      {available ? (
                        <Link
                          to={pythonTaskHref(unit)}
                          className={`${classes} hover:-translate-y-1 hover:bg-white hover:shadow-lg`}
                        >
                          {card}
                        </Link>
                      ) : (
                        <div className={classes}>{card}</div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </main>
    </AppShell>
  );
}
