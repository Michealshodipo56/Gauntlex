import { useEffect, useRef, useState } from "react";
import { LogOut, NotebookPen, Settings, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthActions, useUser } from "../../lib/auth";
import { getProfileImage } from "../../lib/userProfile";

export function AccountMenu({ dark = false, onNavigate }: { dark?: boolean; onNavigate?: () => void }) {
  const { user } = useUser();
  const { signOut } = useAuthActions();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const image = getProfileImage(user);
  const displayName = user?.fullName || user?.username || user?.firstName || "Gauntlex learner";
  const email = user?.primaryEmailAddress?.emailAddress || "";

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", escape); };
  }, []);

  const closeMenu = () => { setOpen(false); onNavigate?.(); };
  const panel = dark ? "border-white/10 bg-[#121521] text-white" : "border-slate-200 bg-white text-slate-900";
  const muted = dark ? "text-slate-400" : "text-slate-500";
  const item = dark ? "hover:bg-white/[.06]" : "hover:bg-slate-50";

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label="Open account menu"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className={`grid h-9 w-9 place-items-center overflow-hidden rounded-full border-2 bg-violet-bright text-sm font-black text-white shadow-sm ${dark ? "border-white/20" : "border-violet-200"}`}
      >
        {image ? <img src={image} alt={`${displayName}'s profile`} referrerPolicy="no-referrer" className="h-full w-full object-cover"/> : displayName.charAt(0).toUpperCase()}
      </button>

      {open && (
        <div className={`absolute right-0 top-12 z-[90] w-[280px] overflow-hidden rounded-2xl border p-2 shadow-2xl ${panel}`}>
          <div className={`flex items-center gap-3 border-b p-3 ${dark ? "border-white/10" : "border-slate-100"}`}>
            <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-violet-bright font-black text-white">
              {image ? <img src={image} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover"/> : displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0"><p className="truncate text-sm font-black">{displayName}</p><p className={`mt-0.5 truncate text-[11px] ${muted}`}>{email}</p></div>
          </div>
          <Link to="/dashboard" onClick={closeMenu} className={`mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold ${item}`}><UserRound size={16}/>Dashboard</Link>
          <Link to="/notebook" onClick={closeMenu} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold ${item}`}><NotebookPen size={16}/>My notebook</Link>
          <Link to="/settings" onClick={closeMenu} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold ${item}`}><Settings size={16}/>Account settings</Link>
          <button onClick={() => void signOut({ redirectUrl: "/" })} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-red-500 ${dark ? "hover:bg-red-500/10" : "hover:bg-red-50"}`}><LogOut size={16}/>Sign out</button>
        </div>
      )}
    </div>
  );
}
