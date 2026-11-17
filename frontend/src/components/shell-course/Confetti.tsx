import { useMemo } from "react";

export function Confetti() {
  const pieces = useMemo(() => Array.from({ length: 54 }, (_, i) => ({
    left: `${(i * 37) % 100}%`, delay: `${(i % 9) * 0.08}s`,
    color: ["#BDFB47", "#6A30FF", "#FFD928", "#ff65b3", "#45d8ff"][i % 5],
    rotate: `${(i * 53) % 360}deg`, duration: `${1.7 + (i % 5) * 0.18}s`,
  })), []);
  return <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">{pieces.map((piece, i) => <i key={i} className="gauntlex-confetti absolute -top-5 block h-3 w-2 rounded-sm" style={{ left: piece.left, background: piece.color, animationDelay: piece.delay, animationDuration: piece.duration, rotate: piece.rotate }} />)}</div>;
}
