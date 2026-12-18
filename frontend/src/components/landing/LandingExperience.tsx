import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, Bot, Brain, Check, Cloud, Code2, Gamepad2, Globe, Layers, Lightbulb, Mail, Monitor, Network, Server, ShieldCheck, Smartphone, Target } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SiC, SiCplusplus, SiDart, SiGo, SiHtml5, SiJavascript, SiOpenjdk, SiPhp, SiPython, SiRuby, SiRust, SiTypescript } from "react-icons/si";
import { useUser } from "../../lib/auth";
import studentCutoutImg from "../../assets/student-cutout.png";
import { Logo } from "./Logo";
import "./reference-landing.css";

function Header() {
  const { isSignedIn } = useUser();
  return (
    <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        {/* Logo */}
        <Link to="/" className="flex items-center" aria-label="Gauntlex home">
          <Logo size={32} showWordmark />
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

const languages = [
  { name: "Python", Icon: SiPython, color: "#3477a7" },
  { name: "Go", Icon: SiGo, color: "#00add8" },
  { name: "JavaScript", Icon: SiJavascript, color: "#e6bd00" },
  { name: "Rust", Icon: SiRust, color: "#a85b3d" },
  { name: "C", Icon: SiC, color: "#5c83bd" },
  { name: "Java", Icon: SiOpenjdk, color: "#e46c48" },
  { name: "C++", Icon: SiCplusplus, color: "#5478bc" },
  { name: "TypeScript", Icon: SiTypescript, color: "#3178c6" },
  { name: "Dart", Icon: SiDart, color: "#178dd1" },
  { name: "HTML", Icon: SiHtml5, color: "#e75a27" },
  { name: "Ruby", Icon: SiRuby, color: "#c84b4b" },
  { name: "PHP", Icon: SiPhp, color: "#777bb4" },
] as const;

function LanguageShowcase() {
  const [index, setIndex] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { margin: "0px 0px -10% 0px" });
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (reducedMotion || !visible) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % languages.length), 2400);
    return () => window.clearInterval(timer);
  }, [reducedMotion, visible]);
  const { name, Icon, color } = languages[index];
  return <div className="reference-language-art" ref={ref} role="img" aria-label="Programming languages including Python, Go, JavaScript, Rust, C, Java, and more">
    <span className="reference-language-ring ring-one" aria-hidden="true" /><span className="reference-language-ring ring-two" aria-hidden="true" /><span className="reference-language-ring ring-three" aria-hidden="true" />
    <span className="reference-language-dots" aria-hidden="true" /><span className="reference-language-dot dot-one" aria-hidden="true" /><span className="reference-language-dot dot-two" aria-hidden="true" /><span className="reference-language-dot dot-three" aria-hidden="true" /><span className="reference-language-outline" aria-hidden="true" />
    <AnimatePresence mode="wait" initial={false}><motion.div className="reference-language-symbol" key={name}
      initial={reducedMotion ? false : { opacity: 0, scale: 0.7, rotate: -18, filter: "blur(9px)" }}
      animate={{ opacity: 1, scale: 1, rotate: 0, filter: "blur(0px)" }}
      exit={reducedMotion ? undefined : { opacity: 0, scale: 0.75, rotate: 16, filter: "blur(9px)" }}
      transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }} style={{ color }} aria-hidden="true"><Icon /></motion.div></AnimatePresence>
    <span className="reference-language-name" aria-hidden="true">{name}</span>
  </div>;
}

