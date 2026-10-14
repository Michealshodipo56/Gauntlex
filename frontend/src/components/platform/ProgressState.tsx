import { ArrowUpRight, RefreshCw } from "lucide-react";
import type { CurriculumProgressState } from "../../lib/useCurriculumProgress";

export function ProgressState({ progress, dark = false }: { progress: CurriculumProgressState; dark?: boolean }) {
  return <section className={`mx-auto my-8 w-[calc(100%-32px)] max-w-2xl rounded-3xl border p-8 sm:p-12 ${dark ? "border-white/10 bg-[#101522] text-white" : "border-slate-200 bg-white text-ink"}`} role="status" aria-live="polite">
    <div className={`mb-6 grid h-12 w-12 place-items-center rounded-2xl ${dark ? "bg-violet-bright/20 text-lime" : "bg-violet-soft text-violet-bright"}`}><ArrowUpRight size={24}/></div>
    <p className="studio-eyebrow">Your learning journey</p>
    <h1 className="mt-3 text-2xl font-black tracking-tight">{progress.error ? "Let’s reconnect your progress." : "Picking up where you left off."}</h1>
    <p className="mt-3 text-sm leading-6 text-slate-500">{progress.error || "Getting your current task and completed work from Gauntlex."}</p>
    {progress.error ? <button className="studio-action mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white" onClick={() => window.dispatchEvent(new Event("gauntlex-progress"))}><RefreshCw size={15}/>Try again</button> : <div className="mt-7 space-y-3" aria-hidden="true">{["w-full", "w-4/5", "w-3/5"].map(width => <div key={width} className={`h-3 animate-pulse rounded-full ${dark ? "bg-white/10" : "bg-slate-100"} ${width}`}/>)}</div>}
  </section>;
}
