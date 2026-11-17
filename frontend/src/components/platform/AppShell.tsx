import { Bell, BookOpen, FileText, Menu, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUser } from "../../lib/auth";
import { Sidebar } from "../playground/Sidebar";
import { calculateStreak, curriculum } from "../../lib/curriculum";
import { useCurriculumProgress } from "../../lib/useCurriculumProgress";
import { useApi } from "../../lib/useApi";
import { AccountMenu } from "./AccountMenu";
import { NavigationDrawer } from "./NavigationDrawer";
import { getProfileImage } from "../../lib/userProfile";
import {
  typescriptUnits,
  typeScriptTaskHref,
} from "../../lib/typescriptCourse";
import { pythonTaskHref, pythonUnits } from "../../lib/pythonCourse";
import { shellTaskHref, shellUnits } from "../../lib/shellCourse";
import { useLearningPaths } from "../../lib/useLearningPaths";

type NoteSearch = {
  id: string;
  title: string;
  content: string;
  folder: string;
};
type SearchResult = {
  id: string;
  title: string;
  detail: string;
  to: string;
  kind: "task" | "note";
};

export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeResult, setActiveResult] = useState(0);
  const [notes, setNotes] = useState<NoteSearch[]>([]);
  const [unread, setUnread] = useState(0);
  const api = useApi();
  const navigate = useNavigate();
  const { user } = useUser();
  const searchRef = useRef<HTMLInputElement>(null);
  const progress = useCurriculumProgress();
  const learning = useLearningPaths();
  const streak = calculateStreak(progress);
  const profileImage = getProfileImage(user);

  useEffect(() => {
    let mounted = true;
    api<{ notes: NoteSearch[] }>("/api/notes")
      .then((noteData) => {
        if (mounted) setNotes(noteData.notes || []);
      })
      .catch(() => undefined);
    const refresh = () =>
      api<{ unread: number }>("/api/notifications?limit=1")
        .then((data) => {
          if (mounted) setUnread(data.unread || 0);
        })
        .catch(() => undefined);
    void refresh();
    window.addEventListener("gauntlex-progress", refresh);
    window.addEventListener("gauntlex-notifications-changed", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("gauntlex-progress", refresh);
      window.removeEventListener("gauntlex-notifications-changed", refresh);
    };
  }, [api]);

  useEffect(() => {
    if (!user || !profileImage) return;
    api<{
      username: string;
      displayName: string;
      email: string;
      avatarUrl: string;
      bio: string;
      publicProfile: boolean;
      showProgress: boolean;
    }>("/api/me/profile")
      .then((profile) => {
        if (profile.avatarUrl === profileImage) return;
        return api("/api/me/profile", {
          method: "PUT",
          body: JSON.stringify({
            ...profile,
            username:
              profile.username ||
              user.username ||
              user.primaryEmailAddress?.emailAddress.split("@")[0] ||
              "",
            displayName:
              profile.displayName ||
              user.fullName ||
              user.firstName ||
              "Learner",
            email:
              user.primaryEmailAddress?.emailAddress || profile.email || "",
            avatarUrl: profileImage,
          }),
        });
      })
      .catch(() => undefined);
  }, [api, profileImage, user]);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape") {
        setQuery("");
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  const results = useMemo<SearchResult[]>(() => {
    const value = query.trim().toLowerCase();
    if (!value) return [];
    const tasks =
      learning.activePath === "typescript"
        ? typescriptUnits
            .filter((item) =>
              `${item.title} ${item.objective} ${item.moduleTitle}`
                .toLowerCase()
                .includes(value),
            )
            .slice(0, 6)
            .map((item) => ({
              id: `task-${item.slug}`,
              title: item.title,
              detail: `TypeScript · Module ${item.module}`,
              to: typeScriptTaskHref(item),
              kind: "task" as const,
            }))
        : learning.activePath === "shell"
          ? shellUnits
              .filter((item) =>
                `${item.title} ${item.objective} ${item.moduleTitle}`
                  .toLowerCase()
                  .includes(value),
              )
              .slice(0, 6)
              .map((item) => ({
                id: `task-${item.slug}`,
                title: item.title,
                detail: `Shell · Module ${item.module}`,
                to: shellTaskHref(item),
                kind: "task" as const,
              }))
        : learning.activePath === "python"
          ? pythonUnits
              .filter((item) =>
                `${item.title} ${item.objective} ${item.moduleTitle}`
                  .toLowerCase()
                  .includes(value),
              )
              .slice(0, 6)
              .map((item) => ({
                id: `task-${item.slug}`,
                title: item.title,
                detail: `Python · Phase ${item.module}`,
                to: pythonTaskHref(item),
                kind: "task" as const,
              }))
          : curriculum
              .filter((item) =>
                `${item.title} ${item.description} ${item.track} ${item.language}`
                  .toLowerCase()
                  .includes(value),
              )
              .slice(0, 6)
              .map((item) => ({
                id: `task-${item.slug}`,
                title: item.title,
                detail: `${item.track} · ${item.language}`,
                to: `/tasks/${item.slug}`,
                kind: "task" as const,
              }));
    const matchingNotes = notes
      .filter((note) =>
        `${note.title} ${note.content} ${note.folder}`
          .toLowerCase()
          .includes(value),
      )
      .slice(0, 4)
      .map((note) => ({
        id: `note-${note.id}`,
        title: note.title,
        detail: `Notebook · ${note.folder}`,
        to: `/notebook?note=${note.id}`,
        kind: "note" as const,
      }));
    return [...tasks, ...matchingNotes];
  }, [learning.activePath, notes, query]);
  const chooseResult = (result: SearchResult) => {
    setQuery("");
    navigate(result.to);
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] font-sans text-ink">
      <a href="#learning-content" className="skip-link">
        Skip to content
      </a>
      <div className="fixed inset-y-0 left-0 hidden w-[208px] border-r border-slate-200/80 bg-white lg:block">
        <Sidebar className="!w-[208px]" />
      </div>
      {menuOpen && <NavigationDrawer onClose={() => setMenuOpen(false)} />}
      <div className="flex min-h-screen flex-col lg:ml-[208px]">
        <header className="sticky top-0 z-30 border-b border-slate-200/50 bg-[#F6F7FA]/95 backdrop-blur-md">
          <div className="mx-auto flex h-[68px] max-w-[1600px] items-center justify-between gap-4 px-4 py-2 sm:px-[26px]">
            <div className="relative flex max-w-[520px] min-w-0 flex-1 items-center gap-3">
              <button
                onClick={() => setMenuOpen((value) => !value)}
                aria-label="Open navigation"
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-200/60 lg:hidden"
              >
                <Menu size={20} />
              </button>
              <label className="flex w-full items-center gap-2 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-slate-400 shadow-2xs">
                <Search size={15} />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActiveResult(0);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setActiveResult((value) =>
                        Math.min(Math.max(0, results.length - 1), value + 1),
                      );
                    }
                    if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setActiveResult((value) => Math.max(0, value - 1));
                    }
                    if (event.key === "Enter" && results[activeResult])
                      chooseResult(results[activeResult]);
                  }}
                  className="min-w-0 w-full bg-transparent text-xs font-medium text-slate-800 outline-none placeholder:text-slate-400"
                  aria-label="Search tasks and notes"
                  placeholder="Find your next idea…"
                />
                <kbd className="hidden rounded-md border border-slate-200/60 bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500 sm:block shrink-0">
                  ⌘ K
                </kbd>
              </label>
              {query && (
                <div className="absolute left-0 right-0 top-12 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl">
                  {results.length ? (
                    results.map((result, index) => (
                      <button
                        key={result.id}
                        onMouseEnter={() => setActiveResult(index)}
                        onClick={() => chooseResult(result)}
                        className={`flex w-full items-center gap-3 rounded-xl p-3 text-left ${index === activeResult ? "bg-violet-soft" : "hover:bg-slate-50"}`}
                      >
                        {result.kind === "task" ? (
                          <BookOpen size={17} className="text-violet-strong" />
                        ) : (
                          <FileText size={17} className="text-emerald-600" />
                        )}
                        <span className="min-w-0">
                          <b className="block truncate text-xs text-slate-900">
                            {result.title}
                          </b>
                          <small className="text-[10px] text-slate-400">
                            {result.detail}
                          </small>
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="p-5 text-center text-xs text-slate-400">
                      No matching tasks or notes.
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <Link
                to="/notifications"
                aria-label={`${unread} unread notifications`}
                className="relative grid h-9 w-9 place-items-center rounded-xl border border-slate-200/80 bg-white text-slate-700 shadow-2xs"
              >
                <Bell size={16} />
                {unread > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
                )}
              </Link>
              {!progress.isLoading && !progress.error && (
                <div className="hidden items-center gap-1.5 rounded-xl border border-[#BDFB47]/50 bg-[#EAFFA9] px-3.5 py-2 text-xs font-extrabold sm:flex">
                  {streak} {streak === 1 ? "day" : "days"} streak 🔥
                </div>
              )}
              <AccountMenu />
            </div>
          </div>
        </header>
        <div
          id="learning-content"
          tabIndex={-1}
          className="page-enter min-w-0 flex-1 outline-none"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
