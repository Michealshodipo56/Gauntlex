import { useState, useRef, useEffect } from "react";
import { Plus, X, Sun, Moon, Maximize2, Minimize2, FileCode } from "lucide-react";
import {
  SiPython,
  SiJavascript,
  SiTypescript,
  SiGo,
  SiRust,
  SiCplusplus,
  SiHtml5,
  SiCss,
} from "react-icons/si";

export interface FileTab {
  id: string;
  name: string;
  language: string;
  code: string;
}

interface CodeEditorProps {
  files: FileTab[];
  activeFileId: string;
  onSelectFile: (id: string) => void;
  onAddFile: () => void;
  onCloseFile: (id: string) => void;
  onRenameFile: (id: string, newName: string) => void;
  onCodeChange: (id: string, newCode: string) => void;
  isDarkTheme: boolean;
  onToggleTheme: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onRunCode?: () => void;
  isRunning?: boolean;
}

export function detectLanguageFromExtension(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "py":
      return "python";
    case "js":
    case "jsx":
      return "javascript";
    case "ts":
    case "tsx":
      return "typescript";
    case "go":
      return "go";
    case "rs":
      return "rust";
    case "cpp":
    case "cc":
    case "c":
      return "cpp";
    case "html":
    case "htm":
      return "html";
    case "css":
      return "css";
    default:
      return "python";
  }
}

export function getLanguageIcon(language: string) {
  switch (language) {
    case "python":
      return <SiPython size={14} color="#3776AB" />;
    case "javascript":
      return <SiJavascript size={14} color="#D7B600" />;
    case "typescript":
      return <SiTypescript size={14} color="#3178C6" />;
    case "go":
      return <SiGo size={14} color="#00ADD8" />;
    case "rust":
      return <SiRust size={14} color="#CE422B" />;
    case "cpp":
      return <SiCplusplus size={14} color="#00599C" />;
    case "html":
      return <SiHtml5 size={14} color="#E34F26" />;
    case "css":
      return <SiCss size={14} color="#1572B6" />;
    default:
      return <FileCode size={14} className="text-slate-400" />;
  }
}

