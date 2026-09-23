import { Link } from "react-router-dom";
import { Search, Bell, Menu, X } from "lucide-react";
import { useState } from "react";
import { Logo } from "../landing/Logo";
import { useUser, UserButton } from "@clerk/clerk-react";
import { calculateStreak } from "../../lib/curriculum";
import { useCurriculumProgress } from "../../lib/useCurriculumProgress";
import { getProfileImage } from "../../lib/userProfile";

interface TopNavProps {
  showSidebar: boolean;
  onToggleSidebar?: () => void;
  isSimulatedLoggedIn?: boolean;
  streakDays?: number;
}

export function TopNav({ showSidebar, onToggleSidebar, isSimulatedLoggedIn, streakDays }: TopNavProps) {
  const { isSignedIn, user } = useUser();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const progress = useCurriculumProgress();

  const loggedIn = isSignedIn || isSimulatedLoggedIn;
  const actualStreak = streakDays ?? calculateStreak(progress);
  const profileImage = getProfileImage(user);

  const NAV_ITEMS = ["Curriculum", "Playground", "For Programs", "About"];
  const navTarget = (item: string) =>
    item === "Playground" ? "/playground" : item === "About" ? "/about" : item === "Curriculum" ? "/curriculum" : `/#${item.toLowerCase().replace(" ", "-")}`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border-soft bg-surface/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left Section: Logo (if sidebar hidden) + Nav Links */}
        <div className="flex items-center gap-6 lg:gap-8">
          {/* Mobile Sidebar Toggle or Logo */}
          <div className="flex items-center gap-2">
            {!showSidebar && (
              <Link to="/" className="shrink-0 flex items-center">
                <Logo size={28} showWordmark showTagline />
              </Link>
            )}
            {showSidebar && (
              <button
                type="button"
                onClick={onToggleSidebar}
                className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <Menu size={20} />
              </button>
            )}
          </div>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-2">
            {NAV_ITEMS.map((item) => {
              const isActive = item === "Playground";
              return (
                <Link
                  key={item}
                  to={navTarget(item)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-[#EEE9FF] text-[#6A30FF] font-bold"
                      : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                  }`}
                >
                  {item}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Section: Search + Notifications + Streak + Profile / Auth */}
        <div className="flex items-center gap-3">
          {/* Search Input */}
          <div className="hidden sm:flex items-center w-48 md:w-64">
            <label className="flex w-full items-center gap-2 rounded-xl bg-bg px-3.5 py-1.5 text-xs text-muted transition-all focus-within:bg-surface focus-within:ring-1 focus-within:ring-border border border-slate-200/60">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input
                type="text"
                placeholder="Search tasks, languages, topics..."
                className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
              />
              <kbd className="shrink-0 rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-mono text-slate-600">
                ⌘ K
              </kbd>
            </label>
          </div>

          {/* Notification Bell */}
          <Link
            to="/notifications"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-surface text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shadow-2xs"
            title="Notifications"
          >
            <Bell size={16} />
          </Link>

          {/* Streak Widget */}
          <div className="flex items-center gap-1.5 rounded-xl bg-[#E9FFC1] px-3 py-1.5 text-xs font-extrabold text-[#11121B] shadow-2xs">
            <span>{actualStreak} {actualStreak === 1 ? "day" : "days"} streak</span>
            <span className="text-sm">🔥</span>
          </div>

          {/* Profile / Auth Section */}
          <div>
            {loggedIn ? (
              <div className="flex items-center gap-2">
                {isSignedIn ? (
                  <UserButton afterSignOutUrl="/" />
                ) : (
                  <img
                    src={profileImage || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80"}
                    alt="Profile"
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 rounded-full object-cover border-2 border-[#6A30FF]"
                  />
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/sign-in"
                  className="rounded-xl border border-slate-300 bg-surface px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/sign-up"
                  className="rounded-xl bg-[#6A30FF] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#6332F6] transition-colors shadow-xs"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg p-1.5 text-slate-700 md:hidden"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-200 bg-surface px-4 py-3 md:hidden space-y-2">
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item}
                to={navTarget(item)}
                className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                {item}
              </Link>
            ))}
          </nav>
          {!loggedIn && (
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <Link
                to="/sign-in"
                className="flex-1 rounded-xl border border-slate-300 py-2 text-center text-xs font-semibold text-slate-800"
              >
                Log in
              </Link>
              <Link
                to="/sign-up"
                className="flex-1 rounded-xl bg-[#6A30FF] py-2 text-center text-xs font-semibold text-white"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
