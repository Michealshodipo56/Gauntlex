import { Layers3, Terminal } from "lucide-react";
import { SiPython, SiJavascript, SiTypescript, SiReact, SiGo, SiRust, SiHtml5, SiPostgresql } from "react-icons/si";
import { FaJava } from "react-icons/fa";
import type { IconType } from "react-icons";

const icons: Record<string, IconType> = { python: SiPython, javascript: SiJavascript, typescript: SiTypescript, react: SiReact, go: SiGo, rust: SiRust, java: FaJava, "html-css": SiHtml5, sql: SiPostgresql };
export function LearningPathIcon({ id, size = 30 }: { id: string; size?: number }) {
  if (id === "shell") return <Terminal size={size} aria-hidden="true" />;
  const Icon = icons[id];
  return Icon ? <Icon size={size} aria-hidden="true"/> : <Layers3 size={size} aria-hidden="true"/>;
}
