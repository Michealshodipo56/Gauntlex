import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, Bell, BookOpen, Check, CheckCheck, ClipboardCheck,
  Flame, MoreHorizontal, Settings, Sparkles, Trophy,
} from "lucide-react";
import { AppShell } from "../components/platform/AppShell";
import { calculateStreak, curriculum } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

type NotificationCategory = "progress" | "assignments" | "system";
type NotificationItem = {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  actionLabel?: string;
  actionTo?: string;
  icon: typeof Bell;
  tone: string;
};

const READ_KEY = "gauntlex-read-notifications-v1";
const DISMISSED_KEY = "gauntlex-dismissed-notifications-v1";

function readIds(key: string) {
  try { return new Set<string>(JSON.parse(localStorage.getItem(key) || "[]")); }
  catch { return new Set<string>(); }
}

function saveIds(key: string, ids: Set<string>) {
  localStorage.setItem(key, JSON.stringify([...ids]));
}

function timeLabel(value: string) {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
}

function groupLabel(value: string) {
  const date = new Date(value);
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startToday - startDate) / 86_400_000);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : "Earlier";
}

export function NotificationsPage() {
  const progress = useCurriculumProgress();
  const [filter, setFilter] = useState<"all" | NotificationCategory>("all");
  const [read, setRead] = useState(() => readIds(READ_KEY));
  const [dismissed, setDismissed] = useState(() => readIds(DISMISSED_KEY));
  const [menuId, setMenuId] = useState<string | null>(null);
  const streak = calculateStreak(progress);

  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];
    for (const slug of progress.completed) {
      const subject = curriculum.find(item => item.slug === slug);
      if (!subject) continue;
      items.push({
        id: `completed-${slug}`,
        category: "progress",
        title: "Project completed! 🎉",
        message: `You completed “${subject.title}” and passed its audit.`,
        createdAt: progress.completedAt[slug] || progress.updatedAt,
        actionLabel: "Review task",
        actionTo: `/tasks/${slug}`,
        icon: Trophy,
        tone: "bg-lime-soft text-emerald-700",
      });
    }
    for (const slug of progress.submitted) {
      const subject = curriculum.find(item => item.slug === slug);
      if (!subject) continue;
      items.push({
        id: `audit-${slug}`,
        category: "assignments",
        title: "Your audit is waiting",
        message: `Your solution for “${subject.title}” passed its tests. Complete the audit to unlock the next task.`,
        createdAt: progress.updatedAt,
        actionLabel: "Continue audit",
        actionTo: `/tasks/${slug}`,
        icon: ClipboardCheck,
        tone: "bg-violet-soft text-violet-strong",
      });
    }
    if (streak > 0) {
      items.push({
        id: `streak-${streak}-${new Date().toDateString()}`,
        category: "progress",
        title: `You’re on a ${streak}-day streak! 🔥`,
        message: "Consistency turns effort into mastery. Keep the momentum going.",
        createdAt: progress.updatedAt,
        actionLabel: "View progress",
        actionTo: "/progress",
        icon: Flame,
        tone: "bg-amber-50 text-amber-600",
      });
    }
    items.push({
      id: "welcome",
      category: "system",
      title: "Welcome to Gauntlex",
      message: "Your notifications will keep you updated on completed projects, pending audits, and learning progress.",
      createdAt: progress.completed.length || progress.submitted.length ? progress.updatedAt : new Date().toISOString(),
      actionLabel: "Explore curriculum",
      actionTo: "/curriculum",
      icon: Sparkles,
      tone: "bg-blue-50 text-blue-600",
    });
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [progress, streak]);

  const visible = notifications.filter(item => !dismissed.has(item.id));
  const filtered = visible.filter(item => filter === "all" || item.category === filter);
  const unreadCount = visible.filter(item => !read.has(item.id)).length;
  const counts = {
    all: visible.length,
    progress: visible.filter(item => item.category === "progress").length,
    assignments: visible.filter(item => item.category === "assignments").length,
    system: visible.filter(item => item.category === "system").length,
  };
  const groups = ["Today", "Yesterday", "Earlier"].map(label => ({
    label,
    items: filtered.filter(item => groupLabel(item.createdAt) === label),
  })).filter(group => group.items.length);

  const markRead = (id: string) => {
    const next = new Set(read).add(id);
    setRead(next); saveIds(READ_KEY, next); setMenuId(null);
  };
  const markAllRead = () => {
    const next = new Set(read);
    visible.forEach(item => next.add(item.id));
    setRead(next); saveIds(READ_KEY, next);
  };
  const dismiss = (id: string) => {
    const next = new Set(dismissed).add(id);
    setDismissed(next); saveIds(DISMISSED_KEY, next); setMenuId(null);
  };

  const filters = [
    { id: "all" as const, label: "All", icon: Bell },
    { id: "progress" as const, label: "Progress", icon: Trophy },
    { id: "assignments" as const, label: "Assignments", icon: ClipboardCheck },
    { id: "system" as const, label: "System", icon: Settings },
  ];

  return <AppShell>
    <main className="mx-auto max-w-[1460px] px-4 py-6 sm:px-7">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-violet-strong">Notifications</p>
              <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Stay in the loop.</h1>
              <p className="mt-2 text-slate-500">Everything that matters in your learning journey.</p>
            </div>
            <button onClick={markAllRead} disabled={!unreadCount} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-2xs disabled:opacity-40">
              <CheckCheck size={16}/> Mark all as read
            </button>
          </div>

          <div className="mt-7 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs">
            {filters.map(({ id, label }) => <button key={id} onClick={() => setFilter(id)} className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition ${filter === id ? "bg-violet-bright text-white shadow-md" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"}`}>{label}<span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] ${filter === id ? "bg-white/20" : "bg-slate-100"}`}>{counts[id]}</span></button>)}
          </div>

          <div className="mt-6 space-y-7">
            {groups.map(group => <section key={group.label}>
              <h2 className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900"><span className="h-2 w-2 rounded-full bg-violet-bright"/>{group.label}</h2>
              <div className="space-y-2">
                {group.items.map(item => { const Icon = item.icon; const isUnread = !read.has(item.id); return <article key={item.id} onClick={() => markRead(item.id)} className={`relative flex gap-3 rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-md sm:items-center ${isUnread ? "border-violet-200 bg-white shadow-2xs" : "border-slate-200 bg-white/70"}`}>
                  {isUnread && <span className="absolute -left-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-violet-bright ring-4 ring-[#F6F7FA]"/>}
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${item.tone}`}><Icon size={20}/></span>
                  <div className="min-w-0 flex-1"><h3 className={`text-sm text-slate-950 ${isUnread ? "font-black" : "font-bold"}`}>{item.title}</h3><p className="mt-1 text-xs leading-5 text-slate-500">{item.message}</p></div>
                  <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                    {item.actionTo && <Link onClick={event => event.stopPropagation()} to={item.actionTo} className="hidden items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold text-slate-800 hover:border-violet-300 sm:flex">{item.actionLabel}<ArrowRight size={13}/></Link>}
                    <span className="hidden w-20 text-right text-[10px] text-slate-400 md:block">{timeLabel(item.createdAt)}</span>
                    <button onClick={event => { event.stopPropagation(); setMenuId(menuId === item.id ? null : item.id); }} aria-label="Notification options" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><MoreHorizontal size={17}/></button>
                  </div>
                  {menuId === item.id && <div className="absolute right-4 top-14 z-10 w-36 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-xl"><button onClick={event => { event.stopPropagation(); markRead(item.id); }} className="w-full rounded-lg px-3 py-2 text-left hover:bg-slate-50">Mark as read</button><button onClick={event => { event.stopPropagation(); dismiss(item.id); }} className="w-full rounded-lg px-3 py-2 text-left text-red-600 hover:bg-red-50">Dismiss</button></div>}
                </article>; })}
              </div>
            </section>)}
            {!filtered.length && <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center"><Check className="mx-auto text-lime" size={36}/><h2 className="mt-4 font-black">You’re all caught up</h2><p className="mt-2 text-sm text-slate-500">There are no notifications in this category.</p></div>}
          </div>
        </section>

        <aside className="space-y-5">
          <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#f2ecff] to-white p-6 shadow-2xs"><Bell className="text-violet-strong" size={36}/><h2 className="mt-5 text-xl font-black leading-tight">Notifications keep you moving forward.</h2><p className="mt-3 text-sm leading-6 text-slate-500">Get updates about your completed work, audits, streak, and newly unlocked tasks—all in one place.</p></section>
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs"><h2 className="font-black">Quick filters</h2><div className="mt-4 space-y-2">{filters.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setFilter(id)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-xs font-bold transition ${filter === id ? "border-violet-bright bg-violet-bright text-white" : "border-slate-200 text-slate-700 hover:border-violet-200"}`}><Icon size={16}/><span className="flex-1 text-left">{label}</span><span className={`rounded-full px-2 py-0.5 text-[10px] ${filter === id ? "bg-white/20" : "bg-slate-100"}`}>{counts[id]}</span></button>)}</div></section>
          <section className="rounded-3xl bg-gradient-to-br from-lime-soft to-white p-6"><BookOpen className="text-emerald-700"/><p className="mt-5 font-hand text-2xl font-bold leading-tight text-slate-900">Small updates.<br/>Big progress.</p><p className="mt-4 text-xs leading-5 text-slate-600">Stay consistent. You’re building something great.</p></section>
        </aside>
      </div>
    </main>
  </AppShell>;
}
