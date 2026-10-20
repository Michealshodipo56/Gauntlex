import { useEffect, useRef } from "react";
import DOMPurify from "dompurify";
import { escapeHtml, markdownToHtml } from "../../lib/markdown";

function cleanNoteHtml(html: string) {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "br", "div", "span", "strong", "b", "em", "i", "u", "s", "code", "pre", "ul", "ol", "li", "a", "blockquote", "h1", "h2", "h3", "h4"],
    ALLOWED_ATTR: ["href", "title"],
    ALLOW_DATA_ATTR: false,
  });
}

export { markdownToHtml };

export function renderSafeMarkdown(value: string) {
  return cleanNoteHtml(markdownToHtml(value));
}

function safeUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed || trimmed === "https://" || trimmed === "http://") return "";
  try {
    const parsed = new URL(trimmed.includes("://") ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
  } catch {
    /* ignore invalid urls */
  }
  return "";
}

let savedRange: Range | null = null;

export function saveEditorSelection() {
  const editor = document.querySelector(".note-editor");
  const selection = window.getSelection();
  if (!editor || !selection || selection.rangeCount === 0) return;
  if (!editor.contains(selection.anchorNode)) return;
  savedRange = selection.getRangeAt(0).cloneRange();
}

function restoreEditorSelection() {
  const editor = document.querySelector<HTMLElement>(".note-editor");
  const selection = window.getSelection();
  if (!editor || !selection) return;
  editor.focus();
  if (!savedRange) return;
  selection.removeAllRanges();
  selection.addRange(savedRange);
}

function closestTag(node: Node | null, tags: string[]) {
  const editor = document.querySelector(".note-editor");
  let current = node;
  while (current && current !== editor) {
    if (current instanceof HTMLElement && tags.includes(current.tagName.toLowerCase())) return current;
    current = current.parentNode;
  }
  return null;
}

function unwrap(element: HTMLElement) {
  const parent = element.parentNode;
  if (!parent) return;
  while (element.firstChild) parent.insertBefore(element.firstChild, element);
  parent.removeChild(element);
  parent.normalize();
}

function selectNode(node: Node) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  selection.removeAllRanges();
  selection.addRange(range);
  savedRange = range.cloneRange();
}

function wrapRange(range: Range, tagName: string, attrs?: Record<string, string>) {
  const wrapper = document.createElement(tagName);
  if (attrs) Object.entries(attrs).forEach(([key, value]) => wrapper.setAttribute(key, value));
  if (range.collapsed) {
    wrapper.appendChild(document.createTextNode(tagName === "code" ? "code" : attrs?.href || "\u200b"));
    range.insertNode(wrapper);
  } else {
    wrapper.appendChild(range.extractContents());
    range.insertNode(wrapper);
  }
  selectNode(wrapper);
}

function activeRange() {
  restoreEditorSelection();
  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0) return selection.getRangeAt(0);
  return savedRange;
}

export function applyEditorCommand(command: "bold" | "italic" | "code" | "list" | "link") {
  const range = activeRange();
  if (!range) return;

  if (command === "bold" || command === "italic" || command === "code") {
    const tags = command === "bold" ? ["b", "strong"] : command === "italic" ? ["i", "em"] : ["code"];
    const existing = closestTag(range.commonAncestorContainer, tags);
    if (existing) unwrap(existing);
    else wrapRange(range, tags[tags.length - 1]);
  }

  if (command === "list") {
    const existing = closestTag(range.commonAncestorContainer, ["ul", "li"]);
    if (existing) {
      const list = existing.closest("ul") || existing;
      unwrap(list instanceof HTMLElement ? list : existing);
      return;
    }
    const item = document.createElement("li");
    if (range.collapsed) item.textContent = "List item";
    else item.appendChild(range.extractContents());
    const list = document.createElement("ul");
    list.appendChild(item);
    range.insertNode(list);
    selectNode(item);
  }

  if (command === "link") {
    const url = safeUrl(window.prompt("Enter a URL", "https://") || "");
    if (!url) return;
    const existing = closestTag(range.commonAncestorContainer, ["a"]);
    if (existing) {
      existing.setAttribute("href", url);
      return;
    }
    wrapRange(range, "a", { href: url, target: "_blank", rel: "noreferrer" });
  }
}

export function NoteEditor({
  noteId,
  value,
  onChange,
  placeholder,
}: {
  noteId: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const html = cleanNoteHtml(markdownToHtml(value));
    ref.current.innerHTML = html;
    if (html !== value) onChange(html);
    // Only hydrate when switching notes so typing does not reset the caret.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId]);

  useEffect(() => {
    const onSelectionChange = () => saveEditorSelection();
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, []);

  return (
    <div
      ref={ref}
      contentEditable
      role="textbox"
      aria-label="Note contents"
      aria-multiline="true"
      data-placeholder={placeholder || "Write what you learned..."}
      className="note-editor min-h-[540px] w-full resize-none p-6 text-sm leading-7 outline-none sm:p-8"
      onInput={() => onChange(cleanNoteHtml(ref.current?.innerHTML || ""))}
      onPaste={event => {
        event.preventDefault();
        const selection = window.getSelection();
        if (!selection?.rangeCount || !ref.current?.contains(selection.anchorNode)) return;
        const range = selection.getRangeAt(0);
        const html = event.clipboardData.getData("text/html");
        const template = document.createElement("template");
        template.innerHTML = cleanNoteHtml(html || escapeHtml(event.clipboardData.getData("text/plain")).replace(/\n/g, "<br>"));
        const last = template.content.lastChild;
        range.deleteContents();
        range.insertNode(template.content);
        if (last) { range.setStartAfter(last); range.collapse(true); selection.removeAllRanges(); selection.addRange(range); }
        onChange(cleanNoteHtml(ref.current.innerHTML));
      }}
      onDrop={event => event.preventDefault()}
    />
  );
}
