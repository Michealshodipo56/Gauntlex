import { motion } from "framer-motion";
import { Check, ChevronRight, Lock, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { curriculum } from "../../lib/curriculum";
import { LearningJourney } from "../platform/LearningJourney";
import progressBack from "../../assets/progress-back.webp";

const CHECKLIST = [
  "Sequential, structured progression",
  "Real project tasks, no video lectures",
  "AI support without giving away answers",
  "Automated testing and AI auditing",
];

type RowStatus = "done-dark" | "done-green" | "active" | "locked";

const TASKS: { n: string; name: string; status: RowStatus }[] = curriculum.filter(task => task.track === "Go Piscine").slice(0,7).map((task,index) => ({ n: String(index+1).padStart(2,"0"), name: task.title, status: index===0 ? "active" : "locked" }));

function StatusIcon({ status }: { status: RowStatus }) {
  if (status === "done-dark") return <Check size={15} className="text-ink" strokeWidth={2.5} />;
  if (status === "done-green") return <Check size={15} className="text-[#84cc16]" strokeWidth={2.5} />;
  if (status === "active")
    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-bright text-white shadow-xs">
        <Play size={10} fill="currentColor" className="ml-0.5" />
      </span>
    );
  return <Lock size={13} className="text-muted-light" />;
}

function CurriculumListCard() {
  return (
    <div className="relative z-10 w-full rounded-2xl border border-border bg-surface p-5 shadow-[0_18px_40px_-18px_rgba(17,18,27,0.28)]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-ink">Go Piscine Preview</h3>
        <Link to="/curriculum" className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-violet-bright hover:underline">
          View full curriculum <ChevronRight size={13} />
        </Link>
      </div>
      <p className="mb-3 text-[10px] leading-4 text-slate-500">A preview of the path—not your personal progress.</p><div className="space-y-0.5">
        {TASKS.map((task) => (
          <div
            key={task.n}
            className={`flex items-center gap-3.5 rounded-xl px-3 py-2.5 transition-colors ${
              task.status === "active" ? "bg-violet-soft" : "hover:bg-bg"
            }`}
          >
            <span className="w-5 font-mono text-xs text-muted-light">{task.n}</span>
            <span
              className={`flex-1 font-mono text-xs font-bold ${
                task.status === "locked" ? "text-muted-light" : "text-ink"
              }`}
            >
              {task.name}
            </span>
            <StatusIcon status={task.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

function CurrentProgressCard() {
  return <div className="relative z-10 w-full max-w-[270px] rounded-2xl bg-editor text-white shadow-2xl"><LearningJourney language="Go"/></div>;
}

export function CurriculumPreview() {
  return (
    <section id="curriculum" className="relative mx-auto max-w-7xl overflow-hidden scroll-mt-20 px-5 py-20 lg:px-8">
      <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.05fr_0.95fr_0.75fr] lg:gap-8">
        {/* Left copy */}
        <div className="relative max-w-lg">
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-muted uppercase">
            THE 01-EDU CURRICULUM
          </p>
          <h2 className="text-4xl font-extrabold tracking-tight text-ink sm:text-5xl leading-[1.12]">
            The same curriculum.
            <br />
            More support.
          </h2>
          <p className="mt-4 text-base text-muted leading-relaxed">
            Gauntlex uses the 01-edu curriculum — a proven project-based model that builds real developers — and
            makes it accessible anywhere, with AI guidance and auditing.
          </p>

          <div className="mt-6 flex flex-col gap-3.5">
            {CHECKLIST.map((c) => (
              <div key={c} className="flex items-center gap-3 text-sm font-bold text-ink">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-lime text-ink">
                  <Check size={12} strokeWidth={3} />
                </span>
                {c}
              </div>
            ))}
          </div>

          <div className="relative mt-8 inline-flex items-end gap-5">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link
                to="/curriculum"
                className="inline-flex items-center gap-2 rounded-xl bg-lime px-7 py-3.5 font-extrabold text-ink shadow-[0_8px_20px_-6px_rgba(189,251,71,0.75)] hover:bg-lime-bright transition-all"
              >
                Explore the curriculum <span aria-hidden>→</span>
              </Link>
            </motion.div>

            {/* Hand-drawn Build Think Solve Grow */}
            <div className="absolute -right-16 bottom-0 hidden select-none sm:flex flex-col items-start rotate-2 lg:-right-24">
              <div
                className="text-[17px] font-bold leading-[1.15] text-ink"
                style={{ fontFamily: "'Comic Sans MS', 'Comic Neue', cursive, sans-serif" }}
              >
                <div>Build</div>
                <div>Think</div>
                <div>Solve</div>
                <div>Grow</div>
              </div>
              <svg width="34" height="42" viewBox="0 0 34 42" fill="none" className="mt-1 ml-1">
                <path
                  d="M8 2C18 10 28 18 22 34M22 34L14 28M22 34L28 26"
                  stroke="#11121B"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Middle curriculum list */}
        <div className="relative z-10 w-full max-w-sm mx-auto lg:mx-0 lg:max-w-none">
          <CurriculumListCard />
        </div>

        {/* Right progress card + graphic backdrop */}
        <div className="relative flex justify-center lg:justify-end">
          <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center select-none">
            <img
              src={progressBack}
              alt=""
              aria-hidden
              className="absolute left-1/2 top-1/2 w-[120%] max-w-none -translate-x-1/2 -translate-y-1/2 select-none lg:w-[135%]"
            />
          </div>
          <CurrentProgressCard />
        </div>
      </div>
    </section>
  );
}
