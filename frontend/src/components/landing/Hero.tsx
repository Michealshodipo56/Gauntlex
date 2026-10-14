import { useUser } from "../../lib/auth";
import { motion } from "framer-motion";
import { ArrowRight, Box, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import futureDash from "../../assets/future-dash.png";
import { HeroArt } from "./HeroArt";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

export function Hero() {
  const { isSignedIn } = useUser();

  return (
    <section id="top" className="relative overflow-hidden pt-10 pb-12 lg:pt-16 lg:pb-16">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 lg:grid-cols-2 lg:gap-8 lg:px-8">
        <motion.div
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: 0.12, delayChildren: 0.1 }}
          className="max-w-xl"
        >
          {/* Top Hand-Drawn Badge */}
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mb-4 inline-block select-none">
            <div className="relative inline-flex items-center pl-3.5 pr-4 pb-2.5 pt-0.5">
              <span
                className="font-hand text-[17px] font-bold leading-none tracking-[0.025em] text-gray-950 uppercase select-text sm:text-[18px]"
              >
                PROJECT-BASED LEARNING
              </span>

              {/* Hand-drawn purple marker underline with curled hook and right accent */}
              <svg
                viewBox="0 0 248 30"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                preserveAspectRatio="none"
              >
                {/* Purple hook leading into continuous underline */}
                <path
                  d="M 3 14 C 6.5 13.2, 7.5 13.8, 6.5 15.5 C 5 18.5, 3.2 21.5, 4.2 24 C 5.5 26.2, 8.5 26.2, 14 26.2 L 235 26.2"
                  stroke="#7025fb"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                {/* Right soft lavender accent curve */}
                <path
                  d="M 239 8.5 C 243.5 13, 243.5 18, 239.5 23"
                  stroke="#d8b4fe"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            </div>
          </motion.div>

          {/* Main Headline */}
          <motion.h1
            variants={fadeUp}
            transition={{ duration: 0.6 }}
            className="text-[clamp(2.5rem,4.7vw,4rem)] font-black tracking-[-.055em] text-gray-950 leading-[1.1]"
          >
            Learn new skills.
            <br />
            <span className="relative mr-2.5 inline-block px-3.5 py-0.5">
              <span
                aria-hidden
                className="absolute inset-0 -rotate-[3.5deg] rounded-xl bg-violet-bright shadow-sm"
              />
              <span className="relative z-10 text-white">Shape</span>
            </span>
            your{" "}
            <span className="relative inline-block px-3.5 py-0.5">
              <span
                aria-hidden
                className="absolute inset-0 -rotate-[3.5deg] rounded-xl bg-lime"
              />
              <span className="relative z-10 inline-block text-ink">
                future.
                {/* Brush-stroke dash under future */}
                <img
                  src={futureDash}
                  alt=""
                  aria-hidden
                  className="pointer-events-none absolute top-[0.95em] left-0 w-[105%] max-w-none select-none"
                />
              </span>
            </span>
          </motion.h1>

          {/* Description */}
          <motion.p variants={fadeUp} transition={{ duration: 0.6 }} className="mt-6 text-base sm:text-lg text-muted leading-relaxed max-w-lg">
            Real tasks. Room to experiment. An AI Guide when you get stuck.
            Build on the 01-edu curriculum—and prove you understand every step.
          </motion.p>

          {/* Action Buttons */}
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-8 flex flex-wrap items-center gap-5">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link
                to={isSignedIn ? "/dashboard" : "/sign-up"}
                className="flex items-center gap-2.5 rounded-xl bg-lime px-7 py-3.5 font-extrabold text-ink shadow-[0_8px_20px_-6px_rgba(189,251,71,0.75)] transition-all hover:bg-lime-bright"
              >
                {isSignedIn ? "Go to Dashboard" : "Get Started Free"}
                <ArrowRight size={18} strokeWidth={2.5} />
              </Link>
            </motion.div>
            <motion.a
              href="#how-it-works"
              whileHover={{ scale: 1.03 }}
              className="flex items-center gap-3 font-bold text-ink"
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center" aria-hidden>
                <svg viewBox="0 0 40 40" className="h-full w-full" fill="none">
                  {/* Thick purple outer ring */}
                  <circle cx="20" cy="20" r="20" fill="#6A30FF" />
                  {/* White inner disc */}
                  <circle cx="20" cy="20" r="13.5" fill="#FFFFFF" />
                  {/* Purple play triangle */}
                  <path d="M16.2 13.2v13.6L28.2 20 16.2 13.2Z" fill="#6A30FF" />
                </svg>
              </span>
              See how it works
            </motion.a>
          </motion.div>

          {/* Stats Bar */}
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-10 flex flex-wrap items-center gap-8">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-soft text-violet-bright">
                <Box size={20} strokeWidth={2.2} />
              </span>
              <div className="leading-tight">
                <p className="font-extrabold text-ink text-sm">01-edu</p>
                <p className="text-xs text-muted-light font-medium">Curriculum</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-lime-soft text-ink">
                <Sparkles size={20} strokeWidth={2.2} />
              </span>
              <div className="leading-tight">
                <p className="font-extrabold text-ink text-sm">AI guidance</p>
                <p className="text-xs text-muted-light font-medium">Think it through</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#fff8d6] text-yellow">
                <ShieldCheck size={20} className="text-amber-600" />
              </span>
              <div className="leading-tight">
                <p className="font-extrabold text-ink text-sm">Earned progress</p>
                <p className="text-xs text-muted-light font-medium">Tests + audit</p>
              </div>
            </div>
          </motion.div>
        </motion.div>

        <HeroArt />
      </div>
    </section>
  );
}
