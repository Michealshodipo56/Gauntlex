import { LimeSparks } from "../landing/Doodles";

export function SoLongGameGraphic() {
  return (
    <div className="gauntlex-float relative w-full aspect-[4/3] max-w-[320px] mx-auto select-none">
      {/* Framed game screen */}
      <div className="w-full h-full rounded-2xl border-2 border-[#252A3B] bg-[#11141F] overflow-hidden p-2 shadow-2xl flex flex-col justify-between">
        {/* Top window bar */}
        <div className="flex items-center justify-between px-1 pb-1 border-b border-white/5 mb-1 text-[10px] text-slate-500 font-mono">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-red-500/80" />
            <span className="w-2 h-2 rounded-full bg-yellow-500/80" />
            <span className="w-2 h-2 rounded-full bg-green-500/80" />
          </div>
          <span>so_long — 640x480</span>
        </div>

        {/* Tilemap grid (7 cols x 5 rows) */}
        <div className="grid grid-cols-7 grid-rows-5 gap-1 flex-1 p-1 bg-[#0D0F18] rounded-lg">
          {/* Row 1 - Wall */}
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />

          {/* Row 2 */}
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center">
            {/* Floor tile */}
          </div>
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center">
            <span className="text-base animate-pulse">🪙</span>
          </div>
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />

          {/* Row 3 - Hero in Center */}
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          {/* Pixel Hero Character */}
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center relative">
            <div className="w-6 h-7 bg-[#9EFF00] rounded-t-lg rounded-b-md relative flex flex-col items-center justify-center border border-[#7ACC00] shadow-[0_0_8px_rgba(158,255,0,0.5)]">
              {/* Eyes */}
              <div className="flex gap-1.5 mb-1">
                <span className="w-1.5 h-1.5 bg-[#11121B] rounded-full" />
                <span className="w-1.5 h-1.5 bg-[#11121B] rounded-full" />
              </div>
              {/* Feet */}
              <div className="absolute -bottom-1 flex gap-1">
                <span className="w-1.5 h-1 bg-[#11121B] rounded-xs" />
                <span className="w-1.5 h-1 bg-[#11121B] rounded-xs" />
              </div>
            </div>
          </div>
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center">
            <span className="text-base animate-pulse">🪙</span>
          </div>
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />

          {/* Row 4 */}
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center" />
          <div className="bg-[#181C29] rounded-xs flex items-center justify-center">
            <span className="text-base">🔥</span>
          </div>
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />

          {/* Row 5 - Wall */}
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
          <div className="bg-[#2D3346] rounded-xs border-b-2 border-r-2 border-[#1E2230]" />
        </div>
      </div>

      {/* Overlapping Handwritten Speech Bubble Sticker */}
      <div className="absolute -bottom-3 -right-3 z-10 rotate-[-4deg]">
        <div className="relative bg-white text-[#11121B] px-4 py-2.5 rounded-2xl shadow-xl border border-slate-200">
          <p className="font-hand font-bold text-base leading-tight text-center">
            Small
            <br />
            Projects.
            <br />
            Big Progress.
          </p>
          {/* Speech bubble pointer */}
          <div className="absolute -top-2 left-4 w-3 h-3 bg-white rotate-45 border-t border-l border-slate-200" />
        </div>
        {/* Lime sparks doodle near sticker */}
        <div className="absolute -bottom-2 -left-4">
          <LimeSparks className="w-6 h-6 rotate-[15deg]" />
        </div>
      </div>
    </div>
  );
}
