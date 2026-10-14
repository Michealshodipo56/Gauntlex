import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { menuPosition } from "../../lib/menuPosition";

export interface SelectMenuOption<T extends string> { value: T; label: string; description?: string; }
interface SelectMenuProps<T extends string> {
  value: T; options: Array<SelectMenuOption<T>>; onChange: (value: T) => void;
  ariaLabel: string; dark?: boolean; align?: "left" | "right"; className?: string;
}

export function SelectMenu<T extends string>({ value, options, onChange, ariaLabel, dark = false, align = "left", className = "" }: SelectMenuProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const [position, setPosition] = useState({ top: 0, left: 0, width: 220, maxHeight: 320 });
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typeahead = useRef({ text: "", at: 0 });
  const id = useId();
  const selected = options.find(option => option.value === value) || options[0];
  const close = () => { setOpen(false); trigger.current?.focus(); };
  const show = () => { setHighlighted(Math.max(0, options.findIndex(option => option.value === value))); setOpen(true); };

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;
      setPosition(menuPosition(rect, { width: window.innerWidth, height: window.innerHeight }, options.length, align));
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    const outside = (event: PointerEvent) => {
      if (!trigger.current?.contains(event.target as Node) && !panel.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); document.removeEventListener("pointerdown", outside); };
  }, [open, align, options.length]);

  useEffect(() => {
    if (open) panel.current?.querySelector<HTMLElement>(`[data-option-index="${highlighted}"]`)?.focus({ preventScroll: true });
  }, [open, highlighted]);

  return <div className={className}>
    <button ref={trigger} type="button" aria-label={ariaLabel} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} disabled={!options.length}
      onClick={() => open ? close() : show()}
      onKeyDown={event => { if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); show(); } }}
      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-bold transition-colors ${dark ? "border-white/15 bg-[#0c0f18] text-slate-200 hover:border-violet-400" : "border-slate-200 bg-white text-slate-800 shadow-2xs hover:border-violet-300"}`}>
      <span className="truncate">{selected?.label}</span>
      <ChevronDown size={13} className={`shrink-0 transition-transform ${open ? "rotate-180 text-violet-400" : "text-slate-400"}`}/>
    </button>
    {open && createPortal(<div ref={panel} id={id} role="listbox" aria-label={ariaLabel} style={position}
      className={`fixed z-[11000] overflow-y-auto overscroll-contain rounded-xl border p-1.5 shadow-2xl ${dark ? "border-white/15 bg-[#151826] shadow-black/50" : "border-slate-200 bg-white shadow-slate-400/30"}`}
      onKeyDown={event => {
        let next = highlighted;
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); return; }
        if (event.key === "Tab") { setOpen(false); trigger.current?.focus(); return; }
        if (event.key === "ArrowDown") next = (highlighted + 1) % options.length;
        else if (event.key === "ArrowUp") next = (highlighted - 1 + options.length) % options.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = options.length - 1;
        else if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey) {
          const now = Date.now();
          typeahead.current = { text: (now - typeahead.current.at < 700 ? typeahead.current.text : "") + event.key.toLowerCase(), at: now };
          const match = options.findIndex(option => option.label.toLowerCase().startsWith(typeahead.current.text));
          if (match >= 0) next = match;
        } else return;
        event.preventDefault(); setHighlighted(next);
        panel.current?.querySelector<HTMLElement>(`[data-option-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
      }}>
      {options.map((option,index) => <button key={option.value} data-option-index={index} type="button" role="option" aria-selected={option.value === value} tabIndex={highlighted === index ? 0 : -1}
        onFocus={() => setHighlighted(index)} onClick={() => { onChange(option.value); close(); }}
        className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left outline-offset-[-2px] transition-colors ${option.value === value ? dark ? "bg-violet-500/20 text-white" : "bg-violet-soft text-violet-strong" : dark ? "text-slate-300 hover:bg-white/5 focus:bg-white/5" : "text-slate-600 hover:bg-slate-50 focus:bg-slate-50"}`}>
        <span className="min-w-0"><span className="block text-xs font-bold">{option.label}</span>{option.description && <span className="mt-1 block text-[10px] leading-4 text-slate-500">{option.description}</span>}</span>
        {option.value === value && <Check size={14} className={`shrink-0 ${dark ? "text-lime" : "text-violet-bright"}`}/>}
      </button>)}
    </div>, document.body)}
  </div>;
}
