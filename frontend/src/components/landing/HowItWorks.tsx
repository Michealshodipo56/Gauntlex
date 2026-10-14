import { useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Code2, FileCode2, LockKeyhole, ShieldCheck, Sparkles, TerminalSquare } from "lucide-react";
import { Link } from "react-router-dom";

const STEPS = [
  { title: "Start with a task", short: "Build", Icon: FileCode2, eyebrow: "01 / A real problem", description: "Read the brief. Break it down. Build your own solution in the workspace, one small decision at a time.", note: "You learn by doing.", detail: "A clear brief, examples, and requirements. Your editor and terminal, right where you need them." },
  { title: "Find your way through", short: "Get guidance", Icon: Sparkles, eyebrow: "02 / A nudge, not an answer", description: "When you're stuck, ask the AI Guide. Work through concepts and questions without skipping the thinking that makes learning stick.", note: "The breakthrough is yours.", detail: "Ask about your code, explore an error, or request a hint. You stay in the driver's seat." },
  { title: "Put your code to the test", short: "Test", Icon: TerminalSquare, eyebrow: "03 / Make it work", description: "Experiment in the terminal, then submit your solution for formal evaluation. Test results tell you whether your implementation meets the task.", note: "Try. Learn. Try again.", detail: "Running code is practice. Submitting creates a real attempt, checked by server-owned tests." },
  { title: "Explain the why", short: "Prove it", Icon: ShieldCheck, eyebrow: "04 / Beyond a green check", description: "Passing tests is only part of the story. Answer audit questions about your implementation and show that you understand the decisions behind it.", note: "Understanding > memorizing.", detail: "Questions about your actual code. No shortcuts around the audit." },
  { title: "Earn your next step", short: "Unlock", Icon: LockKeyhole, eyebrow: "05 / Progress that means something", description: "Pass the audit to complete the task. Your progress is saved, and the next eligible challenge opens up. Keep building on what you know.", note: "Small steps. Real skills.", detail: "Your learning path, completion, and next unlock are recorded by Gauntlex—not just in your browser." },
];

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const id = useId();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const step = STEPS[active];
  return <section id="how-it-works" className="relative mx-auto max-w-7xl px-5 py-16 lg:px-8 lg:py-24">
    <div className="mb-8 flex items-end justify-between gap-6">
      <div><p className="studio-eyebrow mb-3">The Gauntlex loop</p><h2 className="text-3xl font-black leading-[1.1] tracking-tight sm:text-5xl">Don’t just finish it.<br/><span className="text-violet-bright">Understand it.</span></h2></div>
      <p className="hidden -rotate-6 font-hand text-2xl font-bold leading-tight sm:block">Real projects.<br/>No shortcuts.<svg viewBox="0 0 120 24" className="mt-1 h-5 w-28" aria-hidden="true"><path d="M3 17 Q50 1 115 7 M18 22 L100 10" fill="none" stroke="#b8ff20" strokeWidth="3" strokeLinecap="round"/></svg></p>
    </div>
    <div className="overflow-hidden rounded-[28px] border border-slate-200 bg-white shadow-[0_20px_70px_-40px_#38226755]">
      <div role="tablist" aria-label="How learning works" className="grid grid-cols-5 gap-1 border-b border-slate-100 p-2 sm:gap-2 sm:p-3">
        {STEPS.map(({short,Icon}, index) => <button ref={element => { tabs.current[index] = element; }} id={`${id}-tab-${index}`} key={short} role="tab" aria-selected={active === index} aria-controls={`${id}-panel`} tabIndex={active === index ? 0 : -1} onClick={() => setActive(index)} onKeyDown={event => {
          let next = index;
          if (event.key === "ArrowRight") next = (index + 1) % STEPS.length;
          else if (event.key === "ArrowLeft") next = (index - 1 + STEPS.length) % STEPS.length;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = STEPS.length - 1;
          else return;
          event.preventDefault(); setActive(next); tabs.current[next]?.focus();
        }} className={`relative isolate flex min-h-16 flex-col items-center justify-center gap-2 rounded-xl px-1 py-3 text-[10px] font-bold sm:flex-row sm:text-xs ${active === index ? "text-white" : "text-slate-500 hover:bg-slate-50"}`}>
          {active === index && <motion.span layoutId={`${id}-active`} className="absolute inset-0 -z-10 rounded-xl bg-violet-bright" transition={{ type: "spring", stiffness: 400, damping: 35 }}/>}
          <Icon size={17}/><span>{short}</span>
        </button>)}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${active}`} tabIndex={0} className="grid lg:grid-cols-[1.05fr_1fr]">
        <div className="p-6 sm:p-10 lg:p-12">
          <AnimatePresence mode="wait" initial={false}><motion.div key={active} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: .18 }}>
            <p className="studio-eyebrow">{step.eyebrow}</p><h3 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">{step.title}</h3><p className="mt-4 max-w-lg text-sm leading-7 text-slate-500">{step.description}</p>
            <p className="mt-6 font-hand text-2xl font-bold text-violet-bright">{step.note}</p>
          </motion.div></AnimatePresence>
          <Link to="/curriculum" className="studio-action mt-8 inline-flex items-center gap-2 rounded-xl bg-lime px-5 py-3 text-xs font-extrabold text-ink">Explore your learning path<ArrowRight size={16}/></Link>
        </div>
        <div className="studio-grid relative flex flex-col justify-center overflow-hidden bg-[#111420] p-6 sm:p-10">
          <div className="mb-7 flex items-center justify-between"><span className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400"><Code2 size={15}/>Built. Learned. Proven.</span><span className="font-mono text-[10px] text-lime">0{active+1} / 05</span></div>
          <div className="relative flex items-center justify-between gap-2">
            <div className="absolute left-4 right-4 top-6 h-px bg-white/10"/>
            <motion.div className="absolute left-4 top-6 h-px bg-lime" animate={{width:`${active * 23}%`}} transition={{duration:.35}}/>
            {STEPS.map(({Icon,short},index) => <div key={short} className="relative flex flex-col items-center gap-3"><motion.div animate={{scale:index===active?1.1:1}} className={`grid h-12 w-12 place-items-center rounded-2xl border ${index === active ? "border-lime bg-lime text-ink shadow-[0_0_25px_-12px_#bdfb47]" : "border-white/10 bg-[#1b1e2d] text-slate-500"}`}><Icon size={20}/></motion.div><span className={`text-[9px] font-bold ${index===active?"text-lime":"text-slate-500"}`}>{short}</span></div>)}
          </div>
          <p className="mt-8 min-h-16 rounded-xl border border-white/10 bg-white/[.035] p-4 text-xs leading-6 text-slate-300">{step.detail}</p>
          <p className="mt-5 text-[10px] text-slate-500">An overview of the learning process, not your personal progress.</p>
        </div>
      </div>
    </div>
  </section>;
}
