import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronRight,
  ExternalLink,
  Flag,
  Lock,
  Play,
  Route,
} from "lucide-react";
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

  const currentUnit = units.find(
    (unit) => typeScriptUnitStatus(unit, progress) === "current",
  );
  const completedCount = units.filter(
    (unit) => typeScriptUnitStatus(unit, progress) === "completed",
  ).length;
  const trailUnits = units.filter((unit) => unit.slug !== currentUnit?.slug);

  const unitCard = (unit: (typeof units)[number], index: number) => {
    const status = typeScriptUnitStatus(unit, progress);
    const available = status !== "locked";
    const content = (
      <>
        <span className="flex items-center justify-between gap-3">
          <span
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
              status === "completed"
                ? "bg-lime text-ink"
                : status === "current"
                  ? "bg-[#3178C6] text-white"
                  : "border border-slate-200 bg-white text-slate-400"
            }`}
          >
            {status === "completed" ? (
              <Check size={14} />
            ) : status === "current" ? (
              <Play size={12} fill="currentColor" />
            ) : (
              <Lock size={12} />
            )}
          </span>
          <small className="rounded-full bg-white px-2 py-1 font-mono text-[9px] font-bold text-slate-500 shadow-sm">
            {unit.id}
          </small>
        </span>
        <span className="mt-5 block min-w-0">
          <b
            className={`block text-[13px] leading-5 ${available ? "text-slate-950" : "text-slate-500"}`}
          >
            {unit.title}
          </b>
          <span className="mt-1.5 line-clamp-2 block text-[11px] leading-4 text-slate-500">
            {unit.objective}
          </span>
        </span>
        <span className="mt-5 flex items-center justify-between gap-3 border-t border-slate-200/70 pt-3">
          {unit.external && (
            <small className="inline-flex items-center gap-1 text-[9px] font-bold text-amber-700">
              <ExternalLink size={9} /> Curated challenge
            </small>
          )}
          {!unit.external && (
            <small className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Gauntlex original
            </small>
          )}
          {available ? (
            <ArrowRight size={14} className="ml-auto shrink-0 text-[#3178C6]" />
          ) : (
            <span className="ml-auto text-[9px] text-slate-400">Locked</span>
          )}
        </span>
      </>
    );

    const className = `ts-unit-card group relative flex min-h-[190px] flex-col rounded-[20px] border p-4 text-left ${
      status === "completed"
        ? "border-lime-300 bg-lime-50/60"
        : status === "current"
          ? "border-[#3178C6]/40 bg-[#F2F8FF] shadow-[0_18px_40px_-32px_#3178C6]"
          : "border-slate-200/80 bg-slate-50/70"
    }`;

    return (
      <motion.div
        key={unit.slug}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: Math.min(index * 0.018, 0.22), duration: 0.35 }}
      >
        {available ? (
          <Link
            to={typeScriptTaskHref(unit)}
            className={`${className} hover:-translate-y-1 hover:border-[#3178C6]/50 hover:bg-white hover:shadow-[0_22px_50px_-34px_#3178C6]`}
          >
            {content}
          </Link>
        ) : (
          <div className={`${className} opacity-75`}>{content}</div>
        )}
      </motion.div>
    );
  };

  return (
    <motion.section
      key={module.number}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="min-w-0 overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_22px_70px_-52px_#101828]"
    >
      <div className="grid border-b border-slate-200/80 lg:grid-cols-[minmax(0,1fr)_270px]">
        <div className="p-6 sm:p-8">
          <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[.22em] text-[#3178C6]">
            <Route size={13} /> Chapter {String(module.number).padStart(2, "0")}
          </p>
          <h2 className="mt-3 max-w-4xl text-3xl font-black leading-tight tracking-[-.035em] text-slate-950 sm:text-4xl">
            {module.title}
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-500">
            {module.entry_requirements}
          </p>
        </div>
        <div className="flex items-center gap-5 border-t border-slate-200/80 bg-[#F7FAFD] p-6 lg:border-l lg:border-t-0">
          <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#07111f] text-xl font-black text-[#75B8F5]">
            {String(module.number).padStart(2, "0")}
          </div>
          <div>
            <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
              Chapter progress
            </p>
            <p className="mt-1 text-xl font-black text-slate-950">
              {completedCount}
              <span className="text-xs text-slate-400"> / {units.length}</span>
            </p>
            <div className="mt-2 h-1.5 w-28 overflow-hidden rounded-full bg-slate-200">
              <span
                className="block h-full rounded-full bg-[#3178C6]"
                style={{
                  width: `${units.length ? (completedCount / units.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-8">
        {currentUnit && (
          <Link
            to={typeScriptTaskHref(currentUnit)}
            className="group relative mb-8 grid overflow-hidden rounded-[24px] bg-[#07111f] p-5 text-white shadow-[0_22px_60px_-34px_#07111f] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6"
          >
            <span className="pointer-events-none absolute -right-12 -top-16 h-44 w-44 rounded-full bg-[#3178C6]/40 blur-3xl" />
            <span className="relative min-w-0">
              <span className="inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[.2em] text-[#BDFB47]">
                <span className="ts-pulse-dot h-2 w-2 rounded-full bg-[#BDFB47]" />{" "}
                Your next mission
              </span>
              <span className="mt-3 block text-xl font-black tracking-tight sm:text-2xl">
                {currentUnit.title}
              </span>
              <span className="mt-2 block max-w-2xl text-xs leading-5 text-slate-400">
                {currentUnit.objective}
              </span>
            </span>
            <span className="relative mt-5 inline-flex items-center justify-center gap-2 self-center rounded-xl bg-[#3178C6] px-5 py-3 text-xs font-black sm:mt-0">
              Start building{" "}
              <ChevronRight size={15} className="group-hover:translate-x-1" />
            </span>
          </Link>
        )}

        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[.2em] text-slate-400">
              The task trail
            </p>
            <h3 className="mt-1 text-base font-black text-slate-950">
              Follow the sequence. Earn every unlock.
            </h3>
          </div>
          <Flag size={18} className="text-[#3178C6]" />
        </div>
        <div className="ts-unit-grid grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {trailUnits.map(unitCard)}
        </div>
      </div>
    </motion.section>
  );
}
