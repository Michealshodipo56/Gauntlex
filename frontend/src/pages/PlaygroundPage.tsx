import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, CircleStop, Download, ChevronDown, ChevronRight, Code2, FileCode, FilePlus, Folder, FolderOpen, FolderPlus, PanelBottomClose, PanelBottomOpen, Play, Plus, Share2, SquarePen, TerminalSquare, Trash2, X } from "lucide-react";
import { useApi } from "../lib/useApi";
import { useUser } from "../lib/auth";
import { Logo } from "../components/landing/Logo";
import { AuthRequiredModal } from "../components/playground/AuthRequiredModal";
import { StudioInvite, studioRoomURL } from "../components/ide/StudioInvite";
import { LiveTerminal, type LiveTerminalHandle, type TerminalToolbarState } from "../components/ide/LiveTerminal";
import { StudioGuide } from "../components/ide/StudioGuide";
import { baseName, loadWorkspace, parentPath, prefixFor, runCommand, saveWorkspace, snapshotWorkspace, studioLanguage, underPath, validStudioPath, type StudioFile, type StudioWorkspace } from "../lib/playgroundWorkspace";
import { languageOption } from "../lib/programmingLanguages";
import { preloadDashboard } from "../lib/loadDashboard";
import { loadTerminalTabs, saveTerminalTabs } from "../lib/playgroundTerminalStorage";
import { downloadPlaygroundZip } from "../lib/playgroundZip";
import { usePlaygroundRoom } from "../lib/usePlaygroundRoom";
import type { RoomProject, RoomSnapshot } from "../lib/playgroundRoomMerge";
import "./playground-ide.css";

const Editor = lazy(() => import("../components/ide/StudioEditor"));

type FileAction = { kind: "file" | "folder" | "rename" | "delete"; path: string; folder?: boolean };
type View = "files" | "editor" | "terminal";
const terminalSizeKey = "gauntlex.playground.terminal.height.v1";
function loadTerminalHeight(): number | null {
  try {
    const stored = localStorage.getItem(terminalSizeKey);
    const height = Number(stored);
    return stored && Number.isFinite(height) && height >= 100 && height <= 1600 ? height : null;
  } catch { return null; }
}

