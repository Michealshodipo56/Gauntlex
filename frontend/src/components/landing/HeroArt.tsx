import { Check, Crown } from "lucide-react";
import { LANGUAGES } from "./languages";
import { SiPython } from "react-icons/si";

const CODE_LINES = [
  { n: 1, content: <span className="text-gray-400"># Build. Learn. Prove.</span> },
  { n: 2, content: null },
  {
    n: 3,
    content: (
      <>
        <span className="text-[#c678dd] font-semibold">def</span>{" "}
        <span className="text-[#61afef] font-semibold">greet</span>
        <span className="text-gray-300">(name):</span>
      </>
    ),
  },
  {
    n: 4,
    content: (
      <>
        <span className="pl-4 text-[#c678dd] font-semibold">return</span>{" "}
        <span className="text-[#e5c07b]">f"Hello, </span>
        <span className="text-[#e06c75]">{"{name}"}</span>
        <span className="text-[#e5c07b]">! 🤖"</span>
      </>
    ),
  },
  { n: 5, content: null },
  {
    n: 6,
    content: (
      <>
        <span className="text-[#61afef] font-semibold">greet</span>
        <span className="text-gray-300">(</span>
        <span className="text-[#e5c07b]">"Gauntlex"</span>
        <span className="text-gray-300">)</span>
      </>
    ),
  },
];

function CodeBody() {
  return (
    <div className="space-y-1.5 px-5 py-4 font-mono text-[13px] leading-snug">
      {CODE_LINES.map((line) => (
        <div key={line.n} className="flex gap-4 min-h-[1.25rem]">
          <span className="w-4 shrink-0 select-none text-gray-500 text-right">{line.n}</span>
          <span>{line.content}</span>
        </div>
      ))}
    </div>
  );
}

function LanguagePickerCard({ className = "" }: { className?: string }) {
  return (
    <div className={`w-40 rounded-2xl border border-gray-200/90 bg-white/95 p-1.5 shadow-2xl backdrop-blur-sm ${className}`}>
      {LANGUAGES.map((lang, i) => {
        const Icon = lang.icon;
        return (
          <div
            key={lang.name}
            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
              i === 0 ? "bg-[#edf2fe] text-gray-900" : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Icon size={14} color={lang.color} className="shrink-0" />
            {lang.name}
          </div>
        );
      })}
      <div className="flex items-center gap-2 rounded-xl px-2.5 py-1 text-xs font-semibold text-gray-400">
        <span className="text-sm font-bold leading-none">+</span> More...
      </div>
    </div>
  );
}

function RunBadge({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-2xl border border-gray-100 bg-white px-4 py-2.5 shadow-xl ${className}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6001ff] text-white shadow-sm">
        <Check size={18} strokeWidth={3} />
      </span>
      <div className="leading-tight">
        <p className="text-xs font-bold text-gray-950">Run</p>
        <p className="text-[10px] text-gray-400">Your ideas.<br />Real results.</p>
      </div>
    </div>
  );
}

