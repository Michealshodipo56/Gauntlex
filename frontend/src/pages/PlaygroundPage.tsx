import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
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
import { Share2, Plus, ChevronDown } from "lucide-react";
import { useApi } from "../lib/useApi";
import { PROGRAMMING_LANGUAGES } from "../lib/programmingLanguages";

const INITIAL_FILES: FileTab[] = [
  {
    id: "1",
    name: "main.js",
    language: "javascript",
    code: `// Gauntlex Playground\n// Write, run and experiment with code\n\nconsole.log("Hello, Gauntlex! 👋");\n`,
  },
];

const LANGUAGE_OPTIONS = PROGRAMMING_LANGUAGES.map(option => ({ name: option.label, ext: option.extension, lang: option.value }));

const PLAYGROUND_WORKSPACE_KEY = "gauntlex.playground.workspace.v1";

interface SavedPlaygroundWorkspace {
  files: FileTab[];
  activeFileId: string;
  isDarkTheme: boolean;
  output: string[];
  isError: boolean;
  executionTime: number;
}

function loadPlaygroundWorkspace(): SavedPlaygroundWorkspace {
  const fallback: SavedPlaygroundWorkspace = {
    files: INITIAL_FILES,
    activeFileId: INITIAL_FILES[0].id,
    isDarkTheme: true,
    output: ["Hello, Gauntlex! 👋"],
    isError: false,
    executionTime: 245,
  };

  try {
    const rawWorkspace = window.localStorage.getItem(PLAYGROUND_WORKSPACE_KEY);
    if (!rawWorkspace) return fallback;

    const saved = JSON.parse(rawWorkspace) as Partial<SavedPlaygroundWorkspace>;
    const files = Array.isArray(saved.files)
      ? saved.files.filter(
          (file): file is FileTab =>
            Boolean(file) &&
            typeof file.id === "string" &&
            typeof file.name === "string" &&
            typeof file.language === "string" &&
            typeof file.code === "string",
        )
      : [];

    if (files.length === 0) return fallback;

    return {
      files,
      activeFileId: files.some((file) => file.id === saved.activeFileId)
        ? saved.activeFileId as string
        : files[0].id,
      isDarkTheme: typeof saved.isDarkTheme === "boolean" ? saved.isDarkTheme : true,
      output: Array.isArray(saved.output) && saved.output.every((line) => typeof line === "string")
        ? saved.output
        : [],
      isError: typeof saved.isError === "boolean" ? saved.isError : false,
      executionTime: typeof saved.executionTime === "number" ? saved.executionTime : 0,
    };
  } catch {
    return fallback;
  }
}

