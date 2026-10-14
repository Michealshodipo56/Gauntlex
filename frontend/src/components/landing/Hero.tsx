import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useUser } from "../../lib/auth";
import { HeroArt } from "./HeroArt";
import "./hero.css";

export function Hero() {
  const { isSignedIn } = useUser();
  const reduced = useReducedMotion();
  const reveal = (delay: number) => ({
    initial: { opacity: 0, y: reduced ? 0 : 18 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : .7, delay: reduced ? 0 : delay, ease: [.22, 1, .36, 1] as const },
  });

  return <section id="top" className="hero-studio">
    <div className="hero-studio-layout">
      <div className="hero-story">
        <motion.p {...reveal(.05)} className="hero-kicker"><span aria-hidden="true"/>Learning, by doing.</motion.p>
        <h1 className="hero-headline">
          {["Real skills.", "Built by you."].map((line, index) => <span className="hero-line-mask" key={line}>
            <motion.span initial={{ y: reduced ? 0 : "110%", rotate: reduced ? 0 : 3 }} animate={{ y: 0, rotate: 0 }} transition={{ duration: reduced ? 0 : .95, delay: index * .14 + .12, ease: [.22, 1, .36, 1] }}>{line}</motion.span>
          </span>)}
          <svg className="hero-signature" viewBox="0 0 380 18" fill="none" aria-hidden="true"><motion.path d="M3 12 C90 3 210 3 374 8" stroke="currentColor" strokeWidth="5" strokeLinecap="round" initial={{ pathLength: reduced ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ delay: .7, duration: .7, ease: "easeOut" }}/></svg>
        </h1>
        <motion.p {...reveal(.35)} className="hero-description">Turn “I’m learning to code” into “I built this.”<br className="hidden sm:block"/>{" "}Real projects. A little guidance. Your own breakthroughs.</motion.p>
        <motion.div {...reveal(.46)} className="hero-actions">
          <Link className="hero-primary" to={isSignedIn ? "/dashboard" : "/sign-up"}>
            {isSignedIn ? "Keep building" : "Start building"}<span aria-hidden="true"><ArrowUpRight size={19}/></span>
          </Link>
          <a className="hero-secondary" href="#how-it-works">Find your rhythm<ArrowDown size={15} aria-hidden="true"/></a>
        </motion.div>
        <motion.p {...reveal(.6)} className="hero-footnote"><span>01-edu curriculum</span><span aria-hidden="true">/</span><span>AI-guided. Human-earned.</span></motion.p>
      </div>
      <HeroArt />
    </div>
    <div className="hero-section-end" aria-hidden="true"><span>Curiosity is a good place to start.</span><span>Scroll to explore <ArrowDown size={12}/></span></div>
  </section>;
}
