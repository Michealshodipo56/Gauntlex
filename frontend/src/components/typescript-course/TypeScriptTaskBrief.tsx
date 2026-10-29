import { ExternalLink, Info } from "lucide-react";
import type { TypeScriptUnit } from "../../lib/typescriptCourse";

export function TypeScriptTaskBrief({
  unit,
  instructions,
  sourceUrl,
}: {
  unit: TypeScriptUnit;
  instructions: string;
  sourceUrl: string;
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#3178C6]">
            Module {unit.module} · {unit.id}
          </p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            {unit.title}
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
            {unit.objective}
          </p>
        </div>
        <a
          href={sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:border-[#3178C6]/40 hover:text-[#175B96]"
        >
          Authored source <ExternalLink size={14} />
        </a>
      </div>
      {unit.reviewNote && (
        <div className="mt-5 flex gap-3 rounded-2xl bg-[#EAF4FF] p-4 text-xs leading-5 text-[#175B96]">
          <Info size={16} className="mt-0.5 shrink-0" />
          <span>{unit.reviewNote}</span>
        </div>
      )}
      {!unit.external && instructions && (
        <details className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <summary className="cursor-pointer text-xs font-black text-slate-800">
            View the complete authored exercise
          </summary>
          <pre className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-5 text-slate-600">
            {instructions}
          </pre>
        </details>
      )}
    </section>
  );
}
