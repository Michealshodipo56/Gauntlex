import { SignedIn, SignedOut, UserButton } from "@clerk/clerk-react";
import { Menu, Search, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "./Logo";

const NAV_LINKS = ["Curriculum", "Playground", "For Programs", "About"];

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border-soft bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left Side: Logo + Nav Links */}
        <div className="flex items-center gap-6 lg:gap-8">
          <a href="#top" className="shrink-0 flex items-center">
            <Logo size={32} showWordmark showTagline />
          </a>

          {/* Nav Links */}
          <nav className="hidden items-center gap-6 md:flex lg:gap-7">
            {NAV_LINKS.map((link) => {
              if (link === "Playground") {
                return (
                  <Link
                    key={link}
                    to="/playground"
                    className="text-[13px] font-medium text-slate-500 transition-colors hover:text-slate-900"
                  >
                    {link}
                  </Link>
                );
              }
              return (
                <a
                  key={link}
                  href="#"
                  className="text-[13px] font-medium text-slate-500 transition-colors hover:text-slate-900"
                >
                  {link}
                </a>
              );
            })}
          </nav>
        </div>

        {/* Right Side: Search Bar + Auth Buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Search Bar */}
          <div className="hidden sm:flex items-center w-52 md:w-60 lg:w-72">
            <label className="flex w-full items-center gap-2 rounded-xl bg-bg px-3.5 py-1.5 text-xs text-muted transition-colors focus-within:bg-surface focus-within:ring-1 focus-within:ring-border">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input
                type="text"
                placeholder="Search tasks, languages, topics..."
                className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
              />
            </label>
          </div>

          {/* Auth Buttons */}
          <div className="flex items-center gap-2">
            <SignedOut>
              <Link
                to="/sign-in"
                className="rounded-xl border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-ink shadow-2xs transition-colors hover:bg-bg"
              >
                Log in
              </Link>
              <Link
                to="/sign-up"
                className="rounded-xl bg-violet-bright px-4.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-violet-strong"
              >
                Sign Up
              </Link>
            </SignedOut>
            <SignedIn>
              <Link
                to="/dashboard"
                className="px-2 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:text-black"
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
            className="rounded-lg p-2 text-gray-800 md:hidden"
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-gray-200 px-4 pb-4 sm:hidden bg-white">
          <div className="flex flex-col gap-1 pt-3">
            {NAV_LINKS.map((link) => {
              if (link === "Playground") {
                return (
                  <Link
                    key={link}
                    to="/playground"
                    className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-800"
                  >
                    {link}
                  </Link>
                );
              }
              return (
                <a key={link} href="#" className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-800">
                  {link}
                </a>
              );
            })}
          </div>
          <SignedOut>
            <div className="mt-3 flex gap-3">
              <Link
                to="/sign-in"
                className="flex-1 rounded-xl border border-gray-200/90 bg-white px-4 py-2 text-center text-xs font-semibold text-gray-800 shadow-2xs"
              >
                Log in
              </Link>
              <Link
                to="/sign-up"
                className="flex-1 rounded-xl bg-[#6A30FF] px-4 py-2 text-center text-xs font-semibold text-white shadow-xs"
              >
                Sign Up
              </Link>
            </div>
          </SignedOut>
          <SignedIn>
            <div className="mt-3 flex items-center gap-3">
              <Link
                to="/dashboard"
                className="flex-1 rounded-xl border border-gray-200/90 bg-white px-4 py-2 text-center text-xs font-semibold text-gray-800 shadow-2xs"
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

