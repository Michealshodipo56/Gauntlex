import { useEffect, useState } from "react";
import { type SavedProgress } from "./curriculum";
import { useApi } from "./useApi";

const emptyProgress=():SavedProgress=>({completed:[],submitted:[],attempts:{},auditPassed:[],completedAt:{},codingSeconds:0,unlocked:[],locked:[],current:"",xp:0,streak:0,total:0,recentActivity:[],submissions:{},achievements:[],updatedAt:new Date(0).toISOString()});

export function useCurriculumProgress(){
  const api=useApi();const [progress,setProgress]=useState<SavedProgress>(emptyProgress);
  useEffect(()=>{let mounted=true;const refresh=()=>api<Partial<SavedProgress>>("/api/me/progress").then(state=>{if(mounted)setProgress({...emptyProgress(),...state,completed:state.completed||[],submitted:state.submitted||[],attempts:state.attempts||{},auditPassed:state.auditPassed||[],completedAt:state.completedAt||{},unlocked:state.unlocked||[],locked:state.locked||[],recentActivity:state.recentActivity||[],submissions:state.submissions||{},achievements:state.achievements||[]});}).catch(()=>{if(mounted)setProgress(emptyProgress());});void refresh();window.addEventListener("gauntlex-progress",refresh);return()=>{mounted=false;window.removeEventListener("gauntlex-progress",refresh);};},[api]);
  return progress;
}
