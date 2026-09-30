import { motion } from "framer-motion";
import { Globe, Network, Server } from "lucide-react";
import { SiCplusplus, SiGo, SiJavascript, SiPython, SiRust } from "react-icons/si";
import type { IconType } from "react-icons";

const ITEMS: { name: string; icon: IconType; color: string }[] = [
  { name: "Go", icon: SiGo, color: "#00ADD8" },
  { name: "JavaScript", icon: SiJavascript, color: "#F7DF1E" },
  { name: "Rust", icon: SiRust, color: "#000000" },
  { name: "C / C++", icon: SiCplusplus, color: "#00599C" },
  { name: "Python", icon: SiPython, color: "#3776AB" },
  { name: "Web", icon: Globe, color: "#6A30FF" },
  { name: "Algorithms", icon: Network, color: "#16a34a" },
  { name: "Systems", icon: Server, color: "#7551CC" },
];

export function CategoryPills() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="mx-auto max-w-7xl"
    >
      <div
        className="relative border border-[#E5E5EA] bg-white shadow-[0_10px_28px_-14px_rgba(17,18,27,0.22)]"
        style={{ borderRadius: "9999px" }}
      >
        <div className="flex h-[48px] w-full items-center justify-between gap-3 overflow-x-auto overscroll-x-contain px-1.5 pr-5 [-ms-overflow-style:none] [scrollbar-width:none] sm:h-[58px] sm:gap-4 sm:px-2 sm:pr-6 md:justify-between [&::-webkit-scrollbar]:hidden">
          <span
            className="flex h-[34px] shrink-0 items-center gap-2 bg-[#BDFB47] pr-3.5 pl-1 text-[13px] font-bold leading-none text-[#11121B] sm:h-[42px] sm:gap-2.5 sm:pr-5 sm:pl-1.5 sm:text-[15px]"
            style={{ borderRadius: "9999px" }}
          >
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center bg-[#11121B] text-[10px] font-extrabold tracking-tight text-white sm:h-8 sm:w-8 sm:text-[11px]"
              style={{ borderRadius: "8px" }}
            >
              01
            </span>
            <span className="leading-none whitespace-nowrap">01 Curriculum</span>
          </span>

          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <span
                key={item.name}
                className="flex h-full shrink-0 items-center gap-1.5 text-[13px] font-medium leading-none text-[#11121B] sm:gap-2 sm:text-[15px]"
              >
                <Icon size={18} color={item.color} className="shrink-0 sm:h-5 sm:w-5" />
                <span className="leading-none whitespace-nowrap">{item.name}</span>
              </span>
            );
          })}
        </div>
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 rounded-r-full bg-gradient-to-l from-white to-transparent sm:hidden" />
      </div>
    </motion.div>
  );
}
