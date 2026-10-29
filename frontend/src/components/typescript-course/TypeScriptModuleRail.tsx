import { motion } from "framer-motion";
import { Check, Lock, Play } from "lucide-react";
import type { SavedProgress } from "../../lib/curriculum";
import {
  typescriptModules,
  typeScriptModuleProgress,
} from "../../lib/typescriptCourse";

export function TypeScriptModuleRail({
  selected,
  onSelect,
  progress,
}: {
  selected: number;
  onSelect: (module: number) => void;
  progress: SavedProgress;
}) {
  return (
    <motion.nav
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.08, duration: 0.45 }}
      aria-label="TypeScript course chapters"
      className="ts-module-map overflow-hidden rounded-[26px] border border-slate-200/80 bg-white px-4 pb-4 pt-4 shadow-[0_14px_45px_-36px_#101828] sm:px-5"
    >
      <div className="mb-3 flex items-end justify-between gap-4 px-1">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[.22em] text-[#3178C6]">
            Course atlas
          </p>
          <h2 className="mt-1 text-base font-black tracking-tight text-slate-950">
            Choose a chapter
          </h2>
        </div>
        <p className="hidden text-[10px] text-slate-400 sm:block">
          Scroll the path →
        </p>
      </div>
      <div className="ts-module-track relative flex gap-2.5 overflow-x-auto px-1 pb-2 pt-1">
        {typescriptModules.map((module) => {
          const state = typeScriptModuleProgress(module.number, progress);
          const active = selected === module.number;
          return (
            <motion.button
              key={module.number}
              type="button"
              onClick={() => onSelect(module.number)}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.98 }}
              aria-current={active ? "step" : undefined}
              className={`group relative flex min-h-[108px] w-[196px] shrink-0 flex-col justify-between overflow-hidden rounded-[20px] border p-3.5 text-left ${
                active
                  ? "border-[#3178C6] bg-[#07111f] text-white shadow-[0_16px_34px_-22px_#3178C6]"
                  : state.status === "completed"
                    ? "border-lime-300 bg-lime-50 text-slate-800"
                    : "border-slate-200 bg-slate-50/70 text-slate-600 hover:border-[#3178C6]/30 hover:bg-white"
              }`}
            >
              {active && (
                <span className="absolute -right-5 -top-7 h-20 w-20 rounded-full bg-[#3178C6]/35 blur-2xl" />
              )}
              <span className="relative flex w-full items-start justify-between gap-3">
                <span
                  className={`text-[9px] font-black uppercase tracking-[.16em] ${active ? "text-[#75B8F5]" : "text-slate-400"}`}
                >
                  Chapter {String(module.number).padStart(2, "0")}
                </span>
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg ${
                    state.status === "completed"
                      ? "bg-lime text-ink"
                      : state.status === "current"
                        ? "bg-[#3178C6] text-white"
                        : active
                          ? "bg-white/10 text-slate-400"
                          : "bg-white text-slate-400 shadow-sm"
                  }`}
                >
                  {state.status === "completed" ? (
                    <Check size={12} />
                  ) : state.status === "current" ? (
                    <Play size={10} fill="currentColor" />
                  ) : (
                    <Lock size={10} />
                  )}
                </span>
              </span>
              <span className="relative mt-3 block min-w-0">
                <b className="line-clamp-2 block text-[12px] leading-[1.35]">
                  {module.title}
                </b>
                <span className="mt-2 flex items-center gap-2">
                  <span
                    className={`h-1 flex-1 overflow-hidden rounded-full ${active ? "bg-white/10" : "bg-slate-200"}`}
                  >
                    <span
                      className="block h-full rounded-full bg-[#BDFB47]"
                      style={{
                        width: `${state.total ? (state.completed / state.total) * 100 : 0}%`,
                      }}
                    />
                  </span>
                  <small className="text-[9px] font-bold text-slate-400">
                    {state.completed}/{state.total}
                  </small>
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </motion.nav>
  );
}
