import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

interface StepItem {
  num: number;
  title: string;
  desc: string;
  isPurple?: boolean;
  renderIcon: () => React.ReactNode;
}

const STEPS: StepItem[] = [
  {
    num: 1,
    title: "Get a task",
    desc: "Work on the next project in a fixed sequence.",
    isPurple: false,
    renderIcon: () => (
      /* File / Task Document with folded corner and text lines */
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-black"
      >
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="9" y1="13" x2="15" y2="13" />
        <line x1="9" y1="17" x2="15" y2="17" />
      </svg>
    ),
  },
  {
    num: 2,
    title: "Get unstuck",
    desc: "Use the AI Guide to reason through problems (no answers).",
    isPurple: true,
    renderIcon: () => (
      /* Chat Bubble with tail */
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-white"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        <line x1="8" y1="10" x2="16" y2="10" />
      </svg>
    ),
  },
  {
    num: 3,
    title: "Pass the tests",
    desc: "Your code is run in a secure environment with the real test suite.",
    isPurple: false,
    renderIcon: () => (
      /* Code brackets with slash: </> */
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="text-black"
      >
        <polyline points="7 8 3 12 7 16" />
        <line x1="10.5" y1="19" x2="13.5" y2="5" />
        <polyline points="17 8 21 12 17 16" />
      </svg>
    ),
  },
  {
    num: 4,
    title: "Prove you understand",
    desc: "Answer questions from the AI Auditor about your implementation.",
    isPurple: true,
    renderIcon: () => (
      /* Standalone bold Question Mark */
      <span className="text-white font-black text-xl leading-none select-none font-sans">
        ?
      </span>
    ),
  },
  {
    num: 5,
    title: "Unlock the next task",
    desc: "Move forward only when you've demonstrated real understanding.",
    isPurple: false,
    renderIcon: () => (
      /* Solid Lock with keyhole */
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="currentColor"
        className="text-black"
      >
        <path
          fillRule="evenodd"
          d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3H6A2.25 2.25 0 003.75 12v8.25A2.25 2.25 0 006 22.5h12a2.25 2.25 0 002.25-2.25V12A2.25 2.25 0 0018 9.75h-.75v-3A5.25 5.25 0 0012 1.5zm3.75 8.25v-3a3.75 3.75 0 00-7.5 0v3h7.5zM12 14a1.5 1.5 0 00-1.5 1.5v2a1.5 1.5 0 003 0v-2A1.5 1.5 0 0012 14z"
          clipRule="evenodd"
        />
      </svg>
    ),
  },
];

export function HowItWorks() {
  return (
    <section className="relative mx-auto max-w-7xl px-5 py-20 lg:px-8">
      {/* Header section */}
      <div className="relative mb-12 flex flex-col md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-gray-500 uppercase">
            HOW GAUNTLEX WORKS
          </p>
          <h2 className="text-4xl font-extrabold tracking-tight text-gray-950 sm:text-5xl">
            A simple process.
            <br />
            Real learning.{" "}
            <span className="inline-block align-middle">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 22V10M12 10C12 6 8 3 4 5C3 9 6 12 12 10ZM12 10C12 6 16 3 20 5C21 9 18 12 12 10Z"
                  stroke="#65a30d"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="#c6ff00"
                />
              </svg>
            </span>
          </h2>
          <p className="mt-2 text-base text-gray-600">
            Focused, hands-on, and guided at every step.
          </p>
        </div>

        {/* Handwritten note on top right */}
        <div className="mt-6 md:mt-0 flex flex-col items-center select-none rotate-3">
          <div
            className="text-lg font-bold leading-tight text-gray-950 text-center"
            style={{ fontFamily: "'Comic Sans MS', 'Comic Neue', cursive, sans-serif" }}
          >
            <div>Real Projects.</div>
            <div>Real Skills.</div>
            <div>No Shortcuts.</div>
          </div>
          {/* Hand drawn arrow pointing down */}
          <div className="mt-1">
            <svg width="28" height="38" viewBox="0 0 30 46" fill="none">
              <path
                d="M10 2C16 16 26 26 18 38M18 38L10 32M18 38L24 35"
                stroke="#1e293b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* 5 Process Steps Horizontal Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {STEPS.map((step, i) => (
          <div key={step.title} className="relative flex flex-col">
            <motion.div
              whileHover={{ y: -4 }}
              className="flex h-full flex-col justify-start rounded-2xl border border-gray-100 bg-white p-5 shadow-[0_2px_14px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] transition-all"
            >
              {/* Top Centered Circular Badge with Glow */}
              <div className="mx-auto mb-5 flex items-center justify-center">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition-transform ${
                    step.isPurple
                      ? "bg-[#5c16ec] shadow-[0_4px_18px_rgba(92,22,236,0.45)]"
                      : "bg-[#c6ff00] shadow-[0_4px_16px_rgba(198,255,0,0.6)]"
                  }`}
                >
                  {step.renderIcon()}
                </span>
              </div>

              {/* Number Badge + Title Row */}
              <div className="flex items-center gap-2.5 mb-1.5">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    step.isPurple ? "bg-[#5c16ec] text-white" : "bg-[#c6ff00] text-black"
                  }`}
                >
                  {step.num}
                </span>
                <h3 className="text-[13px] font-bold text-gray-950 leading-snug">
                  {step.title}
                </h3>
              </div>

              {/* Description indented below Title */}
              <p className="text-xs leading-relaxed text-gray-500 pl-[34px]">
                {step.desc}
              </p>
            </motion.div>

            {/* Connecting Arrow (between cards on desktop) */}
            {i < STEPS.length - 1 && (
              <div className="pointer-events-none absolute top-[98px] -right-3 z-10 hidden -translate-y-1/2 text-gray-300 lg:block">
                <ArrowRight size={14} strokeWidth={2} />
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