export function PlaygroundPage() {
  const { isSignedIn } = useUser();
  const api = useApi();
  const [searchParams] = useSearchParams();
  const isLoggedIn = Boolean(isSignedIn);

  const [initialWorkspace] = useState(loadPlaygroundWorkspace);

  const [files, setFiles] = useState<FileTab[]>(initialWorkspace.files);
  const [activeFileId, setActiveFileId] = useState<string>(initialWorkspace.activeFileId);
  const [isDarkTheme, setIsDarkTheme] = useState(initialWorkspace.isDarkTheme);
  const [isWorkspaceExpanded, setIsWorkspaceExpanded] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [langMenuPosition, setLangMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const langButtonRef = useRef<HTMLButtonElement>(null);
  const langMenuRef = useRef<HTMLDivElement>(null);

  // Execution & Terminal State
  const [output, setOutput] = useState<string[]>(initialWorkspace.output);
  const [isError, setIsError] = useState(initialWorkspace.isError);
  const [executionTime, setExecutionTime] = useState(initialWorkspace.executionTime);
  const [isRunning, setIsRunning] = useState(false);

  // Modals
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeFile = files.find((f) => f.id === activeFileId) || files[0];

  useEffect(() => {
    const saveWorkspace = () => {
      const workspace: SavedPlaygroundWorkspace = {
        files,
        activeFileId: activeFile?.id || files[0]?.id || "1",
        isDarkTheme,
        output,
        isError,
        executionTime,
      };
      try {
        window.localStorage.setItem(PLAYGROUND_WORKSPACE_KEY, JSON.stringify(workspace));
      } catch {
        // Keep the editor usable if browser storage is disabled or full.
      }
    };

    const saveTimer = window.setTimeout(saveWorkspace, 250);
    window.addEventListener("pagehide", saveWorkspace);

    return () => {
      window.clearTimeout(saveTimer);
      window.removeEventListener("pagehide", saveWorkspace);
    };
  }, [activeFile?.id, activeFileId, executionTime, files, isDarkTheme, isError, output]);

  const positionLanguageMenu = useCallback(() => {
    const rect = langButtonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setLangMenuPosition({ top: rect.bottom + 6, left: Math.max(8, Math.min(window.innerWidth - 216, rect.right - 208)) });
  }, []);

  useEffect(() => {
    if (!langDropdownOpen) return;
    positionLanguageMenu();
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!langButtonRef.current?.contains(target) && !langMenuRef.current?.contains(target)) setLangDropdownOpen(false);
    };
    window.addEventListener("resize", positionLanguageMenu);
    window.addEventListener("scroll", positionLanguageMenu, true);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => {
      window.removeEventListener("resize", positionLanguageMenu);
      window.removeEventListener("scroll", positionLanguageMenu, true);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, [langDropdownOpen, positionLanguageMenu]);

  useEffect(() => {
    if (!isWorkspaceExpanded) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsWorkspaceExpanded(false);
    };
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isWorkspaceExpanded]);

  useEffect(()=>{const shareId=searchParams.get("share");if(!shareId)return;api<{language:string;code:string}>(`/api/shares/${shareId}`).then(share=>{const option=LANGUAGE_OPTIONS.find(item=>item.lang===share.language)||LANGUAGE_OPTIONS[0];setFiles([{id:"shared",name:`shared.${option.ext}`,language:share.language,code:share.code}]);setActiveFileId("shared");}).catch(()=>setOutput(["This shared playground is unavailable or has expired."]));},[api,searchParams]);

  const handleRunCode = async () => {
    if (!isLoggedIn) { setAuthModalOpen(true); return; }
    setIsRunning(true); setIsError(false); setOutput(["Running in an isolated container…"]);
    try {
      const result = await api<{stdout:string;stderr:string;exitCode:number;timedOut:boolean;durationMS:number}>("/api/execute", { method: "POST", body: JSON.stringify({ language: activeFile.language, files: Object.fromEntries(files.map(file => [file.name, file.code])) }) });
      const lines = [result.stdout, result.stderr].filter(Boolean).join("\n").split("\n").filter(Boolean);
      setOutput(lines.length ? lines : ["Program finished with no output."]); setIsError(result.exitCode !== 0 || result.timedOut); setExecutionTime(result.durationMS);
    } catch (error) { setOutput([error instanceof Error ? error.message : "Execution service is unavailable."]); setIsError(true); }
    finally { setIsRunning(false); }
  };

  // Tab & File actions
  const handleAddFile = () => {
    const newId = String(Date.now());
    const ext = LANGUAGE_OPTIONS.find(option => option.lang === activeFile.language)?.ext || "txt";
    const newFile: FileTab = {
      id: newId,
      name: `file_${files.length + 1}.${ext}`,
      language: activeFile.language,
      code: activeFile.language === "javascript" ? `// New JavaScript file\nconsole.log("Hello World!");\n` : "",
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
    setLangMenuPosition(null);
    const baseName = activeFile.name.split(".")[0] || "main";
    const newFileName = opt.lang === "java" ? "Main.java" : `${baseName}.${opt.ext}`;
    handleRenameFile(activeFile.id, newFileName);
  };

  const workspace = (
    <div
      className={
        isWorkspaceExpanded
          ? `fixed inset-0 z-[10000] flex h-dvh flex-col overflow-hidden shadow-2xl ${isDarkTheme ? "bg-[#11121B]" : "bg-white"}`
          : "space-y-0 overflow-hidden rounded-2xl shadow-2xl lg:col-span-8"
      }
    >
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
        isFullscreen={isWorkspaceExpanded}
        onToggleFullscreen={() => setIsWorkspaceExpanded((expanded) => !expanded)}
        onRunCode={handleRunCode}
        isRunning={isRunning}
      />

      <Terminal
        output={output}
        isError={isError}
        executionTimeMs={executionTime}
        language={activeFile.language}
        onClearOutput={() => setOutput([])}
        isDarkTheme={isDarkTheme}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col font-sans">
      <div className="flex flex-1 min-h-screen">
        {isLoggedIn && (
          <>
            <div className="fixed inset-y-0 left-0 z-30 hidden w-[208px] border-r border-slate-200/80 bg-white lg:block">
              <Sidebar className="!w-[208px]" />
            </div>
            {sidebarOpen && (
              <div className="fixed inset-0 z-50 lg:hidden">
                <button
                  type="button"
                  aria-label="Close navigation"
                  onClick={() => setSidebarOpen(false)}
                  className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs"
                />
                <div className="relative h-dvh max-h-dvh w-64 overflow-y-auto overscroll-contain bg-white">
                  <Sidebar
                    className="!static !h-dvh !max-h-dvh !w-64 !pb-8"
                    onNavigate={() => setSidebarOpen(false)}
                  />
                </div>
              </div>
            )}
          </>
        )}

        <div className={`flex min-w-0 flex-1 flex-col ${isLoggedIn ? "lg:ml-[208px]" : ""}`}>
          <TopNav
            showSidebar={isLoggedIn}
            isSimulatedLoggedIn={isLoggedIn}
            onToggleSidebar={() => setSidebarOpen((open) => !open)}
          />

          {/* Main Container */}
          <main className="gauntlex-page flex-1 mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
            {/* Banner / Title Header */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-3xl lg:max-w-4xl space-y-2">
                {/* Wavy sketch doodle line & text */}
                <div className="relative inline-block">
                  <p className="font-hand text-[17px] font-bold leading-none tracking-[0.025em] text-[#6A30FF] uppercase select-none sm:text-[18px]">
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
              <div className="relative z-[80] flex shrink-0 flex-wrap items-center gap-2.5">
                {/* Language Selector Dropdown */}
                <div className="relative">
                  <button
                    ref={langButtonRef}
                    type="button"
                    onClick={() => { positionLanguageMenu(); setLangDropdownOpen((v) => !v); }}
                    className="flex items-center gap-2 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 transition-all shadow-2xs"
                  >
                    {getLanguageIcon(activeFile.language)}
                    <span>{activeFile.language.charAt(0).toUpperCase() + activeFile.language.slice(1)}</span>
                    <ChevronDown size={14} className="text-slate-400" />
                  </button>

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

              </div>
            </div>

            {/* Main Workspace Layout (Editor + Terminal on Left, AI & Share Widgets on Right) */}
            <div className="relative z-0 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
              {/* Left Column (8 cols): Editor & Terminal */}
              {isWorkspaceExpanded ? createPortal(workspace, document.body) : workspace}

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

      {langDropdownOpen && langMenuPosition && createPortal(
        <div ref={langMenuRef} role="listbox" aria-label="Programming language" className="fixed z-[9999] max-h-80 w-52 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl" style={{ top: langMenuPosition.top, left: langMenuPosition.left }}>
          {LANGUAGE_OPTIONS.map((opt) => (
            <button key={opt.ext} type="button" role="option" aria-selected={activeFile.language === opt.lang} onClick={() => handleSelectLanguageFromDropdown(opt)} className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${activeFile.language === opt.lang ? "bg-violet-50 text-violet-700" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"}`}>
              {getLanguageIcon(opt.lang)}
              <span>{opt.name}</span>
            </button>
          ))}
        </div>,
        document.body,
      )}

      {/* Modals */}
      <ShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        fileName={activeFile.name}
        code={activeFile.code}
        language={activeFile.language}
      />

      <AuthRequiredModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
