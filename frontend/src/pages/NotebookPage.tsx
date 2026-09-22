import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArchiveRestore, Bold, Check, Clock3, Code2, FileText, Folder,
  Italic, Link as LinkIcon, List, Plus, Save, Search, Star, Trash2,
} from "lucide-react";
import { AppShell } from "../components/platform/AppShell";
import { curriculum } from "../lib/curriculum";

type Note = {
  id: string;
  title: string;
  content: string;
  course: string;
  taskSlug?: string;
  starred: boolean;
  trashed: boolean;
  updatedAt: string;
};

const NOTEBOOK_KEY = "gauntlex-notebook-v1";

function loadNotes(): Note[] {
  let saved: Note[] = [];
  try { saved = JSON.parse(localStorage.getItem(NOTEBOOK_KEY) || "[]"); }
  catch { saved = []; }

  const taskNotes = curriculum.flatMap(subject => {
    const content = localStorage.getItem(`gauntlex-notes-${subject.slug}`)?.trim();
    if (!content) return [];
    const existing = saved.find(note => note.taskSlug === subject.slug);
    return [{
      id: existing?.id || `course-${subject.slug}`,
      title: existing?.title || `Notes on ${subject.title}`,
      content,
      course: subject.track,
      taskSlug: subject.slug,
      starred: existing?.starred || false,
      trashed: existing?.trashed || false,
      updatedAt: existing?.updatedAt || new Date().toISOString(),
    } satisfies Note];
  });
  const taskSlugs = new Set(taskNotes.map(note => note.taskSlug));
  return [...taskNotes, ...saved.filter(note => !note.taskSlug || !taskSlugs.has(note.taskSlug))]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

function persistNotes(notes: Note[]) {
  localStorage.setItem(NOTEBOOK_KEY, JSON.stringify(notes));
  notes.filter(note => note.taskSlug && !note.trashed).forEach(note => {
    localStorage.setItem(`gauntlex-notes-${note.taskSlug}`, note.content);
  });
}

function editedLabel(value: string) {
  const minutes = Math.floor(Math.max(0, Date.now() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return "Just edited";
  if (minutes < 60) return `Edited ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Edited ${hours}h ago`;
  return `Edited ${Math.floor(hours / 24)}d ago`;
}

export function NotebookPage() {
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [notes, setNotes] = useState<Note[]>(loadNotes);
  const [selectedId, setSelectedId] = useState(() => loadNotes()[0]?.id || "");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"all" | "starred" | "recent" | "trash">("all");
  const [saved, setSaved] = useState(false);
  const selected = notes.find(note => note.id === selectedId);

  useEffect(() => { persistNotes(notes); }, [notes]);

  const filtered = useMemo(() => notes.filter(note => {
    if (view === "trash" ? !note.trashed : note.trashed) return false;
    if (view === "starred" && !note.starred) return false;
    if (query && !`${note.title} ${note.content} ${note.course}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()), [notes, query, view]);

  const updateSelected = (patch: Partial<Note>, touch = true) => {
    setNotes(items => items.map(note => note.id === selectedId ? { ...note, ...patch, ...(touch ? { updatedAt: new Date().toISOString() } : {}) } : note));
  };
  const createNote = () => {
    const note: Note = { id: crypto.randomUUID(), title: "Untitled note", content: "", course: "General", starred: false, trashed: false, updatedAt: new Date().toISOString() };
    setNotes(items => [note, ...items]); setSelectedId(note.id); setView("all"); setQuery("");
  };
  const save = () => {
    persistNotes(notes); setSaved(true); window.setTimeout(() => setSaved(false), 1600);
  };
  const trashOrRestore = () => {
    if (!selected) return;
    updateSelected({ trashed: !selected.trashed });
    const next = notes.find(note => note.id !== selected.id && !note.trashed);
    setSelectedId(next?.id || "");
  };
  const formatSelection = (before: string, after = before, placeholder = "text") => {
    if (!selected || !editorRef.current) return;
    const editor = editorRef.current;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const chosen = selected.content.slice(start, end) || placeholder;
    const content = `${selected.content.slice(0, start)}${before}${chosen}${after}${selected.content.slice(end)}`;
    updateSelected({ content });
    window.setTimeout(() => {
      editor.focus();
      editor.setSelectionRange(start + before.length, start + before.length + chosen.length);
    });
  };
  const applyFormat = (label: string) => {
    if (label === "Bold") formatSelection("**", "**");
    else if (label === "Italic") formatSelection("_", "_");
    else if (label === "Code") formatSelection("`", "`", "code");
    else if (label === "List") formatSelection("- ", "", "List item");
    else if (label === "Link") formatSelection("[", "](https://)", "link text");
  };

  const nav = [
    { id: "all" as const, label: "All Notes", icon: FileText, count: notes.filter(note => !note.trashed).length },
    { id: "starred" as const, label: "Starred", icon: Star, count: notes.filter(note => note.starred && !note.trashed).length },
    { id: "recent" as const, label: "Recently Updated", icon: Clock3, count: notes.filter(note => !note.trashed).length },
    { id: "trash" as const, label: "Trash", icon: Trash2, count: notes.filter(note => note.trashed).length },
  ];

  return <AppShell>
    <main className="mx-auto max-w-[1450px] px-4 py-6 sm:px-7">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><p className="text-[11px] font-bold uppercase tracking-[0.25em] text-violet-strong">Notebook</p><h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Your Ideas. Your Progress.</h1><p className="mt-2 text-slate-500">Take notes, organize your thoughts, and build your learning journey.</p></div>
        <button onClick={createNote} className="flex items-center gap-2 rounded-xl bg-violet-bright px-6 py-3 text-sm font-bold text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5"><Plus size={18}/>New Note</button>
      </div>

      <div className="mt-7 grid min-h-[690px] overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xs lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 bg-[#fbfbfd] p-4 lg:border-b-0 lg:border-r">
          <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-400"><Search size={15}/><input value={query} onChange={event => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-xs text-slate-800 outline-none" placeholder="Search notes..."/></label>
          <nav className="mt-4 space-y-1">{nav.map(({ id, label, icon: Icon, count }) => <button key={id} onClick={() => setView(id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold transition ${view === id ? "bg-violet-soft text-violet-strong" : "text-slate-600 hover:bg-slate-100"}`}><Icon size={16}/><span className="flex-1 text-left">{label}</span><span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-slate-500">{count}</span></button>)}</nav>

          <div className="mt-6 border-t border-slate-200 pt-5"><div className="flex items-center justify-between"><p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Your notes</p><Plus size={15} className="text-slate-400"/></div><div className="mt-3 max-h-[390px] space-y-1 overflow-y-auto pr-1">{filtered.map(note => <button key={note.id} onClick={() => setSelectedId(note.id)} className={`w-full rounded-xl border p-3 text-left transition ${selectedId === note.id ? "border-violet-200 bg-white shadow-sm" : "border-transparent hover:bg-white"}`}><div className="flex items-start gap-2"><Folder size={15} className={selectedId === note.id ? "text-violet-strong" : "text-slate-400"}/><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-900">{note.title}</p><p className="mt-1 truncate text-[10px] text-slate-400">{note.course} · {editedLabel(note.updatedAt)}</p></div>{note.starred && <Star size={12} fill="currentColor" className="text-amber-400"/>}</div></button>)}{!filtered.length && <p className="px-3 py-8 text-center text-xs leading-5 text-slate-400">No notes found in this section.</p>}</div></div>
        </aside>

        <section className="min-w-0 bg-white">
          {selected ? <>
            <header className="border-b border-slate-200 px-5 py-5 sm:px-7"><div className="flex items-start gap-4"><div className="min-w-0 flex-1"><p className="text-[11px] text-slate-400">Notebook <span className="mx-2">›</span> {selected.course}</p><input value={selected.title} onChange={event => updateSelected({ title: event.target.value })} className="mt-2 w-full bg-transparent text-2xl font-black text-slate-950 outline-none" aria-label="Note title"/><p className="mt-1 text-[11px] text-slate-400">{editedLabel(selected.updatedAt)}</p></div><button onClick={() => updateSelected({ starred: !selected.starred }, false)} aria-label="Star note" className={`rounded-xl p-2 ${selected.starred ? "bg-amber-50 text-amber-500" : "text-slate-400 hover:bg-slate-100"}`}><Star size={19} fill={selected.starred ? "currentColor" : "none"}/></button><button onClick={trashOrRestore} aria-label={selected.trashed ? "Restore note" : "Move note to trash"} className="rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-red-500">{selected.trashed ? <ArchiveRestore size={19}/> : <Trash2 size={19}/>}</button></div><div className="mt-4 flex flex-wrap gap-2"><span className="rounded-full bg-violet-soft px-3 py-1 text-[10px] font-bold text-violet-strong">{selected.course}</span>{selected.taskSlug && <span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] text-slate-500">Course note</span>}</div></header>
            <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-4 py-2"><select onChange={event => { if (event.target.value === "heading") formatSelection("## ", "", "Heading"); event.currentTarget.value = "normal"; }} defaultValue="normal" className="rounded-lg px-3 py-2 text-xs text-slate-600 outline-none"><option value="normal">Normal text</option><option value="heading">Heading</option></select>{[
              {Icon:Bold,label:"Bold"}, {Icon:Italic,label:"Italic"}, {Icon:Code2,label:"Code"}, {Icon:List,label:"List"}, {Icon:LinkIcon,label:"Link"},
            ].map(({Icon,label}) => <button key={label} onClick={() => applyFormat(label)} title={label} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"><Icon size={16}/></button>)}<button onClick={save} className="ml-auto flex items-center gap-2 rounded-xl bg-violet-bright px-5 py-2 text-xs font-bold text-white">{saved ? <Check size={15}/> : <Save size={15}/>} {saved ? "Saved" : "Save"}</button></div>
            <textarea ref={editorRef} value={selected.content} onChange={event => updateSelected({ content: event.target.value })} className="min-h-[500px] w-full resize-none p-6 text-sm leading-7 text-slate-700 outline-none sm:p-8" placeholder="Add a new line, or write what you learned..." aria-label="Note content"/>
          </> : <div className="grid min-h-[690px] place-items-center p-8 text-center"><div><FileText className="mx-auto text-violet-300" size={44}/><h2 className="mt-4 text-xl font-black">No note selected</h2><p className="mt-2 text-sm text-slate-500">Choose a note from the list or create a new one.</p><button onClick={createNote} className="mt-5 rounded-xl bg-violet-bright px-5 py-3 text-sm font-bold text-white">Create a note</button></div></div>}
        </section>
      </div>
    </main>
  </AppShell>;
}