const heroFeatures = [
  { Icon: Monitor, name: "Sequential Path", detail: "step-by-step curriculum" },
  { Icon: Lightbulb, name: "AI Guide", detail: "hints, not answers" },
  { Icon: ShieldCheck, name: "AI Auditor", detail: "validate and defend" },
];
function HeroSection() {
  const { isSignedIn } = useUser();
  return <section className="reference-hero"><span className="reference-hero-arc" aria-hidden="true" /><span className="reference-hero-lime" aria-hidden="true" /><span className="reference-hero-plus plus-one" aria-hidden="true" /><span className="reference-hero-plus plus-two" aria-hidden="true" /><span className="reference-hero-small-dot" aria-hidden="true" />
    <svg className="reference-hero-bottom-lines" viewBox="0 0 941 460" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M310 460 C345 404 408 406 447 445 C465 464 418 466 429 446 C446 417 488 442 506 460" stroke="#9ef400" strokeWidth="1.4" /></svg>
    <div className="reference-wrap reference-hero-grid"><div className="reference-hero-copy">
      <p className="reference-hero-overline">Learn by building</p><h1>Gauntlex</h1><p className="reference-hero-subtitle">Project-Based Learning</p>
      <p className="reference-hero-description">Progress through real coding tasks, one step at a time. Get AI guidance without direct answers and prove your understanding through smart audits.</p>
      <div className="reference-hero-actions">
        <Link className="reference-hero-action reference-hero-action-playground" to="/playground"><Gamepad2 size={18} aria-hidden="true" />Playground</Link>
        <Link className="reference-hero-action reference-hero-action-start" to={isSignedIn ? "/dashboard" : "/sign-up"}>Get Started<ArrowRight size={17} aria-hidden="true" /></Link>
      </div>
      <div className="reference-hero-features">{heroFeatures.map(({ Icon, name, detail }) => <div className="reference-hero-feature" key={name}><Icon aria-hidden="true" size={39} strokeWidth={1.55} /><strong>{name}</strong><span>{detail}</span></div>)}</div>
      <div className="reference-hero-signoff"><div className="reference-social-dots" aria-hidden="true"><Globe /><Code2 /><Bot /><Mail /></div><span>gauntlex.vercel.app</span></div>
    </div><div className="reference-hero-art">
      <svg className="reference-hero-scene" viewBox="0 0 520 430" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        <defs><radialGradient id="hero-disc"><stop stopColor="#f0efff" /><stop offset=".69" stopColor="#dfe1ff" /><stop offset="1" stopColor="#c6c9f5" /></radialGradient><pattern id="hero-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.65" fill="#9c9cff" opacity=".82" /></pattern></defs>
        <circle cx="330" cy="218" r="270" fill="url(#hero-disc)" />
        <path d="M282 -45 C146 43 70 173 80 293 C85 355 110 403 140 449 H230 C173 383 157 315 175 238 C196 143 265 48 359 -25Z" fill="#b6bbf0" opacity=".35" />
        <path d="M365 -45 C232 40 164 131 156 234 C150 322 193 392 239 449 H325 C259 373 228 306 241 238 C255 154 316 55 412 -26Z" fill="#f5f5ff" opacity=".31" />
        <circle cx="508" cy="-11" r="157" fill="#f8f9ff" stroke="#dfe0f5" strokeWidth="2" />
        <path d="M422 -35 C391 13 408 70 440 68 C468 67 473 39 453 37 C432 35 423 62 433 88 C446 127 501 169 557 160" stroke="#8763ff" strokeWidth="1.7" />
        <rect x="366" y="236" width="167" height="155" fill="url(#hero-dots)" />
        <circle cx="424" cy="326" r="38" fill="#8887e9" opacity=".1" />
        <circle cx="112" cy="294" r="39" fill="#f8f8ff" opacity=".28" />
      </svg>
      <span className="reference-hero-art-dot art-dot-one" aria-hidden="true" /><span className="reference-hero-art-dot art-dot-two" aria-hidden="true" />
      <span className="reference-hero-envelope" aria-hidden="true"><Mail size={27} strokeWidth={1.8} /></span>
      <span className="reference-hero-terminal" aria-hidden="true">&gt;_</span>
      <span className="reference-hero-code-bubble" aria-hidden="true"><Code2 size={66} strokeWidth={2.8} /></span>
      <span className="reference-hero-braces" aria-hidden="true">{"{ }"}</span>
      <img className="reference-hero-student" src={studentCutoutImg} alt="Student wearing a hoodie and backpack" />
    </div></div>
  </section>;
}

