import { parseBrief } from "../../lib/curriculumBrief";

export function CurriculumBrief({ markdown, taskTitle, fallback }: { markdown: string; taskTitle: string; fallback: string }) {
  const blocks = parseBrief(markdown || fallback, taskTitle);

  return (
    <div className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-2 text-sm leading-6 text-slate-300">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return <h3 key={index} className={`${block.level <= 2 ? "pt-1 text-base" : "pt-2 text-sm"} font-bold text-white`}>{block.text}</h3>;
        }
        if (block.type === "code") {
          return <pre key={index} className="overflow-x-auto rounded-xl border border-white/10 bg-black/30 p-4 font-mono text-xs leading-5 text-slate-200">{block.text}</pre>;
        }
        if (block.type === "list") {
          return <ul key={index} className="list-disc space-y-1 pl-5">{block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>;
        }
        return <p key={index}>{block.text}</p>;
      })}
    </div>
  );
}
