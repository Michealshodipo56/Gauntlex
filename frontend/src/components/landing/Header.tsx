import { SignedIn, SignedOut, useUser } from "../../lib/auth";
import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { AccountMenu } from "../platform/AccountMenu";

export function Header() {
  const { isSignedIn } = useUser();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, []);
  const navLinks = [
    { label: "Curriculum", href: "/#curriculum" },
    { label: "Playground", href: isSignedIn ? "/playground" : "/#playground" },
    { label: "How it works", href: "/#how-it-works" },
    { label: "About", href: "/about" },
  ] as const;

  return (
    <header className="sticky top-0 z-50 border-b border-border-soft bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        {/* Left Side: Logo + Nav Links */}
        <div className="flex items-center gap-6 lg:gap-8">
          <Link to="/" className="shrink-0 flex items-center">
            <Logo size={32} showWordmark showTagline />
          </Link>

          {/* Nav Links */}
          <nav className="hidden items-center gap-6 md:flex lg:gap-7">
            {navLinks.map((link) =>
              link.href.startsWith("/") && !link.href.includes("#") ? (
                <Link key={link.label} to={link.href} className="text-[13px] font-medium text-slate-500 transition-colors hover:text-slate-900">
                  {link.label}
                </Link>
              ) : (
                <a key={link.label} href={link.href} className="text-[13px] font-medium text-slate-500 transition-colors hover:text-slate-900">
                  {link.label}
                </a>
              ),
            )}
          </nav>
        </div>

        {/* Right Side: Search Bar + Auth Buttons */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            to="/curriculum"
            className="hidden rounded-xl bg-lime px-3.5 py-1.5 text-xs font-bold text-ink shadow-[0_6px_16px_-8px_rgba(189,251,71,0.8)] transition-colors hover:bg-lime-bright sm:inline-flex"
          >
            Explore
          </Link>

          {/* Auth Buttons */}
          <div className="flex items-center gap-2">
            <SignedOut>
              <Link
                to="/sign-in"
                className="hidden sm:block rounded-xl border border-border bg-surface px-4 py-1.5 text-xs font-semibold text-ink shadow-2xs transition-colors hover:bg-bg"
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
              <AccountMenu />
            </SignedIn>
          </div>

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-gray-800 md:hidden"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="landing-mobile-menu" className="page-enter border-t border-gray-200 px-4 pb-4 md:hidden bg-white">
          <div className="flex flex-col gap-1 pt-3">
            {navLinks.map((link) =>
              link.href.startsWith("/") && !link.href.includes("#") ? (
                <Link key={link.label} to={link.href} onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-800">
                  {link.label}
                </Link>
              ) : (
                <a key={link.label} href={link.href} onClick={() => setMenuOpen(false)} className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-800">
                  {link.label}
                </a>
              ),
            )}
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
              <AccountMenu onNavigate={() => setMenuOpen(false)} />
            </div>
          </SignedIn>
        </div>
      )}
    </header>
  );
}
