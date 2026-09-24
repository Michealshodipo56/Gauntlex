import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export interface SelectMenuOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

interface SelectMenuProps<T extends string> {
  value: T;
  options: Array<SelectMenuOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  dark?: boolean;
  align?: "left" | "right";
  className?: string;
}

export function SelectMenu<T extends string>({ value, options, onChange, ariaLabel, dark = false, align = "left", className = "" }: SelectMenuProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find(option => option.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return <div ref={rootRef} className={`relative ${className}`}>
    <button
      type="button"
      aria-label={ariaLabel}
      aria-haspopup="listbox"
      aria-expanded={open}
      onClick={() => setOpen(value => !value)}
      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-xs font-bold outline-none transition-all ${dark ? "border-white/15 bg-[#0c0f18] text-slate-200 hover:border-violet-500/50" : "border-slate-200 bg-white text-slate-800 shadow-sm hover:border-violet-300"}`}
    >
      <span className="truncate">{selected?.label}</span>
      <ChevronDown size={13} className={`shrink-0 transition-transform ${open ? "rotate-180 text-violet-400" : dark ? "text-slate-500" : "text-slate-400"}`} />
    </button>
    {open && <div role="listbox" aria-label={ariaLabel} className={`absolute z-[200] mt-2 max-h-80 min-w-full overflow-y-auto rounded-xl border p-1.5 shadow-2xl ${align === "right" ? "right-0" : "left-0"} ${dark ? "border-white/10 bg-[#151826] shadow-black/50" : "border-slate-200 bg-white shadow-slate-300/50"}`}>
      {options.map(option => {
        const active = option.value === value;
        return <button
          key={option.value}
          type="button"
          role="option"
          aria-selected={active}
          onClick={() => { onChange(option.value); setOpen(false); }}
          className={`flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2 text-left transition-colors ${active ? dark ? "bg-violet-500/20 text-white" : "bg-violet-50 text-violet-700" : dark ? "text-slate-400 hover:bg-white/[.06] hover:text-white" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
        >
          <span><span className="block whitespace-nowrap text-xs font-bold">{option.label}</span>{option.description && <span className={`mt-0.5 block whitespace-nowrap text-[9px] ${dark ? "text-slate-600" : "text-slate-400"}`}>{option.description}</span>}</span>
          {active && <Check size={13} className={dark ? "text-[#BDFB47]" : "text-violet-600"} />}
        </button>;
      })}
    </div>}
  </div>;
}
