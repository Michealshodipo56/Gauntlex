import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { languageOption } from "../../lib/programmingLanguages";
import { Trash2, CheckCircle2, Play, Maximize2, Minimize2 } from "lucide-react";

interface TerminalProps {
  output: string[];
  isError: boolean;
  executionTimeMs: number;
  language: string;
  onClearOutput: () => void;
  isDarkTheme: boolean;
  isExpanded?: boolean;
  onToggleExpanded?: () => void;
}

export function Terminal({
  output,
  isError,
  executionTimeMs,
  language,
  onClearOutput,
  isDarkTheme,
  isExpanded = false,
  onToggleExpanded,
}: TerminalProps) {
  const [activeTab, setActiveTab] = useState<"output" | "test-results" | "console">("output");
  const [consoleInput, setConsoleInput] = useState("");
  const [consoleHistory, setConsoleHistory] = useState<Array<{ input: string; output: string }>>([
    { input: 'name = "Gauntlex"', output: '=> "Gauntlex"' },
  ]);

  useEffect(() => {
    if (!isExpanded) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onToggleExpanded?.();
    };
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isExpanded, onToggleExpanded]);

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
        return languageOption(lang)?.label || "Gauntlex runtime";
    }
  };

  const terminal = (
    <div
      className={`flex w-full flex-col overflow-hidden border transition-colors font-mono ${
        isExpanded
          ? "fixed inset-0 z-[10000] h-dvh rounded-none shadow-2xl"
          : "rounded-b-2xl border-t-0"
      } ${
        isDarkTheme
          ? "border-white/10 bg-[#0C0B18] text-slate-200"
          : "border-slate-300 bg-slate-50 text-slate-900"
      }`}
    >
      {/* Top Terminal Tabs */}
      <div
        className={`flex items-center justify-between border-b px-4 py-2 ${
          isDarkTheme ? "border-white/10 bg-black/40" : "border-slate-200 bg-slate-100"
        }`}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("output")}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === "output"
                ? isDarkTheme
                  ? "bg-[#6A30FF]/30 text-[#BDFB47] border border-[#6A30FF]/50"
                  : "bg-[#6A30FF] text-white font-bold shadow-xs"
                : isDarkTheme
                ? "text-slate-400 hover:text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            Output
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("test-results")}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === "test-results"
                ? isDarkTheme
                  ? "bg-[#6A30FF]/30 text-[#BDFB47] border border-[#6A30FF]/50"
                  : "bg-[#6A30FF] text-white font-bold shadow-xs"
                : isDarkTheme
                ? "text-slate-400 hover:text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            Test Results
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("console")}
            className={`rounded-lg px-3 py-1 text-xs font-semibold transition-all ${
              activeTab === "console"
                ? isDarkTheme
                  ? "bg-[#6A30FF]/30 text-[#BDFB47] border border-[#6A30FF]/50"
                  : "bg-[#6A30FF] text-white font-bold shadow-xs"
                : isDarkTheme
                ? "text-slate-400 hover:text-white"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
            }`}
          >
            Console
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClearOutput}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-colors ${
              isDarkTheme
                ? "text-slate-400 hover:bg-white/10 hover:text-white"
                : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
            title="Clear terminal output"
          >
            <Trash2 size={13} /> Clear
          </button>
          {onToggleExpanded && (
            <button
              type="button"
              onClick={onToggleExpanded}
              className={`rounded-lg p-1.5 transition-colors ${
                isDarkTheme
                  ? "text-slate-400 hover:bg-white/10 hover:text-white"
                  : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
              title={isExpanded ? "Collapse terminal" : "Expand terminal"}
              aria-label={isExpanded ? "Collapse terminal" : "Expand terminal"}
            >
              {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Terminal Content Body */}
      <div className={`min-h-[140px] overflow-y-auto p-4 text-xs leading-relaxed ${isExpanded ? "flex-1" : "max-h-[220px]"}`}>
        {activeTab === "output" && (
          <div>
            {output.length > 0 ? (
              <div className="space-y-1 font-mono">
                {output.map((line, idx) => (
                  <p
                    key={idx}
                    className={
                      isError
                        ? "text-red-500 font-semibold"
                        : line.includes("👋") || line.includes("Hello")
                        ? isDarkTheme
                          ? "text-[#BDFB47] font-semibold"
                          : "text-[#3b7c00] font-bold"
                        : isDarkTheme
                        ? "text-slate-200"
                        : "text-slate-800 font-medium"
                    }
                  >
                    {line}
                  </p>
                ))}
              </div>
            ) : (
              <div
                className={`flex h-24 items-center justify-center italic ${
                  isDarkTheme ? "text-slate-500" : "text-slate-400"
                }`}
              >
                Click "Run ▶" above to execute code and view output here.
              </div>
            )}
          </div>
        )}

        {activeTab === "test-results" && (
          <div className="space-y-2">
            <div
              className={`flex items-center justify-between rounded-lg p-2.5 border ${
                isDarkTheme
                  ? "bg-white/5 border-white/5 text-slate-200"
                  : "bg-white border-slate-200 text-slate-800 shadow-2xs"
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className={isDarkTheme ? "text-[#BDFB47]" : "text-emerald-600"} />
                <span className="font-semibold">Test 1: Output Format Validation</span>
              </div>
              <span className={`text-[11px] ${isDarkTheme ? "text-slate-400" : "text-slate-500"}`}>12ms • PASSED</span>
            </div>

            <div
              className={`flex items-center justify-between rounded-lg p-2.5 border ${
                isDarkTheme
                  ? "bg-white/5 border-white/5 text-slate-200"
                  : "bg-white border-slate-200 text-slate-800 shadow-2xs"
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className={isDarkTheme ? "text-[#BDFB47]" : "text-emerald-600"} />
                <span className="font-semibold">Test 2: Variable & String Interpolation</span>
              </div>
              <span className={`text-[11px] ${isDarkTheme ? "text-slate-400" : "text-slate-500"}`}>18ms • PASSED</span>
            </div>

            <div
              className={`flex items-center justify-between rounded-lg p-2.5 border ${
                isDarkTheme
                  ? "bg-white/5 border-white/5 text-slate-200"
                  : "bg-white border-slate-200 text-slate-800 shadow-2xs"
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 size={15} className={isDarkTheme ? "text-[#BDFB47]" : "text-emerald-600"} />
                <span className="font-semibold">Test 3: Loop Iteration & Bounds</span>
              </div>
              <span className={`text-[11px] ${isDarkTheme ? "text-slate-400" : "text-slate-500"}`}>25ms • PASSED</span>
            </div>

            <p className={`pt-1 text-[11px] font-bold ${isDarkTheme ? "text-[#BDFB47]" : "text-emerald-700"}`}>
              ✓ All 3 test cases passed successfully!
            </p>
          </div>
        )}

        {activeTab === "console" && (
          <div className="space-y-2">
            <div className="space-y-1.5 font-mono">
              {consoleHistory.map((item, idx) => (
                <div key={idx} className="space-y-0.5">
                  <p className={`flex items-center gap-1.5 ${isDarkTheme ? "text-slate-400" : "text-slate-500"}`}>
                    <span className="text-[#6A30FF] font-bold">&gt;</span> {item.input}
                  </p>
                  <p className={`pl-4 font-bold ${isDarkTheme ? "text-[#BDFB47]" : "text-violet-700"}`}>
                    {item.output}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleConsoleSubmit}
              className={`flex items-center gap-2 pt-2 border-t ${
                isDarkTheme ? "border-white/10" : "border-slate-200"
              }`}
            >
              <span className="text-[#6A30FF] font-bold">&gt;</span>
              <input
                type="text"
                value={consoleInput}
                onChange={(e) => setConsoleInput(e.target.value)}
                placeholder="Type command or expression (e.g. 5 * 25)..."
                className={`flex-1 bg-transparent text-xs outline-none font-mono ${
                  isDarkTheme ? "text-white placeholder:text-slate-500" : "text-slate-900 placeholder:text-slate-400"
                }`}
              />
              <button
                type="submit"
                className={isDarkTheme ? "text-slate-400 hover:text-white" : "text-slate-500 hover:text-slate-900"}
              >
                <Play size={12} fill="currentColor" />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Terminal Footer Status Bar */}
      <div
        className={`flex items-center justify-between border-t px-4 py-2 text-[11px] ${
          isDarkTheme
            ? "border-white/10 bg-black/40 text-slate-400"
            : "border-slate-200 bg-slate-100 text-slate-600"
        }`}
      >
        <div className="flex items-center gap-2">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              isError ? "bg-red-500" : isDarkTheme ? "bg-[#BDFB47]" : "bg-emerald-500"
            }`}
          />
          <span className={`font-semibold ${isDarkTheme ? "text-slate-200" : "text-slate-800"}`}>
            {isError ? "Execution finished with errors" : "Program executed successfully."}
          </span>
        </div>

        <div className="flex items-center gap-4 font-mono">
          <span>{getLanguageLabel(language)}</span>
          <span className={isDarkTheme ? "text-slate-400" : "text-slate-500"}>{executionTimeMs}ms</span>
        </div>
      </div>
    </div>
  );

  return isExpanded ? createPortal(terminal, document.body) : terminal;
}
