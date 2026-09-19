import { motion } from "framer-motion";
import { Globe, Network, Server } from "lucide-react";
import { SiCplusplus, SiGo, SiJavascript, SiPython, SiRust } from "react-icons/si";
import type { IconType } from "react-icons";

const ITEMS: { name: string; icon: IconType; color: string }[] = [
  { name: "JavaScript", icon: SiJavascript, color: "#F7DF1E" },
  { name: "Go", icon: SiGo, color: "#00ADD8" },
  { name: "Rust", icon: SiRust, color: "#000000" },
  { name: "C / C++", icon: SiCplusplus, color: "#00599C" },
  { name: "Python", icon: SiPython, color: "#3776AB" },
  { name: "Web", icon: Globe, color: "#6001ff" },
  { name: "Algorithms", icon: Network, color: "#16a34a" },
  { name: "Systems", icon: Server, color: "#6001ff" },
];

export function CategoryPills() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="mx-auto max-w-7xl px-4"
    >
      <div className="overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="mx-auto flex w-max min-h-[58px] items-center gap-7 rounded-full border border-gray-200/80 bg-white px-3 py-2.5 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.18)] sm:gap-8 sm:px-3.5">
          <span className="flex shrink-0 items-center gap-2.5 rounded-full bg-[#c6ff00] py-2 pr-5 pl-2 text-[15px] font-bold text-black">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-black text-xs font-extrabold tracking-tight text-white">
              01
            </span>
            01 Curriculum
          </span>

          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <span
                key={item.name}
                className="flex shrink-0 items-center gap-2 text-[15px] font-medium text-gray-900"
              >
                <Icon size={15} color={item.color} className="shrink-0" />
                {item.name}
              </span>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
