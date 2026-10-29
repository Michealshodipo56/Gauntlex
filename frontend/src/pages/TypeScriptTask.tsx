import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  Lock,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AppShell } from "../components/platform/AppShell";
import { TypeScriptCodeWorkspace } from "../components/typescript-course/TypeScriptCodeWorkspace";
import { TypeScriptTaskBrief } from "../components/typescript-course/TypeScriptTaskBrief";
import {
  getTypeScriptUnit,
  nextTypeScriptUnit,
  type TypeScriptUnit,
  typeScriptTaskHref,
  typeScriptUnitStatus,
} from "../lib/typescriptCourse";
import {
  loadTypeScriptUnitContent,
  type TypeScriptUnitContent,
} from "../lib/typescriptCourseContent";
import { useApi } from "../lib/useApi";
import { useCurriculumProgress } from "../lib/useCurriculumProgress";
import { useLearningPaths } from "../lib/useLearningPaths";

export function TypeScriptTask() {
  const { unitSlug } = useParams();
  const unit = getTypeScriptUnit(unitSlug);
  const api = useApi();
  const navigate = useNavigate();
  const progress = useCurriculumProgress();
  const learning = useLearningPaths();
  const [content, setContent] = useState<TypeScriptUnitContent | null>(null);
  const [contentError, setContentError] = useState("");
  const [successfulRun, setSuccessfulRun] = useState(false);
  const [sourceOpened, setSourceOpened] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completionError, setCompletionError] = useState("");

  useEffect(() => {
    let mounted = true;
    setContent(null);
    setContentError("");
    setSuccessfulRun(false);
    setSourceOpened(false);
    if (!unit) return;
    void loadTypeScriptUnitContent(unit)
      .then((value) => {
        if (mounted) setContent(value);
      })
      .catch((error) => {
        if (mounted)
          setContentError(
            error instanceof Error
              ? error.message
              : "The authored exercise could not be loaded.",
          );
      });
    return () => {
      mounted = false;
    };
  }, [unit]);

  if (progress.isLoading || learning.isLoading) {
    return (
      <AppShell>
        <div className="grid min-h-[70vh] place-items-center">
          <LoaderCircle className="animate-spin text-[#3178C6]" />
        </div>
      </AppShell>
    );
  }

  if (!unit || learning.activePath !== "typescript") {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-5 py-20 text-center">
          <h1 className="text-2xl font-black">TypeScript course not active</h1>
          <p className="mt-3 text-sm text-slate-500">
            Select TypeScript from Explore courses before opening this unit.
          </p>
          <Link
            to="/learn"
            className="mt-6 inline-flex rounded-xl bg-[#3178C6] px-5 py-3 text-sm font-bold text-white"
          >
            Explore courses
          </Link>
        </div>
      </AppShell>
    );
  }

  const status = typeScriptUnitStatus(unit, progress);
  const next = nextTypeScriptUnit(unit);

  if (status === "locked") {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-5 py-20 text-center">
          <Lock className="mx-auto text-slate-400" size={38} />
          <h1 className="mt-5 text-2xl font-black">This unit is still locked</h1>
          <p className="mt-3 text-sm text-slate-500">
            Complete the current TypeScript unit first. Course order is enforced
            by the server.
          </p>
          <Link
            to="/curriculum"
            className="mt-6 inline-flex rounded-xl bg-[#3178C6] px-5 py-3 text-sm font-bold text-white"
          >
            Return to curriculum
          </Link>
        </div>
      </AppShell>
    );
  }

  const complete = async () => {
    if (completing) return;
    setCompleting(true);
    setCompletionError("");
    try {
      await api(`/api/courses/typescript/units/${unit.slug}/complete`, {
        method: "POST",
      });
      window.dispatchEvent(new Event("gauntlex-progress"));
      if (next) navigate(typeScriptTaskHref(next));
      else navigate("/progress");
    } catch (error) {
      setCompletionError(
        error instanceof Error ? error.message : "Could not complete this unit.",
      );
    } finally {
      setCompleting(false);
    }
  };

  const ready =
    status === "completed" || (unit.external ? sourceOpened : successfulRun);

  return (
    <AppShell>
      <main className="mx-auto max-w-[1380px] px-4 py-6 sm:px-7 sm:py-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/curriculum"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft size={14} /> TypeScript curriculum
          </Link>
          <span className="text-[11px] font-bold text-slate-400">
            Unit {unit.order} of {progress.total || 427}
          </span>
        </div>

        {contentError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            {contentError}
          </div>
        ) : !content ? (
          <div className="grid min-h-[40vh] place-items-center">
            <LoaderCircle className="animate-spin text-[#3178C6]" />
          </div>
        ) : (
          <div className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-6">
              <TypeScriptTaskBrief
                unit={unit}
                instructions={content.instructions}
                sourceUrl={content.sourceUrl}
              />
              <TypeScriptCodeWorkspace
                unitSlug={unit.slug}
                starterCode={content.starterCode}
                onSuccessfulRun={() => setSuccessfulRun(true)}
              />
            </div>

            <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
              {unit.external && (
                <section className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
                  <p className="text-xs font-black text-amber-950">
                    Exercise hosted by its author
                  </p>
                  <p className="mt-2 text-xs leading-5 text-amber-800">
                    This unit is link-only because its source is not redistributed.
                    Read the pinned upstream exercise, then use the workspace here.
                  </p>
                  <a
                    href={content.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setSourceOpened(true)}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-950 px-4 py-2.5 text-xs font-bold text-white"
                  >
                    Open authored exercise <ExternalLink size={13} />
                  </a>
                </section>
              )}

              <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-black text-slate-900">
                  {status === "completed" ? "Unit completed" : "Finish this unit"}
                </p>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {status === "completed"
                    ? "Your progress is saved. Continue whenever you are ready."
                    : unit.external
                      ? "Open the authored exercise before continuing."
                      : "Run your solution successfully from the terminal before continuing."}
                </p>
                {completionError && (
                  <p className="mt-3 text-xs text-red-600">{completionError}</p>
                )}
                <button
                  type="button"
                  onClick={() => void complete()}
                  disabled={!ready || completing}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#3178C6] px-4 py-3 text-xs font-black text-white disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  {completing ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : status === "completed" ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <ArrowRight size={14} />
                  )}
                  {status === "completed" ? "Continue" : "Complete and continue"}
                </button>
              </section>
            </aside>
          </div>
        )}
      </main>
    </AppShell>
  );
}

export type { TypeScriptUnit };
