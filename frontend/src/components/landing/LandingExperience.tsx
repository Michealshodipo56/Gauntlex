import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, Bot, Brain, Check, Cloud, Code2, Gamepad2, Globe, GraduationCap, Layers, Lightbulb, Mail, Monitor, Network, Server, ShieldCheck, Smartphone, Target } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { SiC, SiCplusplus, SiDart, SiGo, SiHtml5, SiJavascript, SiOpenjdk, SiPhp, SiPython, SiRuby, SiRust, SiTypescript } from "react-icons/si";
import { useUser } from "../../lib/auth";
import heroStudentImg from "../../assets/hero-student.png";
import "./reference-landing.css";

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
  return <section className="reference-hero"><span className="reference-hero-arc" aria-hidden="true" /><span className="reference-hero-lime" aria-hidden="true" />
    <div className="reference-wrap reference-hero-grid"><div className="reference-hero-copy">
      <p className="reference-hero-overline">Learn by building</p><h1>Gauntlex</h1><p className="reference-hero-subtitle">Project-Based Learning</p>
      <p className="reference-hero-description">Progress through real coding tasks, one step at a time. Get AI guidance without direct answers and prove your understanding through smart audits.</p>
      <div className="reference-hero-features">{heroFeatures.map(({ Icon, name, detail }) => <div className="reference-hero-feature" key={name}><Icon aria-hidden="true" size={39} strokeWidth={1.55} /><strong>{name}</strong><span>{detail}</span></div>)}</div>
      <div className="reference-hero-signoff"><div className="reference-social-dots" aria-hidden="true"><Globe /><Code2 /><Bot /><Mail /></div><span>gauntlex.vercel.app</span></div>
    </div><div className="reference-hero-art"><img src={heroStudentImg} alt="A learner surrounded by bright coding symbols" /></div></div>
  </section>;
}

const tickerWords = ["BREAK", "UNDERSTAND", "REPEAT", "BUILD", "PROVE", "GROW", "GROW"];
function Ticker() {
  return <div className="reference-ticker" aria-label="Break, understand, repeat, build, prove, grow"><div className="reference-ticker-track" aria-hidden="true">{[0, 1].map((copy) => <div className="reference-ticker-set" key={copy}>{tickerWords.map((word, index) => <span key={`${word}-${index}`}>{word}<b>{index % 2 ? "✳" : "↗"}</b></span>)}</div>)}</div></div>;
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
    <Link to="/curriculum" className="reference-path-card"><Layers size={30} aria-hidden="true" /><strong>Full Curriculum Path</strong><span>Explore the complete journey from fundamentals to advanced topics across multiple disciplines.</span><ArrowRight className="reference-path-arrow" size={18} aria-hidden="true" /></Link>
    <Link to="/curriculum" className="reference-path-card"><Target size={30} aria-hidden="true" /><strong>Focus on a Single Track</strong><span>Dive deep into a specific language or technology like Python, React, or cybersecurity.</span><ArrowRight className="reference-path-arrow" size={18} aria-hidden="true" /></Link>
  </div></section>;
}
function CTASection() {
  const { isSignedIn } = useUser();
  return <section className="reference-cta-section"><div className="reference-wrap reference-cta"><div className="reference-cta-copy"><p className="reference-eyebrow">READY TO START</p><h2>Build your future<br />with Gauntlex</h2><p>Join a growing community of learners who are building real skills, solving real problems, and becoming real developers.</p><div><Link to={isSignedIn ? "/dashboard" : "/sign-up"}>Start Learning <ArrowRight size={18} aria-hidden="true" /></Link><span>gauntlex.vercel.app</span></div></div><div className="reference-cta-art" aria-hidden="true"><span className="reference-cta-orbit" /><span className="reference-cta-bubble">&lt;/&gt;</span><span className="reference-cta-lime" /><span className="reference-cta-arrow">↗</span></div></div></section>;
}
function Footer() {
  return <footer className="reference-footer"><div className="reference-wrap"><span>GAUNTLEX</span><nav aria-label="Footer navigation"><Link to="/curriculum">Curriculum</Link><Link to="/playground">Playground</Link><Link to="/about">About</Link></nav><span>© {new Date().getFullYear()} Gauntlex</span></div></footer>;
}
export function LandingExperience() {
  return <main className="reference-landing"><Header /><HeroSection /><Ticker /><HowItWorks /><JourneySection /><LanguagesSection /><PathsSection /><CTASection /><Footer /></main>;
}
