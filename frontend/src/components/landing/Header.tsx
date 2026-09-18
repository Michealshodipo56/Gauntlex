import { SignedIn, SignedOut, UserButton } from "@clerk/clerk-react";
import { motion } from "framer-motion";
import { Menu, Search, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "./Logo";

const NAV_LINKS = ["Curriculum", "Playground", "For Programs", "About"];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-gray-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 lg:px-8">
        {/* Logo with tagline */}
        <a href="#top" className="shrink-0">
          <Logo size={32} showWordmark showTagline />
        </a>

        {/* Center Nav Links */}
        <nav className="hidden items-center gap-7 lg:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link}
              href="#"
              className="text-sm font-semibold text-gray-700 transition-colors hover:text-black"
            >
              {link}
            </a>
          ))}
        </nav>

        {/* Search Bar */}
        <div className="hidden flex-1 items-center justify-center px-2 md:flex lg:max-w-xs">
          <label className="flex w-full items-center gap-2 rounded-full border border-gray-200 bg-[#f4f5f7] px-3.5 py-1.5 text-xs text-gray-500 transition-colors focus-within:border-gray-300 focus-within:bg-white">
            <Search size={14} className="shrink-0 text-gray-400" />
            <input
              type="text"
              placeholder="Search tasks, languages, topics..."
              className="w-full bg-transparent text-xs text-gray-900 outline-none placeholder:text-gray-400"
            />
          </label>
        </div>

        {/* Auth Buttons */}
        <div className="hidden items-center gap-3 sm:flex">
          <SignedOut>
            <Link
              to="/sign-in"
              className="rounded-full border border-gray-200 bg-gray-50/80 px-4 py-1.5 text-xs font-bold text-gray-800 transition-colors hover:bg-gray-100 hover:text-black"
            >
              Log in
            </Link>
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Link
                to="/sign-up"
                className="block rounded-lg bg-[#6001ff] px-4 py-1.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#5200db]"
              >
                Sign Up
              </Link>
            </motion.div>
          </SignedOut>
          <SignedIn>
            <Link
              to="/dashboard"
              className="px-2 py-1.5 text-xs font-bold text-gray-800 transition-colors hover:text-black"
            >
              Dashboard
            </Link>
            <UserButton afterSignOutUrl="/" />
          </SignedIn>
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="rounded-lg p-2 text-gray-800 sm:hidden"
          aria-label="Toggle menu"
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-gray-200 px-4 pb-4 sm:hidden bg-white">
          <div className="flex flex-col gap-1 pt-3">
            {NAV_LINKS.map((link) => (
              <a key={link} href="#" className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-800">
                {link}
              </a>
            ))}
          </div>
          <SignedOut>
            <div className="mt-3 flex gap-3">
              <Link
                to="/sign-in"
                className="flex-1 rounded-full border border-gray-200 px-4 py-2 text-center text-xs font-bold text-gray-800"
              >
                Log in
              </Link>
              <Link
                to="/sign-up"
                className="flex-1 rounded-full bg-[#6001ff] px-4 py-2 text-center text-xs font-bold text-white"
              >
                Sign Up
              </Link>
            </div>
          </SignedOut>
          <SignedIn>
            <div className="mt-3 flex items-center gap-3">
              <Link
                to="/dashboard"
                className="flex-1 rounded-full border border-gray-200 px-4 py-2 text-center text-xs font-bold text-gray-800"
              >
                Dashboard
              </Link>
              <UserButton afterSignOutUrl="/" />
            </div>
          </SignedIn>
        </div>
      )}
    </header>
  );
}

