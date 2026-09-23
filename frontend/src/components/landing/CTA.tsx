import { useUser } from "@clerk/clerk-react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import ctaLaptop from "../../assets/laptop.webp";

export function CTA() {
  const { isSignedIn } = useUser();

  return (
    <section className="mx-4 sm:mx-8 lg:mx-auto lg:max-w-7xl mb-8">
      <div className="relative overflow-hidden rounded-3xl bg-editor px-6 py-8 sm:px-12 sm:py-10 text-white shadow-2xl border border-editor-border">
        {/* Background ambient lighting */}
        <div className="pointer-events-none absolute -top-20 -left-20 h-80 w-80 rounded-full bg-violet-bright/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-1/4 h-80 w-80 rounded-full bg-lime/20 blur-3xl" />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Column (Heading, Text, CTA buttons) */}
          <div className="lg:col-span-6">
            <p className="mb-2 text-xs font-bold tracking-[0.18em] text-gray-400 uppercase">
              YOUR NEXT SKILL STARTS HERE
            </p>
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
              Ready to take on the challenge?
            </h2>
            <p className="mt-4 max-w-md text-sm sm:text-base text-gray-400 leading-relaxed">
              Join thousands of learners building real skills with Gauntlex.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link
                  to={isSignedIn ? "/dashboard" : "/sign-up"}
                  className="flex items-center gap-2.5 rounded-xl bg-lime px-7 py-3.5 text-sm font-bold text-ink shadow-[0_8px_20px_-6px_rgba(189,251,71,0.75)] hover:bg-lime-bright transition-all"
                >
                  {isSignedIn ? "Go to Dashboard" : "Get Started Free"} <ArrowRight size={17} strokeWidth={2.5} />
                </Link>
              </motion.div>
              <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                <Link
                  to="/curriculum"
                  className="flex items-center gap-2.5 rounded-xl border border-gray-700 bg-white/[0.04] px-6 py-3.5 text-sm font-bold text-white transition-all hover:bg-white/[0.08]"
                >
                  <span className="flex h-4 w-4 items-center justify-center rounded-full border border-white/60">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  Explore Curriculum
                </Link>
              </motion.div>
            </div>
          </div>

          {/* Right Column — laptop graphic */}
          <div className="relative flex items-center justify-center lg:justify-end lg:col-span-6">
            <img
              src={ctaLaptop}
              alt="Gauntlex laptop — Build, Think, Prove, Repeat"
              className="w-full max-w-[600px] select-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
