import { Bell, Menu, Search, X } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Sidebar } from "../playground/Sidebar";
import { calculateStreak } from "../../lib/curriculum";
import { useCurriculumProgress } from "../../lib/useCurriculumProgress";

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const streak = calculateStreak(useCurriculumProgress());
  return (
    <div className="min-h-screen bg-[#F6F7FA] text-ink font-sans">
      <div className="hidden lg:block fixed inset-y-0 left-0 w-[208px] bg-white border-r border-slate-200/80">
        <Sidebar className="!w-[208px]" />
      </div>
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs"
          />
          <div className="relative h-dvh max-h-dvh w-64 overflow-y-auto overscroll-contain bg-white">
            <Sidebar className="!static !h-dvh !max-h-dvh !w-64 !pb-8" />
          </div>
        </div>
      )}
      <div className="lg:ml-[208px] flex flex-col min-h-screen">
        <header className="sticky top-0 z-30 bg-[#F6F7FA]/90 backdrop-blur-md">
          <div className="mx-auto flex h-[58px] max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-[26px] py-2">
            <div className="flex items-center gap-3 flex-1 max-w-[460px]">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-200/60 lg:hidden"
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>

              {/* Search Bar matching reference image */}
              <label className="flex w-full items-center gap-2 rounded-xl bg-white border border-slate-200/70 px-3 py-2 text-slate-400 shadow-2xs">
                <Search size={15} className="text-slate-400 shrink-0" />
                <input
                  className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400 font-medium"
                  placeholder="Search tasks, languages, topics..."
                />
                <kbd className="hidden rounded-md bg-slate-100 border border-slate-200/60 px-2 py-0.5 text-[10px] font-medium text-slate-500 sm:block shrink-0">
                  ⌘ K
                </kbd>
              </label>
            </div>

            {/* Right actions matching reference image */}
            <div className="flex items-center gap-3 shrink-0">
              <Link to="/notifications" aria-label="Open notifications" className="relative grid h-9 w-9 place-items-center rounded-xl border border-slate-200/80 bg-white text-slate-700 shadow-2xs hover:bg-slate-50 transition-all">
                <Bell size={16} />
                <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-[#6A30FF]" />
              </Link>
              <div className="flex items-center gap-1.5 rounded-xl bg-[#EAFFA9] border border-[#BDFB47]/50 px-3.5 py-2 text-xs font-extrabold text-[#11121B] shadow-2xs">
                <span>{streak} {streak === 1 ? "day" : "days"} streak</span>
                <span className="text-sm">🔥</span>
              </div>
            </div>
          </div>
        </header>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
