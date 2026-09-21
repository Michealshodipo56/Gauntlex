import { Link, useLocation } from "react-router-dom";
import {
  Home,
  BookOpen,
  Play,
  Sparkles,
  ShieldAlert,
  BarChart3,
  Users,
  Settings,
  Crown,
  ChevronRight
} from "lucide-react";
import { Logo } from "../landing/Logo";
import { useClerk, useUser } from "@clerk/clerk-react";

interface SidebarProps {
  onSignOut?: () => void;
  className?: string;
}

export function Sidebar({ className = "" }: SidebarProps) {
  const location = useLocation();
  const { user } = useUser();
  const { signOut } = useClerk();

  const NAV_ITEMS = [
    { name: "Home", path: "/dashboard", icon: Home },
    { name: "Curriculum", path: "/curriculum", icon: BookOpen },
    { name: "Playground", path: "/playground", icon: Play },
    { name: "AI Guide", path: "/ai-guide", icon: Sparkles },
    { name: "AI Auditor", path: "/ai-auditor", icon: ShieldAlert },
    { name: "Progress", path: "/progress", icon: BarChart3 },
    { name: "Community", path: "/community", icon: Users },
    { name: "Settings", path: "/settings", icon: Settings },
  ];

  const userName = user?.fullName || user?.username || "Alex Johnson";
  const userHandle = user?.primaryEmailAddress?.emailAddress
    ? `@${user.primaryEmailAddress.emailAddress.split("@")[0]}`
    : "@alex";
  const userAvatar = user?.imageUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80";

  return (
    <aside className={`sticky top-0 h-screen w-64 shrink-0 flex flex-col justify-between border-r border-border-soft bg-surface px-4 py-5 font-sans overflow-y-auto z-30 ${className}`}>
      <div className="space-y-6">
        {/* Top Logo */}
        <div className="px-2">
          <Link to="/">
            <Logo size={32} showWordmark showTagline />
          </Link>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (item.name === "Playground" && location.pathname === "/playground");

            return (
              <Link
                key={item.name}
                to={item.path}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-[#BDFB47] text-[#11121B] shadow-xs font-bold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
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
        {/* Banner Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-violet-soft to-purple-100 p-4 border border-violet-100">
          <div className="absolute top-2 right-2 text-violet-600">
            <Crown size={20} strokeWidth={2.5} />
          </div>
          {/* Organic shape background accent */}
          <div className="absolute -bottom-8 -right-8 h-24 w-24 rounded-full bg-[#6A30FF] opacity-80 blur-xs" />
          
          <p className="relative z-10 font-black text-sm text-[#11121B] leading-snug pr-4">
            Same Curriculum.
            <br />
            A Brighter You.
          </p>
        </div>

        {/* User Profile item */}
        <div className="flex items-center justify-between rounded-xl p-2 transition-colors hover:bg-slate-100">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <img
              src={userAvatar}
              alt={userName}
              className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-slate-900">{userName}</p>
              <p className="truncate text-[11px] text-slate-500">{userHandle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
