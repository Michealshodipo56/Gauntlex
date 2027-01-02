import Editor from "@monaco-editor/react";
import { CheckCircle2, LoaderCircle, Settings, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useApi } from "../../lib/useApi";
import { useAuth } from "../../lib/auth";
import { accountStorageKey } from "../../lib/accountStorage";
import { SelectMenu } from "../platform/SelectMenu";
import { parsePythonCommand } from "../../lib/challengeBrief";

interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  durationMS: number;
}

export function FocusedCodeWorkspace({
  courseId = "typescript",
  language = "typescript",
  filename = "main.ts",
  commandHint = "npx tsx main.ts",
  languageLabel = "TypeScript",
  unitSlug,
  starterCode,
  onSuccessfulRun,
  onCheckResult,
  onSourceChange,
  onCodeChange,
  onOutputChange,
}: {
  courseId?: "typescript" | "python";
  language?: "typescript" | "python";
  filename?: string;
  commandHint?: string;
  languageLabel?: string;
  unitSlug: string;
  starterCode: string;
  onSuccessfulRun: () => void;
  onCheckResult?: (passed: boolean) => void;
  onSourceChange?: () => void;
  onCodeChange?: (code: string) => void;
  onOutputChange?: (output: string) => void;
}) {
  const api = useApi();
  const { userId } = useAuth();
  const storageKey = accountStorageKey(userId || "anonymous", "focused-code", courseId, unitSlug, filename);
  const [code, setCode] = useState(
    () => localStorage.getItem(storageKey) || starterCode,
  );
  const [command, setCommand] = useState("");
  const [output, setOutput] = useState(
    `Type a command below to run your ${languageLabel} file.\nTry: ${commandHint}`,
  );
  const [running, setRunning] = useState(false);
  const [stdin, setStdin] = useState("");
  const [passed, setPassed] = useState(false);
  const [terminalTab, setTerminalTab] = useState<"terminal" | "output">(
    "terminal",
  );
  const [showSettings, setShowSettings] = useState(false);
  const [fontSize, setFontSize] = useState(13);
  const [wordWrap, setWordWrap] = useState(false);
  const sourceRevision = useRef(0);

  useEffect(() => {
    sourceRevision.current += 1;
    setCode(localStorage.getItem(storageKey) || starterCode);
    setOutput(
      `Type a command below to run your ${languageLabel} file.\nTry: ${commandHint}`,
    );
    setPassed(false);
    return () => { sourceRevision.current += 1; };
  }, [commandHint, languageLabel, starterCode, storageKey]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => localStorage.setItem(storageKey, code),
      250,
    );
    onCodeChange?.(code);
    return () => window.clearTimeout(timer);
  }, [code, onCodeChange, storageKey]);

  useEffect(() => {
    onOutputChange?.(output);
  }, [onOutputChange, output]);

  const execute = async (check = false) => {
    const value = check ? "python -m pytest tests -q" : command.trim();
    if (!value || running) return;
    const commandAllowed =
      language === "python"
        ? /(^|\s)(python|python3|pytest)(\s|$)/i.test(value)
        : /(^|\s)(tsx|ts-node|tsc)(\s|$)|npm\s+(run\s+)?(start|test|check)/i.test(
            value,
          );
    if (!commandAllowed) {
      setOutput(
        `gauntlex@${courseId}$ ${value}\nCommand not available in this workspace. Try: ${commandHint}`,
      );
      return;
    }
    setRunning(true);
    setTerminalTab("terminal");
    setOutput(`gauntlex@${courseId}$ ${value}\nRunning…`);
    const checkedRevision = sourceRevision.current;
    try {
      const pythonCommand = language === "python" ? parsePythonCommand(value, filename) : undefined;
      const checking = Boolean(pythonCommand?.check);
      if (checking) onCheckResult?.(false);
      const endpoint = checking ? `/api/courses/python/units/${unitSlug}/check` : "/api/execute";
      const result = await api<ExecutionResult>(endpoint, {
        method: "POST",
        body: JSON.stringify({
          language,
          files: { [filename]: code },
          ...(language === "python" && !checking ? { runFile: filename, args: pythonCommand?.args, stdin } : {}),
        }),
      });
      if (checkedRevision !== sourceRevision.current) return;
      const text = [result.stdout, result.stderr].filter(Boolean).join("\n");
      setOutput(
        `gauntlex@${courseId}$ ${value}\n${text || "Process finished without output."}\n\nExit ${result.exitCode} · ${result.durationMS}ms`,
      );
      const successful = result.exitCode === 0 && !result.timedOut;
      setPassed(successful);
      if (checking) onCheckResult?.(successful);
      else if (successful && language !== "python") onSuccessfulRun();
    } catch (error) {
      setOutput(
        `gauntlex@${courseId}$ ${value}\n${error instanceof Error ? error.message : "Execution is temporarily unavailable."}`,
      );
    } finally {
      setRunning(false);
      setCommand("");
    }
  };

  return (
    <>
      <section className="overflow-visible rounded-xl border border-white/15 bg-[#0c0f18]">
        <div className="relative z-10 flex min-h-12 items-center justify-between gap-3 border-b border-white/10 bg-white/[.025] px-3 py-1.5">
          <div className="flex items-center gap-2 rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-bold text-white">
            <span className="h-2 w-2 rounded-full bg-[#3178C6]" /> {filename}
          </div>
          <div className="flex items-center gap-3">
            {passed && (
              <span className="hidden items-center gap-1.5 text-[10px] font-bold text-lime sm:flex">
                <CheckCircle2 size={13} /> Last run succeeded
              </span>
            )}
            <span className="rounded-lg border border-white/10 bg-[#090c14] px-4 py-2 text-xs font-bold text-slate-300">
              {languageLabel}
            </span>
          </div>
        </div>
        <div className="relative z-0 h-[360px] overflow-hidden rounded-b-xl bg-[#0a0d15]">
          <Editor
            path={`${unitSlug}/${filename}`}
            language={language}
            theme="vs-dark"
            value={code}
            onChange={(value) => { sourceRevision.current += 1; setCode(value || ""); setPassed(false); onSourceChange?.(); }}
            options={{
              automaticLayout: true,
              fontFamily: "JetBrains Mono, monospace",
              fontSize,
              lineHeight: Math.round(fontSize * 1.7),
              wordWrap: wordWrap ? "on" : "off",
              minimap: { enabled: false },
              bracketPairColorization: { enabled: true },
              tabSize: 2,
              insertSpaces: true,
              scrollBeyondLastLine: false,
              padding: { top: 14, bottom: 14 },
            }}
          />
        </div>
      </section>

      {language === "python" && (
        <div className="mt-3 flex flex-wrap items-start gap-3">
          <label className="min-w-0 flex-1 text-xs text-slate-400">
            Program input (stdin)
            <textarea aria-label="Program input" value={stdin} onChange={event => setStdin(event.target.value)}
              className="mt-2 block h-20 w-full rounded-lg border border-white/10 bg-[#0c0f18] p-3 font-mono text-xs text-slate-200"
              placeholder="Enter the input lines from the example" />
          </label>
          <button type="button" disabled={running} onClick={() => void execute(true)}
            className="mt-6 rounded-lg bg-violet-bright px-4 py-3 text-xs font-bold text-white disabled:opacity-40">
            {running ? "Checking…" : "Run challenge checks"}
          </button>
        </div>
      )}

      <section className="mt-3 overflow-visible rounded-xl border border-white/15 bg-[#050811]">
        <div className="relative flex items-center justify-between border-b border-white/10 px-3">
          <div className="flex">
            <button
              type="button"
              onClick={() => setTerminalTab("terminal")}
              className={`px-4 py-3 text-xs font-bold ${terminalTab === "terminal" ? "border-b-2 border-violet-400 text-white" : "text-slate-500 hover:text-slate-300"}`}
            >
              Terminal
            </button>
            <button
              type="button"
              onClick={() => setTerminalTab("output")}
              className={`px-4 py-3 text-xs font-bold ${terminalTab === "output" ? "border-b-2 border-violet-400 text-white" : "text-slate-500 hover:text-slate-300"}`}
            >
              Output
            </button>
          </div>
          <div className="flex items-center gap-2">
            {running && (
              <LoaderCircle size={14} className="animate-spin text-lime" />
            )}
            <button
              type="button"
              onClick={() => setShowSettings((value) => !value)}
              aria-expanded={showSettings}
              aria-label="Editor settings"
              className={`rounded-lg p-2 ${showSettings ? "bg-violet-500/20 text-violet-200" : "text-slate-500 hover:bg-white/10 hover:text-white"}`}
            >
              <Settings size={16} />
            </button>
            <button
              type="button"
              onClick={() => setOutput("")}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-slate-400 hover:bg-white/10 hover:text-white"
            >
              <Trash2 size={14} /> Clear
            </button>
          </div>
          {showSettings && (
            <div className="absolute right-3 top-12 z-30 w-56 rounded-xl border border-white/10 bg-[#111522] p-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  Editor settings
                </span>
                <button
                  onClick={() => setShowSettings(false)}
                  className="text-slate-500 hover:text-white"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="mt-4 flex items-center justify-between text-[11px] text-slate-400">
                <span>Word wrap</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={wordWrap}
                  onClick={() => setWordWrap((value) => !value)}
                  className={`relative h-5 w-9 rounded-full ${wordWrap ? "bg-violet-500" : "bg-white/10"}`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${wordWrap ? "translate-x-[18px]" : "translate-x-0.5"}`}
                  />
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3 text-[11px] text-slate-400">
                <span>Font size</span>
                <SelectMenu
                  value={String(fontSize)}
                  options={[12, 13, 14, 15, 16].map((size) => ({
                    value: String(size),
                    label: `${size}px`,
                  }))}
                  onChange={(value) => setFontSize(Number(value))}
                  ariaLabel="Editor font size"
                  dark
                  align="right"
                  className="w-20"
                />
              </div>
            </div>
          )}
        </div>
        <div className="h-40 overflow-y-auto rounded-b-xl px-4 py-4 font-mono text-xs leading-6">
          <pre className="whitespace-pre-wrap text-slate-300">
            {terminalTab === "output" ? output || "No output yet." : output}
          </pre>
          {terminalTab === "terminal" && (
            <label className="mt-2 flex items-center text-lime">
              <span className="mr-2 select-none">gauntlex@workspace$</span>
              <input
                value={command}
                onChange={(event) => setCommand(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void execute();
                }}
                disabled={running}
                aria-label="Terminal command"
                placeholder={running ? "Running…" : commandHint}
                className="min-w-0 flex-1 border-0 bg-transparent text-slate-100 outline-none placeholder:text-slate-700"
              />
            </label>
          )}
        </div>
      </section>
    </>
  );
}
