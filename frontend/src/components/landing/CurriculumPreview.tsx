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
  if (status === "done-dark") return <Check size={15} className="text-gray-900" strokeWidth={2.5} />;
  if (status === "done-green") return <Check size={15} className="text-[#84cc16]" strokeWidth={2.5} />;
  if (status === "active")
    return (
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#6001ff] text-white shadow-xs">
        <Play size={10} fill="currentColor" className="ml-0.5" />
      </span>
    );
  return <Lock size={13} className="text-gray-400" />;
}

function CurriculumListCard() {
  return (
    <div className="relative z-10 w-full max-w-sm rounded-2xl border border-gray-200/90 bg-white p-4 shadow-xl">
      <div className="flex items-center justify-between pb-3">
        <h3 className="text-sm font-bold text-gray-950">Curriculum Preview</h3>
        <a href="#" className="flex items-center gap-1 text-xs font-semibold text-[#6001ff] hover:underline">
          View full curriculum <ChevronRight size={13} />
        </a>
      </div>
      <div className="space-y-1">
        {TASKS.map((task) => (
          <div
            key={task.n}
            className={`flex items-center gap-3.5 rounded-xl px-3 py-2 transition-colors ${
              task.status === "active" ? "bg-[#f4f2ff]" : "hover:bg-gray-50"
            }`}
          >
            <span className="w-4 font-mono text-xs text-gray-400">{task.n}</span>
            <span
              className={`flex-1 font-mono text-xs font-bold ${
                task.status === "locked" ? "text-gray-400" : "text-gray-900"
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
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const pct = value / total;

  return (
    <svg width={94} height={94} viewBox="0 0 100 100" className="shrink-0 -rotate-90">
      <circle cx={50} cy={50} r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={7} />
      <circle
        cx={50}
        cy={50}
        r={radius}
        fill="none"
        stroke="#c6ff00"
        strokeWidth={7}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - pct)}
      />
    </svg>
  );
}

function CurrentProgressCard() {
  return (
    <div className="w-56 rounded-2xl bg-[#0c1017] p-4 text-white shadow-2xl border border-white/10">
      <p className="mb-2 text-xs font-semibold text-gray-400">Current Progress</p>
      <div className="flex items-center justify-center my-2">
        <div className="relative flex items-center justify-center">
          <ProgressRing value={3} total={42} />
          <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-center">
            <span className="text-base font-extrabold text-white">3 / 42</span>
            <span className="mt-1 text-[10px] text-gray-400">completed</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5">
        <div>
          <p className="text-[10px] text-gray-400">Next unlock</p>
          <p className="text-xs font-semibold text-white">Pass audit on so_long</p>
        </div>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#6001ff] text-white shadow-xs cursor-pointer hover:bg-[#5200db] transition-colors">
          <ChevronRight size={14} strokeWidth={2.5} />
        </span>
      </div>
    </div>
  );
}

export function CurriculumPreview() {
  return (
    <section className="relative mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2 lg:gap-12">
        <div className="relative max-w-lg">
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-gray-500 uppercase">THE 01-EDU CURRICULUM</p>
          <h2 className="text-4xl font-extrabold tracking-tight text-gray-950 sm:text-5xl leading-[1.15]">
            The same curriculum.
            <br />
            More support.
          </h2>
          <p className="mt-4 text-base text-gray-600 leading-relaxed">
            Gauntlex uses the 01-edu curriculum — a proven project-based model that builds real developers — and
            makes it accessible anywhere, with AI guidance and auditing.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            {CHECKLIST.map((c) => (
              <div key={c} className="flex items-center gap-3 text-xs sm:text-sm font-bold text-gray-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#c6ff00] text-black shadow-xs">
                  <Check size={12} strokeWidth={3} />
                </span>
                {c}
              </div>
            ))}
          </div>

          <motion.a
            href="#"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#c6ff00] px-7 py-3.5 font-extrabold text-black shadow-[0_8px_20px_-6px_rgba(198,255,0,0.8)] hover:bg-[#bbf000] transition-all"
          >
            Explore the curriculum <span aria-hidden>→</span>
          </motion.a>

          {/* Hand drawn note Build Think Solve Grow */}
          <div className="absolute -bottom-14 right-4 hidden sm:flex flex-col items-center select-none rotate-3">
            <div className="font-hand text-lg font-bold leading-tight text-gray-950 text-center">
              <div>Build</div>
              <div>Think</div>
              <div>Solve</div>
              <div>Grow</div>
            </div>
            <div className="mt-1 -translate-x-2">
              <svg width="26" height="38" viewBox="0 0 28 40" fill="none">
                <path
                  d="M18 2C24 14 26 24 14 34M14 34L6 28M14 34L22 32"
                  stroke="#1e293b"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        <div className="relative flex justify-center lg:justify-end">
          {/* Background decorative organic vector shapes matching reference image */}
          <div className="pointer-events-none absolute -inset-10 z-0 select-none overflow-hidden">
            {/* Top right lime green blob */}
            <svg viewBox="0 0 400 400" fill="none" className="absolute -top-12 -right-12 w-[380px] h-[380px] opacity-80">
              <path
                d="M120 40C220 20 340 70 360 170C380 270 290 360 190 350C90 340 20 240 40 140C60 40 120 40 120 40Z"
                fill="#c6ff00"
              />
            </svg>
            {/* Bottom purple blob */}
            <svg viewBox="0 0 400 400" fill="none" className="absolute -bottom-16 right-0 w-[420px] h-[420px] opacity-85">
              <path
                d="M160 80C260 40 370 120 350 230C330 340 220 380 120 340C20 300 10 180 60 110C110 40 160 80 160 80Z"
                fill="#6001ff"
              />
            </svg>
          </div>

          <div className="relative z-10 w-full max-w-md">
            <CurriculumListCard />
            <div className="mt-4 flex justify-end lg:absolute lg:-right-8 lg:-bottom-6 z-20">
              <CurrentProgressCard />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
