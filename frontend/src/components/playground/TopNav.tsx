import { Link } from "react-router-dom";
import { Bell, Menu } from "lucide-react";
import { Logo } from "../landing/Logo";
import { useUser } from "../../lib/auth";
import { calculateStreak } from "../../lib/curriculum";
import { useCurriculumProgress } from "../../lib/useCurriculumProgress";
import { getProfileImage } from "../../lib/userProfile";
import { AccountMenu } from "../platform/AccountMenu";

interface TopNavProps {
  showSidebar: boolean;
  onToggleSidebar?: () => void;
  isSimulatedLoggedIn?: boolean;
  streakDays?: number;
}

export function TopNav({ showSidebar, onToggleSidebar, isSimulatedLoggedIn, streakDays }: TopNavProps) {
  const { isSignedIn, user } = useUser();
  const progress = useCurriculumProgress();

  const loggedIn = isSignedIn || isSimulatedLoggedIn;
  const actualStreak = streakDays ?? calculateStreak(progress);
  const profileImage = getProfileImage(user);

  const NAV_ITEMS = ["Curriculum", "Playground", "About"];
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
                aria-label="Open navigation"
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
          {/* Notification Bell */}
          <Link
            to="/notifications"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-surface text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shadow-2xs"
            title="Notifications" aria-label="Notifications"
          >
            <Bell size={16} />
          </Link>

          {/* Streak Widget */}
          <div className="hidden sm:flex items-center gap-1.5 rounded-xl bg-[#E9FFC1] px-3 py-1.5 text-xs font-extrabold text-[#11121B] shadow-2xs">
            <span>{actualStreak} {actualStreak === 1 ? "day" : "days"} streak</span>
            <span className="text-sm">🔥</span>
          </div>

          {/* Profile / Auth Section */}
          <div>
            {loggedIn ? (
              <div className="flex items-center gap-2">
                {isSignedIn ? (
                  <AccountMenu />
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

        </div>
      </div>
    </header>
  );
}
