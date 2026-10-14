import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Sidebar } from "../playground/Sidebar";

export function NavigationDrawer({ onClose }: { onClose: () => void }) {
  const panel = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = panel.current;
    dialog?.showModal();
    const media = window.matchMedia("(min-width: 1024px)");
    const resize = () => { if (media.matches) close.current(); };
    media.addEventListener("change", resize);
    return () => { dialog?.close(); document.body.style.overflow = overflow; media.removeEventListener("change", resize); previous?.focus(); };
  }, []);
  return createPortal(<dialog ref={panel} aria-label="Navigation" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }} className="studio-drawer fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(300px,88vw)] max-w-none border-0 bg-white p-0 text-ink shadow-2xl">
    <div onClick={event => event.stopPropagation()} className="relative h-full" style={{ animation: "gauntlex-drawer-in .25s cubic-bezier(.22,1,.36,1) both" }}>
      <button aria-label="Close navigation" onClick={onClose} className="absolute right-3 top-3 z-40 rounded-xl bg-slate-100 p-2 text-slate-600"><X size={18}/></button>
      <Sidebar onNavigate={onClose} className="!w-full !pt-6 !pb-8"/>
    </div>
  </dialog>, document.body);
}
