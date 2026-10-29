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
    <aside className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
      <p className="px-3 pb-3 pt-2 text-[10px] font-black uppercase tracking-[.18em] text-slate-400">
        22 modules
      </p>
      <div className="flex gap-2 overflow-x-auto pb-1 lg:block lg:space-y-1 lg:overflow-visible">
        {typescriptModules.map((module) => {
          const state = typeScriptModuleProgress(module.number, progress);
          const active = selected === module.number;
          return (
            <button
              key={module.number}
              type="button"
              onClick={() => onSelect(module.number)}
              className={`flex min-w-64 items-center gap-3 rounded-2xl px-3 py-3 text-left transition lg:w-full lg:min-w-0 ${
                active
                  ? "bg-[#EAF4FF] text-[#175B96] ring-1 ring-[#3178C6]/30"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
                  state.status === "completed"
                    ? "bg-lime text-ink"
                    : state.status === "current"
                      ? "bg-[#3178C6] text-white"
                      : "bg-slate-100 text-slate-400"
                }`}
              >
                {state.status === "completed" ? (
                  <Check size={15} />
                ) : state.status === "current" ? (
                  <Play size={13} fill="currentColor" />
                ) : (
                  <Lock size={13} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[9px] font-black uppercase tracking-wider opacity-60">
                  Module {String(module.number).padStart(2, "0")}
                </span>
                <b className="mt-0.5 block truncate text-xs">{module.title}</b>
                <small className="mt-0.5 block text-[10px] opacity-60">
                  {state.completed}/{state.total} units
                </small>
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
