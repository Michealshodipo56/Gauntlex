import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Bot,
  Brain,
  Check,
  Cloud,
  Gamepad2,
  Globe,
  GraduationCap,
  Layers,
  Mail,
  Monitor,
  Network,
  Server,
  ShieldCheck,
  Smartphone,
  Target,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useUser } from "../../lib/auth";
import heroStudentImg from "../../assets/hero-student.png";
import pythonToolsImg from "../../assets/python-tools.png";

/* ─── Fade-up reveal helper with spring physics ────────────────────────────── */
function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.65, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/* ─── 1. Header ─────────────────────────────────────────────────────────────── */
function Header() {
  const { isSignedIn } = useUser();
  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 text-gray-950 font-black tracking-tight text-lg group">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-950 text-white group-hover:bg-[#5c16ec] transition-colors">
            <GraduationCap size={18} />
          </div>
          <span>GAUNTLEX</span>
        </Link>

        {/* Navigation */}
        <nav className="hidden md:flex items-center gap-8 text-[13px] font-semibold text-gray-600">
          <a href="#how-it-works" className="hover:text-gray-950 transition-colors">How it works</a>
          <a href="#journey" className="hover:text-gray-950 transition-colors">Curriculum</a>
          <a href="#languages" className="hover:text-gray-950 transition-colors">Languages</a>
          <a href="#paths" className="hover:text-gray-950 transition-colors">Paths</a>
        </nav>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <Link
            to={isSignedIn ? "/dashboard" : "/sign-in"}
            className="text-xs font-bold text-gray-700 hover:text-gray-950 px-3 py-2 transition-colors hidden sm:block"
          >
            {isSignedIn ? "Dashboard" : "Log in"}
          </Link>
          <Link
            to={isSignedIn ? "/dashboard" : "/sign-up"}
            className="rounded-xl bg-[#5c16ec] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#4c0fe0] hover:shadow-md transition-all active:scale-95"
          >
            {isSignedIn ? "Open App" : "Start Learning"}
          </Link>
        </div>
      </div>
    </header>
  );
}