export function PlaygroundPage({ owner, isVisible = true, shareId = null, roomId = null }: { owner: string; isVisible?: boolean; shareId?: string | null; roomId?: string | null }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const navigate = useNavigate();
  const api = useApi();
  const [settledShare, setSettledShare] = useState<string | null>(null);
  const warmDashboard = useCallback(() => { if (isSignedIn) void preloadDashboard().catch(() => {}); }, [isSignedIn]);
  useEffect(() => {
    if (!isVisible || !isSignedIn) return;
    const timer = window.setTimeout(warmDashboard, 300);
    return () => window.clearTimeout(timer);
  }, [isVisible, isSignedIn, warmDashboard]);
  const [workspace, setWorkspace] = useState<StudioWorkspace>(() => (roomId || shareId) ? {files:[],dirs:[],tabs:[],active:null} : loadWorkspace(owner));
  const applyShared = useCallback((project:RoomProject)=>{
    setWorkspace(previous=>{
      const existing = new Map(previous.files.map(file=>[file.path,file]));
      const files = Object.entries(project.files).map(([path,code])=>({id:existing.get(path)?.id||crypto.randomUUID(),path,code}));
      const ids = new Set(files.map(file=>file.id));
      const tabs = previous.tabs.filter(id=>ids.has(id));
      const active = previous.active&&ids.has(previous.active) ? previous.active : tabs.at(-1)||files[0]?.id||null;
      if(active&&!tabs.includes(active))tabs.push(active);
      return {files,dirs:project.dirs,tabs,active};
    });
  },[]);
  const roomProject = useMemo(()=>({files:Object.fromEntries(workspace.files.map(file=>[file.path,file.code])),dirs:workspace.dirs}),[workspace.files,workspace.dirs]);
  const shared = usePlaygroundRoom(roomId,owner,roomProject,applyShared,isVisible);
  const [treeOpen, setTreeOpen] = useState<Record<string, boolean>>({});
  const [folder, setFolder] = useState("");
  const [view, setView] = useState<View>("editor");
  const [fileAction, setFileAction] = useState<FileAction | null>(null);
  const [name, setName] = useState("");
  const [fileError, setFileError] = useState("");
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const [saved, setSaved] = useState(true);
  const [sendShare, setSendShare] = useState(false);
  const [invitedRoom,setInvitedRoom] = useState<string | null>(null);
  const [inviteBusy,setInviteBusy] = useState(false);
  const [inviteError,setInviteError] = useState("");
  const inviteRequest = useRef(false);
  const [auth, setAuth] = useState(false);
  const [plainEditor, setPlainEditor] = useState(false);
  const [editorLoaded, setEditorLoaded] = useState(false);
  const [position, setPosition] = useState({ line: 1, column: 1 });
  const surface = roomId ? "room:" + roomId : shareId ? "share:" + shareId : "workspace";
  const terminalGroup = owner + "/" + surface;
  const [initialTerminals] = useState(() => loadTerminalTabs(terminalGroup));
  const [terminalTabs, setTerminalTabs] = useState(initialTerminals.tabs);
  const [activeTerminal, setActiveTerminal] = useState(initialTerminals.active);
  useEffect(() => { saveTerminalTabs(terminalGroup, {tabs:terminalTabs, active:activeTerminal}); }, [terminalGroup, terminalTabs, activeTerminal]);
  const [terminalHidden, setTerminalHidden] = useState(false);
  const [requestedTerminalHeight, setRequestedTerminalHeight] = useState(loadTerminalHeight);
  const [layout, setLayout] = useState({ height: 700, mobile: false });
  const workspaceArea = useRef<HTMLElement>(null);
  const resizeGrip = useRef<HTMLDivElement>(null);
  const restoreButton = useRef<HTMLButtonElement>(null);
  const terminalDrag = useRef<{ pointer: number; y: number; height: number } | null>(null);
  const [batch, setBatch] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [stdin, setStdin] = useState("");
  const batchInFlight = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const onceDialog = useRef<HTMLDialogElement>(null);
  const terminals = useRef(new Map<number, LiveTerminalHandle>());
  const terminalSequence = useRef(Math.max(...initialTerminals.tabs));
  const preparedTerminals = useRef(new Set<number>());
  const [terminalStates, setTerminalStates] = useState<Record<number, TerminalToolbarState>>({});
  const reportTerminalState = useCallback((tab: number, state: TerminalToolbarState) => {
    setTerminalStates(previous => previous[tab] === state ? previous : {...previous, [tab]: state});
  }, []);
  const maxTerminalTabs = isSignedIn ? 2 : 1;
  const seenGuideKey = String(user?.id || "");
  const terminalOwner = isLoaded ? owner : "";
  const file = workspace.files.find(f => f.id === workspace.active);
  const runtime = file ? studioLanguage(file.path) : "plaintext";
  const facade = languageOption(runtime);
  const entryCommand = file && runCommand(file.path, workspace.files);
  const minTerminal = Math.min(150, Math.max(100, Math.round(layout.height * 0.4)));
  const maxTerminal = Math.max(minTerminal, layout.height - (layout.mobile ? 130 : 180));
  const clampHeight = (pixels: number) => Math.max(minTerminal, Math.min(maxTerminal, Math.round(pixels)));
  const terminalHeight = clampHeight(requestedTerminalHeight ?? Math.min(layout.mobile ? 440 : 315, layout.height * (layout.mobile ? 0.57 : 0.32)));

  useEffect(() => {
    const area = workspaceArea.current;
    if (!area) return;
    const mobile = matchMedia("(max-width: 700px)");
    const measure = () => {
      const height = Math.round(area.getBoundingClientRect().height);
      if (height < 1) return;
      setLayout(old => old.height === height && old.mobile === mobile.matches ? old : { height, mobile: mobile.matches });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    mobile.addEventListener("change", measure);
    measure();
    return () => { observer.disconnect(); mobile.removeEventListener("change", measure); };
  }, []);

  useEffect(() => {
    if (requestedTerminalHeight === null) return;
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(terminalSizeKey, String(requestedTerminalHeight)); } catch { /* Resizing still works without storage. */ }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [requestedTerminalHeight]);

  function moveTerminalDivider(event: React.PointerEvent<HTMLDivElement>) {
    const drag = terminalDrag.current;
    if (drag?.pointer !== event.pointerId) return;
    setRequestedTerminalHeight(clampHeight(drag.height + drag.y - event.clientY));
  }
  function resizeWithKeyboard(event: React.KeyboardEvent<HTMLDivElement>) {
    const step = event.shiftKey ? 56 : 20;
    const next = event.key === "ArrowUp" ? terminalHeight + step
      : event.key === "ArrowDown" ? terminalHeight - step
      : event.key === "Home" ? minTerminal : event.key === "End" ? maxTerminal : null;
    if (next === null) return;
    event.preventDefault();
    setRequestedTerminalHeight(clampHeight(next));
  }
  function hideTerminalPanel() {
    setTerminalHidden(true);
    setView("editor");
    requestAnimationFrame(() => restoreButton.current?.focus());
  }
  function showTerminalPanel() {
    setTerminalHidden(false);
    setView("terminal");
    requestAnimationFrame(() => resizeGrip.current?.focus());
  }

  useEffect(() => {
    if (shareId || roomId) return;
    const id = window.setTimeout(() => setSaved(saveWorkspace(owner, workspace)), 150);
    const flush = () => { saveWorkspace(owner, workspace); };
    window.addEventListener("pagehide", flush);
    return () => { window.clearTimeout(id); window.removeEventListener("pagehide", flush); flush(); };
  }, [owner, workspace, shareId, roomId]);

  useEffect(() => {
    if (!shareId) return;
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(shareId)) { setSettledShare(shareId); setWorkspaceMessage("This share link is invalid."); return; }
    let live = true;
    setWorkspaceMessage("Opening shared file…");
    api<{ language: string; code: string }>("/api/shares/" + encodeURIComponent(shareId)).then(record => {
      if (!live) return;
      const shareFile = { id: "shared", path: "shared." + (languageOption(record.language)?.extension || "txt"), code: record.code };
      setWorkspace({ files: [shareFile], dirs: [], tabs: ["shared"], active: "shared" });
      setWorkspaceMessage("You’re editing a temporary copy of a shared file.");
    }).catch(() => { if (live) setWorkspaceMessage("This share link is unavailable or expired."); })
      .finally(() => { if (live) setSettledShare(shareId); });
    return () => { live = false; };
  }, [api, shareId]);

  useEffect(() => { if (isVisible && fileAction && dialog.current && !dialog.current.open) dialog.current.showModal(); }, [fileAction, isVisible]);
  useEffect(() => { if (isVisible && batch && onceDialog.current && !onceDialog.current.open) onceDialog.current.showModal(); }, [batch, isVisible]);
  useEffect(() => {
    if (editorLoaded || plainEditor) return;
    const timer = window.setTimeout(() => setPlainEditor(true), 8500);
    return () => window.clearTimeout(timer);
  }, [editorLoaded, plainEditor]);

  const [editorNamespace] = useState(() => crypto.randomUUID());
  const activePath = file?.path;
  useEffect(() => { setPosition({ line: 1, column: 1 }); }, [activePath]);

  function showAction(action: FileAction) {
    setName(action.kind === "rename" ? baseName(action.path) : "");
    setFileError("");
    setFileAction(action);
  }

  function reveal(path: string) {
    const additions: Record<string, boolean> = {};
    for (let parent = parentPath(path); parent; parent = parentPath(parent)) additions[parent] = true;
    setTreeOpen(before => ({ ...before, ...additions }));
  }
  function openFile(chosen: StudioFile) {
    setWorkspace(state => ({ ...state, active: chosen.id, tabs: state.tabs.includes(chosen.id) ? state.tabs : [...state.tabs, chosen.id] }));
    reveal(chosen.path);
    setFolder(parentPath(chosen.path)); setView("editor");
  }
  function closeTab(id: string) {
    setWorkspace(state => {
      const tabs = state.tabs.filter(tab => tab !== id);
      return { ...state, tabs, active: state.active === id ? tabs[Math.min(state.tabs.indexOf(id), tabs.length - 1)] || null : state.active };
    });
  }
  function updateCode(id: string, code: string) {
    setWorkspace(state => ({ ...state, files: state.files.map(f => f.id === id ? { ...f, code } : f) }));
  }
  function commitAction(event: React.FormEvent) {
    event.preventDefault();
    if (!fileAction) return;
    const { kind, path, folder: isDir } = fileAction;
    if (kind === "delete") {
      setWorkspace(state => {
        const files = state.files.filter(f => isDir ? !underPath(f.path, path) : f.path !== path);
        const tabs = state.tabs.filter(id => files.some(f => f.id === id));
        return { files, dirs: isDir ? state.dirs.filter(d => !underPath(d, path)) : state.dirs, tabs, active: tabs.includes(state.active || "") ? state.active : tabs.at(-1) || null };
      });
      if (isDir && underPath(folder, path)) setFolder(parentPath(path));
      setFileAction(null);
      return;
    }
    const candidate = prefixFor(kind === "rename" ? parentPath(path) : path) + name.trim();
    const occupied = new Set([...allFolders, ...workspace.files.map(f => f.path)]);
    if (kind === "rename" && candidate === path) { setFileAction(null); return; }
    if (!name.trim() || name.includes("/") || !validStudioPath(candidate)) { setFileError("Use a single name with letters, numbers, spaces, dots, underscores, or hyphens."); return; }
    if (occupied.has(candidate)) { setFileError("A file or folder with that name already exists here."); return; }
    if (kind === "rename") {
      const mapPath = (value: string) => value === path || (isDir && underPath(value, path)) ? candidate + value.slice(path.length) : value;
      if ([...workspace.dirs, ...workspace.files.map(f => f.path)].some(value => !validStudioPath(mapPath(value)))) { setFileError("That name would make one of the project paths too long."); return; }
      setWorkspace(state => ({ ...state, files: state.files.map(f => ({ ...f, path: mapPath(f.path) })), dirs: state.dirs.map(mapPath) }));
      setFolder(mapPath(folder));
      if (isDir) setTreeOpen(before => ({ ...before, [candidate]: true }));
    } else if (kind === "folder") {
      setWorkspace(state => ({ ...state, dirs: [...state.dirs, candidate] }));
      setFolder(candidate); setTreeOpen(before => ({ ...before, [candidate]: true }));
    } else {
      const id = crypto.randomUUID();
      setWorkspace(state => ({ ...state, files: [...state.files, { id, path: candidate, code: "" }], tabs: [...state.tabs, id], active: id }));
      setView("editor");
    }
    reveal(candidate); setFileAction(null);
  }

  const allFolders = new Set(workspace.dirs);
  for (const path of [...workspace.dirs, ...workspace.files.map(f => f.path)]) for (let p = parentPath(path); p; p = parentPath(p)) allFolders.add(p);
  function profileSignIn() { setAuth(true); }
  async function createInvite() {
    if(inviteRequest.current)return;
    inviteRequest.current=true;setInviteBusy(true);setInviteError("");
    try {
      const project=snapshotWorkspace(workspace.files,workspace.dirs);
      const result=await api<RoomSnapshot>("/api/playground/rooms",{method:"POST",body:JSON.stringify(project)});
      if(!result?.id)throw new Error("The server did not return an invite link.");
      setInvitedRoom(result.id);
    } catch (error) {
      setInviteError(error instanceof Error ? error.message : "Could not create an invite.");
    } finally { inviteRequest.current=false;setInviteBusy(false); }
  }
  function exportProject() {
    try { downloadPlaygroundZip(workspace.files, workspace.dirs); }
    catch (error) { setWorkspaceMessage(error instanceof Error ? error.message : "Could not export this project."); }
  }
  const startLive = useCallback((command?: string, background = false, tab = activeTerminal) => {
    if (!isLoaded) return false;
    if (roomId && shared.status === "loading") return false;
    if (batchInFlight.current) { setWorkspaceMessage("Wait for the one-off run to finish before opening a live terminal."); return false; }
    try {
      const snapshot = snapshotWorkspace(workspace.files, workspace.dirs);
      if (!background) setWorkspaceMessage("");
      if (!background) { setTerminalHidden(false); setView("terminal"); }
      const handle = terminals.current.get(tab);
      if (!handle) return false;
      preparedTerminals.current.add(tab);
      handle.start({ ...snapshot, command, background });
      return true;
    } catch (error) {
      setWorkspaceMessage(error instanceof Error ? error.message : "Couldn’t start a terminal.");
      return false;
    }
  }, [isLoaded, roomId, shared.status, workspace.files, workspace.dirs, activeTerminal]);

  useEffect(() => {
    if (!isVisible || !isSignedIn || !terminalOwner || terminalHidden || (shareId && settledShare !== shareId) || (roomId && shared.status === "loading")) return;
    const desktop = matchMedia("(min-width: 701px)");
    const openVisibleTab = () => {
      if ((desktop.matches || view === "terminal") && !preparedTerminals.current.has(activeTerminal)) {
        startLive(undefined, true, activeTerminal);
      }
    };
    // Start after mounting the xterm surface, without taking editor focus.
    const scheduled = window.setTimeout(openVisibleTab, 0);
    desktop.addEventListener("change", openVisibleTab);
    return () => {
      window.clearTimeout(scheduled);
      desktop.removeEventListener("change", openVisibleTab);
    };
  }, [isVisible, isSignedIn, terminalOwner, terminalHidden, shareId, settledShare, roomId, shared.status, view, activeTerminal, startLive]);

  function addTerminal() {
    if (terminalTabs.length >= maxTerminalTabs) return;
    const id = ++terminalSequence.current;
    setTerminalTabs(previous => [...previous, id]);
    setActiveTerminal(id);
    setTerminalHidden(false);
    setView("terminal");
  }

  function removeTerminal(id: number) {
    if (terminalTabs.length <= 1) return;
    terminals.current.get(id)?.close();
    const next = terminalTabs.filter(tab => tab !== id);
    if (activeTerminal === id) setActiveTerminal(next.at(-1)!);
    setTerminalTabs(next);
    preparedTerminals.current.delete(id);
    setTerminalStates(previous => {
      const { [id]: _removed, ...keep } = previous;
      return keep;
    });
  }

  function terminalTabKey(event: React.KeyboardEvent<HTMLButtonElement>, id: number) {
    const index = terminalTabs.indexOf(id);
    const next = event.key === "ArrowLeft" ? terminalTabs[(index + terminalTabs.length - 1) % terminalTabs.length]
      : event.key === "ArrowRight" ? terminalTabs[(index + 1) % terminalTabs.length]
      : event.key === "Home" ? terminalTabs[0]
      : event.key === "End" ? terminalTabs.at(-1) : undefined;
    if (next === undefined) return;
    event.preventDefault();
    setActiveTerminal(next);
    document.getElementById("gxide-terminal-tab-" + next)?.focus();
  }

  const runActive = useCallback(() => {
    if (entryCommand) startLive(entryCommand);
    else setWorkspaceMessage("This file has no automatic Run command. Open the terminal to use an installed tool.");
  }, [entryCommand, startLive]);
  useEffect(() => {
    if (!isVisible) return;
    const shortcuts = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter" && !event.repeat && !fileAction && !batch && !auth && !sendShare) {
        event.preventDefault(); runActive();
      }
    };
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, [isVisible, runActive, fileAction, batch, auth, sendShare]);

  async function runOnce(event: React.FormEvent) {
    event.preventDefault();
    if (!file || !facade || batchInFlight.current) return;
    if (!isSignedIn) { setBatch(false); profileSignIn(); return; }
    const destination = terminals.current.get(activeTerminal);
    batchInFlight.current = true;
    setBatchBusy(true); setBatch(false); setTerminalHidden(false); setView("terminal");
    try {
      const snapshot = snapshotWorkspace(workspace.files, workspace.dirs);
      if (workspace.files.length > 20) throw Error("Run once supports up to 20 files. Use the live terminal for larger projects.");
      const defaultPath = runtime === "java" ? "Main.java" : "main." + facade.extension;
      if (runtime !== "python" && file.path !== defaultPath && runtime !== "go") throw Error("Run once needs the standard entry file " + defaultPath + ". Live Run supports the current file.");
      destination?.print("Running " + file.path + " (one-off execution)…");
      const result = await api<{ stdout: string; stderr: string; exitCode: number; durationMS: number; timedOut: boolean }>("/api/execute", {
        method: "POST", body: JSON.stringify({ files: snapshot.files, language: runtime, ...(runtime === "python" ? { runFile: file.path, stdin } : {}) }),
      });
      destination?.print([result.stdout, result.stderr, result.timedOut ? "Run timed out." : "Exited " + result.exitCode + " · " + result.durationMS + "ms"].filter(Boolean).join("\n"));
    } catch (error) { destination?.print(error instanceof Error ? error.message : "Execution failed."); }
    finally { batchInFlight.current = false; setBatchBusy(false); }
  }

  function renderFolder(path: string, depth = 0) {
    const childFolders = Array.from(allFolders).filter(d => parentPath(d) === path).sort();
    const childFiles = workspace.files.filter(item => parentPath(item.path) === path).sort((a, b) => a.path.localeCompare(b.path));
    return <ul className="gxide-tree" aria-label={path || "Project files"}>
      {childFolders.map(d => <li key={d}>
        <div className={`gxide-tree-row ${folder === d ? "selected-folder" : ""}`} style={{ paddingInlineStart: depth * 13 + 6 }}>
          <button type="button" className="gxide-tree-main" aria-expanded={treeOpen[d] === true} onClick={() => { setFolder(d); setTreeOpen(state => ({ ...state, [d]: !state[d] })); }}>
            {treeOpen[d] ? <ChevronDown size={13}/> : <ChevronRight size={13}/>}
            {treeOpen[d] ? <FolderOpen size={15}/> : <Folder size={15}/>}<span>{baseName(d)}</span>
          </button>
          <button type="button" className="gxide-icon gxide-tree-tool" aria-label={`Rename ${d}`} onClick={() => showAction({ kind: "rename", path: d, folder: true })}><SquarePen size={13}/></button>
          <button type="button" className="gxide-icon gxide-tree-tool" aria-label={`Delete ${d}`} onClick={() => showAction({ kind: "delete", path: d, folder: true })}><Trash2 size={13}/></button>
        </div>
        {treeOpen[d] && renderFolder(d, depth + 1)}
      </li>)}
      {childFiles.map(item => <li key={item.id}>
        <div className={`gxide-tree-row ${file?.id === item.id ? "current-file" : ""}`} style={{ paddingInlineStart: depth * 13 + 19 }}>
          <button className="gxide-tree-main" aria-current={file?.id === item.id ? "true" : undefined} type="button" onClick={() => openFile(item)}><FileCode size={15}/><span>{baseName(item.path)}</span></button>
          <button type="button" className="gxide-icon gxide-tree-tool" aria-label={`Rename ${item.path}`} onClick={() => showAction({ kind: "rename", path: item.path })}><SquarePen size={13}/></button>
          <button type="button" className="gxide-icon gxide-tree-tool" aria-label={`Delete ${item.path}`} onClick={() => showAction({ kind: "delete", path: item.path })}><Trash2 size={13}/></button>
        </div>
      </li>)}
    </ul>;
  }

  return <div className="gxide">
    <header className="gxide-topbar">
      <Link to="/" className="gxide-brand" aria-label="Gauntlex home"><Logo size={25} showWordmark dark/><span>Playground</span></Link>
      <div className="gxide-spacer"/>
      {terminalHidden && <button ref={restoreButton} type="button" className="gxide-action gxide-restore-terminal" aria-label="Show terminal panel" aria-controls="gxide-console" title="Show terminal panel" onClick={showTerminalPanel}><PanelBottomOpen size={15}/><span>Terminal</span></button>}
      <Link className="gxide-back" aria-label={isSignedIn ? "Dashboard" : "Curriculum"} to={isSignedIn ? "/dashboard" : "/curriculum"} onPointerEnter={warmDashboard} onFocus={warmDashboard}><ArrowLeft size={14}/><span>{isSignedIn ? "Dashboard" : "Curriculum"}</span></Link>
      <button type="button" className="gxide-icon" aria-label="Export project as ZIP" title="Export project as ZIP" disabled={!workspace.files.length&&!workspace.dirs.length} onClick={exportProject}><Download size={16}/></button>
      <button type="button" className="gxide-icon" aria-label="Share playground" title="Invite someone to code" disabled={!!roomId&&shared.status==="loading"} onClick={() => {setInviteError("");setSendShare(true);}}><Share2 size={16}/></button>
      {!isSignedIn && <Link className="gxide-action gxide-sign-in" to="/sign-in?redirect_url=%2Fplayground">Sign in</Link>}
    </header>
    <nav className="gxide-mobile" aria-label="Workspace panes">
      {(["files", "editor", "terminal"] as const).map(pane => <button type="button" key={pane} aria-pressed={view === pane} onClick={() => { if (pane === "terminal") setTerminalHidden(false); setView(pane); }}>{pane === "files" ? <Folder size={15}/> : pane === "editor" ? <Code2 size={15}/> : <TerminalSquare size={15}/>} {pane}</button>)}
    </nav>
    {roomId && <aside className="gxide-room-banner" aria-label="Shared workspace status">
      <span>{shared.status === "loading" ? "Opening shared workspace…" : shared.status === "saving" ? "Syncing edits…" : shared.status === "connected" ? "Shared workspace · synced" : shared.status === "conflict" ? "Overlapping edits: " + shared.conflicts.slice(0,3).join(", ") : shared.error || "Shared workspace unavailable"}</span>
      {shared.status === "conflict" && <div><button type="button" className="gxide-action" onClick={()=>shared.resolve("theirs")}>Use shared edits</button><button type="button" className="gxide-action" onClick={()=>shared.resolve("ours")}>Keep my edits</button></div>}
    </aside>}
    {workspaceMessage && <div className="gxide-workspace-note" role="status">{workspaceMessage}<button type="button" className="gxide-icon" aria-label="Dismiss notice" onClick={() => setWorkspaceMessage("")}><X size={15}/></button></div>}
    <main aria-busy={!!roomId&&shared.status==="loading"} ref={workspaceArea} className={`gxide-main pane-${view}${terminalHidden ? " terminal-hidden" : ""}`} style={{ "--gxide-terminal-height": `${terminalHeight}px` } as CSSProperties}>
      <aside className="gxide-explorer" aria-label="File explorer">
        <header className="gxide-panelbar"><span className="gxide-paneltitle">Explorer</span><div className="gxide-spacer"/>
          <button type="button" className="gxide-icon" title="New file" aria-label="New file" disabled={!!roomId&&shared.status==="loading"} onClick={() => showAction({ kind: "file", path: folder })}><FilePlus size={16}/></button>
          <button type="button" className="gxide-icon" title="New folder" aria-label="New folder" disabled={!!roomId&&shared.status==="loading"} onClick={() => showAction({ kind: "folder", path: folder })}><FolderPlus size={16}/></button>
        </header>
        <button type="button" className={`gxide-project ${folder === "" ? "active" : ""}`} onClick={() => setFolder("")}><FolderOpen size={15}/><span>Workspace</span><span className="gxide-project-count">{workspace.files.length}</span></button>
        <div className="gxide-tree-body">{renderFolder("")}</div>
        <div className="gxide-storage"><Check size={13}/> {roomId ? "Shared via invite" : shareId ? "Shared draft · not saved" : saved ? (isSignedIn ? "Saved for your account on this device" : "Guest draft · this tab only") : "Browser storage unavailable"}</div>
      </aside>
      <section className="gxide-editor" aria-label="Code editor">
        <div className="gxide-tabs" aria-label="Open files">
          {workspace.tabs.flatMap(id => {
            const f = workspace.files.find(item => item.id === id);
            return f ? [<div key={id} className={`gxide-tab ${id === file?.id ? "active" : ""}`}>
              <button type="button" className="gxide-tab-name" aria-pressed={id === file?.id} title={f.path} onClick={() => openFile(f)}><FileCode size={14}/>{baseName(f.path)}</button>
              <button type="button" className="gxide-icon" aria-label={`Close tab ${f.path}`} onClick={() => closeTab(id)}><X size={13}/></button>
            </div>] : [];
          })}
        </div>
        <header className="gxide-editorbar">
          <span className="gxide-path" title={file?.path}>{file?.path || "No file open"}</span><div className="gxide-spacer"/>
          {file && <button type="button" className="gxide-action gxide-basic" title={plainEditor ? "Switch to Monaco editor" : "Switch to basic editor"} onClick={() => { setEditorLoaded(false); setPlainEditor(!plainEditor); }}>{plainEditor ? "Monaco" : "Basic editor"}</button>}
          {isSignedIn && <button type="button" className="gxide-action" disabled={!facade || batchBusy} title="One-off run without a live terminal" onClick={() => setBatch(true)}>Run once</button>}
          <button type="button" className="gxide-run" disabled={!entryCommand || batchBusy || !isLoaded} onClick={runActive} title="Run the active file in the selected terminal (Ctrl+Enter)"><Play size={15} fill="currentColor"/> <span>Run</span></button>
        </header>
        {file ? <div className="gxide-code">
          {plainEditor ? <textarea aria-label="Source code" key={file.id} value={file.code} onChange={e => updateCode(file.id, e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} /> :
            <Suspense fallback={<div className="gxide-editor-empty">Loading code editor…</div>}><Editor height="100%" path={`inmemory://gauntlex/ide/${editorNamespace}/${file.path.split("/").map(encodeURIComponent).join("/")}`} language={facade?.monaco || runtime} value={file.code} theme="vs-dark" onChange={value => updateCode(file.id, value || "")} loading={<div className="gxide-editor-empty">Loading code editor…</div>}
              onMount={editor => { setEditorLoaded(true); editor.onDidChangeCursorPosition(e => setPosition({ line: e.position.lineNumber, column: e.position.column })); }}
              options={{ ariaLabel: "Source code", automaticLayout: true, minimap: { enabled: false }, fontSize: 14, lineHeight: 23, scrollBeyondLastLine: false, wordWrap: "on", padding: { top: 14, bottom: 16 }, contextmenu: true, stickyScroll: { enabled: false }, tabSize: 2, accessibilitySupport: "auto" }}/></Suspense>}
        </div> : <div className="gxide-editor-empty"><Code2 size={26}/><p>Open a file from the explorer, or start a new one.</p><button type="button" className="gxide-action" disabled={!!roomId&&shared.status==="loading"} onClick={() => showAction({ kind: "file", path: folder })}><FilePlus size={15}/> New file</button></div>}
      </section>
      {!terminalHidden && <div
        ref={resizeGrip} role="separator" tabIndex={0} aria-label="Resize terminal panel" aria-orientation="horizontal"
        aria-controls="gxide-console" aria-valuemin={minTerminal} aria-valuemax={maxTerminal}
        aria-valuenow={terminalHeight} aria-valuetext={`${terminalHeight} pixels high`}
        className="gxide-terminal-resizer" title="Drag to resize · Up and Down arrows also work"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          terminalDrag.current = { pointer: event.pointerId, y: event.clientY, height: terminalHeight };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={moveTerminalDivider} onPointerUp={moveTerminalDivider}
        onLostPointerCapture={() => { terminalDrag.current = null; }}
        onPointerCancel={() => { terminalDrag.current = null; }}
        onKeyDown={resizeWithKeyboard}
      ><span aria-hidden="true"/></div>}
      <div className="gxide-console" id="gxide-console" hidden={terminalHidden}>
        <header className="gxide-terminal-tabs" aria-label="Terminal toolbar"
          aria-busy={terminalStates[activeTerminal] === "busy"}>
          <div className="gxide-terminal-tablist" role="tablist" aria-label="Terminal tabs">
            {terminalTabs.map(id => <div className={`gxide-terminal-tab ${activeTerminal === id ? "active" : ""}`} key={id}>
              <button id={`gxide-terminal-tab-${id}`} role="tab" type="button" tabIndex={activeTerminal === id ? 0 : -1}
                aria-selected={activeTerminal === id} aria-controls={`gxide-terminal-panel-${id}`}
                onKeyDown={event => terminalTabKey(event, id)} onClick={() => setActiveTerminal(id)}>
                <TerminalSquare size={14}/> Terminal {id}
              </button>
              {terminalTabs.length > 1 && <button type="button" className="gxide-icon" aria-label={`Close Terminal ${id} tab`} onClick={() => {
                removeTerminal(id);
                if (id === activeTerminal) document.getElementById("gxide-terminal-tab-" + terminalTabs.find(tab => tab !== id))?.focus();
              }}><X size={13}/></button>}
            </div>)}
          </div>
          <button type="button" className="gxide-icon gxide-new-terminal" disabled={batchBusy || terminalTabs.length >= maxTerminalTabs} aria-label="New terminal tab"
            title={!isSignedIn ? "Guest sessions have one terminal" : terminalTabs.length >= maxTerminalTabs ? "Two terminals are open" : "New terminal tab"} onClick={addTerminal}><Plus size={17}/></button>
          <div className="gxide-spacer"/>
          <button type="button" className="gxide-icon" aria-label="Stop program" title="Stop the current program (Ctrl+C)"
            disabled={terminalStates[activeTerminal] !== "connected"} onClick={() => terminals.current.get(activeTerminal)?.interrupt()}><CircleStop size={16}/></button>
          <button type="button" className="gxide-icon gxide-hide-terminal" aria-label="Hide terminal panel" aria-controls="gxide-console" title="Hide panel without closing terminals" onClick={hideTerminalPanel}><PanelBottomClose size={16}/></button>
        </header>
        {terminalTabs.map(id => <div key={id} id={`gxide-terminal-panel-${id}`} className="gxide-terminal-panel" role="tabpanel" aria-labelledby={`gxide-terminal-tab-${id}`} hidden={id !== activeTerminal}>
          <LiveTerminal key={terminalOwner} sessionKey={terminalOwner ? `${terminalOwner}:${surface}:${id}` : undefined} ref={handle => { if (handle) terminals.current.set(id, handle); else terminals.current.delete(id); }} signedIn={Boolean(isSignedIn)}
            tabId={id} onToolbarState={reportTerminalState} onInputStart={() => startLive(undefined, true, id)}/>
        </div>)}
      </div>
    </main>
    <footer className="gxide-status"><span><Code2 size={13}/> {facade?.label || (runtime === "plaintext" ? "Plain text" : runtime)}</span>{file && !plainEditor && <span>Ln {position.line}, Col {position.column}</span>}<div className="gxide-spacer"/><span>UTF-8</span><span className="gxide-status-local">Browser workspace</span></footer>
    <StudioGuide key={seenGuideKey} userId={isSignedIn ? seenGuideKey || undefined : undefined} files={workspace.files} activePath={file?.path} onSignIn={profileSignIn}/>
    {isVisible && fileAction && <dialog ref={dialog} className="gxide-dialog" onCancel={() => setFileAction(null)}>
      <form onSubmit={commitAction}>
        <h2>{fileAction.kind === "file" ? "New file" : fileAction.kind === "folder" ? "New folder" : fileAction.kind === "rename" ? "Rename" : "Delete " + (fileAction.folder ? "folder" : "file")}</h2>
        {fileAction.kind === "delete" ? <p>Delete <strong>{fileAction.path}</strong>{fileAction.folder ? " and everything inside it" : ""} from this workspace?</p> : <label>Name <input autoFocus autoComplete="off" maxLength={90} value={name} placeholder={fileAction.kind === "file" ? "main.py" : undefined} onChange={e => setName(e.target.value)}/></label>}
        {fileError && <p className="gxide-error" role="alert">{fileError}</p>}
        <div className="gxide-dialog-actions"><button type="button" className="gxide-action" onClick={() => setFileAction(null)}>Cancel</button><button className="gxide-run" type="submit">{fileAction.kind === "delete" ? "Delete" : fileAction.kind === "rename" ? "Rename" : "Create"}</button></div>
      </form>
    </dialog>}
    {isVisible && batch && <dialog ref={onceDialog} className="gxide-dialog" onCancel={() => setBatch(false)}>
      <form onSubmit={e => void runOnce(e)}><h2>Run once</h2><p>Use the regular runner without opening a shell. It shows output when the run finishes.</p>
        {runtime === "python" && <label>Program input, one answer per line<textarea rows={4} maxLength={20000} value={stdin} onChange={e => setStdin(e.target.value)} placeholder="Ada"/></label>}
        <div className="gxide-dialog-actions"><button className="gxide-action" type="button" onClick={() => setBatch(false)}>Cancel</button><button className="gxide-run">Run once</button></div>
      </form>
    </dialog>}
    {isVisible && sendShare && <StudioInvite roomId={roomId||invitedRoom} creating={inviteBusy} error={inviteError} canCreate={Boolean(isSignedIn)}
      onCreate={()=>void createInvite()} onOpen={id=>{setSendShare(false);navigate(studioRoomURL(id));}} onClose={()=>setSendShare(false)}/>}
    <AuthRequiredModal isOpen={isVisible && auth} onClose={() => setAuth(false)} title="Sign in to use the playground tools" description="You can edit files without an account. Sign in to run code in a private sandbox or ask the Guide." returnTo="/playground"/>
  </div>;
}
