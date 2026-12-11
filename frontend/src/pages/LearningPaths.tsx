import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Search, Sparkles } from "lucide-react";
import { AppShell } from "../components/platform/AppShell";
import { LearningPathIcon } from "../components/platform/LearningPathIcon";
import {
  findLearningPath,
  learningPaths,
  learningPathDestination,
  readSignupDraft,
  SIGNUP_DRAFT_KEY,
  type SignupDraft,
} from "../lib/learningPaths";
import { useLearningPaths } from "../lib/useLearningPaths";
import { useUser } from "../lib/auth";

export function LearningPathsPage() {
  const learning = useLearningPaths();
  const { user } = useUser();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<SignupDraft | null>(() => {
    const saved = readSignupDraft(user?.primaryEmailAddress.emailAddress);
    return saved &&
      (!saved.email ||
        saved.email === user?.primaryEmailAddress.emailAddress.toLowerCase())
      ? saved
      : null;
  });
  const choose = async (path: string) => {
    if (!findLearningPath(path)?.available) return;
    setPending(path);
    setError("");
    try {
      await learning.selectPath(path, draft);
      sessionStorage.removeItem(SIGNUP_DRAFT_KEY);
      if (draft?.email)
        localStorage.removeItem(`${SIGNUP_DRAFT_KEY}:${draft.email}`);
      navigate(learningPathDestination(path));
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Could not save your selection. Please retry.",
      );
    } finally {
      setPending("");
    }
  };
  const visible = learningPaths.filter((path) =>
    `${path.name} ${path.subtitle || ""} ${path.description}`
      .toLowerCase()
      .includes(query.toLowerCase().trim()),
  );
  return (
    <AppShell>
      <main className="mx-auto max-w-[1240px] px-5 py-8 sm:px-8 sm:py-12">
        <section className="relative overflow-hidden rounded-[28px] bg-[#11121b] p-7 text-white sm:p-10">
          <div className="pointer-events-none absolute -right-12 -top-20 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />
          <p className="relative flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.18em] text-lime">
            <Sparkles size={15} />
            Your next chapter
          </p>
          <h1 className="relative mt-4 max-w-2xl text-3xl font-black tracking-tight sm:text-5xl">
            What do you want to build?
          </h1>
          <p className="relative mt-4 max-w-xl text-sm leading-7 text-slate-300">
            Choose Gauntlex Core, Python, or Shell. Every course keeps its
            own progress, so you can switch paths and return whenever you want.
          </p>
          <div className="relative mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs text-slate-300">
            <Check size={14} className="text-lime" />
            Learn at your pace. Keep your progress.
          </div>
        </section>
        {draft && (
          <section className="mt-6 rounded-2xl border border-violet-200 bg-violet-50 p-5">
            <p className="text-sm font-bold text-slate-900">
              Welcome, {draft.firstName}. Your profile is ready.
            </p>
            <label className="mt-3 block text-xs text-slate-600">
              Username
              <input
                aria-label="Your username"
                value={draft.username}
                maxLength={30}
                onChange={(event) =>
                  setDraft({ ...draft, username: event.target.value })
                }
                className="ml-3 rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <p className="mt-2 text-xs text-slate-500">
              We’ll save your profile when you choose your first path.
            </p>
          </section>
        )}
        <div className="mb-6 mt-9 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              Choose your learning path
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Switching changes the curriculum and progress views without
              erasing another course.
            </p>
          </div>
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-slate-400">
            <Search size={17} />
            <input
              type="search"
              aria-label="Search learning paths"
              placeholder="Find a language or framework"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="min-w-0 bg-transparent text-sm text-slate-900 outline-none"
            />
          </label>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </p>
        )}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((path) => {
            const full = path.id === "full-stack";
            const selected = learning.activePath === path.id;
            const enrolled = learning.enrolledPaths.includes(path.id);
            return (
              <button
                key={path.id}
                disabled={Boolean(pending) || !path.available}
                onClick={() => void choose(path.id)}
                className={`group flex min-h-64 flex-col rounded-3xl border p-6 text-left transition enabled:hover:-translate-y-1 enabled:hover:shadow-lg disabled:cursor-default ${selected ? "border-violet-300 bg-violet-50" : "border-slate-200 bg-white"}`}
              >
                <span className="flex w-full items-start justify-between gap-3">
                  <span
                    style={{ color: path.color }}
                    className="grid h-14 w-14 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-100"
                  >
                    <LearningPathIcon id={path.id} />
                  </span>
                  {!path.available ? (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-500">
                      Coming soon
                    </span>
                  ) : selected ? (
                    <span className="rounded-full bg-lime/30 px-3 py-1 text-[10px] font-bold text-slate-800">
                      Active course
                    </span>
                  ) : enrolled ? (
                    <span className="rounded-full bg-blue-50 px-3 py-1 text-[10px] font-bold text-blue-700">
                      Enrolled
                    </span>
                  ) : full ? (
                    <span className="rounded-full bg-violet-bright px-3 py-1 text-[10px] font-bold text-white">
                      The complete journey
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-500">
                      {path.id === "react"
                        ? "Framework"
                        : "html-css sql".includes(path.id)
                          ? "Web & data"
                          : "Language"}
                    </span>
                  )}
                </span>
                <span className="mt-5 text-xl font-black text-slate-900">
                  {path.name}
                </span>
                {path.subtitle && (
                  <span className="mt-1 text-xs font-bold text-violet-strong">
                    {path.subtitle}
                  </span>
                )}
                <span className="mt-2 flex-1 text-sm leading-6 text-slate-500">
                  {path.description}
                </span>
                <span className="mt-6 flex w-full items-center justify-between border-t border-slate-200/70 pt-4">
                  <span
                    className={`text-xs font-bold ${path.available ? "text-violet-strong" : "text-slate-400"}`}
                  >
                    {!path.available
                      ? "Coming soon"
                      : pending === path.id
                        ? "Opening your path…"
                        : selected
                          ? "Continue learning"
                          : enrolled
                            ? "Switch to this course"
                            : "Start learning"}
                  </span>
                  {path.available && (
                    <ArrowRight
                      size={17}
                      className="text-violet-bright transition group-hover:translate-x-1"
                    />
                  )}
                </span>
                {!path.available && (
                  <span className="mt-2 text-[11px] text-slate-400">
                    {path.id === "typescript" ? "Your existing progress is saved." : "A separate curriculum is on the way."}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!visible.length && (
          <div className="py-14 text-center">
            <p className="text-slate-500">No paths match “{query}”.</p>
            <button
              onClick={() => setQuery("")}
              className="mt-3 text-sm font-bold text-violet-strong"
            >
              Show all paths
            </button>
          </div>
        )}
        {learning.activePath && findLearningPath(learning.activePath)?.available && (
          <div className="mt-8 text-center">
            <Link
              className="text-sm font-bold text-violet-strong"
              to={learningPathDestination(learning.activePath)}
            >
              Return to your current path →
            </Link>
          </div>
        )}
      </main>
    </AppShell>
  );
}
