import { useState } from "react";
import { TerminalSquare, Trash2, Info, LoaderCircle } from "lucide-react";
import { languageOption } from "../../lib/programmingLanguages";

interface TerminalProps {
  output: string[]; isError: boolean; executionTimeMs: number; language: string;
  onClearOutput: () => void; isDarkTheme: boolean; isRunning?: boolean;
}

export function Terminal({ output, isError, executionTimeMs, language, onClearOutput, isDarkTheme, isRunning = false }: TerminalProps) {
  const [details, setDetails] = useState(false);
  const muted = isDarkTheme ? "text-slate-400" : "text-slate-500";
  const border = isDarkTheme ? "border-white/10" : "border-slate-200";
  const status = isRunning ? "Running in sandbox…" : !output.length ? "Ready when you are" : isError ? "Execution needs attention" : "Execution finished";
  return <section aria-label="Execution output" className={`flex w-full flex-col overflow-hidden rounded-b-2xl border border-t-0 font-mono ${border} ${isDarkTheme ? "bg-[#0c0b18] text-slate-200" : "bg-slate-50 text-slate-900"}`}>
    <div className={`flex items-center justify-between border-b px-4 py-2.5 ${border}`}>
      <div className="flex items-center gap-2 text-xs font-bold"><TerminalSquare size={14} className="text-violet-400"/>Output</div>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Execution details" aria-expanded={details} onClick={() => setDetails(value => !value)} className={`rounded-lg p-2 hover:bg-violet-500/10 ${muted}`}><Info size={14}/></button>
        <button type="button" onClick={onClearOutput} disabled={isRunning || !output.length} className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] hover:bg-violet-500/10 disabled:opacity-40 ${muted}`}><Trash2 size={13}/>Clear</button>
      </div>
    </div>
    {details && <div className={`border-b px-4 py-3 text-[11px] leading-5 ${border} ${muted}`}>This is informal playground execution. Formal tests and AI audits happen in the task workspace. No curriculum progress is awarded here.</div>}
    <div role="log" aria-live="polite" aria-busy={isRunning} className="min-h-[160px] max-h-[280px] overflow-auto p-4 text-xs leading-6">
      {output.length ? <pre className={`whitespace-pre-wrap break-words font-mono ${isError ? "text-red-400" : ""}`}>{output.join("\n")}</pre> : <div className={`flex min-h-28 flex-col items-center justify-center gap-2 text-center ${muted}`}><TerminalSquare size={22} className="opacity-50"/><p>Run your code. See what happens.</p><p className="text-[10px] opacity-70">Output from the execution service appears here.</p></div>}
    </div>
    <div className={`flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-[10px] ${border} ${muted}`}>
      <span className="flex items-center gap-2" role="status">{isRunning ? <LoaderCircle size={11} className="animate-spin text-violet-400"/> : <span className={`h-1.5 w-1.5 rounded-full ${isError && output.length ? "bg-red-400" : output.length ? "bg-lime" : "bg-slate-500"}`}/ >}{status}</span>
      <span>{languageOption(language)?.label || language}{output.length > 0 && !isRunning && executionTimeMs > 0 ? ` · ${executionTimeMs} ms` : ""}</span>
    </div>
  </section>;
}