export function CodeEditor({
  files,
  activeFileId,
  onSelectFile,
  onAddFile,
  onCloseFile,
  onRenameFile,
  onCodeChange,
  isDarkTheme,
  onToggleTheme,
  isFullscreen,
  onToggleFullscreen,
  onRunCode,
  isRunning,
}: CodeEditorProps) {
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const activeFile = files.find((f) => f.id === activeFileId) || files[0];

  useEffect(() => {
    if (editingTabId && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingTabId]);

  const handleStartRename = (file: FileTab, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingTabId(file.id);
    setEditingName(file.name);
  };

  const handleFinishRename = (fileId: string) => {
    if (editingName.trim()) {
      onRenameFile(fileId, editingName.trim());
    }
    setEditingTabId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent, fileId: string) => {
    if (e.key === "Enter") {
      handleFinishRename(fileId);
    } else if (e.key === "Escape") {
      setEditingTabId(null);
    }
  };

  const lines = activeFile ? activeFile.code.split("\n") : [];

  return (
    <div
      className={`relative w-full overflow-hidden rounded-t-2xl border transition-colors flex flex-col ${
        isFullscreen ? "flex-1 min-h-0" : ""
      } ${
        isDarkTheme
          ? "border-white/10 bg-[#11121B] text-slate-100"
          : "border-slate-300 bg-white text-slate-900"
      }`}
    >
      {/* Top Header Bar with File Tabs & Tools */}
      <div
        className={`flex items-center justify-between border-b px-3 py-1.5 shrink-0 ${
          isDarkTheme ? "border-white/10 bg-white/[0.03]" : "border-slate-200 bg-slate-50"
        }`}
      >
        {/* Tabs List */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 max-w-[70%]">
          {files.map((file) => {
            const isActive = file.id === activeFileId;
            const isEditing = editingTabId === file.id;

            return (
              <div
                key={file.id}
                onClick={() => onSelectFile(file.id)}
                onDoubleClick={(e) => handleStartRename(file, e)}
                title="Double click or double tap to rename file"
                className={`group relative flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-mono font-medium transition-all cursor-pointer border select-none ${
                  isActive
                    ? isDarkTheme
                      ? "border-white/15 bg-[#1A1C29] text-white shadow-xs"
                      : "border-slate-300 bg-white text-slate-900 shadow-xs"
                    : isDarkTheme
                    ? "border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200"
                    : "border-transparent text-slate-600 hover:bg-slate-200/60 hover:text-slate-900"
                }`}
              >
                <span className="shrink-0">{getLanguageIcon(file.language)}</span>

                {isEditing ? (
                  <input
                    ref={inputRef}
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    onBlur={() => handleFinishRename(file.id)}
                    onKeyDown={(e) => handleKeyDown(e, file.id)}
                    onClick={(e) => e.stopPropagation()}
                    className={`w-24 rounded border bg-transparent px-1 text-xs font-mono outline-none ${
                      isDarkTheme ? "border-[#6A30FF] text-white" : "border-[#6A30FF] text-slate-900"
                    }`}
                  />
                ) : (
                  <span className="truncate max-w-[120px]">{file.name}</span>
                )}

                {files.length > 1 && !isEditing && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseFile(file.id);
                    }}
                    className="opacity-0 group-hover:opacity-100 rounded p-0.5 hover:bg-white/10 transition-opacity text-slate-400 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}

          {/* Add New Tab Button */}
          <button
            type="button"
            onClick={onAddFile}
            className={`flex items-center justify-center rounded-lg p-1.5 transition-colors border ${
              isDarkTheme
                ? "border-white/10 text-slate-400 hover:bg-white/10 hover:text-white"
                : "border-slate-300 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
            title="Create new file (+)"
          >
            <Plus size={14} />
          </button>
        </div>

        {/* Right Tool Buttons */}
        <div className="flex items-center gap-2 text-slate-400">
          {/* Run Button next to Brightness Icon */}
          {onRunCode && (
            <button
              type="button"
              onClick={onRunCode}
              disabled={isRunning}
              className="flex items-center gap-1.5 rounded-lg bg-[#6A30FF] px-3 py-1 text-xs font-bold text-white shadow-xs hover:bg-[#6332F6] transition-all disabled:opacity-60"
              title="Run code"
            >
              <span className="text-[10px]">▶</span>
              <span>{isRunning ? "Running..." : "Run ▶"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            className={`rounded-lg p-1.5 transition-colors ${
              isDarkTheme ? "hover:bg-white/10 hover:text-white" : "hover:bg-slate-200 hover:text-slate-900"
            }`}
            title={isDarkTheme ? "Switch to Light Theme" : "Switch to Dark Theme"}
          >
            {isDarkTheme ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`rounded-lg p-1.5 transition-colors ${
              isDarkTheme ? "hover:bg-white/10 hover:text-white" : "hover:bg-slate-200 hover:text-slate-900"
            }`}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
        </div>
      </div>

      {/* Editor Body Area */}
      <div className={`relative flex-1 overflow-y-auto font-mono text-[13px] leading-relaxed flex ${
        isFullscreen ? "min-h-[300px]" : "min-h-[300px] max-h-[460px]"
      }`}>
        {/* Line Numbers Column */}
        <div
          className={`shrink-0 select-none border-r py-3 px-3 text-right text-xs font-mono min-w-[40px] ${
            isDarkTheme
              ? "border-white/5 bg-[#0D0E17] text-slate-600"
              : "border-slate-200 bg-slate-100 text-slate-400"
          }`}
        >
          {lines.map((_, i) => (
            <div key={i} className="h-6 leading-6">
              {i + 1}
            </div>
          ))}
        </div>

        {/* Editable Code Text Area */}
        <div className="relative flex-1 py-3 px-4">
          <textarea
            value={activeFile ? activeFile.code : ""}
            onChange={(e) => activeFile && onCodeChange(activeFile.id, e.target.value)}
            spellCheck={false}
            className={`w-full h-full min-h-[280px] bg-transparent font-mono text-[13px] leading-6 outline-none resize-none ${
              isDarkTheme ? "text-slate-100 placeholder:text-slate-600" : "text-slate-900 placeholder:text-slate-400"
            }`}
          />
        </div>
      </div>
    </div>
  );
}
