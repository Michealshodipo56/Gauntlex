import { motion } from "framer-motion";
import { ArrowRight, Code2, FileText, HelpCircle, Lock, MessageCircle } from "lucide-react";

const STEPS = [
  {
    num: 1,
    icon: FileText,
    numBg: "bg-[#c6ff00]",
    numText: "text-black",
    iconBg: "bg-[#f4fee7]",
    iconColor: "text-[#65a30d]",
    title: "Get a task",
    desc: "Work on the next project in a fixed sequence.",
  },
  {
    num: 2,
    icon: MessageCircle,
    numBg: "bg-[#6001ff]",
    numText: "text-white",
    iconBg: "bg-[#f4effe]",
    iconColor: "text-[#6001ff]",
    title: "Get unstuck",
    desc: "Use the AI Guide to reason through problems (no answers).",
  },
  {
    num: 3,
    icon: Code2,
    numBg: "bg-[#c6ff00]",
    numText: "text-black",
    iconBg: "bg-[#f4fee7]",
    iconColor: "text-[#65a30d]",
    title: "Pass the tests",
    desc: "Your code is run in a secure environment with the real test suite.",
  },
  {
    num: 4,
    icon: HelpCircle,
    numBg: "bg-[#6001ff]",
    numText: "text-white",
    iconBg: "bg-[#f4effe]",
    iconColor: "text-[#6001ff]",
    title: "Prove you understand",
    desc: "Answer questions from the AI Auditor about your implementation.",
  },
  {
    num: 5,
    icon: Lock,
    numBg: "bg-[#c6ff00]",
    numText: "text-black",
    iconBg: "bg-[#f4fee7]",
    iconColor: "text-[#65a30d]",
    title: "Unlock the next task",
    desc: "Move forward only when you've demonstrated real understanding.",
  },
];

export function HowItWorks() {
  return (
    <section className="relative mx-auto max-w-7xl px-5 py-20 lg:px-8">
      {/* Header section */}
      <div className="relative mb-12 flex flex-col md:flex-row md:items-end md:justify-between">
        <div>
          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-gray-500 uppercase">HOW GAUNTLEX WORKS</p>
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
          <p className="mt-2 text-base text-gray-600">Focused, hands-on, and guided at every step.</p>
        </div>

        {/* Handwritten note on top right */}
        <div className="mt-6 md:mt-0 flex flex-col items-center select-none rotate-3">
          <div className="font-hand text-lg font-bold leading-tight text-gray-950 text-center">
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

      {/* 5 Process Steps Horizontal Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {STEPS.map((step, i) => {
          const Icon = step.icon;
          return (
            <div key={step.title} className="relative flex flex-col">
              <motion.div
                whileHover={{ y: -4 }}
                className="flex h-full flex-col justify-between rounded-2xl border border-gray-200/80 bg-white p-4 shadow-2xs hover:shadow-md transition-all"
              >
                <div>
                  <div className="mb-4 flex items-center gap-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${step.numBg} ${step.numText}`}>
                      {step.num}
                    </span>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${step.iconBg} ${step.iconColor}`}>
                      <Icon size={18} strokeWidth={2.5} />
                    </span>
                  </div>
                  <h3 className="mb-1 text-sm font-bold text-gray-950">{step.title}</h3>
                  <p className="text-xs leading-relaxed text-gray-500">{step.desc}</p>
                </div>
              </motion.div>

              {/* Connecting arrow for desktop */}
              {i < STEPS.length - 1 && (
                <div className="pointer-events-none absolute top-1/2 -right-3 z-10 hidden -translate-y-1/2 text-gray-300 lg:block">
                  <ArrowRight size={16} strokeWidth={2} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
