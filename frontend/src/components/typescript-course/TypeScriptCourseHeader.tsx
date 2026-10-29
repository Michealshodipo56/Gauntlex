import { ArrowLeft, BookOpenCheck, Layers3 } from "lucide-react";
import { Link } from "react-router-dom";
import type { SavedProgress } from "../../lib/curriculum";
import { typescriptUnits } from "../../lib/typescriptCourse";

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

  return (
    <header className="relative overflow-hidden rounded-[28px] bg-[#0b1120] p-6 text-white sm:p-8">
      <div className="pointer-events-none absolute -right-12 -top-20 h-72 w-72 rounded-full bg-[#3178C6]/30 blur-3xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-6">
        <div>
          <Link
            to="/learn"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white"
          >
            <ArrowLeft size={14} /> Explore courses
          </Link>
          <p className="mt-6 flex items-center gap-2 text-[10px] font-black uppercase tracking-[.2em] text-[#75B8F5]">
            <Layers3 size={14} /> Focused curriculum
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-5xl">
            TypeScript
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
            Progress from runtime fundamentals to advanced type transformations
            in the exact order defined by the TypeScript curriculum.
          </p>
          <p className="mt-4 text-[11px] font-bold text-slate-400">
            {localUnits} built-in exercises · {upstreamUnits} pinned upstream exercises
          </p>
        </div>
        <div className="min-w-56 rounded-2xl border border-white/10 bg-white/[.06] p-4 backdrop-blur">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-bold">
              <BookOpenCheck size={15} className="text-[#75B8F5]" /> Course progress
            </span>
            <b>{percent}%</b>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#3178C6] to-[#BDFB47] transition-[width] duration-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            {progress.completed.length} of {progress.total || 427} units complete
          </p>
        </div>
      </div>
    </header>
  );
}
