import { useState, type ReactNode } from "react";
import { Check } from "lucide-react";
import { SiCplusplus, SiGo, SiPython, SiRust } from "react-icons/si";
import type { IconType } from "react-icons";
import heroBackSplash from "../../assets/hero-back-splash.png";

type LangId = "go" | "javascript" | "rust" | "cpp" | "python";

type LangMeta = {
  id: LangId;
  name: string;
  file: string;
  icon: IconType | "js";
  color: string;
};

const LANGUAGES: LangMeta[] = [
  { id: "go", name: "Go", file: "main.go", icon: SiGo, color: "#00ADD8" },
  { id: "javascript", name: "JavaScript", file: "main.js", icon: "js", color: "#F7DF1E" },
  { id: "rust", name: "Rust", file: "main.rs", icon: SiRust, color: "#000000" },
  { id: "cpp", name: "C / C++", file: "main.cpp", icon: SiCplusplus, color: "#00599C" },
  { id: "python", name: "Python", file: "main.py", icon: SiPython, color: "#3776AB" },
];

type CodeLine = { n: number; content: ReactNode | null };

const CODE_BY_LANG: Record<LangId, CodeLine[]> = {
  go: [
    { n: 1, content: <span className="text-[#6b7280]">// Build. Learn. Prove.</span> },
    { n: 2, content: null },
    {
      n: 3,
      content: (
        <>
          <span className="text-[#c678dd]">func</span>{" "}
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(name </span>
          <span className="text-[#e5c07b]">string</span>
          <span className="text-gray-300">) </span>
          <span className="text-[#e5c07b]">string</span>{" "}
          <span className="text-gray-300">{"{"}</span>
        </>
      ),
    },
    {
      n: 4,
      content: (
        <>
          <span className="pl-4 text-[#c678dd]">return</span>{" "}
          <span className="text-[#e5c07b]">"Hello, "</span>{" "}
          <span className="text-gray-300">+ name + </span>
          <span className="text-[#e5c07b]">"! 👋"</span>
        </>
      ),
    },
    { n: 5, content: <span className="text-gray-300">{"}"}</span> },
    { n: 6, content: null },
    {
      n: 7,
      content: (
        <>
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(</span>
          <span className="text-[#e5c07b]">"Gauntlex"</span>
          <span className="text-gray-300">)</span>
        </>
      ),
    },
  ],
  javascript: [
    { n: 1, content: <span className="text-[#6b7280]">// Build. Learn. Prove.</span> },
    { n: 2, content: null },
    {
      n: 3,
      content: (
        <>
          <span className="text-[#c678dd]">function</span>{" "}
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(name) {"{"}</span>
        </>
      ),
    },
    {
      n: 4,
      content: (
        <>
          <span className="pl-4 text-[#c678dd]">return</span>{" "}
          <span className="text-[#e5c07b]">{"`Hello, ${name}! 👋`"}</span>
        </>
      ),
    },
    { n: 5, content: <span className="text-gray-300">{"}"}</span> },
    { n: 6, content: null },
    {
      n: 7,
      content: (
        <>
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(</span>
          <span className="text-[#e5c07b]">"Gauntlex"</span>
          <span className="text-gray-300">)</span>
        </>
      ),
    },
  ],
  rust: [
    { n: 1, content: <span className="text-[#6b7280]">// Build. Learn. Prove.</span> },
    { n: 2, content: null },
    {
      n: 3,
      content: (
        <>
          <span className="text-[#c678dd]">fn</span>{" "}
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(name: &amp;</span>
          <span className="text-[#e5c07b]">str</span>
          <span className="text-gray-300">) -&gt; </span>
          <span className="text-[#e5c07b]">String</span>{" "}
          <span className="text-gray-300">{"{"}</span>
        </>
      ),
    },
    {
      n: 4,
      content: (
        <>
          <span className="pl-4 text-[#c678dd]">format!</span>
          <span className="text-gray-300">(</span>
          <span className="text-[#e5c07b]">"Hello, {"{}"}! 👋"</span>
          <span className="text-gray-300">, name)</span>
        </>
      ),
    },
    { n: 5, content: <span className="text-gray-300">{"}"}</span> },
    { n: 6, content: null },
    {
      n: 7,
      content: (
        <>
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(</span>
          <span className="text-[#e5c07b]">"Gauntlex"</span>
          <span className="text-gray-300">);</span>
        </>
      ),
    },
  ],
  cpp: [
    { n: 1, content: <span className="text-[#6b7280]">// Build. Learn. Prove.</span> },
    { n: 2, content: null },
    {
      n: 3,
      content: (
        <>
          <span className="text-[#e5c07b]">std::string</span>{" "}
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(</span>
          <span className="text-[#c678dd]">const</span>{" "}
          <span className="text-[#e5c07b]">std::string</span>
          <span className="text-gray-300">&amp; name) {"{"}</span>
        </>
      ),
    },
    {
      n: 4,
      content: (
        <>
          <span className="pl-4 text-[#c678dd]">return</span>{" "}
          <span className="text-[#e5c07b]">"Hello, "</span>{" "}
          <span className="text-gray-300">+ name + </span>
          <span className="text-[#e5c07b]">"! 👋"</span>
          <span className="text-gray-300">;</span>
        </>
      ),
    },
    { n: 5, content: <span className="text-gray-300">{"}"}</span> },
    { n: 6, content: null },
    {
      n: 7,
      content: (
        <>
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(</span>
          <span className="text-[#e5c07b]">"Gauntlex"</span>
          <span className="text-gray-300">);</span>
        </>
      ),
    },
  ],
  python: [
    { n: 1, content: <span className="text-[#6b7280]"># Build. Learn. Prove.</span> },
    { n: 2, content: null },
    {
      n: 3,
      content: (
        <>
          <span className="text-[#c678dd]">def</span>{" "}
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(name):</span>
        </>
      ),
    },
    {
      n: 4,
      content: (
        <>
          <span className="pl-4 text-[#c678dd]">return</span>{" "}
          <span className="text-[#e5c07b]">{"f\"Hello, "}</span>
          <span className="text-[#e06c75]">{"{name}"}</span>
          <span className="text-[#e5c07b]">{"! 👋\""}</span>
        </>
      ),
    },
    { n: 5, content: null },
    {
      n: 6,
      content: (
        <>
          <span className="text-[#61afef]">greet</span>
          <span className="text-gray-300">(</span>
          <span className="text-[#e5c07b]">"Gauntlex"</span>
          <span className="text-gray-300">)</span>
        </>
      ),
    },
  ],
};

function LangIcon({ lang, size = 18 }: { lang: LangMeta; size?: number }) {
  if (lang.icon === "js") {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-[3px] bg-[#F7DF1E] font-black text-black"
        style={{ width: size, height: size, fontSize: Math.max(8, size * 0.45) }}
      >
        JS
      </span>
    );
  }
  const Icon = lang.icon;
  return <Icon size={size} color={lang.color} className="shrink-0" />;
}
/* ─── 1. Main Code Editor (Widened) ───────────────────────────────────────── */
function MainCodeEditor({
  lang,
  className = "",
}: {
  lang: LangMeta;
  className?: string;
}) {
  const lines = CODE_BY_LANG[lang.id];

  return (
    <div
      className={`w-[390px] overflow-hidden rounded-[22px] border border-white/10 bg-[#161824] shadow-2xl ${className}`}
    >
      {/* Title bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-[#1b1d2b] px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
        </div>
        <span className="text-[11px] font-medium tracking-wide text-gray-400/80">
          Workspace preview
        </span>
        <div className="w-8" />
      </div>

      {/* Toolbar & tab */}
      <div className="flex items-center gap-2 border-b border-white/5 bg-[#181a28] px-3 py-1.5">
        <span className="flex items-center justify-center text-gray-400 p-0.5">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M9 3v18" />
            <path d="m14 9 3 3-3 3" />
          </svg>
        </span>
        <div className="flex items-center gap-1.5 rounded-md bg-[#252738] px-2.5 py-1 text-xs text-gray-200">
          <span>{lang.file}</span>
          <span className="text-[10px] text-gray-400 hover:text-white cursor-pointer">×</span>
        </div>
      </div>

      {/* Code body — padded to give editor full presence */}
      <div className="px-4 py-3.5 font-mono text-[13px] leading-[1.75] pb-24">
        {lines.map((line) => (
          <div key={line.n} className="flex gap-4 min-h-[1.4rem]">
            <span className="w-3 shrink-0 select-none text-[#525866] text-right text-xs">
              {line.n}
            </span>
            <span>{line.content}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── 2. Floating Output Terminal Card (Widened) ──────────────────────────── */
function FloatingOutputCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`w-[360px] rounded-[22px] border border-white/10 bg-[#161824] p-3 shadow-[0_22px_50px_rgba(0,0,0,0.6)] backdrop-blur-md ${className}`}
    >
      {/* Header Tabs */}
      <div className="flex items-center gap-4 px-1 mb-2 text-xs font-semibold">
        <span className="rounded-lg bg-[#282a3a] px-3.5 py-1 text-white shadow-xs">
          Output
        </span>
        <span className="text-gray-400 font-medium">
          Test Results
        </span>
        <span className="text-gray-400 font-medium">
          AI Guide
        </span>
      </div>

      {/* Terminal Display */}
      <div className="rounded-xl bg-[#0c0d15] border border-white/5 p-3.5 font-mono">
        <p className="text-[13px] font-medium text-[#4ade80] mb-3">
          Hello, Gauntlex! 👋
        </p>
        <p className="flex items-center gap-2 text-[11px] text-gray-400">
          <span className="h-2 w-2 rounded-full bg-[#22c55e] shadow-[0_0_8px_#22c55e]" />
          Illustrative output, not a live run.
        </p>
      </div>
    </div>
  );
}

/* ─── 3. Green Card (Sticky Note — by the right side of terminal) ─────────── */
function StickyNote({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative w-[118px] rounded-2xl bg-[#c6ff00] p-3.5 text-gray-950 shadow-[0_18px_36px_rgba(0,0,0,0.2)] select-none -rotate-[4deg] ${className}`}
    >
      {/* Dog-ear corner flap */}
      <div className="absolute top-0 right-0 h-4 w-4 overflow-hidden rounded-tr-2xl">
        <div className="absolute -top-2 -right-2 h-5 w-5 bg-white/40 shadow-xs rotate-45 border-b border-l border-black/10" />
      </div>

      <div
        className="text-[17px] font-bold leading-[1.3] text-gray-950 pl-0.5"
        style={{ fontFamily: "'Comic Sans MS', 'Comic Neue', cursive, sans-serif" }}
      >
        <div>Code</div>
        <div>Learn</div>
        <div>Improve</div>
        <div className="relative inline-block">
          Repeat
          {/* Hand-drawn repeat arrow */}
          <svg
            viewBox="0 0 24 20"
            fill="none"
            className="absolute -right-5 top-0.5 w-5 h-5 overflow-visible"
          >
            <path
              d="M 2 2 C 12 2, 18 6, 14 15 C 10 18, 4 17, 2 14"
              stroke="#111827"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 5 12 L 2 14 L 4 17"
              stroke="#111827"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

/* ─── 4. Floating Language Picker Card ─────────────────────────────────────── */
function LanguagePickerCard({
  selected,
  onSelect,
  className = "",
}: {
  selected: LangId;
  onSelect: (id: LangId) => void;
  className?: string;
}) {
  return (
    <div
      className={`w-[148px] rounded-2xl border border-gray-200/90 bg-white/95 p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.14)] backdrop-blur-md ${className}`}
    >
      {LANGUAGES.map((lang) => {
        const isActive = lang.id === selected;
        return (
          <button
            key={lang.id}
            type="button"
            onClick={() => onSelect(lang.id)}
            className={`mb-0.5 flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition-colors last:mb-0 ${
              isActive
                ? "bg-[#edf2fe] font-bold text-gray-900"
                : "font-semibold text-gray-700 hover:bg-gray-50"
            }`}
          >
            <LangIcon lang={lang} size={20} />
            <span className="flex-1">{lang.name}</span>
            {isActive && <span className="text-gray-400 text-[9px]">▾</span>}
          </button>
        );
      })}

      <div className="flex items-center gap-2.5 rounded-xl px-2 py-1 text-xs font-semibold text-gray-400">
        <span className="flex h-5 w-5 items-center justify-center text-sm font-bold leading-none">+</span>
        <span>More...</span>
      </div>
    </div>
  );
}

/* ─── 5. Run Badge ─────────────────────────────────────────────────────────── */
function RunBadge({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl border border-gray-100 bg-white/95 px-4 py-2.5 shadow-[0_16px_36px_rgba(0,0,0,0.12)] backdrop-blur-sm ${className}`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#5c16ec] text-white shadow-md shadow-[#5c16ec]/30">
        <Check size={19} strokeWidth={3} />
      </span>
      <div className="leading-tight">
        <p className="text-[13px] font-black text-gray-950">Run</p>
        <p className="text-[10.5px] font-medium text-gray-400 leading-snug">
          Your ideas.
          <br />
          Real results.
        </p>
      </div>
    </div>
  );
}

/* ─── 6. Doodle Crown & "Same Struggle Greater You." ────────────────────────── */
function SameStruggleDoodle({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col items-center select-none -rotate-[4deg] ${className}`}>
      <svg width="28" height="20" viewBox="0 0 32 24" fill="none" className="mb-0.5">
        <path
          d="M 3 19 L 5 6 L 12 13 L 16 3 L 20 13 L 27 6 L 29 19 Z"
          stroke="#111827"
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx="5" cy="5" r="1.5" fill="#111827" />
        <circle cx="16" cy="3" r="1.5" fill="#111827" />
        <circle cx="27" cy="5" r="1.5" fill="#111827" />
      </svg>
      <div
        className="text-[16px] font-bold leading-[1.18] text-gray-950 text-left"
        style={{ fontFamily: "'Comic Sans MS', 'Comic Neue', cursive, sans-serif" }}
      >
        <div>Same</div>
        <div>Struggle</div>
        <div>Greater</div>
        <div>You.</div>
      </div>
    </div>
  );
}

/* ─── Main HeroArt Component ──────────────────────────────────────────────── */
export function HeroArt() {
  const [selectedLang, setSelectedLang] = useState<LangId>("go");
  const lang = LANGUAGES.find((l) => l.id === selectedLang) ?? LANGUAGES[0];

  return (
    <div className="relative mx-auto w-full max-w-[580px]">
      {/* ── Single background splash ── */}
      <div className="pointer-events-none absolute inset-0 z-0 select-none overflow-visible">
        <img
          src={heroBackSplash}
          alt=""
          aria-hidden
          className="absolute left-1/2 top-1/2 w-[120%] max-w-none -translate-x-1/2 -translate-y-[48%] select-none lg:w-[130%]"
        />
      </div>

      {/* ── Desktop Composition (580x460px) ── */}
      <div className="relative z-10 hidden h-[460px] w-full lg:block">
        {/* Same Struggle Doodle (top-left) */}
        <SameStruggleDoodle className="absolute top-2 left-6 z-20" />

        {/* Main Code Editor Window (widened, centered) */}
        <div className="absolute top-10 left-[95px] z-10">
          <MainCodeEditor lang={lang} />
          {/* Green sticky note — overlaps right edge of terminal (mid-height) */}
          <div className="absolute top-14 -right-20 z-20">
            <StickyNote />
          </div>
        </div>

        {/* Run Badge (top-right, overlapping top-right of editor) */}
        <RunBadge className="absolute top-2 right-6 z-30" />

        {/* Language Picker Card (left, overlapping left edge of editor) */}
        <LanguagePickerCard
          selected={selectedLang}
          onSelect={setSelectedLang}
          className="absolute top-36 -left-3 z-30"
        />

        {/* Floating Output Terminal Card (widened, bottom-right, overlapping bottom of editor) */}
        <FloatingOutputCard className="absolute bottom-1 right-8 z-30" />
      </div>

      {/* ── Mobile / Responsive Composition ── */}
      <div className="relative z-10 flex flex-col items-center gap-4 lg:hidden">
        {/* Same Struggle Doodle */}
        <SameStruggleDoodle className="self-start pl-2" />

        {/* Main Code Window */}
        <div className="w-full">
          <MainCodeEditor lang={lang} className="w-full" />
        </div>

        {/* Floating Output Card */}
        <div className="w-full -mt-16 z-20">
          <FloatingOutputCard className="w-full" />
        </div>

        {/* Cards Row */}
        <div className="flex w-full gap-3 justify-between">
          <LanguagePickerCard
            selected={selectedLang}
            onSelect={setSelectedLang}
            className="flex-1"
          />
          <StickyNote className="self-center" />
        </div>

        <RunBadge className="w-full justify-center" />
      </div>
    </div>
  );
}
