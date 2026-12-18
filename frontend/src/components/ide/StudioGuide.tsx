import { Bot, Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { renderSafeMarkdown } from "../platform/NoteEditor";
import { useApi } from "../../lib/useApi";
import type { StudioFile } from "../../lib/playgroundWorkspace";

type Turn = { role: "user" | "ai"; text: string };

export function StudioGuide({ userId, file, onSignIn }: { userId?: string; file?: StudioFile; onSignIn(): void }) {
  const api = useApi();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [attach, setAttach] = useState(false);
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
      const context = history.slice(-6).map(t => (t.role === "user" ? "Learner: " : "Guide: ") + t.text.slice(0, 750)).join("\n");
      const message = [
        text,
        context && "Earlier turns in this conversation (context only):\n" + context,
        attach && file && "Here is my current playground code:\n" + file.path + "\n" + file.code.slice(0, 6000),
      ].filter(Boolean).join("\n\n");
      const response = await api<{ message: string }>("/api/guide", { method: "POST", body: JSON.stringify({ message, mode: "playground" }) });
      if (!response.message?.trim()) throw Error("The Guide sent an empty reply. Try again.");
      setHistory(past => [...past, { role: "user" as const, text }, { role: "ai" as const, text: response.message.trim() }].slice(-24));
      setDraft(""); setAttach(false);
    } catch (err) { setError(err instanceof Error ? err.message : "The Guide is unavailable. Try again."); }
    finally { activeRequest.current = false; setBusy(false); }
  }

  return <div className="gxide-guide">
    {open && <section id="gxide-guide-panel" className="gxide-guide-panel" aria-label="Playground Guide" onKeyDown={e => { if (e.key === "Escape") close(); }}>
      <header className="gxide-panelbar"><span className="gxide-paneltitle"><Bot size={18}/> Playground Guide</span><div className="gxide-spacer"/><button type="button" className="gxide-icon" aria-label="Close Guide" onClick={close}><X size={17}/></button></header>
      <div className="gxide-guide-log" role="log" aria-live="polite">
        {!history.length && <p>Ask about an error, a language, or something you’re trying to build. The Guide can explain code, but doesn’t edit your project.</p>}
        {history.map((t, i) => <div key={i} className={`gxide-turn ${t.role}`}>
          {t.role === "ai" ? <div dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(t.text) }}/> : t.text}
        </div>)}
        {busy && <p>Thinking…</p>}
        <div ref={end}/>
      </div>
      <form onSubmit={e => void send(e)} className="gxide-guide-form">
        {error && <p role="alert" className="gxide-error">{error}</p>}
        {file && <label><input type="checkbox" checked={attach} onChange={e => setAttach(e.target.checked)}/> Include the open file</label>}
        <div><textarea ref={input} aria-label="Ask the Guide" placeholder={userId ? "Ask a question…" : "Sign in to ask the Guide"} value={draft} rows={2} maxLength={2400} disabled={busy} onChange={e => setDraft(e.target.value)}/><button className="gxide-run" aria-label="Send question" disabled={busy || !draft.trim()}><Send size={16}/></button></div>
      </form>
    </section>}
    <button ref={toggle} type="button" className="gxide-guide-toggle" aria-label={open ? "Hide Guide" : "Open Guide"} aria-controls="gxide-guide-panel" aria-expanded={open} title="Playground Guide" onClick={() => open ? close() : setOpen(true)}>{open ? <X size={21}/> : <Bot size={23}/>}</button>
  </div>;
}
