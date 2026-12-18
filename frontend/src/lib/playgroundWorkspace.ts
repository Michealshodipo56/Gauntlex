import { PROGRAMMING_LANGUAGES } from "./programmingLanguages";

export type StudioFile = { id: string; path: string; code: string };
export type StudioWorkspace = { files: StudioFile[]; dirs: string[]; active: string | null; tabs: string[] };
const key = "gauntlex.playground.ide.v2";
const legacy = "gauntlex.playground.workspace.v1";

export const baseName = (value: string) => value.split("/").at(-1) || value;
export const parentPath = (value: string) => value.split("/").slice(0, -1).join("/");
export const prefixFor = (folder: string) => folder ? folder + "/" : "";
export const validStudioPath = (p: string) =>
  p.length <= 120 && p.split("/").length <= 12 && p.split("/").every(segment =>
    !!segment && segment !== "." && segment !== ".." && /^[A-Za-z0-9_. @+-]+$/.test(segment) && segment === segment.trim());
export const underPath = (path: string, root: string) => path === root || path.startsWith(root + "/");

const starter: StudioWorkspace = {
  files: [{ id: "welcome", path: "main.py", code: 'name = input("What is your name? ")\nprint(f"Hello, {name}!")\n' }],
  dirs: [], active: "welcome", tabs: ["welcome"],
};
export function loadWorkspace(): StudioWorkspace {
  try {
    const current = localStorage.getItem(key);
    if (current) {
      const { files, dirs, tabs, active } = JSON.parse(current) as StudioWorkspace;
      if (Array.isArray(files) && Array.isArray(dirs) && Array.isArray(tabs) && files.every(
        f => f && typeof f.id === "string" && typeof f.path === "string" && validStudioPath(f.path) && typeof f.code === "string",
      )) return { files, dirs: dirs.filter(validStudioPath), tabs: tabs.filter(id => files.some(f => f.id === id)), active: files.some(f => f.id === active) ? active : null };
    }
    const old = JSON.parse(localStorage.getItem(legacy) || "null");
    if (Array.isArray(old?.files)) {
      const names = new Set<string>();
      const files: StudioFile[] = old.files.flatMap((f: { id?: string; name?: string; code?: string }) => {
        if (!f || typeof f.id !== "string" || typeof f.name !== "string" || typeof f.code !== "string" || !validStudioPath(f.name) || names.has(f.name)) return [];
        names.add(f.name);
        return [{ id: f.id, path: f.name, code: f.code }];
      });
      if (files.length) return { files, dirs: [], active: files.find(f => f.id === old.activeFileId)?.id || files[0].id, tabs: files.map(f => f.id) };
    }
  } catch { /* A malformed or inaccessible workspace must not block editing. */ }
  return starter;
}
export function saveWorkspace(workspace: StudioWorkspace) {
  try { localStorage.setItem(key, JSON.stringify(workspace)); return true; } catch { return false; }
}
export function studioLanguage(path: string) {
  const ext = baseName(path).split(".").at(-1)?.toLowerCase();
  const aliases: Record<string, string> = { mjs: "javascript", cjs: "javascript", jsx: "javascript", tsx: "typescript", h: "c", hpp: "cpp", cc: "cpp", cxx: "cpp", bash: "shell", md: "markdown", json: "json", yaml: "yaml", yml: "yaml", txt: "plaintext", xml: "xml", kt:"kotlin", swift:"swift", cs:"csharp" };
  return PROGRAMMING_LANGUAGES.find(v => v.extension === ext)?.value || (ext && Object.hasOwn(aliases, ext) ? aliases[ext] : "plaintext");
}
const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
export function runCommand(path: string, files: StudioFile[]): string | undefined {
  if (!validStudioPath(path)) return undefined;
  const language = studioLanguage(path), target = quote("./" + baseName(path));
  const dir = parentPath(path);
  const sameDirectory = files.filter(f => parentPath(f.path) === dir);
  const inputs = (language: string) => sameDirectory.filter(f => studioLanguage(f.path) === language && !/\.(h|hpp)$/.test(f.path) && !f.path.endsWith("_test.go")).map(f => quote("./" + baseName(f.path))).join(" ");
  let command: string | undefined;
  switch (language) {
    case "javascript": command = "node " + target; break;
    case "typescript": command = "tsx " + target; break;
    case "python": command = "python3 -u " + target; break;
    case "shell": command = "bash " + target; break;
    case "go": command = "go run " + inputs("go"); break;
    case "rust": command = "rustc " + target + ' -o "$HOME/.gauntlex-run" && "$HOME/.gauntlex-run"'; break;
    case "c": case "cpp": command = (language === "c" ? "gcc " : "g++ ") + inputs(language) + ' -o "$HOME/.gauntlex-run" && "$HOME/.gauntlex-run"'; break;
    case "java": {
      const className = baseName(path).replace(/\.java$/i, "");
      if (/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(className)) command = 'javac ' + inputs("java") + " && java -cp . " + quote(className);
      break;
    }
    case "dart": command = "dart run " + target; break;
    case "solidity": command = "solcjs --bin " + target; break;
    case "sql": command = "sqlite3 :memory: < " + target; break;
    case "html": command = "html-validate " + target; break;
    case "css": command = "postcss " + target + " --no-map"; break;
    case "ruby": command = "ruby " + target; break;
    case "php": command = "php " + target; break;
    case "lua": command = "lua5.4 " + target; break;
    case "perl": command = "perl " + target; break;
  }
  return command && "(cd " + quote(dir ? "./" + dir : ".") + " && " + command + ")";
}

export function snapshotWorkspace(files: StudioFile[], dirs: string[]) {
  const encoder = new TextEncoder();
  const allDirs = new Set(dirs);
  for (const path of [...dirs, ...files.map(f => f.path)]) {
    for (let p = parentPath(path); p; p = parentPath(p)) allDirs.add(p);
  }
  if (files.length > 64 || allDirs.size > 100) throw new Error("The terminal supports up to 64 files and 100 folders per project.");
  const sizes = files.map(f => encoder.encode(f.code).length);
  if (sizes.some(size => size > 100000) || sizes.reduce((a, b) => a + b, 0) > 200000)
    throw new Error("The terminal supports up to 100 KB per file and 200 KB of project code.");
  return { files: Object.fromEntries(files.map(f => [f.path, f.code])), dirs: [...allDirs] };
}