const tickerWords = ["BREAK", "UNDERSTAND", "REPEAT", "BUILD", "PROVE", "GROW", "GROW"];
function Ticker() {
  return <div className="reference-ticker" aria-label="Break, understand, repeat, build, prove, grow"><div className="reference-ticker-track" aria-hidden="true">{[0, 1].map((copy) => <div className="reference-ticker-set" key={copy}>{tickerWords.map((word, index) => <span key={`${word}-${index}`}>{word}<b>{index % 2 ? <Code2 size={20} strokeWidth={2.6} aria-hidden="true" /> : "↗"}</b></span>)}</div>)}</div></div>;
}

const processSteps = [
  { Icon: Code2, title: "Write real code", detail: "Hands-on, practical tasks." },
  { Icon: Check, title: "Pass automated tests", detail: "Get instant feedback on your solutions." },
  { Icon: ShieldCheck, title: "Prove your understanding", detail: "Answer genuine questions and defend your work with an AI auditor." },
];
function EditorPreview() {
  return <div className="reference-editor-wrap"><div className="reference-editor" aria-label="Illustration of the Gauntlex coding workflow">
    <div className="reference-editor-top"><span className="reference-editor-lights"><i /><i /><i /></span></div>
    <div className="reference-editor-body"><div className="reference-editor-rail"><span /><span /><span /><span /><span /></div>
      <div className="reference-editor-code"><div className="reference-editor-tab">main.py</div><code><span className="code-pink">message</span> = <span className="code-gold">""</span><br /><span className="code-pink">level</span> = <span className="code-gold">1</span><br /><br /><span className="code-pink">def</span> <span className="code-cyan">main</span>():<br />　<span className="code-cyan">print</span>(<span className="code-green">f"Hello, Gauntlex!"</span>)</code></div>
      <div className="reference-editor-checklist"><span><Check size={14} />Run tests</span><span className="selected"><Check size={14} />AI Audit</span><span><i />Get a session</span><span><i />Unlock next</span><div>Continue</div></div>
    </div></div><div className="reference-editor-info"><div><Bot aria-hidden="true" /><p><strong>AI Guide</strong><span>Get helpful hints,<br />not direct answers.</span></p></div><div><ShieldCheck aria-hidden="true" /><p><strong>AI Audit</strong><span>Validates your understanding<br />through questions.</span></p></div></div></div>;
}
function HowItWorks() {
  return <section id="how-it-works" className="reference-process"><div className="reference-wrap reference-process-grid"><div className="reference-process-copy">
    <h2>Solve. Build.<br />Prove. Move Forward.</h2><p>Work on real coding tasks, test your solutions, and submit for an AI audit. You'll be asked questions to verify your understanding — not just your code. Once you pass, you unlock the next stage.</p>
    <div className="reference-process-steps">{processSteps.map(({ Icon, title, detail }) => <div key={title}><span className="reference-process-step-icon"><Icon size={20} aria-hidden="true" /></span><strong>{title}</strong><span>{detail}</span></div>)}</div>
  </div><EditorPreview /></div></section>;
}

