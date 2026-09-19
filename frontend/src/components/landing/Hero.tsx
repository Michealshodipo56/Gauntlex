import { motion } from "framer-motion";
import { ArrowRight, Box, Play, Star, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { CategoryPills } from "./CategoryPills";
import { FutureUnderline } from "./FutureUnderline";
import { HeroArt } from "./HeroArt";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pt-6 pb-16 lg:pt-8">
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
                className="text-[13px] sm:text-[14px] font-bold tracking-[0.06em] text-gray-950 uppercase select-text"
                style={{ fontFamily: "'Comic Sans MS', 'Comic Neue', 'Chalkboard SE', cursive, sans-serif" }}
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
            className="text-5xl font-black tracking-tight text-gray-950 sm:text-6xl leading-[1.1]"
          >
            Learn new skills.
            <br />
            <span className="relative mr-2.5 inline-block px-3.5 py-0.5">
              <span
                aria-hidden
                className="absolute inset-0 -rotate-[3.5deg] rounded-xl bg-[#6001ff] shadow-sm"
              />
              <span className="relative z-10 text-white">Shape</span>
            </span>
            your{" "}
            <span className="relative inline-block px-3.5 py-0.5">
              <span
                aria-hidden
                className="absolute inset-0 -rotate-[3.5deg] rounded-xl bg-[#c6ff00]"
              />
              <span className="relative z-10 inline-block text-black">
                future.
                {/* Exact traced underline — horizontal under the letters, overlapping box edge */}
                <span className="pointer-events-none absolute top-[0.68em] left-[0.02em] right-[-0.05em] h-[0.58em]">
                  <FutureUnderline className="h-full w-full block [fill:#7551cc]" />
                </span>
              </span>
            </span>
          </motion.h1>

          {/* Description */}
          <motion.p variants={fadeUp} transition={{ duration: 0.6 }} className="mt-6 text-base sm:text-lg text-gray-600 leading-relaxed max-w-lg">
            Gauntlex is an AI-guided learning platform built on the 01-edu curriculum. Solve real tasks, get
            unstuck with an AI Guide, pass the tests, then prove your understanding with an AI Auditor.
          </motion.p>

          {/* Action Buttons */}
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-8 flex flex-wrap items-center gap-5">
            <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
              <Link
                to="/sign-up"
                className="flex items-center gap-2.5 rounded-full bg-[#c6ff00] px-7 py-3.5 font-extrabold text-black shadow-[0_8px_20px_-6px_rgba(198,255,0,0.8)] transition-all hover:bg-[#bbf000]"
              >
                Get Started Free
                <ArrowRight size={18} strokeWidth={2.5} />
              </Link>
            </motion.div>
            <motion.a
              href="#"
              whileHover={{ scale: 1.03 }}
              className="flex items-center gap-3 font-bold text-gray-900"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#6001ff] text-white shadow-md">
                <Play size={14} fill="currentColor" className="ml-0.5" />
              </span>
              Watch intro
            </motion.a>
          </motion.div>

          {/* Stats Bar */}
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="mt-10 flex flex-wrap items-center gap-8">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f4effe] text-[#6001ff]">
                <Box size={20} strokeWidth={2.2} />
              </span>
              <div className="leading-tight">
                <p className="font-extrabold text-gray-950 text-sm">01-edu</p>
                <p className="text-xs text-gray-500 font-medium">Curriculum</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f4fee7] text-[#65a30d]">
                <Users size={20} strokeWidth={2.2} />
              </span>
              <div className="leading-tight">
                <p className="font-extrabold text-gray-950 text-sm">50K+</p>
                <p className="text-xs text-gray-500 font-medium">Learners</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#fefce8] text-[#eab308]">
                <Star size={20} fill="#eab308" className="text-[#eab308]" />
              </span>
              <div className="leading-tight">
                <p className="font-extrabold text-gray-950 text-sm">4.9</p>
                <p className="text-xs text-gray-500 font-medium">(2.3K reviews)</p>
              </div>
            </div>
          </motion.div>
        </motion.div>

        <HeroArt />
      </div>

      <div className="mt-16">
        <CategoryPills />
      </div>
    </section>
  );
}
