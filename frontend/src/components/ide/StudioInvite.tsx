import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Link2, X } from "lucide-react";

export const studioRoomURL = (id:string) => "/playground#room="+encodeURIComponent(id);

export function StudioInvite({roomId, creating, error, canCreate, onCreate, onOpen, onClose}:{
  roomId:string | null;creating:boolean;error:string;canCreate:boolean;onCreate():void;onOpen(id:string):void;onClose():void
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [copied,setCopied]=useState(false);
  useEffect(()=>{if(dialog.current&&!dialog.current.open)dialog.current.showModal();},[]);
  const url=roomId ? window.location.origin+studioRoomURL(roomId) : "";
  async function copy(){
    try {await navigator.clipboard.writeText(url);setCopied(true);}
    catch{input.current?.focus();input.current?.select();setCopied(false);}
  }
  return <dialog ref={dialog} className="gxide-dialog" onCancel={onClose}>
    <div className="gxide-invite-title"><h2><Link2 size={17}/> Invite someone to code</h2><button type="button" className="gxide-icon" aria-label="Close invite dialog" onClick={onClose}><X size={17}/></button></div>
    <p>Anyone with this private link can edit the shared files, even without an account. Terminal sessions stay separate. Links expire after 24 hours. Remove secrets before sharing.</p>
    {error&&<p role="alert" className="gxide-error">{error}</p>}
    {roomId?<><label>Editable invite link<input ref={input} type="text" readOnly value={url} onFocus={event=>event.currentTarget.select()}/></label>
      <div className="gxide-dialog-actions"><button type="button" className="gxide-action" onClick={()=>onOpen(roomId)}>Open shared workspace</button><button type="button" className="gxide-run" onClick={()=>void copy()}><Copy size={14}/>{copied?"Copied":"Copy link"}</button></div></>:
      <div className="gxide-dialog-actions"><button type="button" className="gxide-action" onClick={onClose}>Cancel</button>{canCreate?<button type="button" className="gxide-run" disabled={creating} onClick={onCreate}>{creating?"Creating…":"Create invite link"}</button>:<Link className="gxide-run" to="/sign-in?redirect_url=%2Fplayground" onClick={onClose}>Sign in to create an invite</Link>}</div>}
  </dialog>;
}
