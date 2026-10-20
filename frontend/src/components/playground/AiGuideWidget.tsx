import { useEffect, useRef, useState } from "react";
import { Sparkles, Send, HelpCircle, AlertCircle, Lightbulb, Lock } from "lucide-react";
import { renderSafeMarkdown } from "../platform/NoteEditor";
import { useApi } from "../../lib/useApi";
import { useCurriculumProgress } from "../../lib/useCurriculumProgress";

interface AiGuideWidgetProps {
  isLoggedIn: boolean;
  onAuthRequired: () => void;
  currentCode: string;
  terminalOutput: string[];
}

export function AiGuideWidget({
  isLoggedIn,
  onAuthRequired,
  currentCode,
  terminalOutput,
}: AiGuideWidgetProps) {
  const api=useApi();
  const progress=useCurriculumProgress();
  const [messages, setMessages] = useState<Array<{ role: "user" | "ai"; text: string }>>([]);
  const [inputQuery, setInputQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<{message:string;query:string}|null>(null);
  const requestInFlight = useRef(false);
  const transcriptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript) return;
    transcript.scrollTop = transcript.scrollHeight;
  }, [messages, loading]);

  const QUICK_PROMPTS = [
    { label: "Explain this code", icon: HelpCircle },
    { label: "What does this error mean?", icon: AlertCircle },
    { label: "Help me improve this solution", icon: Lightbulb },
  ];

  const handlePromptClick = (promptText: string) => {
    if (loading) return;
    if (!isLoggedIn) {
      onAuthRequired();
      return;
    }

    sendAiQuery(promptText);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputQuery.trim() || loading) return;

    if (!isLoggedIn) {
      onAuthRequired();
      return;
    }

    sendAiQuery(inputQuery);
    setInputQuery("");
  };

  const sendAiQuery = async (query: string, retry = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    if (!retry) setMessages((prev) => [...prev, { role: "user", text: query }]);
    setFailure(null);
    setLoading(true);
    try{
      if(!progress.current)throw new Error("Open an unlocked curriculum task before asking the Guide.");
      const context=[
        query,
        currentCode ? `Here is my current code:\n\n${currentCode.slice(-12000)}` : "I am experimenting in the Playground.",
        terminalOutput.length ? `My latest terminal result was:\n${terminalOutput.slice(-8).join("\n")}` : "",
      ].filter(Boolean).join("\n\n");
      const response=await api<{message:string}>("/api/guide",{method:"POST",body:JSON.stringify({message:context,subjectSlug:progress.current})});
      const reply = typeof response.message === "string" ? response.message.trim() : "";
      if (!reply) throw new Error("The AI Guide returned an empty response. Please retry.");
      setMessages(prev=>[...prev,{role:"ai",text:reply}]);
    }catch(error){setFailure({query,message:error instanceof Error?error.message:"The AI Guide is unavailable. Please retry."});}
    finally{requestInFlight.current=false;setLoading(false);}
  };

  return (
    <div className="relative overflow-x-hidden rounded-2xl border border-slate-200 bg-surface p-5 font-sans shadow-xs">
      {!isLoggedIn && (
        <div className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-[#6A30FF]/10 px-2.5 py-1 text-[11px] font-bold text-[#6A30FF]">
          <Lock size={11} /> Auth Required
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#6A30FF] text-white shadow-xs">
            <Sparkles size={16} />
          </div>
          <div className="flex items-center gap-2">
            <h3 className="font-extrabold text-slate-900 text-sm">AI Guide</h3>
            <span className="rounded-full bg-[#EEE9FF] px-2 py-0.5 text-[10px] font-bold text-[#6A30FF]">
              Beta
            </span>
          </div>
        </div>
      </div>

      <p className="text-xs text-slate-500 leading-relaxed mb-4">
        Stuck? Get hints, explanations, and guidance without giving away the answer.
      </p>

      {/* Message Chat Output if active */}
      {messages.length > 0 && (
        <div ref={transcriptRef} className="mb-4 max-h-80 min-w-0 space-y-2 overflow-y-auto overflow-x-hidden pr-1">
          {messages.map((m, idx) => (
            <div
              key={`${m.role}-${idx}`}
              className={`min-w-0 break-words rounded-xl p-3 text-xs leading-relaxed ${
                m.role === "user"
                  ? "ml-4 bg-[#6A30FF] font-medium text-white"
                  : "mr-4 border border-slate-200/80 bg-slate-100 text-slate-800 [&_code]:rounded [&_code]:bg-white/80 [&_code]:px-1 [&_code]:py-0.5 [&_pre]:mt-2 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-white [&_pre]:p-2 [&_pre]:font-mono"
              }`}
            >
              {m.role === "ai"
                ? <div className="guide-reply" dangerouslySetInnerHTML={{ __html: renderSafeMarkdown(m.text) }} />
                : m.text}
            </div>
          ))}
          {loading && (
            <div className="rounded-xl bg-slate-100 p-3 text-xs text-slate-500 animate-pulse">
              AI Guide is thinking…
            </div>
          )}
        </div>
      )}

      {failure && <div role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900"><p>{failure.message}</p><button type="button" onClick={() => void sendAiQuery(failure.query, true)} className="mt-2 font-bold underline">Retry question</button></div>}

      {/* Quick Prompts Options */}
      <div className="space-y-2 mb-4">
        {QUICK_PROMPTS.map((p) => {
          const Icon = p.icon;
          return (
            <button
              key={p.label}
              type="button"
              disabled={loading}
              onClick={() => handlePromptClick(p.label)}
              className="w-full flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:border-[#6A30FF] hover:bg-slate-50 hover:text-[#6A30FF] transition-all text-left shadow-2xs disabled:cursor-wait disabled:opacity-50"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-500 group-hover:text-[#6A30FF]">
                <Icon size={12} />
              </span>
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>

      {/* Prompt Form Input */}
      <form onSubmit={handleFormSubmit} className="relative flex items-center">
        <input
          type="text"
          value={inputQuery}
          disabled={loading}
          onChange={(e) => setInputQuery(e.target.value)}
          placeholder="Ask a question..."
          aria-label="Ask the AI Guide"
          className="w-full rounded-xl border border-slate-200 bg-bg px-4 py-2.5 text-xs text-slate-900 outline-none placeholder:text-slate-400 focus:border-[#6A30FF] focus:bg-surface transition-all pr-10"
        />
        <button
          type="submit"
          aria-label="Send question"
          disabled={loading || !inputQuery.trim()}
          className="absolute right-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-[#6A30FF] text-white hover:bg-[#6332F6] transition-colors shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send size={12} />
        </button>
      </form>
    </div>
  );
}
