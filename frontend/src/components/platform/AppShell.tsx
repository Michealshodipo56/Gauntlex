import { Bell, BookOpen, FileText, LogOut, Menu, Search, Settings, User, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthActions, useUser } from "../../lib/auth";
import { Sidebar } from "../playground/Sidebar";
import { calculateStreak, curriculum } from "../../lib/curriculum";
import { useCurriculumProgress } from "../../lib/useCurriculumProgress";
import { useApi } from "../../lib/useApi";
import { getProfileImage } from "../../lib/userProfile";

type NoteSearch = { id: string; title: string; content: string; folder: string };
type SearchResult = { id: string; title: string; detail: string; to: string; kind: "task" | "note" };

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeResult, setActiveResult] = useState(0);
  const [notes, setNotes] = useState<NoteSearch[]>([]);
  const [unread, setUnread] = useState(0);
  const api = useApi();
  const navigate = useNavigate();
  const { signOut } = useAuthActions();
  const { user } = useUser();
  const searchRef = useRef<HTMLInputElement>(null);
  const streak = calculateStreak(useCurriculumProgress());
  const profileImage = getProfileImage(user);

  useEffect(() => {
    let mounted = true;
    Promise.all([api<{ notes: NoteSearch[] }>("/api/notes"), api<{ unread: number }>("/api/notifications?limit=1")])
      .then(([noteData, notificationData]) => { if (mounted) { setNotes(noteData.notes || []); setUnread(notificationData.unread || 0); } })
      .catch(() => undefined);
    const refresh = () => api<{ unread: number }>("/api/notifications?limit=1").then(data => setUnread(data.unread || 0)).catch(() => undefined);
    window.addEventListener("gauntlex-notifications-changed", refresh);
    return () => { mounted = false; window.removeEventListener("gauntlex-notifications-changed", refresh); };
  }, [api]);

  useEffect(() => {
    if (!user || !profileImage) return;
    api<{ username:string; displayName:string; email:string; avatarUrl:string; bio:string; publicProfile:boolean; showProgress:boolean }>("/api/me/profile")
      .then((profile) => {
        if (profile.avatarUrl === profileImage) return;
        return api("/api/me/profile", {
          method: "PUT",
          body: JSON.stringify({
            ...profile,
            username: profile.username || user.username || user.primaryEmailAddress?.emailAddress.split("@")[0] || "",
            displayName: profile.displayName || user.fullName || user.firstName || "Learner",
            email: user.primaryEmailAddress?.emailAddress || profile.email || "",
            avatarUrl: profileImage,
          }),
        });
      })
      .catch(() => undefined);
  }, [api, profileImage, user]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape") { setQuery(""); setProfileOpen(false); }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const results = useMemo<SearchResult[]>(() => {
    const value = query.trim().toLowerCase();
    if (!value) return [];
    const tasks = curriculum.filter(item => `${item.title} ${item.description} ${item.track} ${item.language}`.toLowerCase().includes(value)).slice(0, 6).map(item => ({ id: `task-${item.slug}`, title: item.title, detail: `${item.track} · ${item.language}`, to: `/tasks/${item.slug}`, kind: "task" as const }));
    const matchingNotes = notes.filter(note => `${note.title} ${note.content} ${note.folder}`.toLowerCase().includes(value)).slice(0, 4).map(note => ({ id: `note-${note.id}`, title: note.title, detail: `Notebook · ${note.folder}`, to: `/notebook?note=${note.id}`, kind: "note" as const }));
    return [...tasks, ...matchingNotes];
  }, [notes, query]);
  const chooseResult = (result: SearchResult) => { setQuery(""); navigate(result.to); };
  const displayName = user?.fullName || user?.username || user?.primaryEmailAddress?.emailAddress || "Learner";

  return <div className="min-h-screen bg-[#F6F7FA] font-sans text-ink">
    <div className="fixed inset-y-0 left-0 hidden w-[208px] border-r border-slate-200/80 bg-white lg:block"><Sidebar className="!w-[208px]"/></div>
    {menuOpen && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs"/><div className="relative h-dvh max-h-dvh w-64 overflow-y-auto overscroll-contain bg-white"><Sidebar className="!static !h-dvh !max-h-dvh !w-64 !pb-8"/></div></div>}
    <div className="flex min-h-screen flex-col lg:ml-[208px]">
      <header className="sticky top-0 z-30 border-b border-slate-200/50 bg-[#F6F7FA]/95 backdrop-blur-md"><div className="mx-auto flex h-[62px] max-w-[1600px] items-center justify-between gap-4 px-4 py-2 sm:px-[26px]">
        <div className="relative flex max-w-[520px] flex-1 items-center gap-3"><button onClick={() => setMenuOpen(value => !value)} aria-label="Open navigation" className="rounded-xl p-2 text-slate-600 hover:bg-slate-200/60 lg:hidden">{menuOpen ? <X size={20}/> : <Menu size={20}/>}</button><label className="flex w-full items-center gap-2 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-slate-400 shadow-2xs"><Search size={15}/><input ref={searchRef} value={query} onChange={event => { setQuery(event.target.value); setActiveResult(0); }} onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); setActiveResult(value => Math.min(results.length - 1, value + 1)); } if (event.key === "ArrowUp") { event.preventDefault(); setActiveResult(value => Math.max(0, value - 1)); } if (event.key === "Enter" && results[activeResult]) chooseResult(results[activeResult]); }} className="w-full bg-transparent text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400" placeholder="Search tasks, topics, notes..."/><kbd className="hidden rounded-md border border-slate-200/60 bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500 sm:block">⌘ K</kbd></label>
          {query && <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">{results.length ? results.map((result,index) => <button key={result.id} onMouseEnter={() => setActiveResult(index)} onClick={() => chooseResult(result)} className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${index === activeResult ? "bg-violet-soft" : "hover:bg-slate-50"}`}>{result.kind === "task" ? <BookOpen size={17} className="text-violet-strong"/> : <FileText size={17} className="text-emerald-600"/>}<span className="min-w-0"><b className="block truncate text-xs text-slate-900">{result.title}</b><small className="text-[10px] text-slate-400">{result.detail}</small></span></button>) : <p className="p-5 text-center text-xs text-slate-400">No matching tasks or notes.</p>}</div>}
        </div>
        <div className="flex shrink-0 items-center gap-2.5"><Link to="/notifications" aria-label={`${unread} unread notifications`} className="relative grid h-9 w-9 place-items-center rounded-xl border border-slate-200/80 bg-white text-slate-700 shadow-2xs"><Bell size={16}/>{unread > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white"/>}</Link><div className="hidden items-center gap-1.5 rounded-xl border border-[#BDFB47]/50 bg-[#EAFFA9] px-3.5 py-2 text-xs font-extrabold sm:flex">{streak} {streak === 1 ? "day" : "days"} streak 🔥</div><div className="relative"><button onClick={() => setProfileOpen(value => !value)} className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-violet-bright text-sm font-black text-white" aria-label="Open profile menu">{profileImage ? <img src={profileImage} alt={`${displayName}'s profile`} className="h-full w-full object-cover" referrerPolicy="no-referrer"/> : displayName.charAt(0).toUpperCase()}</button>{profileOpen && <div className="absolute right-0 top-12 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl"><div className="border-b border-slate-100 p-3"><p className="truncate text-sm font-black">{displayName}</p><p className="mt-1 truncate text-[11px] text-slate-400">{user?.primaryEmailAddress?.emailAddress}</p></div><Link to="/settings" onClick={() => setProfileOpen(false)} className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold hover:bg-slate-50"><User size={16}/>Manage account</Link><Link to="/settings" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold hover:bg-slate-50"><Settings size={16}/>Settings</Link><button onClick={() => void signOut({ redirectUrl: "/" })} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50"><LogOut size={16}/>Log out</button></div>}</div></div>
      </div></header>
      <div className="flex-1">{children}</div>
    </div>
  </div>;
}
