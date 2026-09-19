import { motion } from "framer-motion";
import { ArrowRight, Box, Play, Star, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { CategoryPills } from "./CategoryPills";
import { HeroArt } from "./HeroArt";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0 },
};

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden pt-12 pb-16 lg:pt-16">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 lg:grid-cols-2 lg:gap-8 lg:px-8">
        <motion.div
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: 0.12, delayChildren: 0.1 }}
          className="max-w-xl"
        >
          {/* Top Badge */}
          <motion.div variants={fadeUp} transition={{ duration: 0.6 }} className="relative mb-6 inline-block">
            <span className="relative z-10 inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white/90 px-4 py-1 text-xs font-bold tracking-wider text-gray-800 uppercase shadow-2xs">
              <span className="text-gray-400">·</span>
              PROJECT-BASED LEARNING
              <span className="text-gray-400">·</span>
            </span>
            <span className="pointer-events-none absolute -inset-x-2 -inset-y-1">
              <svg viewBox="0 0 240 36" fill="none" className="h-full w-full">
                <path d="M4 14C10 6 18 10 22 16" stroke="#6001ff" strokeWidth="2" strokeLinecap="round" />
                <path d="M218 8C224 4 230 8 234 14" stroke="#6001ff" strokeWidth="2" strokeLinecap="round" />
                <path d="M222 22C226 26 232 24 236 20" stroke="#6001ff" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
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
              <span className="relative z-10 text-black">future.</span>
              {/* Hand-drawn marker underline under future (matches reference) */}
              <span
                aria-hidden
                className="pointer-events-none absolute -bottom-3 left-0 w-full -rotate-[3.5deg]"
              >
                <svg
                  viewBox="0 0 148 14"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-3.5 w-full"
                  preserveAspectRatio="none"
                >
                  {/* Top stroke of the double marker underline */}
                  <path
                    d="M2 4.5C16 1.8 31 6.8 46 3.6C61 0.6 76 6.2 91 3.2C106 0.4 121 5.4 135 2.8C139.5 2 143.5 3.2 146 3.8"
                    stroke="#6001ff"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Bottom overlapping stroke — slightly offset for marker texture */}
                  <path
                    d="M4 8.8C19 5.6 34 11.2 49 7.6C64 4.2 79 10.4 94 7C109 3.8 124 9.6 138 6.8C141.5 6.1 144.5 7.2 146.5 7.8"
                    stroke="#6001ff"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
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
