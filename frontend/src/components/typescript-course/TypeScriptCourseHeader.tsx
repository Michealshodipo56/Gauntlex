import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Braces,
  Layers3,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import type { SavedProgress } from "../../lib/curriculum";
import {
  getTypeScriptUnit,
  typeScriptTaskHref,
  typescriptModules,
  typescriptUnits,
} from "../../lib/typescriptCourse";

export function TypeScriptCourseHeader({
  progress,
}: {
  progress: SavedProgress;
}) {
  const percent = progress.total
    ? Math.round((progress.completed.length / progress.total) * 100)
    : 0;
  const localUnits = typescriptUnits.filter((unit) => !unit.external).length;
  const upstreamUnits = typescriptUnits.length - localUnits;
  const current =
    getTypeScriptUnit(progress.current) ??
    typescriptUnits.find((unit) => progress.unlocked.includes(unit.slug));
  const circumference = 2 * Math.PI * 42;

  return (
    <motion.header
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="ts-course-hero relative isolate overflow-hidden rounded-[30px] bg-[#07111f] text-white"
    >
      <div className="ts-hero-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className="pointer-events-none absolute -right-24 -top-32 h-96 w-96 rounded-full bg-[#3178C6]/35 blur-[90px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-36 w-96 rounded-full bg-[#BDFB47]/10 blur-[70px]" />

      <div className="relative grid gap-7 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-stretch lg:p-10">
        <div className="flex min-w-0 flex-col justify-between">
          <div>
            <Link
              to="/learn"
              className="group inline-flex items-center gap-2 text-[11px] font-bold text-slate-400 hover:text-white"
            >
              <ArrowLeft size={14} className="group-hover:-translate-x-1" />{" "}
              Explore courses
            </Link>
            <p className="mt-8 flex items-center gap-2 text-[10px] font-black uppercase tracking-[.24em] text-[#75B8F5]">
              <Sparkles size={13} /> A typed journey · 22 chapters
            </p>
            <h1 className="mt-3 max-w-3xl text-4xl font-black leading-[.94] tracking-[-.055em] sm:text-6xl lg:text-7xl">
              Think in types.
              <span className="block text-[#75B8F5]">Build with confidence.</span>
            </h1>
            <p className="mt-5 max-w-xl text-sm leading-6 text-slate-300 sm:text-[15px]">
              Learn TypeScript as a sequence of real constraints—from your first
              annotation to the type system’s deepest transformations.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-2">
              <Layers3 size={14} className="text-[#75B8F5]" />{" "}
              {typescriptModules.length} modules
            </span>
            <span className="inline-flex items-center gap-2">
              <Braces size={14} className="text-[#BDFB47]" /> {localUnits}{" "}
              original exercises
            </span>
            <span>{upstreamUnits} curated challenges</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.12, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="relative overflow-hidden rounded-[24px] border border-white/10 bg-white/[.065] p-5 backdrop-blur-xl"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#75B8F5]">
                Course signal
              </p>
              <p className="mt-2 text-sm font-bold">Your TypeScript journey</p>
            </div>
            <BookOpenCheck size={18} className="text-[#BDFB47]" />
          </div>

          <div className="mt-5 flex items-center gap-5">
            <div className="relative h-24 w-24 shrink-0">
              <svg
                className="h-full w-full -rotate-90"
                viewBox="0 0 100 100"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="rgba(255,255,255,.09)"
                  strokeWidth="7"
                />
                <motion.circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="#75B8F5"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{
                    strokeDashoffset: circumference * (1 - percent / 100),
                  }}
                  transition={{
                    delay: 0.25,
                    duration: 0.9,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                />
              </svg>
              <div className="absolute inset-0 grid place-items-center text-center">
                <span className="text-xl font-black">{percent}%</span>
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-2xl font-black tracking-tight">
                {progress.completed.length}
                <span className="text-sm text-slate-500">
                  {" "}
                  / {progress.total || 427}
                </span>
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-400">
                Exercises mastered
              </p>
              <div className="mt-3 flex items-center gap-2 text-[10px] font-bold text-[#BDFB47]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#BDFB47] shadow-[0_0_10px_#BDFB47]" />
                Progress saves automatically
              </div>
            </div>
          </div>

          {current && (
            <Link
              to={typeScriptTaskHref(current)}
              className="group mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[#3178C6] px-4 py-3.5 text-sm font-bold text-white shadow-[0_16px_45px_-18px_#3178C6] hover:bg-[#3e89d2]"
            >
              <span className="min-w-0">
                <small className="block text-[9px] uppercase tracking-widest text-blue-100">
                  Continue from
                </small>
                <span className="mt-0.5 block truncate">{current.title}</span>
              </span>
              <ArrowRight
                size={17}
                className="shrink-0 group-hover:translate-x-1"
              />
            </Link>
          )}
        </motion.div>
      </div>
    </motion.header>
  );
}