const tracks = [
  { Icon: Monitor, label: "Frontend Development" }, { Icon: Server, label: "Backend Development" },
  { Icon: Smartphone, label: "Mobile Development" }, { Icon: Gamepad2, label: "Game Development" },
  { Icon: ShieldCheck, label: "Cybersecurity" }, { Icon: Brain, label: "AI & Machine Learning" },
  { Icon: Layers, label: "Blockchain Development" }, { Icon: Network, label: "System Design" },
  { Icon: Cloud, label: "DevOps & Cloud" },
];
function JourneySection() {
  return <section id="journey" className="reference-journey"><div className="reference-wrap"><div className="reference-journey-intro"><div>
    <p className="reference-eyebrow">FROM BASICS TO MID-SENIOR</p><h2>A Complete Developer Journey</h2><p>Gauntlex takes you from beginner to mid-senior developer through project-based learning. With hundreds of tasks from multiple curricula combined into one platform, you'll gain deep, practical skills across the full stack and beyond.</p>
    </div><svg className="reference-growth" viewBox="0 0 240 135" fill="none" aria-hidden="true"><path d="M7 124 C50 69 78 107 108 78 S148 43 176 35 S206 30 237 2" stroke="#6a30ff" strokeWidth="1.5" strokeDasharray="5 6" /><circle cx="52" cy="39" r="18" fill="#b9ff36" /><path d="M143 120v-26h12v26m8 0V76h12v44m8 0V58h12v62" stroke="#5d20ff" strokeWidth="2" /></svg></div>
    <div className="reference-tracks">{tracks.map(({ Icon, label }) => <div className="reference-track" key={label}><span><Icon size={26} strokeWidth={1.7} aria-hidden="true" /></span><strong>{label}</strong></div>)}</div>
  </div></section>;
}
function LanguagesSection() {
  return <section id="languages" className="reference-language-section"><div className="reference-wrap reference-language-card"><LanguageShowcase /><div className="reference-language-copy"><p className="reference-eyebrow">LEARN MULTIPLE LANGUAGES</p><h2>Work with the tools<br />that power the world</h2><p>Get hands-on experience with popular programming languages and frameworks. Or focus on a single language and go deep — it's up to you.</p></div></div></section>;
}
function PathsSection() {
  return <section id="paths" className="reference-paths"><div className="reference-wrap reference-paths-grid"><div><p className="reference-eyebrow">FLEXIBLE LEARNING PATHS</p><h2>Choose Your Path</h2><p>Follow the full curriculum for a complete developer journey, or focus on a specific technology and go deep. Gauntlex adapts to your goals.</p></div>
    <Link to="/curriculum" className="reference-path-card"><Layers size={30} aria-hidden="true" /><strong>Gauntlex Core</strong><span>The complete software engineering journey, from programming foundations to game development, cybersecurity, blockchain, DevOps, and more.</span><ArrowRight className="reference-path-arrow" size={18} aria-hidden="true" /></Link>
    <Link to="/curriculum" className="reference-path-card"><Target size={30} aria-hidden="true" /><strong>Focus on a Single Track</strong><span>Dive deep into a specific language or technology like Python, React, or cybersecurity.</span><ArrowRight className="reference-path-arrow" size={18} aria-hidden="true" /></Link>
  </div></section>;
}
function CTASection() {
  const { isSignedIn } = useUser();
  return <section className="reference-cta-section"><div className="reference-wrap reference-cta"><div className="reference-cta-copy"><p className="reference-eyebrow">READY TO START</p><h2>Build your future<br />with Gauntlex</h2><p>Join a growing community of learners who are building real skills, solving real problems, and becoming real developers.</p><div><Link to={isSignedIn ? "/dashboard" : "/sign-up"}>Start Learning <ArrowRight size={18} aria-hidden="true" /></Link><span>gauntlex.vercel.app</span></div></div><span className="reference-cta-small-dot" aria-hidden="true" /><div className="reference-cta-art" aria-hidden="true">
    <svg className="reference-cta-lines" viewBox="0 0 520 160" preserveAspectRatio="none" fill="none">
      <path d="M-35 171 C7 90 74 68 128 101 C185 138 213 175 278 143 C340 111 402 70 545 108 L545 171Z" fill="#d5d5ff" opacity=".85" />
      <path d="M-8 139 C-15 81 35 29 100 34 C155 39 181 91 232 104 C283 117 329 65 366 88 C409 115 429 165 483 162 C514 160 536 149 550 138" stroke="#6630ff" strokeWidth="1.8" />
      <path d="M39 169 C117 135 173 168 238 157 C311 145 378 159 425 106 C451 77 465 53 497 39" stroke="#9ef000" strokeWidth="1.9" />
    </svg>
    <span className="reference-cta-dots" /><span className="reference-cta-bubble">&lt;/&gt;</span><span className="reference-cta-lime" /><span className="reference-cta-arrow">↗</span>
  </div></div></section>;
}
function Footer() {
  return <footer className="reference-footer"><div className="reference-wrap"><span>GAUNTLEX</span><nav aria-label="Footer navigation"><Link to="/curriculum">Curriculum</Link><Link to="/playground">Playground</Link><Link to="/about">About</Link></nav><span>© {new Date().getFullYear()} Gauntlex</span></div></footer>;
}
export function LandingExperience() {
  return <main className="reference-landing"><Header /><HeroSection /><Ticker /><HowItWorks /><JourneySection /><LanguagesSection /><PathsSection /><CTASection /><Footer /></main>;
}
