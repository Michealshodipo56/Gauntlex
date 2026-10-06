import { Link, useLocation } from "react-router-dom";
import {
  Home,
  BookOpen,
  Play,
  NotebookPen,
  Bell,
  BarChart3,
  Users,
  Settings,
  ChevronRight
} from "lucide-react";
import { Logo } from "../landing/Logo";
import { CrownDoodle } from "../landing/Doodles";
import { useAuthActions, useUser } from "../../lib/auth";
import boyAvatar from "../../assets/boy.webp";
import { getProfileImage } from "../../lib/userProfile";

interface SidebarProps {
  onSignOut?: () => void;
  onNavigate?: () => void;
  className?: string;
}

export function Sidebar({ className = "", onNavigate }: SidebarProps) {
  const location = useLocation();
  const { user } = useUser();
  const { signOut } = useAuthActions();

  const NAV_ITEMS = [
    { name: "Home", path: "/dashboard", icon: Home },
    { name: "Curriculum", path: "/curriculum", icon: BookOpen },
    { name: "Playground", path: "/playground", icon: Play },
    { name: "Notebook", path: "/notebook", icon: NotebookPen },
    { name: "Notifications", path: "/notifications", icon: Bell },
    { name: "Progress", path: "/progress", icon: BarChart3 },
    { name: "Community", path: "/community", icon: Users },
    { name: "Settings", path: "/settings", icon: Settings },
  ];

  const userName = user?.fullName || user?.username || "Alex Johnson";
  const userHandle = user?.primaryEmailAddress?.emailAddress
    ? `@${user.primaryEmailAddress.emailAddress.split("@")[0]}`
    : "@alex";
  const userAvatar = getProfileImage(user) || boyAvatar;

  return (
    <aside className={`sticky top-0 h-dvh max-h-dvh w-[208px] shrink-0 flex flex-col justify-between gap-6 overscroll-contain border-r border-slate-200/80 bg-white px-4 py-5 font-sans overflow-y-auto z-30 ${className}`}>
      <div className="space-y-5">
        {/* Top Logo */}
        <div className="px-1">
          <Link to="/" onClick={onNavigate} className="block min-w-0">
            <Logo size={28} showWordmark showTagline className="max-w-full" />
          </Link>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (item.name === "Home" && location.pathname === "/");

            return (
              <Link
                key={item.name}
                to={item.path}
                onClick={onNavigate}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-[#BDFB47] text-[#11121B] font-bold shadow-2xs"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                }`}
              >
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
      </div>

      {/* Bottom Section */}
      <div className="space-y-4 pt-4">
        {/* Banner Card matching reference image */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#F5F3FF] to-[#EBE4FF] p-3 border border-purple-100/60 shadow-2xs">
          <div className="relative z-10">
            <p className="font-extrabold text-xs text-[#11121B] leading-tight">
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
            <img
              src={userAvatar}
              alt={userName}
              referrerPolicy="no-referrer"
              className="h-8 w-8 shrink-0 rounded-full object-cover border border-slate-200 shadow-2xs"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-bold text-slate-900">{userName}</p>
              <p className="truncate text-[10px] text-slate-500 font-medium">{userHandle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            title="Sign out"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
