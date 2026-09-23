import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bell, Check, CheckCheck, ClipboardCheck, LoaderCircle, Settings, Trophy } from "lucide-react";
import { AppShell } from "../components/platform/AppShell";
import { useApi } from "../lib/useApi";

type Category = "progress" | "assignment" | "mention" | "system";
type Notification = { id: string; category: Category; title: string; message: string; href?: string; readAt?: string; createdAt: string };

function timeLabel(value: string) { const minutes=Math.floor(Math.max(0,Date.now()-new Date(value).getTime())/60000);if(minutes<1)return "Just now";if(minutes<60)return `${minutes}m ago`;const hours=Math.floor(minutes/60);if(hours<24)return `${hours}h ago`;const days=Math.floor(hours/24);return days===1?"Yesterday":`${days} days ago`; }
const iconFor = { progress: Trophy, assignment: ClipboardCheck, mention: Bell, system: Settings };

export function NotificationsPage() {
  const api = useApi();
  const [items,setItems]=useState<Notification[]>([]);
  const [unread,setUnread]=useState(0);
  const [filter,setFilter]=useState<"all"|Category>("all");
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const load=()=>{setLoading(true);setError("");api<{notifications:Notification[];unread:number}>("/api/notifications?limit=100").then(data=>{setItems(data.notifications||[]);setUnread(data.unread||0);}).catch(()=>setError("We couldn’t load your notifications. Please try again.")).finally(()=>setLoading(false));};
  useEffect(load,[api]);
  const markRead=async(id:string)=>{const item=items.find(value=>value.id===id);if(!item||item.readAt)return;await api(`/api/notifications/${id}/read`,{method:"PUT"});setItems(values=>values.map(value=>value.id===id?{...value,readAt:new Date().toISOString()}:value));setUnread(value=>Math.max(0,value-1));window.dispatchEvent(new Event("gauntlex-notifications-changed"));};
  const markAll=async()=>{await api("/api/notifications/read-all",{method:"PUT"});setItems(values=>values.map(value=>({...value,readAt:value.readAt||new Date().toISOString()})));setUnread(0);window.dispatchEvent(new Event("gauntlex-notifications-changed"));};
  const visible=useMemo(()=>items.filter(item=>filter==="all"||item.category===filter),[filter,items]);
  const filters:["all"|Category,string][]=[["all","All"],["progress","Progress"],["assignment","Assignments"],["mention","Mentions"],["system","System"]];

  return <AppShell><main className="gauntlex-page mx-auto max-w-[1460px] px-4 py-6 sm:px-7"><div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]"><section className="min-w-0">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.25em] text-violet-strong">Notifications</p><h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Stay in the loop.</h1><p className="mt-2 text-slate-500">Everything that matters in your learning journey.</p></div><button onClick={()=>void markAll()} disabled={!unread} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold disabled:opacity-40"><CheckCheck size={16}/>Mark all as read</button></div>
    <div className="mt-7 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5">{filters.map(([id,label])=>{const count=id==="all"?items.length:items.filter(item=>item.category===id).length;return <button key={id} onClick={()=>setFilter(id)} className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold ${filter===id?"bg-violet-bright text-white":"text-slate-500 hover:bg-slate-50"}`}>{label}<span className="ml-2 rounded-full bg-black/5 px-2 py-0.5 text-[10px]">{count}</span></button>;})}</div>
    {loading?<div className="grid min-h-72 place-items-center"><LoaderCircle className="animate-spin text-violet-strong"/></div>:error?<div className="mt-6 rounded-3xl border border-red-200 bg-red-50 p-10 text-center"><p className="text-sm text-red-700">{error}</p><button onClick={load} className="mt-4 rounded-xl bg-violet-bright px-5 py-2.5 text-xs font-bold text-white">Try again</button></div>:visible.length?<div className="mt-6 space-y-2">{visible.map(item=>{const Icon=iconFor[item.category];return <article key={item.id} onClick={()=>void markRead(item.id)} className={`relative flex gap-3 rounded-2xl border bg-white p-4 transition hover:shadow-md sm:items-center ${item.readAt?"border-slate-200 opacity-80":"border-violet-200"}`}>{!item.readAt&&<span className="absolute -left-1 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-violet-bright ring-4 ring-[#F6F7FA]"/>}<span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-soft text-violet-strong"><Icon size={20}/></span><div className="min-w-0 flex-1"><h2 className={`text-sm ${item.readAt?"font-bold":"font-black"}`}>{item.title}</h2><p className="mt-1 text-xs leading-5 text-slate-500">{item.message}</p></div><span className="hidden text-[10px] text-slate-400 md:block">{timeLabel(item.createdAt)}</span>{item.href&&<Link onClick={event=>event.stopPropagation()} to={item.href} className="flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-[11px] font-bold">Open<ArrowRight size={13}/></Link>}</article>;})}</div>:<div className="mt-6 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center"><Check className="mx-auto text-lime" size={36}/><h2 className="mt-4 font-black">You’re all caught up</h2><p className="mt-2 text-sm text-slate-500">Meaningful platform updates will appear here.</p></div>}
  </section><aside className="space-y-5"><section className="rounded-3xl bg-gradient-to-br from-violet-soft to-white p-6"><Bell className="text-violet-strong" size={36}/><h2 className="mt-5 text-xl font-black">Notifications keep you moving forward.</h2><p className="mt-3 text-sm leading-6 text-slate-500">Task results, audits, achievements, and unlocked work—all in one place.</p></section><section className="rounded-3xl border border-slate-200 bg-white p-5"><h2 className="font-black">Unread</h2><p className="mt-3 text-4xl font-black text-violet-strong">{unread}</p><p className="mt-1 text-xs text-slate-500">notification{unread===1?"":"s"} requiring attention</p></section></aside></div></main></AppShell>;
}
