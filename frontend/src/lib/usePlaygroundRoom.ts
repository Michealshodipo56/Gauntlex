import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, apiFetch } from "./api";
import { equalRooms, mergeRoom, normalizeRoom, type RoomProject, type RoomSnapshot } from "./playgroundRoomMerge";

export type RoomStatus = "loading" | "connected" | "saving" | "offline" | "conflict" | "unavailable";
type Pending = { base:RoomProject; remote:RoomSnapshot };
type Draft = { base:RoomSnapshot; project:RoomProject };
const draftKey = (owner:string, id:string) => "gauntlex.playground.room-draft.v2:" + owner + "/" + id;

function loadDraft(owner:string, id:string): Draft | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(draftKey(owner, id)) || "null") as Draft | null;
    if (value?.base?.id===id && value.project?.files && Array.isArray(value.project.dirs)) return value;
  } catch { /* A new visit can use the server snapshot. */ }
}
export function usePlaygroundRoom(id:string | null, owner:string, project:RoomProject, apply:(project:RoomProject)=>void, visible:boolean) {
  const [status,setStatus]=useState<RoomStatus>("loading");
  const [error,setError]=useState("");
  const [conflicts,setConflicts]=useState<string[]>([]);
  const latest=useRef(project);
  const applyRef=useRef(apply);
  const visibleRef=useRef(visible);
  const scheduleRef=useRef<(delay:number)=>void>(()=>{});
  const resolveRef=useRef<(pick:"ours"|"theirs")=>void>(()=>{});
  const persistRef=useRef<()=>void>(()=>{});

  useEffect(()=>{
    latest.current=project;
    if(!id)return;
    scheduleRef.current(350);
    const timer=window.setTimeout(()=>persistRef.current(),200);
    return ()=>window.clearTimeout(timer);
  },[id,project]);

  useEffect(()=>{applyRef.current=apply;},[apply]);
  useEffect(()=>{visibleRef.current=visible;if(visible)scheduleRef.current(0);},[visible]);

  useEffect(()=>{
    if(!id)return;
    const roomPath="/api/playground/rooms/"+encodeURIComponent(id);
    let timer:number | undefined;
    let active=true,busy=false,unavailable=false;
    let base:RoomSnapshot | undefined,pending:Pending | undefined;
    const firstDraft=loadDraft(owner,id);
    const cancellation=new AbortController();
    function persist(){
      if(!base)return;
      try {
        if(equalRooms(base,latest.current)&&!pending) sessionStorage.removeItem(draftKey(owner, id!));
        else sessionStorage.setItem(draftKey(owner, id!),JSON.stringify({base,project:latest.current}));
      } catch { /* Keep editing when browser storage is full. */ }
    }
    function applyProject(next:RoomProject) {
      const normalized=normalizeRoom(next);
      if(!equalRooms(latest.current,normalized)){
        latest.current=normalized;
        applyRef.current(normalized);
      }
    }
    function adopt(remote:RoomSnapshot, from:RoomProject, local:RoomProject) {
      const next=mergeRoom(from,local,remote);
      if(next.conflicts.length){
        pending={base:from,remote};
        setConflicts(next.conflicts);setStatus("conflict");
        persist();return;
      }
      base=remote;pending=undefined;
      applyProject(next.project);setConflicts([]);setStatus("connected");persist();
    }
    function schedule(delay:number){
      if(!active||unavailable||pending||busy)return;
      window.clearTimeout(timer);
      timer=window.setTimeout(()=>void sync(),delay);
    }
    async function sync(){
      if(!active||unavailable||pending||busy)return;
      if(!visibleRef.current && base && equalRooms(base,latest.current))return;
      busy=true;
      let nextDelay=1200, waitForEdit=false;
      try {
        if(!base){
          const remote=await apiFetch<RoomSnapshot>(roomPath,null,{signal:cancellation.signal});
          if(!active)return;
          base=remote;
          if(firstDraft){ applyProject(firstDraft.project);adopt(remote,firstDraft.base,firstDraft.project); }
          else { applyProject(remote);setStatus("connected"); }
        } else if(!equalRooms(base,latest.current)){
          const before=base,sent=normalizeRoom(latest.current);
          setStatus("saving");
          try{
            const result=await apiFetch<RoomSnapshot>(roomPath,null,{
              method:"PUT",body:JSON.stringify({revision:before.revision,...sent}),signal:cancellation.signal,
            });
            if(!active)return;
            adopt(result,sent,latest.current);
          }catch(error){
            if(!(error instanceof ApiError&&error.status===409))throw error;
            const remote=await apiFetch<RoomSnapshot>(roomPath,null,{signal:cancellation.signal});
            if(!active)return;
            adopt(remote,before,latest.current);
          }
        }else{
          const prior=base;
          const remote=await apiFetch<RoomSnapshot | undefined>(roomPath+"?after="+prior.revision,null,{signal:cancellation.signal});
          if(!active)return;
          if(remote&&remote.revision!==prior.revision)adopt(remote,prior,latest.current);
          else setStatus("connected");
        }
        if(active)setError("");
      }catch(cause){
        if(!active||cancellation.signal.aborted)return;
        if(cause instanceof ApiError&&[404,410].includes(cause.status)){
          unavailable=true;setStatus("unavailable");
          setError("This invite is invalid, expired, or no longer available.");
        }else if(cause instanceof ApiError&&cause.status===400){
          setStatus("offline");setError(cause.message||"These changes could not be saved. Check the files and try again.");
          waitForEdit=true;
        }else{
          setStatus("offline");setError("Can’t reach the shared project. Your edits are kept in this tab while it retries.");
          nextDelay=2200;
        }
        persist();
      }finally{
        busy=false;
        if(active&&!unavailable&&!pending&&!waitForEdit){
          const dirty=!!base&&!equalRooms(base,latest.current);
          if(dirty||visibleRef.current||!base)schedule(dirty&&nextDelay===1200?280:nextDelay);
        }
      }
    }
    scheduleRef.current=schedule;
    persistRef.current=persist;
    resolveRef.current=pick=>{
      if(!pending)return;
      const {base:old,remote}=pending;
      const next=mergeRoom(old,latest.current,remote,pick);
      base=remote;pending=undefined;
      setConflicts([]);setStatus("connected");
      applyProject(next.project);persist();schedule(0);
    };
    window.addEventListener("pagehide",persist);
    schedule(0);
    return ()=>{
      persist();active=false;window.clearTimeout(timer);cancellation.abort();
      window.removeEventListener("pagehide",persist);
      scheduleRef.current=()=>{};persistRef.current=()=>{};resolveRef.current=()=>{};
    };
  },[id,owner]);
  const resolve=useCallback((pick:"ours"|"theirs")=>resolveRef.current(pick),[]);
  return {status,error,conflicts,resolve};
}
