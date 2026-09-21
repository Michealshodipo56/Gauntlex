import { Bell, Menu, Search, X } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { UserButton } from "@clerk/clerk-react";
import { Sidebar } from "../playground/Sidebar";

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  return <div className="min-h-screen bg-bg text-ink">
    <div className="hidden lg:block fixed inset-y-0 left-0 w-64"><Sidebar /></div>
    {menuOpen && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-slate-950/30" /><div className="relative h-full w-72"><Sidebar /></div></div>}
    <div className="lg:ml-64">
      <header className="sticky top-0 z-30 border-b border-border-soft bg-surface/90 backdrop-blur-xl">
        <div className="mx-auto flex h-18 max-w-[1600px] items-center gap-3 px-4 sm:px-7">
          <button onClick={() => setMenuOpen(v => !v)} className="rounded-xl p-2 text-slate-600 lg:hidden">{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button>
          <nav className="hidden items-center gap-1 text-sm font-medium text-slate-500 md:flex"><a href="/curriculum" className="rounded-lg px-3 py-2 hover:bg-violet-soft hover:text-violet-strong">Curriculum</a><a href="/playground" className="rounded-lg px-3 py-2 hover:bg-violet-soft hover:text-violet-strong">Playground</a><a href="/#programs" className="rounded-lg px-3 py-2 hover:bg-violet-soft hover:text-violet-strong">For Programs</a><a href="/#about" className="rounded-lg px-3 py-2 hover:bg-violet-soft hover:text-violet-strong">About</a></nav>
          <label className="ml-auto flex max-w-xl flex-1 items-center gap-2 rounded-xl bg-[#f5f4f8] px-4 py-2.5 text-sm text-slate-400"><Search size={17}/><input className="w-full bg-transparent outline-none placeholder:text-slate-400" placeholder="Search tasks, languages, topics..." /><kbd className="hidden rounded bg-white px-1.5 py-0.5 text-xs text-slate-500 sm:block">⌘ K</kbd></label>
          <button className="hidden h-11 w-11 place-items-center rounded-xl border border-border bg-white text-slate-700 shadow-sm sm:grid"><Bell size={18}/></button>
          <div className="hidden rounded-xl bg-lime-soft px-4 py-2.5 text-sm font-bold sm:block">12 day streak 🔥</div><UserButton afterSignOutUrl="/" />
        </div>
      </header>
      {children}
    </div>
  </div>;
}