function StickyNote({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative w-32 rounded-2xl bg-[#c6ff00] px-3 py-4 text-gray-950 shadow-xl select-none rotate-6 ${className}`}
    >
      <div className="font-hand text-lg font-bold leading-snug tracking-wide text-center">
        <div>Code</div>
        <div>Learn</div>
        <div>Improve</div>
        <div>Repeat</div>
      </div>
    </div>
  );
}

function OutputPanel() {
  return (
    <div className="border-t border-white/10 bg-[#070a0f]">
      <div className="flex gap-4 border-b border-white/10 px-5 pt-2.5 text-[11px] font-semibold">
        <span className="pb-1.5 border-b-2 border-[#c6ff00] text-white cursor-default">Output</span>
        <span className="pb-1.5 text-gray-400 cursor-default">Test Results</span>
        <span className="pb-1.5 text-gray-400 cursor-default">AI Guide</span>
      </div>
      <div className="space-y-1.5 px-5 py-3 font-mono text-[12px]">
        <p className="text-white font-medium">Hello, Gauntlex! 🤖</p>
        <p className="flex items-center gap-2 text-gray-400 text-[10px]">
          <span className="h-2 w-2 rounded-full bg-[#c6ff00]" />
          Program executed successfully.
        </p>
      </div>
    </div>
  );
}

export function HeroArt() {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      {/* Organic fluid background shapes matching reference image */}
      <div className="pointer-events-none absolute -inset-12 z-0 select-none overflow-hidden">
        {/* Purple organic blob top-right */}
        <svg
          viewBox="0 0 500 500"
          fill="none"
          className="absolute -top-10 -right-10 w-[480px] h-[480px] opacity-95"
        >
          <path
            d="M380 100C460 160 480 290 420 380C360 470 230 490 150 430C70 370 30 250 80 160C130 70 300 40 380 100Z"
            fill="#6001ff"
          />
        </svg>
        {/* Lime organic blob bottom-left */}
        <svg
          viewBox="0 0 400 400"
          fill="none"
          className="absolute -bottom-12 left-2 w-[380px] h-[380px] opacity-90"
        >
          <path
            d="M90 170C60 100 130 30 220 40C310 50 380 130 350 220C320 310 230 350 150 320C70 290 120 240 90 170Z"
            fill="#c6ff00"
          />
        </svg>
      </div>

      {/* ===== Desktop composition ===== */}
      <div className="relative z-10 hidden min-h-[520px] lg:block">
        {/* Same Struggle Greater You note on top */}
        <div className="absolute -top-6 left-48 z-20 -rotate-3">
          <div className="flex flex-col items-center select-none">
            <Crown size={22} strokeWidth={2.2} className="mb-0.5 text-gray-950" />
            <div className="font-hand text-xl font-bold leading-none text-gray-950 text-center space-y-0.5">
              <div>Same</div>
              <div>Struggle</div>
              <div>Greater</div>
              <div>You.</div>
            </div>
          </div>
        </div>

        {/* Floating Run badge */}
        <div className="absolute top-0 right-2 z-30">
          <RunBadge />
        </div>

        {/* Main Code Window */}
        <div className="absolute top-20 left-20 z-20 w-[420px] overflow-hidden rounded-2xl border border-white/10 bg-[#0c1017] shadow-2xl">
          {/* Editor Header Bar */}
          <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <div className="flex gap-1.5">
                <span className="h-3 w-3 rounded-full bg-[#ff5f56]" />
                <span className="h-3 w-3 rounded-full bg-[#ffbd2e]" />
                <span className="h-3 w-3 rounded-full bg-[#27c93f]" />
              </div>
              <div className="ml-3 flex items-center gap-1.5 rounded-md bg-white/[0.08] px-2.5 py-1 text-xs font-semibold text-gray-200">
                <SiPython size={13} color="#3776AB" />
                <span>main.py</span>
                <span className="ml-1 text-gray-400 text-[10px]">×</span>
              </div>
            </div>
          </div>

          <CodeBody />
          <OutputPanel />
        </div>

        {/* Language picker floating card on the left */}
        <div className="absolute top-32 left-0 z-30">
          <LanguagePickerCard />
        </div>

        {/* Sticky note on the right */}
        <div className="absolute top-52 right-0 z-30">
          <StickyNote />
        </div>
      </div>

      {/* ===== Mobile / tablet composition ===== */}
      <div className="relative z-10 flex flex-col items-center gap-4 lg:hidden">
        <div className="self-center">
          <div className="flex flex-col items-center">
            <Crown size={20} className="text-gray-950" />
            <div className="font-hand text-lg font-bold text-gray-950 text-center">
              Same Struggle Greater You.
            </div>
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0c1017] shadow-xl">
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <SiPython size={13} color="#3776AB" />
            <span className="text-xs text-gray-200 font-mono">main.py</span>
          </div>
          <CodeBody />
          <OutputPanel />
        </div>

        <div className="flex w-full gap-3">
          <LanguagePickerCard className="flex-1" />
          <RunBadge className="flex-1" />
        </div>

        <StickyNote className="self-end" />
      </div>
    </div>
  );
}
