import { FilePlus2, FileText, Folder, FolderPlus, Link2, Pencil, Play, Trash2 } from "lucide-react";
import { isBinary, isExecutableMode, type WorkspaceEntry } from "../../lib/shellWorkspace";

interface ShellFilesProps {
  entries: WorkspaceEntry[];
  activePath: string;
  deliverables: readonly string[];
  disabled: boolean;
  onSelect: (path: string) => void;
  onNewFile: () => void;
  onNewFolder: () => void;
  onRename: (path: string) => void;
  onDelete: (path: string) => void;
}

export function ShellFiles({ entries, activePath, deliverables, disabled, onSelect, onNewFile, onNewFolder, onRename, onDelete }: ShellFilesProps) {
  const selected = entries.find((entry) => entry.path === activePath);
  return (
    <section aria-label="Workspace files" className="flex min-h-0 flex-col rounded-xl border border-white/10 bg-[#0a0d15]">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <h2 className="text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Files</h2>
        <div className="flex gap-1">
          <button type="button" title="New file" aria-label="New file" disabled={disabled} onClick={onNewFile} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-40">
            <FilePlus2 size={15} />
          </button>
          <button type="button" title="New folder" aria-label="New folder" disabled={disabled} onClick={onNewFolder} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-40">
            <FolderPlus size={15} />
          </button>
          <button type="button" title="Rename or move" aria-label="Rename or move selected" disabled={disabled || !selected} onClick={() => selected && onRename(selected.path)} className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white disabled:opacity-40">
            <Pencil size={14} />
          </button>
          <button type="button" title="Delete" aria-label="Delete selected" disabled={disabled || !selected} onClick={() => selected && onDelete(selected.path)} className="rounded-md p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-40">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <ul className="max-h-64 min-h-[120px] flex-1 overflow-y-auto p-1.5 text-xs" role="tree" aria-label="Files and folders">
        {entries.length === 0 && <li className="p-3 text-slate-600">The workspace is empty. Create the files this task needs.</li>}
        {entries.map((entry) => {
          const depth = entry.path.split("/").length - 1;
          const name = entry.path.split("/").pop() || entry.path;
          const isActive = entry.path === activePath;
          const deliverable = deliverables.includes(entry.path);
          return (
            <li key={entry.path} role="treeitem" aria-selected={isActive}>
              <button
                type="button"
                onClick={() => onSelect(entry.path)}
                title={entry.path}
                style={{ paddingLeft: 8 + depth * 14 }}
                className={`flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left ${isActive ? "bg-violet-500/15 text-white" : "text-slate-400 hover:bg-white/5 hover:text-slate-200"}`}
              >
                {entry.type === "dir" ? <Folder size={13} className="shrink-0 text-amber-300/80" /> : entry.type === "symlink" ? <Link2 size={13} className="shrink-0 text-sky-300" /> : <FileText size={13} className={`shrink-0 ${isActive ? "text-violet-300" : "text-slate-600"}`} />}
                <span className="min-w-0 flex-1 truncate font-mono">{name}{entry.type === "symlink" && entry.target ? ` → ${entry.target}` : ""}</span>
                {entry.type === "file" && isExecutableMode(entry.mode) && <span title={`Executable (${entry.mode})`} className="text-lime"><Play size={10} fill="currentColor" /></span>}
                {isBinary(entry) && <span className="text-[9px] text-slate-600">binary</span>}
                {deliverable && <span title="Checked when you run the challenge checks or submit" className="rounded bg-lime/15 px-1 text-[9px] font-bold text-lime">graded</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
