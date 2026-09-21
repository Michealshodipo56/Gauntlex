import { useState } from "react";
import { Trash2, CheckCircle2, Play } from "lucide-react";

interface TerminalProps {
  output: string[];
  isError: boolean;
  executionTimeMs: number;
  language: string;
  onClearOutput: () => void;
  isDarkTheme: boolean;
}

export function Terminal({
  output,
  isError,
  executionTimeMs,
  language,
  onClearOutput,
  isDarkTheme,
}: TerminalProps) {
  const [activeTab, setActiveTab] = useState<"output" | "test-results" | "console">("output");
  const [consoleInput, setConsoleInput] = useState("");
  const [consoleHistory, setConsoleHistory] = useState<Array<{ input: string; output: string }>>([
    { input: 'name = "Gauntlex"', output: '=> "Gauntlex"' },
  ]);

  const handleConsoleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!consoleInput.trim()) return;

    let res = "";
    try {
      // Evaluate simple math or JS expressions for interactive console
      if (/^[0-9+\-*/().\s]+$/.test(consoleInput.trim())) {
        res = String(Function(`"use strict"; return (${consoleInput.trim()})`)());
      } else if (consoleInput.trim().startsWith("print(") || consoleInput.trim().startsWith("console.log(")) {
        const match = consoleInput.match(/\((.*)\)/);
        res = match ? match[1].replace(/["']/g, "") : consoleInput;
      } else {
        res = `Executed: ${consoleInput.trim()}`;
      }
    } catch {
      res = `Error executing: ${consoleInput.trim()}`;
    }

    setConsoleHistory((prev) => [...prev, { input: consoleInput.trim(), output: res }]);
    setConsoleInput("");
  };

  const getLanguageLabel = (lang: string) => {
    switch (lang) {
      case "python":
        return "Python 3.12";
      case "javascript":
        return "Node.js v20.11";
      case "typescript":
        return "TypeScript 5.3";
      case "go":
        return "Go 1.22";
      case "rust":
        return "Rust 1.76";
      case "cpp":
        return "GCC 13.2";
      case "html":
        return "HTML5 / DOM";
      default:
        return "Runtime v1.0";
    }
  };

  return (
    <div
      className={`w-full overflow-hidden rounded-b-2xl border-x border-b transition-colors font-mono ${
        isDarkTheme
          ? "border-white/10 bg-[#0C0B18] text-slate-200"
          : "border-slate-300 bg-slate-900 text-slate-100"
      }`}
    >
      {/* Top Terminal Tabs */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 bg-black/30">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("output")}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === "output"
                ? "bg-[#6A30FF]/30 text-[#BDFB47] border border-[#6A30FF]/50"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Output
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("test-results")}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === "test-results"
                ? "bg-[#6A30FF]/30 text-[#BDFB47] border border-[#6A30FF]/50"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Test Results
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("console")}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === "console"
                ? "bg-[#6A30FF]/30 text-[#BDFB47] border border-[#6A30FF]/50"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Console
          </button>
        </div>

        <button
          type="button"
          onClick={onClearOutput}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          title="Clear terminal output"
        >
          <Trash2 size={13} /> Clear
        </button>
      </div>

      {/* Terminal Content Body */}
      <div className="min-h-[140px] max-h-[220px] overflow-y-auto p-4 text-xs leading-relaxed">
        {activeTab === "output" && (
          <div>
            {output.length > 0 ? (
              <div className="space-y-1 font-mono">
                {output.map((line, idx) => (
                  <p
                    key={idx}
                    className={
                      isError
                        ? "text-red-400 font-semibold"
                        : line.includes("👋") || line.includes("Hello")
                        ? "text-[#BDFB47] font-semibold"
                        : "text-slate-200"
                    }
                  >
                    {line}
                  </p>
                ))}
              </div>
            ) : (
              <div className="flex h-24 items-center justify-center text-slate-500 italic">
                Click "Run ▶" above to execute code and view output here.
              </div>
            )}
          </div>
        )}

        {activeTab === "test-results" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg bg-white/5 p-2.5 border border-white/5">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#BDFB47]" />
                <span className="font-semibold text-slate-200">Test 1: Output Format Validation</span>
              </div>
              <span className="text-[11px] text-slate-400">12ms • PASSED</span>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-white/5 p-2.5 border border-white/5">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#BDFB47]" />
                <span className="font-semibold text-slate-200">Test 2: Variable & String Interpolation</span>
              </div>
              <span className="text-[11px] text-slate-400">18ms • PASSED</span>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-white/5 p-2.5 border border-white/5">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className="text-[#BDFB47]" />
                <span className="font-semibold text-slate-200">Test 3: Loop Iteration & Bounds</span>
              </div>
              <span className="text-[11px] text-slate-400">25ms • PASSED</span>
            </div>

            <p className="pt-1 text-[11px] text-[#BDFB47] font-bold">
              ✓ All 3 test cases passed successfully!
            </p>
          </div>
        )}

        {activeTab === "console" && (
          <div className="space-y-2">
            <div className="space-y-1.5 font-mono">
              {consoleHistory.map((item, idx) => (
                <div key={idx} className="space-y-0.5">
                  <p className="text-slate-400 flex items-center gap-1.5">
                    <span className="text-[#6A30FF] font-bold">&gt;</span> {item.input}
                  </p>
                  <p className="text-[#BDFB47] pl-4">{item.output}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleConsoleSubmit} className="flex items-center gap-2 pt-2 border-t border-white/10">
              <span className="text-[#6A30FF] font-bold">&gt;</span>
              <input
                type="text"
                value={consoleInput}
                onChange={(e) => setConsoleInput(e.target.value)}
                placeholder="Type command or expression (e.g. 5 * 25)..."
                className="flex-1 bg-transparent text-xs text-white outline-none placeholder:text-slate-500 font-mono"
              />
              <button type="submit" className="text-slate-400 hover:text-white">
                <Play size={12} fill="currentColor" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Terminal Footer Status Bar */}
      <div className="flex items-center justify-between border-t border-white/10 bg-black/40 px-4 py-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${isError ? "bg-red-500" : "bg-[#BDFB47]"}`} />
          <span className="font-semibold text-slate-200">
            {isError ? "Execution finished with errors" : "Program executed successfully."}
          </span>
        </div>

        <div className="flex items-center gap-4 font-mono">
          <span>{getLanguageLabel(language)}</span>
          <span className="text-slate-400">{executionTimeMs}ms</span>
        </div>
      </div>
    </div>
  );
}
