import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Native modal semantics provide focus containment, Escape and restoration. */
export function Dialog({ label, onClose, children, dark = false, wide = false }: { label: string; onClose: () => void; children: ReactNode; dark?: boolean; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const overflow = document.body.style.overflow;
    const previous = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    dialog?.showModal();
    return () => { dialog?.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, []);
  return createPortal(<dialog ref={ref} aria-label={label} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }} className={`studio-dialog fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-32px)] ${wide ? "max-w-xl" : "max-w-md"} overflow-y-auto rounded-3xl border p-0 shadow-2xl ${dark ? "border-white/10 bg-[#111522] text-slate-200" : "border-slate-200 bg-white text-ink"}`}><div onClick={event => event.stopPropagation()}>{children}</div></dialog>, document.body);
}
