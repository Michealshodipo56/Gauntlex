import { Check, ChevronRight, Circle, FileCode2, Lock, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AppShell } from "../components/platform/AppShell";
import { curriculum, curriculumTracks, subjectStatus } from "../lib/curriculum";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";

export function CurriculumBrowser() {
  const progress = useCurriculumProgress();
  const [track, setTrack] = useState(curriculumTracks[0]);
  const [query, setQuery] = useState("");
  const [selectedSlug, setSelectedSlug] = useState(curriculum[0]?.slug || "");
  const filtered = useMemo(() => curriculum.filter(subject =>
    subject.track === track && (!query || `${subject.title} ${subject.description} ${subject.slug}`.toLowerCase().includes(query.toLowerCase()))
  ), [query, track]);
  const selected = curriculum.find(subject => subject.slug === selectedSlug) || filtered[0] || curriculum[0];
  const selectedStatus = selected ? subjectStatus(selected, progress) : "locked";

  return <AppShell><main className="min-h-[calc(100vh-58px)] bg-[#080b12] text-white">
    <div className="grid min-h-[calc(100vh-58px)] lg:grid-cols-[240px_minmax(0,1fr)_340px]">
      <aside className="border-r border-white/10 bg-[#0d111b] p-5">
        <Link to="/dashboard" className="text-xs text-slate-400">← Back to dashboard</Link>
        <h1 className="mt-7 text-2xl font-black">Curriculum</h1>
        <p className="mt-2 text-xs leading-5 text-slate-400">{curriculum.length} projects sourced from the provided 01 curriculum.</p>
        <nav className="mt-6 max-h-[65vh] space-y-1 overflow-y-auto pr-1">{curriculumTracks.map(name => {
          const total = curriculum.filter(subject => subject.track === name).length;
          return <button key={name} onClick={() => { setTrack(name); setSelectedSlug(curriculum.find(subject => subject.track === name)?.slug || ""); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs ${track === name ? "bg-violet-bright text-white" : "text-slate-400 hover:bg-white/5"}`}><span>{name}</span><span className="rounded bg-white/10 px-1.5 py-0.5">{total}</span></button>;
        })}</nav>
        <div className="mt-5 rounded-xl border border-white/10 p-3"><div className="flex justify-between text-xs"><span>Completed</span><b>{progress.completed.length} / {curriculum.length}</b></div><div className="mt-2 h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-lime" style={{width: `${Math.max(1, progress.completed.length / curriculum.length * 100)}%`}} /></div></div>
      </aside>

      <section className="min-w-0 p-5 lg:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-violet-300">{track}</p><h2 className="mt-2 text-3xl font-black">Choose your next challenge.</h2></div><label className="flex w-full max-w-xs items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-slate-400"><Search size={15}/><input value={query} onChange={event => setQuery(event.target.value)} className="w-full bg-transparent text-xs outline-none" placeholder="Find a project..." /></label></div>
        <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((subject, index) => {
          const status = subjectStatus(subject, progress);
          return <button key={subject.slug} onClick={() => setSelectedSlug(subject.slug)} className={`min-h-36 rounded-2xl border p-4 text-left transition ${selected?.slug === subject.slug ? "border-violet-400 bg-violet-500/15" : "border-white/10 bg-white/[.035] hover:border-white/25"}`}><div className="flex items-center justify-between"><span className="text-[10px] uppercase tracking-wider text-slate-500">{String(index + 1).padStart(2, "0")} · {subject.language}</span>{status === "completed" ? <Check size={17} className="text-lime"/> : status === "current" ? <Circle size={17} className="fill-violet-500 text-violet-400"/> : status === "auditing" ? <span className="text-[10px] text-yellow">AUDIT</span> : <Lock size={15} className="text-slate-600"/>}</div><h3 className="mt-4 truncate font-bold text-white">{subject.title}</h3><p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-400">{subject.description}</p><div className="mt-3 flex gap-2 text-[10px]"><span className="rounded bg-white/5 px-2 py-1">{subject.hasAudit ? "Audit" : "Review"}</span>{subject.hasAutomatedTests && <span className="rounded bg-lime/10 px-2 py-1 text-lime">Tests</span>}</div></button>;
        })}</div>
        {!filtered.length && <div className="mt-16 text-center text-slate-500">No curriculum projects match that search.</div>}
      </section>

      {selected && <aside className="border-l border-white/10 bg-[#0d111b] p-5"><div className="sticky top-20"><div className="grid h-12 w-12 place-items-center rounded-xl bg-violet-500/15 text-violet-300"><FileCode2/></div><p className="mt-6 text-[10px] font-bold uppercase tracking-widest text-lime">{selectedStatus}</p><h2 className="mt-2 text-2xl font-black">{selected.title}</h2><p className="mt-4 text-sm leading-6 text-slate-400">{selected.description}</p><dl className="mt-6 grid grid-cols-2 gap-3 text-xs"><div className="rounded-xl bg-white/5 p-3"><dt className="text-slate-500">Language</dt><dd className="mt-1 font-bold">{selected.language}</dd></div><div className="rounded-xl bg-white/5 p-3"><dt className="text-slate-500">Evaluation</dt><dd className="mt-1 font-bold">{selected.hasAutomatedTests ? "Tests + audit" : "AI audit"}</dd></div></dl><p className="mt-5 text-[11px] text-slate-500">Source: {selected.sourcePath}</p>{selectedStatus === "locked" ? <button disabled className="mt-6 w-full rounded-xl bg-white/10 py-3 text-sm font-bold text-slate-500"><Lock className="mr-2 inline" size={15}/>Complete the current task first</button> : <Link to={`/tasks/${selected.slug}`} className="mt-6 flex w-full items-center justify-center rounded-xl bg-lime py-3 text-sm font-black text-[#10130a]">{selectedStatus === "completed" ? "Review project" : selectedStatus === "auditing" ? "Continue audit" : "Open project"}<ChevronRight className="ml-2" size={16}/></Link>}</div></aside>}
    </div>
  </main></AppShell>;
}
