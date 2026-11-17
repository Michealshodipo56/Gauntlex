import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { promptPath, type TerminalLine } from "../../lib/shellWorkspace";

const lineStyle: Record<TerminalLine["kind"], string> = {
  command: "text-slate-100",
  stdout: "text-slate-300",
  stderr: "text-red-300",
  ok: "text-lime",
  fail: "text-red-400",
  info: "text-slate-500",
};

interface ShellTerminalProps {
  lines: TerminalLine[];
  cwd: string;
  busy: boolean;
  history: string[];
  onSubmit: (command: string) => void;
  onClear: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

/**
 * The learner types commands here; the page sends them to the isolated worker
 * and prints the real stdout, stderr and exit status. Nothing is simulated.
 */
export function ShellTerminal({ lines, cwd, busy, history, onSubmit, onClear, inputRef }: ShellTerminalProps) {
  const [value, setValue] = useState("");
  const [cursor, setCursor] = useState(-1);
  const scroller = useRef<HTMLDivElement>(null);
  const fallbackInput = useRef<HTMLInputElement>(null);
  const input = inputRef ?? fallbackInput;

  useEffect(() => {
    const element = scroller.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lines, busy]);

  const wasBusy = useRef(false);
  useEffect(() => {
    // A disabled input drops focus; give it back when the command finishes.
    if (wasBusy.current && !busy) input.current?.focus();
    wasBusy.current = busy;
  }, [busy, input]);

  const submitValue = () => {
    if (busy) return;
    const command = value;
    setValue("");
    setCursor(-1);
    onSubmit(command);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      // Handled here rather than by implicit form submission so that every
      // input method (including assistive technology) behaves the same way.
      event.preventDefault();
      submitValue();
    } else if (event.key === "l" && event.ctrlKey) {
      event.preventDefault();
      onClear();
    } else if (event.key === "ArrowUp" && history.length) {
      event.preventDefault();
      const next = cursor < 0 ? history.length - 1 : Math.max(0, cursor - 1);
      setCursor(next);
      setValue(history[next]);
    } else if (event.key === "ArrowDown" && cursor >= 0) {
      event.preventDefault();
      const next = cursor + 1;
      if (next >= history.length) {
        setCursor(-1);
        setValue("");
      } else {
        setCursor(next);
        setValue(history[next]);
      }
    }
  };

  return (
    <section aria-label="Shell terminal" className="rounded-xl border border-white/15 bg-[#050811]">
      <div className="flex items-center justify-between border-b border-white/10 px-3">
        <span className="px-3 py-3 text-xs font-bold text-white">Terminal</span>
        <div className="flex items-center gap-3">
          <span className="hidden text-[10px] text-slate-600 sm:inline">Isolated sandbox · type help for tips</span>
          <button type="button" onClick={onClear} className="flex items-center gap-2 rounded-lg px-2 py-2 text-xs text-slate-400 hover:bg-white/10 hover:text-white">
            <Trash2 size={14} />
            Clear
          </button>
        </div>
      </div>
      <div
        ref={scroller}
        onClick={() => {
          if (!window.getSelection()?.toString()) input.current?.focus();
        }}
        className="h-56 cursor-text overflow-y-auto rounded-b-xl px-4 py-3 font-mono text-xs leading-5"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        {lines.map((line, index) => (
          <div key={index} className={`whitespace-pre-wrap break-words ${lineStyle[line.kind]}`}>
            {line.text || "\u00a0"}
          </div>
        ))}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submitValue();
          }}
          className="flex items-center"
        >
          <span className="mr-2 select-none whitespace-nowrap text-lime">learner@gauntlex:{promptPath(cwd)}$</span>
          <input
            ref={input}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Terminal command"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={onKeyDown}
            disabled={busy}
            placeholder={busy ? "Running…" : ""}
            className="min-w-0 flex-1 border-0 bg-transparent text-slate-100 caret-violet-400 outline-none placeholder:text-slate-600 focus:ring-0 disabled:cursor-wait"
          />
        </form>
      </div>
    </section>
  );
}
