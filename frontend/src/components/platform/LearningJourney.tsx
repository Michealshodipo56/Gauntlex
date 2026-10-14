import { motion } from "framer-motion";
import { ArrowUpRight, Check, Code2, LockKeyhole, ShieldCheck, TestTube2 } from "lucide-react";

/** A view of the real task lifecycle, not a simulated editor or test result. */
export function LearningJourney({ awaitingAudit = false, language, compact = false }: { awaitingAudit?: boolean; language: string; compact?: boolean }) {
  const active = awaitingAudit ? 2 : 0;
  const steps = [
    { label: "Build", detail: "Make it work", Icon: Code2 },
    { label: "Test", detail: "Check your solution", Icon: TestTube2 },
    { label: "Explain", detail: "Prove you understand", Icon: ShieldCheck },
    { label: "Unlock", detail: "Take the next step", Icon: LockKeyhole },
  ];
  if (compact) return <ol className="mt-6 grid grid-cols-4 gap-2 border-t border-white/10 pt-5" aria-label="Task journey">{steps.map(({label, Icon}, index) => <li key={label} className={`flex flex-col items-center gap-2 text-[10px] font-semibold sm:flex-row ${index === active ? "text-lime" : "text-slate-500"}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${index === active ? "bg-lime/10 ring-1 ring-lime/20" : "bg-white/5"}`}>{index < active ? <Check size={13}/> : <Icon size={13}/>}</span>{label}{index === active && <span className="hidden sm:block h-1 w-1 rounded-full bg-lime"/>}</li>)}</ol>;
  return <div className="studio-grid relative overflow-hidden rounded-2xl border border-white/10 bg-white/[.025] p-5" aria-label="Task journey">
    <div className="mb-5 flex items-center justify-between text-[10px] font-bold uppercase tracking-[.16em] text-slate-400"><span>Your next breakthrough</span><span className="rounded-md border border-white/15 px-2 py-1 text-lime">{language}</span></div>
    <div className="relative space-y-4">
      <div className="absolute bottom-5 left-[17px] top-5 w-px bg-white/10" />
      {steps.map(({ label, detail, Icon }, index) => <div key={label} className="relative flex items-center gap-3">
        <motion.span initial={{ scale: .9 }} animate={{ scale: 1 }} transition={{ delay: index * .07 }} className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${index < active ? "border-lime/30 bg-lime text-ink" : index === active ? "border-violet-bright bg-violet-bright text-white shadow-[0_0_24px_-8px_#6a30ff]" : "border-white/10 bg-[#171a28] text-slate-500"}`}>
          {index < active ? <Check size={16}/> : <Icon size={16}/>}
        </motion.span>
        <div><p className={`text-xs font-bold ${index === active ? "text-white" : "text-slate-400"}`}>{label}</p><p className="mt-0.5 text-[10px] text-slate-500">{detail}</p></div>
        {index === active && <ArrowUpRight size={16} className="ml-auto text-lime"/>}
      </div>)}
    </div>
    <p className="mt-5 border-t border-white/10 pt-3 font-hand text-xl text-lime">Small steps. Real understanding.</p>
  </div>;
}

export function ProgressRing({ completed, total, dark = false }: { completed: number; total: number; dark?: boolean }) {
  const percent = total ? Math.min(100, Math.max(0, completed / total * 100)) : 0;
  return <div className="relative grid h-32 w-32 shrink-0 place-items-center" role="img" aria-label={`${completed} of ${total} tasks completed`}>
    <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden="true">
      <circle cx="60" cy="60" r="51" fill="none" stroke={dark ? "#262938" : "#eeedf5"} strokeWidth="9"/>
      <motion.circle cx="60" cy="60" r="51" fill="none" stroke="#bdfb47" strokeWidth="9" strokeLinecap={percent ? "round" : "butt"} pathLength="100" strokeDasharray="100" initial={{ strokeDashoffset: 100 }} animate={{ strokeDashoffset: 100 - percent }} transition={{ duration: .8, ease: [.22, 1, .36, 1] }}/>
    </svg>
    <div className="text-center"><b className={`block text-xl tracking-tight ${dark ? "text-white" : "text-ink"}`}>{completed}<span className="text-sm font-medium text-slate-400"> / {total}</span></b><span className="text-[10px] text-slate-500">tasks completed</span></div>
  </div>;
}
