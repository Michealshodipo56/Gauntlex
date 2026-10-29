import Editor from "@monaco-editor/react";
import { CheckCircle2, LoaderCircle, TerminalSquare } from "lucide-react";
import { useEffect, useState } from "react";
import { useApi } from "../../lib/useApi";

interface ExecutionResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  durationMS: number;
}

export function TypeScriptCodeWorkspace({
  unitSlug,
  starterCode,
  onSuccessfulRun,
}: {
  unitSlug: string;
  starterCode: string;
  onSuccessfulRun: () => void;
}) {
  const api = useApi();
  const storageKey = `gauntlex:typescript:${unitSlug}:main.ts`;
  const [code, setCode] = useState(() => localStorage.getItem(storageKey) || starterCode);
  const [command, setCommand] = useState("");
  const [output, setOutput] = useState("Type a command below to run your TypeScript file.\nTry: npx tsx main.ts");
  const [running, setRunning] = useState(false);
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    setCode(localStorage.getItem(storageKey) || starterCode);
    setOutput("Type a command below to run your TypeScript file.\nTry: npx tsx main.ts");
    setPassed(false);
  }, [starterCode, storageKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => localStorage.setItem(storageKey, code), 250);
    return () => window.clearTimeout(timer);
  }, [code, storageKey]);

  const execute = async () => {
    const value = command.trim();
    if (!value || running) return;
    if (!/(^|\s)(tsx|ts-node|tsc)(\s|$)|npm\s+(run\s+)?(start|test|check)/i.test(value)) {
      setOutput(`gauntlex@typescript$ ${value}\nCommand not available in this workspace. Try: npx tsx main.ts`);
      return;
    }
    setRunning(true);
    setOutput(`gauntlex@typescript$ ${value}\nRunning…`);
    try {
      const result = await api<ExecutionResult>("/api/execute", {
        method: "POST",
        body: JSON.stringify({ language: "typescript", files: { "main.ts": code } }),
      });
      const text = [result.stdout, result.stderr].filter(Boolean).join("\n");
      setOutput(
        `gauntlex@typescript$ ${value}\n${text || "Process finished without output."}\n\nExit ${result.exitCode} · ${result.durationMS}ms`,
      );
      const successful = result.exitCode === 0 && !result.timedOut;
      setPassed(successful);
      if (successful) onSuccessfulRun();
    } catch (error) {
      setOutput(
        `gauntlex@typescript$ ${value}\n${error instanceof Error ? error.message : "Execution is temporarily unavailable."}`,
      );
    } finally {
      setRunning(false);
      setCommand("");
    }
  };

  return (
    <section className="overflow-hidden rounded-3xl border border-[#263147] bg-[#0b1120] shadow-xl">
      <header className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-white">
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="h-2.5 w-2.5 rounded-full bg-[#3178C6]" /> main.ts
        </div>
        {passed && (
          <span className="flex items-center gap-1.5 text-[10px] font-bold text-lime">
            <CheckCircle2 size={13} /> Last run succeeded
          </span>
        )}
      </header>
      <Editor
        height="430px"
        language="typescript"
        theme="vs-dark"
        value={code}
        onChange={(value) => setCode(value || "")}
        options={{
          minimap: { enabled: false },
          fontSize: 13,
          lineHeight: 22,
          padding: { top: 16 },
          scrollBeyondLastLine: false,
          automaticLayout: true,
        }}
      />
      <div className="border-t border-white/10 bg-[#070b14]">
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 text-xs font-bold text-white">
          <TerminalSquare size={15} className="text-[#75B8F5]" /> Terminal
          {running && <LoaderCircle size={13} className="ml-auto animate-spin text-lime" />}
        </div>
        <pre className="min-h-28 max-h-52 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-[11px] leading-5 text-slate-300">
          {output}
        </pre>
        <label className="flex items-center gap-2 border-t border-white/10 px-4 py-3 font-mono text-[11px] text-lime">
          <span>$</span>
          <input
            value={command}
            onChange={(event) => setCommand(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void execute();
            }}
            disabled={running}
            aria-label="Terminal command"
            placeholder="npx tsx main.ts"
            className="min-w-0 flex-1 bg-transparent text-slate-100 outline-none placeholder:text-slate-600"
          />
        </label>
      </div>
    </section>
  );
}
