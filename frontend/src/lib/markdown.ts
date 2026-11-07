function looksLikeMarkdown(value: string) {
  return /(?:```|\*\*|_|`|^- |\[[^\]]+\]\()/.test(value) && !/<[a-z][\s\S]*>/i.test(value);
}

export function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function markdownToHtml(value: string) {
  if (!value) return "";
  if (!looksLikeMarkdown(value) && /<[a-z][\s\S]*>/i.test(value)) return value;
  const fences: string[] = [];
  let html = escapeHtml(value);
  html = html.replace(/```[a-zA-Z0-9_+-]*\n?([\s\S]*?)```/g, (_match, code: string) => {
    const token = `@@FENCE${fences.length}@@`;
    fences.push(`<pre><code>${code.replace(/\n$/, "")}</code></pre>`);
    return `\n${token}\n`;
  });
  html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/(^|[^\w])_([^_]+)_/g, "$1<em>$2</em>");
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/^(#{1,4}) (.+)$/gm, (_match, hashes: string, title: string) => `<h${hashes.length}>${title}</h${hashes.length}>`);
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  html = html.replace(/(?:^|\n)- (.+)(?=\n|$)/g, "<li>$1</li>");
  html = html.replace(/(<li>[\s\S]*?<\/li>)/g, "<ul>$1</ul>");
  html = html.replace(/\n/g, "<br>");
  fences.forEach((block, index) => {
    html = html.replace(`@@FENCE${index}@@`, block);
  });
  return html;
}
