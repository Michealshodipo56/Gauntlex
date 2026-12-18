export type RoomProject = { files: Record<string,string>; dirs: string[] };
export type RoomSnapshot = RoomProject & { id: string; revision: number; expiresAt: string };

const owns = (files: Record<string,string>, path:string) => Object.hasOwn(files,path) ? files[path] : undefined;
export function normalizeRoom(value: RoomProject): RoomProject {
  return {files:Object.fromEntries(Object.entries(value.files).sort(([a],[b])=>a.localeCompare(b))),dirs:Array.from(new Set(value.dirs)).sort()};
}
export function equalRooms(a:RoomProject,b:RoomProject) {
  const ak=Object.keys(a.files),bk=Object.keys(b.files);
  return ak.length===bk.length && ak.every(k=>owns(a.files,k)===owns(b.files,k)) &&
    a.dirs.length===b.dirs.length && a.dirs.every(d=>b.dirs.includes(d));
}
function editRange(base:string,changed:string) {
  let start=0,end=base.length,tail=changed.length;
  while(start<end && start<tail && base[start]===changed[start])start++;
  while(end>start && tail>start && base[end-1]===changed[tail-1]){end--;tail--;}
  return {start,end,text:changed.slice(start,tail)};
}
function mergeText(base:string,ours:string,theirs:string) {
  const a=editRange(base,ours),b=editRange(base,theirs);
  // Concurrent insertion at exactly the same boundary is an explicit conflict.
  if(a.start===b.start) return undefined;
  const [first,last]=a.start<b.start?[a,b]:[b,a];
  if(first.end>last.start) return undefined;
  return base.slice(0,first.start)+first.text+base.slice(first.end,last.start)+last.text+base.slice(last.end);
}
export function mergeRoom(base:RoomProject,ours:RoomProject,theirs:RoomProject,choice?:"ours"|"theirs"): {project:RoomProject;conflicts:string[]} {
  const files:Record<string,string>=Object.create(null);
  const conflicts:string[]=[];
  for(const path of new Set([...Object.keys(base.files),...Object.keys(ours.files),...Object.keys(theirs.files)])){
    const initial=owns(base.files,path),local=owns(ours.files,path),remote=owns(theirs.files,path);
    let result:string|undefined;
    if(local===remote||remote===initial)result=local;
    else if(local===initial)result=remote;
    else{
      const combined=initial!==undefined&&local!==undefined&&remote!==undefined?mergeText(initial,local,remote):undefined;
      if(combined!==undefined) result=combined;
      else { conflicts.push(path); result=choice==="theirs"?remote:local; }
    }
    if(result!==undefined)files[path]=result;
  }
  const dirs=Array.from(new Set([...base.dirs,...ours.dirs,...theirs.dirs])).filter(path=>{
    const original=base.dirs.includes(path),local=ours.dirs.includes(path),remote=theirs.dirs.includes(path);
    return local===original? remote:local;
  });
  // Cross-file structural conflicts (e.g. someone made 'tools' a file
  // while another person added 'tools/main.py') also require an explicit choice.
  const paths=[...Object.keys(files),...dirs];
  const structural=Object.keys(files).filter(file=>dirs.includes(file)||paths.some(path=>path.startsWith(file+"/")));
  if(structural.length) {
    const winner=choice==="theirs"?theirs:ours;
    const involved=(path:string)=>structural.some(c=>path===c||path.startsWith(c+"/"));
    for(const path of Object.keys(files)) if(involved(path))delete files[path];
    for(const [path,code] of Object.entries(winner.files))if(involved(path))files[path]=code;
    const nextDirs=dirs.filter(dir=>!involved(dir)).concat(winner.dirs.filter(involved));
    return {project:normalizeRoom({files,dirs:nextDirs}),conflicts:[...new Set([...conflicts,...structural])]};
  }
  return {project:normalizeRoom({files,dirs}),conflicts};
}
