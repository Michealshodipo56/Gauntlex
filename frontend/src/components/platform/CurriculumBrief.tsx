type BriefBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "code"; text: string }
  | { type: "list"; items: string[] };

function plainInlineMarkdown(value: string) {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\\([\\`*_[\]{}()#+\-.!])/g, "$1")
    .trim();
}

function parseBrief(markdown: string, taskTitle: string): BriefBlock[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  const blocks: BriefBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let code: string[] | null = null;
  let skippedDocumentTitle = false;

  const flushParagraph = () => {
    const text = plainInlineMarkdown(paragraph.join(" "));
    if (text) blocks.push({ type: "paragraph", text });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ type: "list", items: list.map(plainInlineMarkdown).filter(Boolean) });
    list = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (line.trimStart().startsWith("```")) {
      flushParagraph();
      flushList();
      if (code === null) code = [];
      else {
        blocks.push({ type: "code", text: code.join("\n").trimEnd() });
        code = null;
      }
      continue;
    }
    if (code !== null) {
      code.push(rawLine);
      continue;
    }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      flushParagraph();
      flushList();
      const text = plainInlineMarkdown(heading[2]);
      if (!skippedDocumentTitle && text.toLocaleLowerCase() === taskTitle.trim().toLocaleLowerCase()) {
        skippedDocumentTitle = true;
        continue;
      }
      blocks.push({ type: "heading", level: heading[1].length, text });
      continue;
    }

    const bullet = line.match(/^\s*[-*+]\s+(.+)$/);
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]);
      continue;
    }
    if (!line.trim() || /^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      flushParagraph();
      flushList();
      continue;
    }
    flushList();
    paragraph.push(line.replace(/^\s*>\s?/, "").trim());
  }

  if (code !== null && code.length) blocks.push({ type: "code", text: code.join("\n").trimEnd() });
  flushParagraph();
  flushList();
  return blocks;
}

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
