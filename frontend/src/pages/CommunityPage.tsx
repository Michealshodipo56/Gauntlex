import { useEffect, useMemo, useState } from "react";
import { useUser } from "@clerk/clerk-react";
import {
  Award, Check, Clock3, Code2, Crown, Flame, Gem, Hourglass, Lock,
  Medal, ShieldCheck, Sparkles, Star, Target, Trophy, Users, Zap,
} from "lucide-react";
import { AppShell } from "../components/platform/AppShell";
import { calculateStreak, specialTasks } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useApi } from "../lib/useApi";
import { SelectMenu } from "../components/platform/SelectMenu";

type Learner = { userId:string; name: string; xp: number; modules: number; streak: number; badge: string; color: string; avatarUrl?:string; you?: boolean };

export function CommunityPage() {
  const { user } = useUser();
  const api = useApi();
  const progress = useCurriculumProgress();
  const [community,setCommunity]=useState<Learner[]>([]);
  const [loading,setLoading]=useState(true);
  const [tab, setTab] = useState<"leaderboard" | "achievements" | "streaks" | "fame">("leaderboard");
  const [period, setPeriod] = useState<"month" | "all">("month");
  const [scope, setScope] = useState<"all" | "active">("all");
  const streak = calculateStreak(progress);
  const attempts = Object.values(progress.attempts).reduce((sum, value) => sum + value, 0);
  useEffect(()=>{api<{learners:{userId:string;username:string;displayName:string;avatarUrl:string;xp:number;completed:number}[]}>("/api/community/leaderboard").then(data=>setCommunity((data.learners||[]).map((entry,index)=>({userId:entry.userId,name:entry.username||entry.displayName||"Learner",xp:entry.xp,modules:entry.completed,streak:entry.userId===user?.id?streak:0,badge:entry.completed?"Gauntlex Builder":"New Learner",color:["bg-amber-200","bg-violet-200","bg-orange-200","bg-lime-soft"][index%4],avatarUrl:entry.avatarUrl,you:entry.userId===user?.id})))).finally(()=>setLoading(false));},[api,streak,user?.id]);
  const learners = useMemo(() => community
    .filter(learner => scope === "all" || learner.streak > 0)
    .sort((a, b) => b.xp - a.xp), [community, scope]);
  const userXp=learners.find(learner=>learner.you)?.xp||0;
  const rank = learners.findIndex(learner => learner.you) + 1;
  const next = rank > 1 ? learners[rank - 2] : undefined;
  const xpToMove = next ? Math.max(0, next.xp - (learners.find(learner => learner.you)?.xp || 0) + 1) : 0;
  const top = learners.slice(0, 3);
  const rest = learners.slice(3);

  const shellDone = progress.completed.filter(slug => specialTasks.some(task => task.slug === slug)).length;
  const hoursCoded = progress.codingSeconds / 3600;
  const userXpEarned = progress.completed.length * 150 + progress.auditPassed.length * 50;
  const achievements = [
    { name: "First Steps", detail: "Complete your first task", earned: progress.completed.length >= 1, icon: Zap },
    { name: "First Submit", detail: "Make your first submission", earned: attempts >= 1, icon: Sparkles },
    { name: "Streak Starter", detail: "Keep a 3-day streak", earned: streak >= 3, icon: Flame },
    { name: "Streak 7", detail: "Reach a 7-day streak", earned: streak >= 7, icon: Target },
    { name: "Monthly Flame", detail: "Hold a 30-day streak", earned: streak >= 30, icon: Trophy },
    { name: "Persistent", detail: "Make 10 submissions", earned: attempts >= 10, icon: Medal },
    { name: "Code Runner", detail: "Make 50 submissions", earned: attempts >= 50, icon: Code2 },
    { name: "Project Builder", detail: "Complete 5 projects", earned: progress.completed.length >= 5, icon: Award },
    { name: "Project Lead", detail: "Complete 10 projects", earned: progress.completed.length >= 10, icon: Crown },
    { name: "Auditor", detail: "Pass 3 task audits", earned: progress.auditPassed.length >= 3, icon: ShieldCheck },
    { name: "Shell Starter", detail: "Finish your first special task", earned: shellDone >= 1, icon: Star },
    { name: "Hour of Power", detail: "Code for 1 hour in the playground", earned: hoursCoded >= 1, icon: Clock3 },
    { name: "Deep Work", detail: "Code for 10 hours in the playground", earned: hoursCoded >= 10, icon: Hourglass },
    { name: "XP Hunter", detail: "Earn 1,000 XP", earned: userXpEarned >= 1000, icon: Gem },
  ];

  return <AppShell><main className="gauntlex-page mx-auto max-w-[1500px] px-4 py-6 sm:px-7">
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px]">
      <section className="min-w-0">
        <div><p className="text-[11px] font-bold uppercase tracking-[0.25em] text-violet-strong">Community</p><h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Learners. Builders. Doers.</h1><p className="mt-2 text-slate-500">See how you rank, celebrate progress, and be part of something bigger.</p></div>
        <div className="mt-7 grid grid-cols-2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xs sm:grid-cols-4">{[
          ["leaderboard","Leaderboard"],["achievements","Achievements"],["streaks","Streaks"],["fame","Hall of Fame"],
        ].map(([id,label]) => <button key={id} onClick={() => setTab(id as typeof tab)} className={`rounded-xl px-3 py-2.5 text-xs font-bold transition ${tab === id ? "bg-violet-bright text-white shadow-md" : "text-slate-500 hover:bg-slate-50"}`}>{label}</button>)}</div>

        {tab === "leaderboard" && <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-50 text-amber-500"><Trophy size={27}/></span><div><h2 className="text-xl font-black">Global Leaderboard</h2><p className="text-xs text-slate-500">Top learners {period === "month" ? "this month" : "of all time"}</p></div></div><div className="flex gap-2"><SelectMenu value={period} onChange={setPeriod} ariaLabel="Leaderboard period" options={[{value:"month",label:"This Month"},{value:"all",label:"All Time"}]} className="w-32"/><SelectMenu value={scope} onChange={setScope} ariaLabel="Learner filter" align="right" options={[{value:"all",label:"All Learners"},{value:"active",label:"Active Streaks"}]} className="w-36"/></div></div>
          {!loading&&!learners.length&&<div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">No public learners have earned XP yet. Complete your first audited task to enter the leaderboard.</div>}
          <div className="mt-7 grid items-end gap-3 sm:grid-cols-3">{[top[1], top[0], top[2]].filter(Boolean).map((learner, index) => { const place = index === 0 ? 2 : index === 1 ? 1 : 3; return <div key={learner.userId} className={`relative rounded-3xl p-5 text-center ${place === 1 ? "order-first bg-gradient-to-b from-amber-50 to-white sm:order-none sm:pb-8" : "bg-slate-50"}`}>{place === 1 && <Crown className="mx-auto mb-1 text-amber-400" fill="currentColor"/>}{learner.avatarUrl?<img src={learner.avatarUrl} className="mx-auto h-16 w-16 rounded-full border-4 border-white object-cover shadow-md" alt=""/>:<span className={`mx-auto grid h-16 w-16 place-items-center rounded-full border-4 border-white text-xl font-black shadow-md ${learner.color}`}>{learner.name.charAt(0).toUpperCase()}</span>}<span className={`mx-auto -mt-3 grid h-7 w-7 place-items-center rounded-full text-xs font-black ${place === 1 ? "bg-amber-300" : place === 2 ? "bg-slate-300" : "bg-orange-200"}`}>{place}</span><p className="mt-3 truncate font-black">{learner.name}{learner.you?" (You)":""}</p><p className="mt-1 text-sm font-bold text-slate-600">{learner.xp.toLocaleString()} XP</p><span className="mt-3 inline-block rounded-full bg-violet-soft px-3 py-1 text-[10px] font-bold text-violet-strong">{learner.badge}</span></div>; })}</div>
          <div className="mt-6 overflow-x-auto"><div className="min-w-[560px]"><div className="grid grid-cols-[40px_1fr_100px_80px_100px] border-b border-slate-200 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400"><span>#</span><span>Learner</span><span>XP</span><span>Modules</span><span>Streak</span></div>{rest.map((learner, index) => <div key={learner.name} className={`grid grid-cols-[40px_1fr_100px_80px_100px] items-center border-b border-slate-100 px-3 py-3 text-xs ${learner.you ? "rounded-xl bg-lime-soft font-bold" : ""}`}><span>{index + 4}</span><span className="flex items-center gap-2"><span className={`grid h-7 w-7 place-items-center rounded-full font-black ${learner.color}`}>{learner.name.charAt(0).toUpperCase()}</span>{learner.name}</span><span>{learner.xp.toLocaleString()} XP</span><span>{learner.modules}</span><span>🔥 {learner.streak} days</span></div>)}</div></div>
        </section>}

        {tab === "achievements" && <section className="mt-5 grid gap-4 rounded-3xl border border-slate-200 bg-white p-6 sm:grid-cols-2">{achievements.map(({name,detail,earned,icon:Icon}) => <article key={name} className={`rounded-2xl border p-5 ${earned ? "border-lime bg-lime-soft/40" : "border-slate-200 bg-slate-50"}`}><span className={`grid h-12 w-12 place-items-center rounded-2xl ${earned ? "bg-lime text-emerald-900" : "bg-slate-200 text-slate-400"}`}>{earned ? <Icon/> : <Lock/>}</span><h2 className="mt-4 font-black">{name}</h2><p className="mt-1 text-xs text-slate-500">{detail}</p>{earned && <p className="mt-3 text-xs font-bold text-emerald-700"><Check className="mr-1 inline" size={14}/>Earned</p>}</article>)}</section>}
        {tab === "streaks" && <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-black">Longest active streaks</h2><div className="mt-5 space-y-3">{[...learners].sort((a,b) => b.streak-a.streak).slice(0,8).map((learner,index) => <div key={learner.name} className={`flex items-center gap-4 rounded-2xl border p-4 ${learner.you ? "border-lime bg-lime-soft" : "border-slate-200"}`}><span className="w-7 font-black text-slate-400">{index+1}</span><Flame className="text-orange-500" fill="currentColor"/><span className="flex-1 font-bold">{learner.name}</span><b>{learner.streak} days</b></div>)}</div></section>}
        {tab === "fame" && <section className="mt-5 rounded-3xl border border-slate-200 bg-gradient-to-br from-[#151022] to-[#241252] p-7 text-white"><Medal className="text-amber-300" size={38}/><h2 className="mt-4 text-2xl font-black">Hall of Fame</h2><p className="mt-2 text-sm text-violet-200">Celebrating learners who reached remarkable milestones.</p><div className="mt-6 grid gap-4 sm:grid-cols-3">{learners.slice(0,3).map((learner,index) => <div key={learner.userId} className="rounded-2xl bg-white/10 p-5 text-center"><Star className="mx-auto text-amber-300" fill="currentColor"/><p className="mt-3 font-black">{learner.name}</p><p className="mt-1 text-xs text-violet-200">#{index+1} all-time learner</p></div>)}</div></section>}
      </section>

      <aside className="space-y-5"><section className="rounded-3xl bg-gradient-to-br from-lime-soft to-white p-6"><Users size={34} className="text-emerald-700"/><h2 className="mt-4 text-xl font-black">A global community of learners building real skills.</h2></section><section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-black">Your Rank</h2><div className="mt-4 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-violet-soft p-4"><p className="text-3xl font-black">#{rank || learners.length}</p><p className="text-[10px] text-slate-500">of {learners.length} learners</p></div><div className="rounded-2xl bg-slate-50 p-4"><p className="text-xl font-black">{userXp} XP</p><p className="text-[10px] text-slate-500">Keep going!</p></div></div><div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-lime to-emerald-400" style={{width:`${Math.min(100, userXp / Math.max(1, next?.xp || userXp || 1) * 100)}%`}}/></div><p className="mt-3 text-xs text-slate-500">{rank === 1 ? "You’re leading the community!" : `${xpToMove} XP to move up`}</p></section><section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-black">Your Achievements</h2><div className="mt-4 grid grid-cols-3 gap-3">{achievements.map(({name,earned,icon:Icon}) => <div key={name} className="text-center"><span className={`mx-auto grid h-11 w-11 place-items-center rounded-2xl ${earned ? "bg-violet-bright text-white" : "bg-slate-100 text-slate-400"}`}>{earned ? <Icon size={19}/> : <Lock size={17}/>}</span><p className="mt-2 text-[10px] font-bold">{name}</p></div>)}</div></section><section className="rounded-3xl bg-gradient-to-br from-violet-soft to-white p-6"><p className="font-hand text-3xl font-bold leading-tight">Learn together.<br/>Go further.</p><p className="mt-3 text-xs text-slate-500">Same curriculum. More opportunities.</p></section></aside>
    </div>
  </main></AppShell>;
}
