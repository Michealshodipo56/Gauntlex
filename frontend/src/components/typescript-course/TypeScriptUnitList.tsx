import { ArrowRight, Check, ExternalLink, Lock, Play } from "lucide-react";
import { Link } from "react-router-dom";
import type { SavedProgress } from "../../lib/curriculum";
import {
  getTypeScriptModule,
  getTypeScriptModuleUnits,
  typeScriptTaskHref,
  typeScriptUnitStatus,
} from "../../lib/typescriptCourse";

export function TypeScriptUnitList({
  moduleNumber,
  progress,
}: {
  moduleNumber: number;
  progress: SavedProgress;
}) {
  const module = getTypeScriptModule(moduleNumber);
  const units = getTypeScriptModuleUnits(moduleNumber);

  if (!module) return null;

  return (
    <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="border-b border-slate-100 pb-5">
        <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#3178C6]">
          Module {String(module.number).padStart(2, "0")}
        </p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
          {module.title}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
          {module.entry_requirements}
        </p>
      </div>
      <div className="mt-5 space-y-2">
        {units.map((unit) => {
          const status = typeScriptUnitStatus(unit, progress);
          const available = status !== "locked";
          const content = (
            <>
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                  status === "completed"
                    ? "bg-lime text-ink"
                    : status === "current"
                      ? "bg-[#3178C6] text-white"
                      : "bg-slate-100 text-slate-400"
                }`}
              >
                {status === "completed" ? (
                  <Check size={16} />
                ) : status === "current" ? (
                  <Play size={14} fill="currentColor" />
                ) : (
                  <Lock size={14} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <b className="text-sm text-slate-900">{unit.title}</b>
                  <small className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-500">
                    {unit.id}
                  </small>
                  {unit.external && (
                    <small className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700">
                      <ExternalLink size={9} /> Upstream exercise
                    </small>
                  )}
                </span>
                <span className="mt-1 block truncate text-xs text-slate-500">
                  {unit.objective}
                </span>
              </span>
              {available && (
                <ArrowRight size={16} className="shrink-0 text-[#3178C6]" />
              )}
            </>
          );

          return available ? (
            <Link
              key={unit.slug}
              to={typeScriptTaskHref(unit)}
              className="flex items-center gap-3 rounded-2xl border border-slate-100 p-3 transition hover:border-[#3178C6]/30 hover:bg-[#F6FAFF]"
            >
              {content}
            </Link>
          ) : (
            <div
              key={unit.slug}
              className="flex items-center gap-3 rounded-2xl border border-transparent p-3 opacity-60"
            >
              {content}
            </div>
          );
        })}
      </div>
    </section>
  );
}
