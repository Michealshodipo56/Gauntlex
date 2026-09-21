import { motion } from "framer-motion";
import { Check, ChevronDown, Clock, CodeXml, Play, RefreshCw, Share2, SlidersHorizontal, Sun } from "lucide-react";
import { useState } from "react";
import { SiPython } from "react-icons/si";

const CHECKLIST = [
  "Multiple languages",
  "Save & share",
  "No setup required",
  "Dark & light mode",
];

const PLAYGROUND_CODE = [
  { n: 1, content: <span className="text-gray-500"># Gauntlex Playground</span> },
  { n: 2, content: <span className="text-gray-500"># Write, run and experiment with code</span> },
  { n: 3, content: null },
  {
    n: 4,
    content: (
      <>
        <span className="text-[#e06c75] font-semibold">name</span> <span className="text-gray-400">=</span>{" "}
        <span className="text-[#e5c07b]">"Gauntlex"</span>
      </>
    ),
  },
  { n: 5, content: null },
  {
    n: 6,
    content: (
      <>
        <span className="text-[#c678dd] font-semibold">for</span> <span className="text-gray-200 font-semibold">i</span>{" "}
        <span className="text-[#c678dd] font-semibold">in</span> <span className="text-[#61afef] font-semibold">range</span>
        <span className="text-gray-400">(3):</span>
      </>
    ),
  },
  {
    n: 7,
    content: (
      <>
        <span className="pl-4 text-[#61afef] font-semibold">print</span>
        <span className="text-gray-400">(</span>
        <span className="text-[#e5c07b]">f"Hello, </span>
        <span className="text-[#e06c75]">{"{name}"}</span>
        <span className="text-[#e5c07b]">! 🤖"</span>
        <span className="text-gray-400">)</span>
      </>
    ),
  },
  { n: 8, content: null },
];

function PlaygroundEditor() {
  const [tab, setTab] = useState<"code" | "output">("code");
  const [running, setRunning] = useState(false);

  return (
    <div className="relative w-full">
      {/* Background organic purple fluid shape on left edge */}
      <div className="pointer-events-none absolute -top-12 -left-12 z-0 opacity-90">
        <svg width="280" height="300" viewBox="0 0 280 300" fill="none">
          <path
            d="M100 20C170 20 240 60 230 160C220 260 140 290 50 270C-40 250 -20 150 10 80C40 20 70 20 100 20Z"
            fill="#6A30FF"
          />
        </svg>
      </div>

      {/* Floating white circular badge on left edge with refresh icon */}
      <div className="absolute top-16 -left-5 z-30 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#6A30FF] shadow-xl border border-gray-100">
        <RefreshCw size={20} strokeWidth={2.5} />
      </div>

      <div className="relative z-10 overflow-hidden rounded-2xl border border-white/10 bg-[#11121B] shadow-2xl">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab("code")}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                tab === "code" ? "text-white bg-white/10" : "text-gray-400 hover:text-white"
              }`}
            >
              Code
            </button>
            <span className="text-gray-600 text-xs">•</span>
            <button
              type="button"
              onClick={() => setTab("output")}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                tab === "output" ? "text-white bg-white/10" : "text-gray-400 hover:text-white"
              }`}
            >
              Output
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" className="text-gray-400 hover:text-white transition-colors" title="Toggle theme">
              <Sun size={15} />
            </button>
            <button
              type="button"
              className="flex items-center gap-1.5 text-xs font-semibold text-gray-300 hover:text-white transition-colors"
            >
              <Share2 size={13} /> Share
            </button>
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setRunning(true)}
              className="flex items-center gap-1.5 rounded-xl bg-[#6A30FF] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#6332F6] transition-colors"
            >
              <Play size={11} fill="currentColor" />
              Run
            </motion.button>
          </div>
        </div>

        {/* Language selector & tools bar */}
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.02] px-4 py-2">
          <div className="flex items-center gap-2 rounded-md bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-gray-200 cursor-pointer">
            <SiPython size={14} color="#3776AB" />
            <span>Python</span>
            <ChevronDown size={12} className="text-gray-400" />
          </div>
          <div className="flex items-center gap-2.5 text-gray-400">
            <button type="button" className="hover:text-gray-200" title="Format code">
              <CodeXml size={14} />
            </button>
            <button type="button" className="hover:text-gray-200" title="Settings">
              <SlidersHorizontal size={14} />
            </button>
          </div>
        </div>

        {/* Code Editor Body */}
        <div className="min-h-[220px] px-5 py-4 font-mono text-[13px] leading-relaxed">
          {tab === "code" ? (
            <div className="space-y-1">
              {PLAYGROUND_CODE.map((line, idx) => (
                <div key={idx} className="flex gap-4 min-h-[1.25rem]">
                  <span className="w-3 shrink-0 select-none text-gray-600 text-right">{line.n}</span>
                  <span>{line.content}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5 text-xs text-gray-200">
              {running ? (
                <>
                  <p>Hello, Gauntlex! 🤖</p>
                  <p>Hello, Gauntlex! 🤖</p>
                  <p>Hello, Gauntlex! 🤖</p>
                </>
              ) : (
                <p className="text-gray-500">Run code to see output here.</p>
              )}
            </div>
          )}
        </div>

        {/* Bottom Status bar */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#0C0B18] px-4 py-2.5 text-[11px] text-gray-400">
          <span className="flex items-center gap-1.5 font-medium text-gray-300">
            <span className="h-2 w-2 rounded-full bg-[#BDFB47]" />
            Ready
          </span>
          <div className="flex items-center gap-4 font-mono text-[11px]">
            <span>Python 3.12</span>
            <span className="flex items-center gap-1">
              <Clock size={11} /> 245ms
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Playground() {
  return (
    <section className="relative mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2">
        <PlaygroundEditor />

        <div className="relative">
          {/* Top right floating hand-drawn box with arrow */}
          <div className="absolute -top-16 right-4 hidden md:block select-none rotate-2">
            <div className="rounded-2xl border-2 border-[#6A30FF] bg-white px-3.5 py-2.5 shadow-sm">
              <div className="font-hand text-sm font-bold leading-tight text-[#6A30FF]">
                <div>Code →</div>
                <div>Experiment</div>
                <div>Learn</div>
                <div>Improve</div>
              </div>
            </div>
            {/* Purple curved arrow pointing down */}
            <div className="mt-1 translate-x-4">
              <svg width="24" height="34" viewBox="0 0 28 38" fill="none">
                <path
                  d="M18 2C24 12 26 22 14 32M14 32L6 26M14 32L22 30"
                  stroke="#6A30FF"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          <p className="mb-2 text-xs font-bold tracking-[0.18em] text-gray-500 uppercase">BUILT FOR DEVELOPERS</p>
          <h2 className="text-4xl font-extrabold tracking-tight text-gray-950 sm:text-5xl leading-[1.15]">
            A powerful
            <br />
            online{" "}
            <span className="rounded-xl bg-[#BDFB47] px-3 py-0.5 text-gray-950">playground.</span>
          </h2>
          <p className="mt-4 max-w-lg text-base text-gray-600 leading-relaxed">
            Write, run, and share code in your browser. Support for multiple languages, perfect for practice,
            experimentation, and learning.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3.5">
            {CHECKLIST.map((c) => (
              <div key={c} className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-gray-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-xl bg-[#6A30FF] text-white shadow-xs">
                  <Check size={12} strokeWidth={3} />
                </span>
                {c}
              </div>
            ))}
          </div>

          <motion.a
            href="/playground"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="mt-8 inline-flex items-center gap-2 rounded-xl bg-violet-bright px-6 py-3.5 text-sm font-bold text-white shadow-lg hover:bg-violet-strong transition-all"
          >
            Open Playground <span aria-hidden>→</span>
          </motion.a>
        </div>
      </div>
    </section>
  );
}
