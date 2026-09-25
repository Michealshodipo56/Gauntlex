import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Logo } from "../landing/Logo";

export function RouteLoader({ message = "Loading…" }: { message?: string }) {
  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center bg-[#F6F7FA]"
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className="flex flex-col items-center gap-3">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-violet-bright/20 border-t-violet-bright" />
        <p className="text-xs font-bold text-slate-500">{message}</p>
      </div>
    </div>
  );
}

export function RouteTransition() {
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const firstRender = useRef(true);
  const hideTimer = useRef<number>(0);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as HTMLElement | null)?.closest?.("a");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const href = link.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;
      const next = new URL(link.href, window.location.origin);
      if (next.origin !== window.location.origin) return;
      if (next.pathname === location.pathname && next.search === location.search) return;
      window.clearTimeout(hideTimer.current);
      setPending(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [location.pathname, location.search]);

  useLayoutEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setPending(true);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setPending(false), 220);
    return () => window.clearTimeout(hideTimer.current);
  }, [location.pathname, location.search]);

  return pending ? <RouteLoader /> : null;
}

export function PageLoader({ message = "Building your learning path…" }: { message?: string }) {
  return (
    <div
      className="fixed inset-0 z-[100] grid min-h-screen place-items-center overflow-hidden bg-[#080b12] px-6 text-white"
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6A30FF]/10 blur-3xl" />
      <div className="relative flex flex-col items-center text-center">
        <div className="gauntlex-loader-orbit relative grid h-28 w-28 place-items-center rounded-full border border-white/10 bg-white/[.035] shadow-[0_0_70px_rgba(106,48,255,.16)]">
          <span className="absolute inset-2 rounded-full border border-dashed border-[#BDFB47]/45" />
          <span className="gauntlex-loader-dot absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 rounded-full bg-[#BDFB47] shadow-[0_0_18px_rgba(189,251,71,.9)]" />
          <div className="gauntlex-loader-mark grid h-16 w-16 place-items-center rounded-2xl bg-[#0e1220] shadow-xl">
            <Logo size={42} showWordmark={false} />
          </div>
        </div>

        <Logo size={30} showWordmark dark className="mt-7" />
        <p className="mt-3 text-sm font-medium text-slate-400">{message}</p>
        <div className="mt-5 flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2].map(index => (
            <span key={index} className="gauntlex-loader-pulse h-1.5 w-6 rounded-full bg-[#6A30FF]" style={{ animationDelay: `${index * 140}ms` }} />
          ))}
        </div>
      </div>
      <p className="absolute bottom-8 text-[10px] font-bold uppercase tracking-[.28em] text-slate-600">Build · Learn · Prove</p>
    </div>
  );
}
