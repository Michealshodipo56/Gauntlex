import { useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { Sidebar } from "../components/playground/Sidebar";
import { TopNav } from "../components/playground/TopNav";
import {
  CodeEditor,
  type FileTab,
  detectLanguageFromExtension,
  getLanguageIcon,
} from "../components/playground/CodeEditor";
import { Terminal } from "../components/playground/Terminal";
import { AiGuideWidget } from "../components/playground/AiGuideWidget";
import { ShareWidget } from "../components/playground/ShareWidget";
import { ShareModal } from "../components/playground/ShareModal";
import { AuthRequiredModal } from "../components/playground/AuthRequiredModal";
import { Play, Share2, Plus, ChevronDown, UserCheck, UserX } from "lucide-react";
import { motion } from "framer-motion";

const INITIAL_FILES: FileTab[] = [
  {
    id: "1",
    name: "main.py",
    language: "python",
    code: `# Gauntlex Playground\n# Write, run and experiment with code\n\nname = "Gauntlex"\n\nfor i in range(3):\n    print(f"Hello, {name}! 👏")\n\n# Try modifying the code and click Run!`,
  },
  {
    id: "2",
    name: "utils.py",
    language: "python",
    code: `# Utility functions\ndef greet(user):\n    return f"Welcome, {user}!"\n`,
  },
];

const LANGUAGE_OPTIONS = [
  { name: "Python", ext: "py", lang: "python" },
  { name: "JavaScript", ext: "js", lang: "javascript" },
  { name: "TypeScript", ext: "ts", lang: "typescript" },
  { name: "Go", ext: "go", lang: "go" },
  { name: "Rust", ext: "rs", lang: "rust" },
  { name: "C++", ext: "cpp", lang: "cpp" },
  { name: "HTML", ext: "html", lang: "html" },
];

export function PlaygroundPage() {
  const { isSignedIn } = useUser();
  
  // Simulated Auth state toggle for testing/demo (defaults to Clerk signedIn status)
  const [demoAuthOverride, setDemoAuthOverride] = useState<boolean | null>(null);
  const isLoggedIn = demoAuthOverride !== null ? demoAuthOverride : Boolean(isSignedIn);

  const [files, setFiles] = useState<FileTab[]>(INITIAL_FILES);
  const [activeFileId, setActiveFileId] = useState<string>("1");
  const [isDarkTheme, setIsDarkTheme] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);

  // Execution & Terminal State
  const [output, setOutput] = useState<string[]>([
    "Hello, Gauntlex! 👏",
    "Hello, Gauntlex! 👏",
    "Hello, Gauntlex! 👏",
  ]);
  const [isError, setIsError] = useState(false);
  const [executionTime, setExecutionTime] = useState(245);
  const [isRunning, setIsRunning] = useState(false);

  // Modals
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const activeFile = files.find((f) => f.id === activeFileId) || files[0];

  // Code Execution logic
  const handleRunCode = () => {
    setIsRunning(true);
    const startTime = performance.now();

    setTimeout(() => {
      try {
        const code = activeFile.code;
        const lang = activeFile.language;
        let logs: string[] = [];

        if (lang === "python") {
          const lines = code.split("\n");
          let variableMap: Record<string, string> = { name: "Gauntlex" };

          // Parse Python variables and print statements
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed.includes("=") && !trimmed.startsWith("#") && !trimmed.startsWith("for")) {
              const [k, v] = trimmed.split("=").map((s) => s.trim());
              variableMap[k] = v.replace(/["']/g, "");
            }

            if (trimmed.startsWith("print(")) {
              let content = trimmed.slice(6, -1);
              if (content.startsWith("f\"") || content.startsWith("f'")) {
                content = content.slice(2, -1);
                for (const [key, val] of Object.entries(variableMap)) {
                  content = content.replace(new RegExp(`{\\s*${key}\\s*}`, "g"), val);
                }
              } else {
                content = content.replace(/["']/g, "");
              }

              // Check if loop wrapper exists
              if (code.includes("range(3)") || code.includes("range(")) {
                logs = [content, content, content];
              } else {
                logs.push(content);
              }
            }
          }

          if (logs.length === 0) {
            logs = ["Program executed cleanly with no output."];
          }
          setIsError(false);
        } else if (lang === "javascript" || lang === "typescript") {
          const capturedLogs: string[] = [];
          const customConsole = {
            log: (...args: any[]) => capturedLogs.push(args.join(" ")),
            error: (...args: any[]) => capturedLogs.push(`Error: ${args.join(" ")}`),
          };

          try {
            const runFn = new Function("console", code);
            runFn(customConsole);
            logs = capturedLogs.length > 0 ? capturedLogs : ["Executed successfully."];
            setIsError(false);
          } catch (err: any) {
            logs = [`Uncaught SyntaxError: ${err.message}`];
            setIsError(true);
          }
        } else {
          // Go, Rust, C++, HTML mock runners
          logs = [
            `Executing ${activeFile.name} (${lang.toUpperCase()})...`,
            `Hello, Gauntlex! 👏`,
            `Build finished successfully.`,
          ];
          setIsError(false);
        }

        setOutput(logs);
      } catch (err: any) {
        setOutput([`Runtime Error: ${err.message || "Execution failed"}`]);
        setIsError(true);
      }

      const duration = Math.round(performance.now() - startTime + Math.random() * 120 + 80);
      setExecutionTime(duration);
      setIsRunning(false);
    }, 300);
  };

  // Tab & File actions
  const handleAddFile = () => {
    const newId = String(Date.now());
    const ext = activeFile.language === "python" ? "py" : activeFile.language === "javascript" ? "js" : "py";
    const newFile: FileTab = {
      id: newId,
      name: `file_${files.length + 1}.${ext}`,
      language: activeFile.language,
      code: activeFile.language === "python" ? `# New Python script\nprint("Hello World!")\n` : `// New JavaScript script\nconsole.log("Hello World!");\n`,
    };
    setFiles((prev) => [...prev, newFile]);
    setActiveFileId(newId);
  };

  const handleCloseFile = (id: string) => {
    if (files.length <= 1) return;
    setFiles((prev) => prev.filter((f) => f.id !== id));
    if (activeFileId === id) {
      const remaining = files.filter((f) => f.id !== id);
      setActiveFileId(remaining[0].id);
    }
  };

  const handleRenameFile = (id: string, newName: string) => {
    const lang = detectLanguageFromExtension(newName);
    setFiles((prev) =>
      prev.map((f) => {
        if (f.id === id) {
          return { ...f, name: newName, language: lang };
        }
        return f;
      })
    );
  };

  const handleCodeChange = (id: string, newCode: string) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, code: newCode } : f))
    );
  };

  const handleSelectLanguageFromDropdown = (opt: typeof LANGUAGE_OPTIONS[0]) => {
    setLangDropdownOpen(false);
    const baseName = activeFile.name.split(".")[0] || "main";
    const newFileName = `${baseName}.${opt.ext}`;
    handleRenameFile(activeFile.id, newFileName);
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col font-sans">
      {/* Auth Demo Switcher Banner (Floating at top right corner for easy test access) */}
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-2xl border border-border bg-surface px-3 py-2 shadow-xl backdrop-blur-md text-xs">
        <span className="font-bold text-slate-500">Auth View Mode:</span>
        <button
          type="button"
          onClick={() => setDemoAuthOverride(false)}
          className={`flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold transition-all ${
            !isLoggedIn ? "bg-red-100 text-red-700 font-bold" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <UserX size={13} /> Logged Out (No Sidebar)
        </button>
        <button
          type="button"
          onClick={() => setDemoAuthOverride(true)}
          className={`flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold transition-all ${
            isLoggedIn ? "bg-[#BDFB47] text-[#11121B] font-bold" : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <UserCheck size={13} /> Logged In (Sidebar)
        </button>
      </div>

      <div className="flex flex-1 min-h-screen">
        {/* Left Sidebar (Only visible when user IS LOGGED IN) */}
        {isLoggedIn && <Sidebar />}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Navbar */}
          <TopNav showSidebar={isLoggedIn} isSimulatedLoggedIn={isLoggedIn} />

          {/* Main Container */}
          <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
            {/* Banner / Title Header */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl lg:max-w-4xl space-y-2">
                {/* Wavy sketch doodle line & text */}
                <div className="relative inline-block">
                  <p className="font-hand text-sm font-bold text-[#6A30FF] tracking-wider uppercase select-none">
                    ~ PRACTICE. EXPERIMENT. IMPROVE. ? ~
                  </p>
                  <svg className="absolute -top-2 -left-3 w-full h-6 pointer-events-none opacity-40" viewBox="0 0 200 20">
                    <path d="M5,15 Q50,5 100,15 T195,10" fill="none" stroke="#6A30FF" strokeWidth="2" strokeDasharray="4 2" />
                  </svg>
                </div>

                {/* Main Heading */}
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-slate-900 leading-[1.15] whitespace-normal sm:whitespace-nowrap">
                  Your coding{" "}
                  <span className="relative inline-block">
                    <span className="rounded-xl bg-[#BDFB47] px-3.5 py-0.5 text-slate-950 font-black shadow-xs transform -rotate-1 inline-block">
                      playground.
                    </span>
                    {/* Hand-drawn purple squiggles beneath playground */}
                    <svg className="absolute -bottom-3 left-0 w-full h-4 text-[#6A30FF] pointer-events-none" viewBox="0 0 160 16" fill="none">
                      <path d="M4 12 C 40 2, 80 16, 120 4 C 140 0, 150 10, 156 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>

                {/* Subtitle */}
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed pt-2 max-w-2xl">
                  Write, run, and test code in your browser. Practice with real tasks, get instant feedback, and improve with the help of AI — all in one place.
                </p>
              </div>

              {/* Action Toolbar above Code Editor */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {/* Language Selector Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setLangDropdownOpen((v) => !v)}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-all shadow-2xs"
                  >
                    {getLanguageIcon(activeFile.language)}
                    <span>{activeFile.language.charAt(0).toUpperCase() + activeFile.language.slice(1)}</span>
                    <ChevronDown size={14} className="text-slate-400" />
                  </button>

                  {langDropdownOpen && (
                    <div className="absolute right-0 top-full mt-1 z-30 w-44 rounded-xl border border-slate-200 bg-surface p-1.5 shadow-xl space-y-1">
                      {LANGUAGE_OPTIONS.map((opt) => (
                        <button
                          key={opt.ext}
                          type="button"
                          onClick={() => handleSelectLanguageFromDropdown(opt)}
                          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors text-left"
                        >
                          {getLanguageIcon(opt.lang)}
                          <span>{opt.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* New File Button */}
                <button
                  type="button"
                  onClick={handleAddFile}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-all shadow-2xs"
                >
                  <Plus size={14} /> New File
                </button>

                {/* Share Button */}
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-all shadow-2xs"
                >
                  <Share2 size={14} /> Share
                </button>

                {/* Run ▶ Primary Purple Button */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={handleRunCode}
                  disabled={isRunning}
                  className="flex items-center gap-2 rounded-xl bg-[#6A30FF] px-5 py-2 text-xs font-extrabold text-white shadow-md hover:bg-[#6332F6] transition-all disabled:opacity-60"
                >
                  <Play size={13} fill="currentColor" />
                  {isRunning ? "Running..." : "Run ▶"}
                </motion.button>
              </div>
            </div>

            {/* Main Workspace Layout (Editor + Terminal on Left, AI & Share Widgets on Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column (8 cols): Editor & Terminal */}
              <div
                className={`space-y-0 transition-all ${
                  isFullscreen
                    ? "fixed inset-0 z-50 p-4 bg-bg flex flex-col justify-between overflow-hidden"
                    : "lg:col-span-8 shadow-2xl rounded-2xl overflow-hidden"
                }`}
              >
                {/* Code Editor */}
                <CodeEditor
                  files={files}
                  activeFileId={activeFileId}
                  onSelectFile={setActiveFileId}
                  onAddFile={handleAddFile}
                  onCloseFile={handleCloseFile}
                  onRenameFile={handleRenameFile}
                  onCodeChange={handleCodeChange}
                  isDarkTheme={isDarkTheme}
                  onToggleTheme={() => setIsDarkTheme((v) => !v)}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={() => setIsFullscreen((v) => !v)}
                />

                {/* Terminal Bottom Panel */}
                <Terminal
                  output={output}
                  isError={isError}
                  executionTimeMs={executionTime}
                  language={activeFile.language}
                  onClearOutput={() => setOutput([])}
                  isDarkTheme={isDarkTheme}
                />
              </div>

              {/* Right Column (4 cols): AI Guide & Share Widgets */}
              <div className="lg:col-span-4 space-y-6">
                {/* AI Guide Widget */}
                <AiGuideWidget
                  isLoggedIn={isLoggedIn}
                  onAuthRequired={() => setAuthModalOpen(true)}
                  currentCode={activeFile.code}
                  terminalOutput={output}
                />

                {/* Share Your Solution Widget */}
                <ShareWidget
                  onOpenShareModal={() => setShareModalOpen(true)}
                  fileName={activeFile.name}
                />
              </div>
            </div>
          </main>
        </div>
      </div>

      {/* Modals */}
      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        fileName={activeFile.name}
        code={activeFile.code}
      />

      <AuthRequiredModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
