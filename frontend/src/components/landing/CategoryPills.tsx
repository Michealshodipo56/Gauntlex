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
      {/* Outer pill shell */}
      <div
        className="border border-[#E5E5EA] bg-white shadow-[0_10px_28px_-14px_rgba(17,18,27,0.22)]"
        style={{ borderRadius: "9999px", overflow: "hidden" }}
      >
        <div className="flex h-[58px] w-full min-w-[900px] items-center gap-5 overflow-x-auto px-2 pr-5 [-ms-overflow-style:none] [scrollbar-width:none] sm:justify-between sm:gap-3 lg:min-w-0 lg:gap-4 [&::-webkit-scrollbar]:hidden">
          <span
            className="flex h-[42px] shrink-0 items-center gap-2.5 bg-[#BDFB47] pr-5 pl-1.5 text-[15px] font-bold leading-none text-[#11121B]"
            style={{ borderRadius: "9999px" }}
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center bg-[#11121B] text-[11px] font-extrabold tracking-tight text-white"
              style={{ borderRadius: "10px" }}
            >
              01
            </span>
            <span className="leading-none">01 Curriculum</span>
          </span>

          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <span
                key={item.name}
                className="flex h-full shrink-0 items-center gap-2 text-[15px] font-medium leading-none text-[#11121B]"
              >
                <Icon size={20} color={item.color} className="shrink-0" />
                <span className="leading-none whitespace-nowrap">{item.name}</span>
              </span>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
