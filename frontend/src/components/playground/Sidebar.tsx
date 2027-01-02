import { Link, useLocation } from "react-router-dom";
import {
  Home,
  BookOpen,
  Compass,
  Play,
  NotebookPen,
  Bell,
  BarChart3,
  Users,
  Settings,
  LogOut,
} from "lucide-react";
import { Logo } from "../landing/Logo";
import { CrownDoodle } from "../landing/Doodles";
import { useAuthActions, useUser } from "../../lib/auth";
import { motion } from "framer-motion";
import { useEffect, useId, useState } from "react";
import { useApi } from "../../lib/useApi";
import { getProfileImage } from "../../lib/userProfile";
import { findLearningPath } from "../../lib/learningPaths";
import { useLearningPaths } from "../../lib/useLearningPaths";

interface SidebarProps {
  onSignOut?: () => void;
  onNavigate?: () => void;
  className?: string;
}

export function Sidebar({ className = "", onNavigate }: SidebarProps) {
  const location = useLocation();
  const { user } = useUser();
  const { signOut } = useAuthActions();
  const navigationId = useId();
  const learning = useLearningPaths();
  const activeCourse = findLearningPath(learning.activePath);

  const NAV_ITEMS = [
    { name: "Home", path: "/dashboard", icon: Home },
    { name: "Curriculum", path: "/curriculum", icon: BookOpen },
    { name: "Explore courses", path: "/learn", icon: Compass },
    { name: "Playground", path: "/playground", icon: Play },
    { name: "Notebook", path: "/notebook", icon: NotebookPen },
    { name: "Notifications", path: "/notifications", icon: Bell },
    { name: "Progress", path: "/progress", icon: BarChart3 },
    { name: "Community", path: "/community", icon: Users },
    { name: "Settings", path: "/settings", icon: Settings },
  ];

  const api = useApi();
  const owner = user?.id || null;
  const [profile, setProfile] = useState<{owner: string; username: string; displayName: string} | null>(null);
  useEffect(() => {
    if (!owner) return;
    let active = true;
    const refresh = () => void api<{username: string; displayName: string}>("/api/me/profile")
      .then(value => { if (active) setProfile({owner, ...value}); })
      .catch(() => undefined);
    refresh();
    window.addEventListener("gauntlex-profile-changed", refresh);
    return () => { active = false; window.removeEventListener("gauntlex-profile-changed", refresh); };
  }, [api, owner]);
  const ownProfile = profile?.owner === owner ? profile : null;
  const userName = ownProfile?.displayName || user?.fullName || "Learner";
  const userHandle = ownProfile?.username && /^[a-zA-Z0-9_]{3,30}$/.test(ownProfile.username)
    ? `@${ownProfile.username}` : "Your workspace";
  const userAvatar = getProfileImage(user);

  return (
    <aside
      className={`sticky top-0 h-dvh max-h-dvh w-[208px] shrink-0 flex flex-col justify-between gap-6 overscroll-contain border-r border-slate-200/80 bg-white px-4 py-5 font-sans overflow-y-auto z-30 ${className}`}
    >
      <div className="space-y-5">
        {/* Top Logo */}
        <div className="px-1">
          <Link to="/" onClick={onNavigate} className="block min-w-0">
            <Logo size={28} showWordmark showTagline className="max-w-full" />
          </Link>
        </div>

        {/* Navigation Items */}
        <nav aria-label="Main navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              location.pathname === item.path ||
              (item.name === "Home" && location.pathname === "/");

            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={`relative isolate flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "text-[#11121B] font-bold"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`nav-${navigationId}`}
                    className="absolute inset-0 -z-10 rounded-xl bg-lime shadow-2xs"
                    transition={{ type: "spring", stiffness: 450, damping: 38 }}
                  />
                )}
                <Icon
                  size={17}
                  className={isActive ? "text-[#11121B]" : "text-slate-500"}
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <span>{item.name}</span>
              </Link>
            );
          })}
        </nav>
        {activeCourse && (
          <Link
            to="/learn"
            onClick={onNavigate}
            className="block rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
          >
            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">
              Active course
            </span>
            <span className="mt-0.5 block truncate text-xs font-bold text-slate-800">
              {activeCourse.name}
            </span>
          </Link>
        )}
      </div>

      {/* Bottom Section */}
      <div className="space-y-4 pt-4">
        {/* Banner Card matching reference image */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#F5F3FF] to-[#EBE4FF] p-3 border border-purple-100/60 shadow-2xs">
          <div className="relative z-10">
            <p className="font-hand font-bold text-xl text-[#11121B] leading-[.95] -rotate-2">
              Same
              <br />
              Curriculum.
              <br />
              A Brighter
              <br />
              You.
            </p>
          </div>
          {/* Hand-drawn Crown above text */}
          <div className="absolute top-3 right-3 text-[#11121B]">
            <CrownDoodle className="w-5 h-4" color="#11121B" />
          </div>
          {/* Organic shape background accent */}
          <div className="absolute -bottom-5 -right-5 h-16 w-16 rounded-tl-full bg-[#6A30FF]" />
        </div>

        {/* User Profile item */}
        <div className="flex items-center justify-between rounded-xl p-1.5 transition-colors hover:bg-slate-100/80">
          <div className="flex items-center gap-2.5 overflow-hidden">
            {userAvatar ? (
              <img
                src={userAvatar}
                alt={userName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 shrink-0 rounded-full object-cover border border-slate-200 shadow-2xs"
              />
            ) : (
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-soft text-xs font-black text-violet-strong">
                {userName.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold text-slate-900">
                {userName}
              </p>
              <p className="truncate text-[10px] text-slate-500 font-medium">
                {userHandle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
