import { Bot, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { renderSafeMarkdown } from "../platform/NoteEditor";
import { useApi } from "../../lib/useApi";
import { playgroundGuideContext } from "../../lib/playgroundGuideContext";

type Turn = { role: "user" | "ai"; text: string };

export function StudioGuide({ userId, files, activePath, onSignIn }: {
  userId?: string; files: readonly {path: string; code: string}[]; activePath?: string; onSignIn(): void;
}) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [contextNote, setContextNote] = useState("");
  const key = userId ? "gauntlex.ide.chat." + userId : "";
  const [history, setHistory] = useState<Turn[]>(() => {
    if (!key) return [];
    try {
      const stored = JSON.parse(localStorage.getItem(key) || "[]") as Turn[];
      return Array.isArray(stored) ? stored.filter(t => t && ["user","ai"].includes(t.role) && typeof t.text === "string").slice(-24) : [];
    } catch { return []; }
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const activeRequest = useRef(false);
  const end = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const close = () => { setOpen(false); toggle.current?.focus(); };
  useEffect(() => {
    if (!key) return;
    try { localStorage.setItem(key, JSON.stringify(history)); } catch { /* Session history is still usable. */ }
  }, [key, history]);
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: "nearest" }); }, [history, busy, open]);
  useEffect(() => { if (open && matchMedia("(pointer: fine)").matches) input.current?.focus(); }, [open]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || activeRequest.current) return;
    if (!userId) { onSignIn(); return; }
    activeRequest.current = true;
    setBusy(true); setError("");
    try {
      const { message, partial, skipped } = playgroundGuideContext(text, files, activePath, history);
      setContextNote([
        partial ? "Large projects are shared as excerpts and file names." : "",
        skipped ? "Likely credential files were left out." : "",
      ].filter(Boolean).join(" "));
      const response = await api<{ message: string }>("/api/guide", { method: "POST", body: JSON.stringify({ message, mode: "playground" }) });
      if (!response.message?.trim()) throw Error("The Guide sent an empty reply. Try again.");
      setHistory(past => [...past, { role: "user" as const, text }, { role: "ai" as const, text: response.message.trim() }].slice(-24));
      setDraft("");
    } catch (err) { setError(err instanceof Error ? err.message : "The Guide is unavailable. Try again."); }
    finally { activeRequest.current = false; setBusy(false); }
  }

  return <div className="gxide-guide">
    {open && <section id="gxide-guide-panel" className="gxide-guide-panel" aria-label="Playground Guide" onKeyDown={e => { if (e.key === "Escape" && !e.nativeEvent.isComposing) close(); }}>
      <header className="gxide-panelbar"><span className="gxide-paneltitle"><Bot size={18}/> Playground Guide</span><div className="gxide-spacer"/><button type="button" className="gxide-icon" aria-label="Close Guide" onClick={close}><X size={17}/></button></header>
      <div className="gxide-guide-log" role="log" aria-live="polite">
        {!history.length && <p>Ask about your project. The Guide reads your files automatically and can explain code, but doesn’t edit it.</p>}
        {history.map((t, i) => <div key={i} className={`gxide-turn ${t.role}`}>
          {t.role === "ai" ? <div dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(t.text) }}/> : t.text}
        </div>)}
        {busy && <p>Thinking…</p>}
        <div ref={end}/>
      </div>
      <form onSubmit={e => void send(e)} className="gxide-guide-form">
        {error && <p role="alert" className="gxide-error">{error}</p>}
        {contextNote && <p role="status" className="mb-2 text-xs text-slate-400">{contextNote}</p>}
        <div><textarea ref={input} aria-label="Ask the Guide" placeholder={userId ? "Ask a question…" : "Sign in to ask the Guide"} value={draft} rows={2} maxLength={2400} disabled={busy} enterKeyHint="send" onChange={e => setDraft(e.target.value)} onKeyDown={e => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
          e.preventDefault();
          e.currentTarget.form?.requestSubmit();
        }}/><button type="submit" className="gxide-run" aria-label="Send question" disabled={busy || !draft.trim()}><Send size={16}/></button></div>
      </form>
    </section>}
    <button ref={toggle} type="button" className="gxide-guide-toggle" aria-label={open ? "Hide Guide" : "Open Guide"} aria-controls="gxide-guide-panel" aria-expanded={open} title="Playground Guide" onClick={() => open ? close() : setOpen(true)}>{open ? <X size={21}/> : <Bot size={23}/>}</button>
  </div>;
}
