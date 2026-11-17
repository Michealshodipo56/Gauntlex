import { X } from "lucide-react";
import { Dialog } from "../platform/Dialog";

export interface AuditQuestion {
  id: string;
  prompt: string;
}
export interface AuditSession {
  id: string;
  submissionId: string;
  status: "pending" | "in_progress" | "failed" | "passed";
  questions: AuditQuestion[];
  answers?: Array<{ questionId: string; answer?: string; passed: boolean; feedback: string }>;
  feedback?: string;
  passed?: boolean;
}

interface ShellAuditDialogProps {
  session: AuditSession;
  step: number;
  answers: string[];
  feedback: string;
  checking: boolean;
  onAnswer: (value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

// The audit is graded by the server. This dialog only collects the answer.
export function ShellAuditDialog({ session, step, answers, feedback, checking, onAnswer, onSubmit, onClose }: ShellAuditDialogProps) {
  const answer = answers[step] || "";
  return (
    <Dialog label="AI audit" dark wide onClose={() => { if (!checking) onClose(); }}>
      <div className="w-full max-w-xl rounded-3xl border border-white/15 bg-[#11131e] p-7">
        <div className="flex justify-between">
          <div>
            <p className="text-xs font-bold text-violet-300">AUDIT {Math.min(step + 1, session.questions.length)} OF {session.questions.length}</p>
            <h2 className="mt-2 text-xl font-black text-white">Explain your solution</h2>
          </div>
          <button aria-label="Close audit" onClick={onClose}><X /></button>
        </div>
        {session.status === "failed" ? (
          <>
            <p className="mt-6 rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-sm leading-6 text-red-200">
              {feedback || session.feedback || "The audit was not passed. Review your script and submit a new attempt."}
            </p>
            <button onClick={onClose} className="mt-6 w-full rounded-lg bg-violet-bright py-3 text-sm font-bold">Return to the task</button>
          </>
        ) : (
          <>
            <p className="mt-6 text-sm leading-6 text-slate-300">{session.questions[step]?.prompt}</p>
            <textarea
              aria-label="Your audit answer"
              value={answer}
              onChange={(event) => onAnswer(event.target.value)}
              className="mt-4 h-36 w-full rounded-xl border border-white/15 bg-black/20 p-4 text-sm outline-none focus:border-violet-500"
              placeholder="Explain in your own words..."
            />
            <p className="mt-2 text-xs text-slate-500">Your answer is evaluated securely against this submission.</p>
            {feedback && <p className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3 text-xs leading-5 text-slate-300">{feedback}</p>}
            <div className="mt-6 flex justify-end">
              <button
                disabled={checking || answer.trim().length < 12}
                onClick={onSubmit}
                className="rounded-lg bg-lime px-5 py-2.5 text-sm font-bold text-[#10130a] disabled:bg-white/10 disabled:text-slate-600"
              >
                {checking ? "Evaluating…" : step + 1 === session.questions.length ? "Complete audit" : "Submit answer"}
              </button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