/* ─── 2. Hero Section ────────────────────────────────────────────────────────── */
function HeroSection() {
  const reduced = useReducedMotion();

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#f8f8fc] via-[#f3f4fc] to-[#eef0fc] pt-6 pb-12 lg:pt-10 lg:pb-16">
      {/* Subtle organic background lines & glow */}
      <div className="pointer-events-none absolute -top-24 right-10 h-[520px] w-[520px] rounded-full bg-[#5c16ec]/10 blur-[100px]" />
      <div className="pointer-events-none absolute top-40 left-10 h-[380px] w-[380px] rounded-full bg-[#c6ff00]/15 blur-[90px]" />

      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-8">
          {/* Left Column (7 cols) */}
          <div className="lg:col-span-7 pt-4">
            {/* "Learn by building" underlined */}
            <Reveal delay={0}>
              <div className="mb-2 inline-block">
                <span className="text-sm font-bold tracking-tight text-gray-950 border-b-2 border-gray-950 pb-0.5">
                  Learn by building
                </span>
              </div>
            </Reveal>

            {/* Giant Title "Gauntlex" */}
            <Reveal delay={0.05}>
              <h1 className="mb-2 text-5xl font-black tracking-tight text-gray-950 sm:text-6xl lg:text-7xl">
                Gauntlex
              </h1>
            </Reveal>

            {/* "Project-Based Learning" underlined */}
            <Reveal delay={0.1}>
              <div className="mb-5 inline-block">
                <span className="text-xl sm:text-2xl font-bold tracking-tight text-gray-950 border-b-2 border-gray-950 pb-0.5">
                  Project-Based Learning
                </span>
              </div>
            </Reveal>

            {/* Paragraph description */}
            <Reveal delay={0.15}>
              <p className="mb-8 max-w-lg text-sm sm:text-base text-gray-600 leading-relaxed font-normal">
                Progress through real coding tasks, one step at a time. Get AI guidance without direct answers and prove your understanding through smart audits.
              </p>
            </Reveal>

            {/* 3 Feature Pills */}
            <Reveal delay={0.2}>
              <div className="mb-8 grid grid-cols-3 gap-3 sm:gap-4 max-w-lg">
                {[
                  {
                    icon: (
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#5c16ec" strokeWidth="1.8">
                        <rect x="2" y="3" width="20" height="14" rx="2" />
                        <line x1="8" y1="21" x2="16" y2="21" />
                        <line x1="12" y1="17" x2="12" y2="21" />
                        <line x1="6" y1="8" x2="18" y2="8" />
                        <line x1="6" y1="12" x2="14" y2="12" />
                      </svg>
                    ),
                    title: "Sequential Path",
                    sub: "step-by-step curriculum",
                  },
                  {
                    icon: (
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#5c16ec" strokeWidth="1.8">
                        <path d="M9 18h6" />
                        <path d="M10 22h4" />
                        <path d="M12 2v1" />
                        <path d="M4.9 4.9l.7.7" />
                        <path d="M19.1 4.9l-.7.7" />
                        <path d="M12 6a6 6 0 0 0-6 6c0 2.2 1.2 4.1 3 5.1V18h6v-.9c1.8-1 3-2.9 3-5.1a6 6 0 0 0-6-6z" />
                      </svg>
                    ),
                    title: "AI Guide",
                    sub: "hints, not answers",
                  },
                  {
                    icon: (
                      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#5c16ec" strokeWidth="1.8">
                        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                      </svg>
                    ),
                    title: "AI Auditor",
                    sub: "validate and defend",
                  },
                ].map((item) => (
                  <div key={item.title} className="flex flex-col items-start gap-1.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-xs border border-purple-100">
                      {item.icon}
                    </div>
                    <div>
                      <p className="text-xs sm:text-[13px] font-bold text-gray-950 leading-tight">
                        {item.title}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-gray-500 leading-tight mt-0.5">
                        {item.sub}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>

            {/* Social icons + URL */}
            <Reveal delay={0.25}>
              <div className="flex items-center gap-6 pt-2">
                {/* 4 dark circular icons */}
                <div className="flex items-center gap-2">
                  {[
                    <Globe key="globe" size={13} />,
                    <span key="x" className="text-[11px] font-bold">𝕏</span>,
                    <svg key="git" width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                    </svg>,
                    <Mail key="mail" size={13} />,
                  ].map((icon, i) => (
                    <div
                      key={i}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-900 text-white shadow-xs"
                    >
                      {icon}
                    </div>
                  ))}
                </div>
                <span className="text-xs font-mono text-gray-500 font-medium">
                  gauntlex.vercel.app
                </span>
              </div>
            </Reveal>
          </div>

          {/* Right Column: Hero Art Graphic (5 cols) */}
          <div className="lg:col-span-5 relative flex items-center justify-center mt-6 lg:mt-0">
            {/* Circular ripple contours */}
            <div className="pointer-events-none absolute -inset-8 flex items-center justify-center">
              <div className="h-[380px] w-[380px] rounded-full border border-purple-200/60" />
              <div className="absolute h-[320px] w-[320px] rounded-full border border-purple-200/40" />
              <div className="absolute h-[260px] w-[260px] rounded-full border border-purple-300/30" />
            </div>

            {/* Main graphic container */}
            <motion.div
              initial={reduced ? false : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7 }}
              className="relative z-10 w-full max-w-[360px]"
            >
              <img
                src={heroStudentImg}
                alt="Student learning on Gauntlex"
                className="w-full h-auto drop-shadow-2xl select-none"
              />

              {/* Floating animated badge: </> */}
              <motion.div
                animate={reduced ? {} : { y: [0, -6, 0] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute top-[32%] -left-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5c16ec] text-[#c6ff00] shadow-lg shadow-[#5c16ec]/30 select-none font-mono font-black text-sm"
              >
                &lt;/&gt;
              </motion.div>

              {/* Floating animated badge: {} */}
              <motion.div
                animate={reduced ? {} : { y: [0, 6, 0] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
                className="absolute top-[28%] -right-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5c16ec] text-white shadow-lg shadow-[#5c16ec]/30 select-none font-mono font-black text-sm"
              >
                {"{}"}
              </motion.div>

              {/* Floating terminal badge: >_ */}
              <motion.div
                animate={reduced ? {} : { y: [0, -5, 0] }}
                transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut", delay: 0.8 }}
                className="absolute top-2 right-14 flex h-10 w-10 items-center justify-center rounded-full bg-[#c6ff00] text-gray-950 shadow-md select-none font-mono font-black text-xs"
              >
                &gt;_
              </motion.div>

              {/* Floating lime dot */}
              <div className="absolute top-[40%] left-[-24px] h-5 w-5 rounded-full bg-[#c6ff00] shadow-xs" />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── 3. Marquee Ticker ──────────────────────────────────────────────────────── */
function Ticker() {
  const items = [
    { text: "BREAK", sep: "↗" },
    { text: "UNDERSTAND", sep: "✳" },
    { text: "REPEAT", sep: "↗" },
    { text: "BUILD", sep: "✳" },
    { text: "PROVE", sep: "↗" },
    { text: "GROW", sep: "✳" },
    { text: "GROW", sep: "↗" },
  ];

  return (
    <div className="overflow-hidden bg-[#c6ff00] py-3 select-none" aria-hidden>
      <motion.div
        className="flex whitespace-nowrap"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
      >
        {[0, 1].map((rep) => (
          <div key={rep} className="flex shrink-0 items-center">
            {items.map((item, i) => (
              <span key={i} className="flex items-center text-sm font-black text-gray-950 tracking-[0.14em] mr-8">
                <span>{item.text}</span>
                <span className="ml-8 text-gray-950/40 text-xs font-normal">{item.sep}</span>
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

/* ─── 4. Solve. Build. Prove. Move Forward. ─────────────────────────────────── */
function SolveBuildProve() {
  return (
    <section id="how-it-works" className="relative bg-[#0d0c1d] py-20 text-white overflow-hidden">
      {/* Background radial glow */}
      <div className="pointer-events-none absolute top-10 right-10 h-[500px] w-[500px] rounded-full bg-[#5c16ec]/15 blur-[120px]" />

      <div className="mx-auto max-w-6xl px-6 relative z-10">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-12 items-center">
          {/* Left Column (5 cols) */}
          <div className="lg:col-span-5">
            <Reveal>
              <h2 className="mb-5 text-4xl font-black leading-[1.12] tracking-tight text-white sm:text-5xl">
                Solve. Build.<br />
                Prove. Move Forward.
              </h2>
            </Reveal>

            <Reveal delay={0.1}>
              <p className="mb-10 text-sm sm:text-base text-gray-400 leading-relaxed font-normal">
                Work on real coding tasks, test your solutions, and submit for an AI audit. You'll be asked questions to verify your understanding — not just your code. Once you pass, you unlock the next stage.
              </p>
            </Reveal>

            {/* 3 Step Badges */}
            <Reveal delay={0.15}>
              <div className="flex flex-col gap-6">
                {[
                  {
                    icon: <span className="font-mono font-bold text-xs">&lt;/&gt;</span>,
                    title: "Write real code",
                    desc: "Hands-on, practical tasks.",
                  },
                  {
                    icon: <Check size={16} strokeWidth={3} />,
                    title: "Pass automated tests",
                    desc: "Get instant feedback on your solutions.",
                  },
                  {
                    icon: <Bot size={16} />,
                    title: "Prove your understanding",
                    desc: "Answer genuine and defend your work with an AI auditor.",
                  },
                ].map((step) => (
                  <div key={step.title} className="flex items-start gap-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-gray-950 shadow-md mt-0.5">
                      {step.icon}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-white leading-tight">{step.title}</p>
                      <p className="text-xs text-gray-400 mt-1 leading-snug">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          {/* Right Column: IDE Mockup & AI Cards (7 cols) */}
          <div className="lg:col-span-7">
            <Reveal delay={0.15}>
              {/* Dark IDE Window */}
              <div className="rounded-2xl border border-white/10 bg-[#14132a] shadow-2xl overflow-hidden mb-4">
                {/* Window Chrome */}
                <div className="flex items-center gap-2 border-b border-white/5 bg-[#181734] px-4 py-2.5">
                  <div className="flex gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
                  </div>
                  <span className="ml-2 rounded-md bg-[#252445] px-2.5 py-0.5 text-[11px] font-mono text-gray-300">
                    main.py
                  </span>
                </div>

                {/* Editor Content Area */}
                <div className="grid grid-cols-1 md:grid-cols-12 min-h-[190px]">
                  {/* Left: Code Editor (8 cols) */}
                  <div className="md:col-span-8 p-4 font-mono text-xs leading-6 border-b md:border-b-0 md:border-r border-white/5">
                    <div className="text-gray-500 mb-1">main.py</div>
                    <div><span className="text-purple-400">message</span> = <span className="text-amber-300">""</span></div>
                    <div><span className="text-purple-400">level</span> = <span className="text-amber-300">1</span></div>
                    <div className="h-3" />
                    <div><span className="text-purple-400">def</span> <span className="text-blue-400">main</span>():</div>
                    <div className="pl-4">
                      <span className="text-purple-400">print</span>(<span className="text-amber-300">f"Hello, </span><span className="text-[#c6ff00]">Gauntlex!</span><span className="text-amber-300">"</span>)
                    </div>
                  </div>

                  {/* Right: Checklist Panel (4 cols) */}
                  <div className="md:col-span-4 p-4 bg-[#111024] flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-gray-300">
                        <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-white text-gray-950">
                          <Check size={11} strokeWidth={3} />
                        </span>
                        <span>Run tests</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-purple-300 font-semibold bg-[#5c16ec]/20 px-2 py-1 rounded-md">
                        <span className="flex h-4 w-4 items-center justify-center rounded-sm bg-[#5c16ec] text-white">
                          <Check size={11} strokeWidth={3} />
                        </span>
                        <span>AI Audit</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span className="h-4 w-4 rounded-sm border border-gray-700" />
                        <span>Get a session</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span className="h-4 w-4 rounded-sm border border-gray-700" />
                        <span>Unlock next</span>
                      </div>
                    </div>

                    <button className="mt-4 w-full rounded-xl bg-[#5c16ec] py-2 text-xs font-bold text-white hover:bg-[#4c0fe0] transition-colors shadow-sm">
                      Continue
                    </button>
                  </div>
                </div>
              </div>

              {/* Two White Floating Cards Below IDE */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* AI Guide Card */}
                <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-md">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5c16ec]/10 text-[#5c16ec]">
                    <Bot size={22} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-950">AI Guide</p>
                    <p className="text-[11px] text-gray-500 leading-snug mt-0.5">
                      Get helpful hints,<br />not direct answers.
                    </p>
                  </div>
                </div>

                {/* AI Audit Card */}
                <div className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-md">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5c16ec]/10 text-[#5c16ec]">
                    <ShieldCheck size={22} />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-950">AI Audit</p>
                    <p className="text-[11px] text-gray-500 leading-snug mt-0.5">
                      Validates your understanding through questions.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── 5. Complete Developer Journey ─────────────────────────────────────────── */
function DeveloperJourney() {
  const tracks = [
    { icon: <Monitor size={22} />, title: "Frontend\nDevelopment" },
    { icon: <Server size={22} />, title: "Backend\nDevelopment" },
    { icon: <Smartphone size={22} />, title: "Mobile\nDevelopment" },
    { icon: <Gamepad2 size={22} />, title: "Game\nDevelopment" },
    { icon: <ShieldCheck size={22} />, title: "Cybersecurity" },
    { icon: <Brain size={22} />, title: "AI & Machine\nLearning" },
    { icon: <Layers size={22} />, title: "Blockchain\nDevelopment" },
    { icon: <Network size={22} />, title: "System\nDesign" },
    { icon: <Cloud size={22} />, title: "DevOps &\nCloud" },
  ];

  return (
    <section id="journey" className="relative bg-[#f5f6ff] py-20 overflow-hidden">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-12">
          {/* Left Text (8 cols) */}
          <div className="lg:col-span-8">
            <Reveal>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#5c16ec]">
                FROM BASICS TO MID-SENIOR
              </p>
              <h2 className="mb-4 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-gray-950">
                A Complete Developer Journey
              </h2>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed max-w-2xl font-normal">
                Gauntlex takes you from beginner to mid-senior developer through project-based learning. With hundreds of tasks from multiple curricula combined into one platform, you'll gain deep, practical skills across the full stack and beyond.
              </p>
            </Reveal>
          </div>

          {/* Right: Graphic / Ascending Steps (4 cols) */}
          <div className="lg:col-span-4 flex items-center justify-center lg:justify-end">
            <Reveal delay={0.1}>
              <div className="relative p-6">
                {/* Floating lime circle */}
                <div className="absolute top-2 left-4 h-6 w-6 rounded-full bg-[#c6ff00]" />
                {/* Dashed wave contour */}
                <svg width="140" height="90" viewBox="0 0 140 90" fill="none" className="overflow-visible">
                  <path
                    d="M 10 70 C 40 20, 80 80, 130 10"
                    stroke="#5c16ec"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    fill="none"
                    opacity="0.5"
                  />
                  {/* 3 Step Bars */}
                  <rect x="75" y="45" width="10" height="35" rx="2" stroke="#5c16ec" strokeWidth="2" fill="white" />
                  <rect x="95" y="30" width="10" height="50" rx="2" stroke="#5c16ec" strokeWidth="2" fill="white" />
                  <rect x="115" y="10" width="10" height="70" rx="2" stroke="#5c16ec" strokeWidth="2" fill="#5c16ec" />
                </svg>
              </div>
            </Reveal>
          </div>
        </div>

        {/* 9 Track Icon Cards in a Row */}
        <Reveal delay={0.15}>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-3 sm:gap-4">
            {tracks.map((track) => (
              <motion.div
                key={track.title}
                whileHover={{ y: -4 }}
                className="flex flex-col items-center text-center p-3 rounded-2xl bg-white border border-gray-100 shadow-xs hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#5c16ec]/5 text-[#5c16ec] mb-2 group-hover:bg-[#5c16ec] group-hover:text-white transition-colors">
                  {track.icon}
                </div>
                <p className="text-[11px] font-bold text-gray-800 leading-tight whitespace-pre-line">
                  {track.title}
                </p>
              </motion.div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ─── 6. Learn Multiple Languages (Python Section) ──────────────────────────── */
function LanguagesSection() {
  return (
    <section id="languages" className="relative bg-[#f0effc] py-20 overflow-hidden">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left: Python graphic (6 cols) */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <Reveal>
              <div className="relative">
                <img
                  src={pythonToolsImg}
                  alt="Work with Python and modern languages"
                  className="w-full max-w-[340px] h-auto drop-shadow-xl select-none"
                />
              </div>
            </Reveal>
          </div>

          {/* Right: Text Copy (6 cols) */}
          <div className="lg:col-span-6">
            <Reveal delay={0.1}>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#5c16ec]">
                LEARN MULTIPLE LANGUAGES
              </p>
              <h2 className="mb-4 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-gray-950 leading-[1.12]">
                Work with the tools that power the world
              </h2>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed font-normal max-w-md">
                Get hands-on experience with popular programming languages and frameworks. Or focus on a single language and go deep — it's up to you.
              </p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── 7. Flexible Learning Paths (Choose Your Path) ──────────────────────────── */
function ChooseYourPath() {
  return (
    <section id="paths" className="bg-white py-20">
      <div className="mx-auto max-w-6xl px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column (5 cols) */}
          <div className="lg:col-span-5">
            <Reveal>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#5c16ec]">
                FLEXIBLE LEARNING PATHS
              </p>
              <h2 className="mb-4 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-gray-950 leading-[1.15]">
                Choose Your Path
              </h2>
              <p className="text-sm sm:text-base text-gray-600 leading-relaxed font-normal">
                Follow the full curriculum for a complete developer journey, or focus on a specific technology and go deep. Gauntlex adapts to your goals.
              </p>
            </Reveal>
          </div>

          {/* Right Column: 2 Cards (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* Card 1: Full Curriculum Path */}
            <Reveal delay={0.1}>
              <motion.div
                whileHover={{ x: 4 }}
                className="flex items-start justify-between gap-4 p-5 rounded-2xl bg-[#f7f7fd] border border-purple-100 hover:border-purple-200 shadow-xs cursor-pointer group transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5c16ec]/10 text-[#5c16ec] mt-0.5">
                    <Layers size={22} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-950 mb-1">
                      Full Curriculum Path
                    </h3>
                    <p className="text-xs text-gray-500 leading-relaxed max-w-md">
                      Explore the complete journey from fundamentals to advanced topics across multiple disciplines.
                    </p>
                  </div>
                </div>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-100 text-[#5c16ec] group-hover:bg-[#5c16ec] group-hover:text-white transition-colors mt-2">
                  <ArrowRight size={14} />
                </div>
              </motion.div>
            </Reveal>

            {/* Card 2: Focus on a Single Track */}
            <Reveal delay={0.15}>
              <motion.div
                whileHover={{ x: 4 }}
                className="flex items-start justify-between gap-4 p-5 rounded-2xl bg-[#f7f7fd] border border-purple-100 hover:border-purple-200 shadow-xs cursor-pointer group transition-all"
              >
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#5c16ec]/10 text-[#5c16ec] mt-0.5">
                    <Target size={22} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-950 mb-1">
                      Focus on a Single Track
                    </h3>
                    <p className="text-xs text-gray-500 leading-relaxed max-w-md">
                      Dive deep into a specific language or technology like Python, React, or cybersecurity.
                    </p>
                  </div>
                </div>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-100 text-[#5c16ec] group-hover:bg-[#5c16ec] group-hover:text-white transition-colors mt-2">
                  <ArrowRight size={14} />
                </div>
              </motion.div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── 8. CTA Section ─────────────────────────────────────────────────────────── */
function CTASection() {
  const { isSignedIn } = useUser();
  const dest = isSignedIn ? "/dashboard" : "/sign-up";
  const reduced = useReducedMotion();

  return (
    <section className="bg-white py-12 px-6">
      <div className="mx-auto max-w-6xl rounded-3xl bg-[#e5e7fa] p-8 sm:p-12 relative overflow-hidden">
        {/* Subtle decorative wave curves */}
        <div className="pointer-events-none absolute -bottom-10 right-20 h-64 w-64 rounded-full bg-[#c6ff00]/25 blur-[50px]" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          {/* Left Text (7 cols) */}
          <div className="lg:col-span-7">
            <Reveal>
              <div className="mb-3 inline-block">
                <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[#5c16ec]">
                  READY TO START
                </span>
              </div>
              <h2 className="mb-3 text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-gray-950 leading-[1.12]">
                Build your future<br />
                with Gauntlex
              </h2>
              <p className="mb-6 text-sm sm:text-base text-gray-600 leading-relaxed max-w-md font-normal">
                Join a growing community of learners who are building real skills, solving real problems, and becoming real developers.
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  to={dest}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5c16ec] px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-[#4c0fe0] shadow-md transition-all active:scale-95"
                >
                  <span>Start Learning</span>
                  <ArrowRight size={16} />
                </Link>
                <span className="text-xs font-mono text-gray-500 font-medium">
                  gauntlex.vercel.app
                </span>
              </div>
            </Reveal>
          </div>

          {/* Right Floating Badges (5 cols) */}
          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end relative">
            <Reveal delay={0.1}>
              <div className="relative flex items-center justify-center">
                {/* Floating purple badge with lime </> */}
                <motion.div
                  animate={reduced ? {} : { rotate: [0, 3, -3, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                  className="flex h-24 w-28 items-center justify-center rounded-2xl bg-[#5c16ec] text-[#c6ff00] shadow-xl font-mono font-black text-2xl select-none"
                >
                  &lt;/&gt;
                </motion.div>

                {/* Floating lime badge with arrow ↗ */}
                <motion.div
                  animate={reduced ? {} : { y: [-6, 2, -6] }}
                  transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute -top-3 -right-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#c6ff00] text-gray-950 shadow-md font-bold text-lg select-none"
                >
                  ↗
                </motion.div>

                {/* Small floating lime dot */}
                <div className="absolute -bottom-2 -left-4 h-5 w-5 rounded-full bg-[#c6ff00]" />
              </div>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── 9. Footer ──────────────────────────────────────────────────────────────── */
function Footer() {
  return (
    <footer className="bg-[#0a0a14] py-8 text-white/50 border-t border-white/5">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 text-xs">
        <Link to="/" className="flex items-center gap-2 font-bold text-white text-sm">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-[#5c16ec]">
            <GraduationCap size={14} className="text-white" />
          </div>
          <span>GAUNTLEX</span>
        </Link>

        <div className="flex items-center gap-6">
          <Link to="/curriculum" className="hover:text-white transition-colors">Curriculum</Link>
          <Link to="/playground" className="hover:text-white transition-colors">Playground</Link>
          <Link to="/about" className="hover:text-white transition-colors">About</Link>
          <Link to="/sign-up" className="hover:text-white transition-colors">Sign Up</Link>
        </div>

        <p className="font-mono text-white/30">
          © {new Date().getFullYear()} Gauntlex. All rights reserved.
        </p>
      </div>
    </footer>
  );
}

/* ─── Main Landing Page Component ───────────────────────────────────────────── */
export function LandingExperience() {
  return (
    <main className="min-h-screen bg-white font-sans text-gray-900 selection:bg-[#c6ff00] selection:text-black">
      <Header />
      <HeroSection />
      <Ticker />
      <SolveBuildProve />
      <DeveloperJourney />
      <LanguagesSection />
      <ChooseYourPath />
      <CTASection />
      <Footer />
    </main>
  );
}
