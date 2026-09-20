import { motion } from "framer-motion";
import { Check, ChevronRight, Lock, Play } from "lucide-react";

const CHECKLIST = [
  "Sequential, structured progression",
  "Real project tasks, no video lectures",
  "AI support without giving away answers",
  "Automated testing and AI auditing",
];

type RowStatus = "done-dark" | "done-green" | "active" | "locked";

const TASKS: { n: string; name: string; status: RowStatus }[] = [
  { n: "01", name: "ft_printf", status: "done-dark" },
  { n: "02", name: "get_next_line", status: "done-green" },
  { n: "03", name: "born2beroot", status: "done-green" },
  { n: "04", name: "so_long", status: "active" },
  { n: "05", name: "push_swap", status: "locked" },
  { n: "06", name: "minishell", status: "locked" },
  { n: "07", name: "philosophers", status: "locked" },
];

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
        <h3 className="text-sm font-bold text-ink">Curriculum Preview</h3>
        <a href="#" className="flex shrink-0 items-center gap-0.5 text-xs font-semibold text-violet-bright hover:underline">
          View full curriculum <ChevronRight size={13} />
        </a>
      </div>
      <div className="space-y-0.5">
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

function ProgressRing({ value, total }: { value: number; total: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const pct = value / total;

  return (
    <svg width={140} height={140} viewBox="0 0 140 140" className="shrink-0 -rotate-90">
      <circle cx={70} cy={70} r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={10} />
      <circle
        cx={70}
        cy={70}
        r={radius}
        fill="none"
        stroke="#BDFB47"
        strokeWidth={10}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - pct)}
      />
    </svg>
  );
}

function CurrentProgressCard() {
  return (
    <div className="relative z-10 w-full max-w-[240px] rounded-2xl bg-editor p-5 text-white shadow-2xl border border-editor-border">
      <p className="mb-4 text-sm font-semibold text-muted-light">Current Progress</p>
      <div className="flex items-center justify-center py-2">
        <div className="relative flex items-center justify-center">
          <ProgressRing value={3} total={42} />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
            <span className="text-xl font-extrabold text-white">3 / 42</span>
            <span className="mt-1.5 text-xs text-muted-light">completed</span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-editor-panel px-3.5 py-3">
        <div className="min-w-0">
          <p className="text-[11px] text-muted-light">Next unlock</p>
          <p className="truncate text-sm font-semibold text-white">Pass audit on so_long</p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-bright text-white shadow-xs cursor-pointer hover:bg-violet-strong transition-colors">
          <ChevronRight size={15} strokeWidth={2.5} />
        </span>
      </div>
    </div>
  );
}

export function CurriculumPreview() {
  return (
    <section className="relative mx-auto max-w-7xl overflow-hidden px-5 py-20 lg:px-8">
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
            <motion.a
              href="#"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 rounded-xl bg-lime px-7 py-3.5 font-extrabold text-ink shadow-[0_8px_20px_-6px_rgba(189,251,71,0.75)] hover:bg-lime-bright transition-all"
            >
              Explore the curriculum <span aria-hidden>→</span>
            </motion.a>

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

        {/* Right progress card + blobs */}
        <div className="relative flex justify-center lg:justify-end">
          <div className="pointer-events-none absolute -inset-8 z-0 select-none">
            <svg viewBox="0 0 400 400" fill="none" className="absolute -top-8 -right-6 h-[300px] w-[300px]">
              <path
                d="M120 40C220 20 340 70 360 170C380 270 290 360 190 350C90 340 20 240 40 140C60 40 120 40 120 40Z"
                fill="#BDFB47"
              />
            </svg>
            <svg viewBox="0 0 400 400" fill="none" className="absolute -bottom-10 -left-4 h-[320px] w-[320px]">
              <path
                d="M160 80C260 40 370 120 350 230C330 340 220 380 120 340C20 300 10 180 60 110C110 40 160 80 160 80Z"
                fill="#6A30FF"
              />
            </svg>
          </div>
          <CurrentProgressCard />
        </div>
      </div>
    </section>
  );
}
