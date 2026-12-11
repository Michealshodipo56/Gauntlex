import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./auth";
import { type SavedProgress } from "./curriculum";
import { useApi } from "./useApi";
import { useLearningPaths } from "./useLearningPaths";

export type CurriculumProgressState = SavedProgress & {
  isLoading: boolean;
  error: string;
  acceptVerifiedProgress: (state: Partial<SavedProgress>) => void;
};

const emptyProgress = (): SavedProgress => ({
  completed: [],
  submitted: [],
  attempts: {},
  auditPassed: [],
  completedAt: {},
  codingSeconds: 0,
  unlocked: [],
  locked: [],
  current: "",
  xp: 0,
  streak: 0,
  total: 0,
  recentActivity: [],
  submissions: {},
  achievements: [],
  updatedAt: new Date(0).toISOString(),
});

function normalizeProgress(state: Partial<SavedProgress>): SavedProgress {
  return {
    ...emptyProgress(),
    ...state,
    completed: state.completed || [],
    submitted: state.submitted || [],
    attempts: state.attempts || {},
    auditPassed: state.auditPassed || [],
    completedAt: state.completedAt || {},
    unlocked: state.unlocked || [],
    locked: state.locked || [],
    gated: state.gated || {},
    recentActivity: state.recentActivity || [],
    submissions: state.submissions || {},
    achievements: state.achievements || [],
  };
}

const ProgressContext = createContext<CurriculumProgressState | null>(null);

// A single server snapshot for the shell, dashboard and learning map. This is
// an in-memory presentation cache, never an authorization or completion gate.
export function CurriculumProgressProvider({
  children,
}: {
  children: ReactNode;
}) {
  const api = useApi();
  const learning = useLearningPaths();
  const { userId, isLoaded } = useAuth();
  const [owner, setOwner] = useState<string | null>(null);
  const [progress, setProgress] = useState<Omit<CurriculumProgressState, "acceptVerifiedProgress">>(() => ({
    ...emptyProgress(),
    isLoading: true,
    error: "",
  }));

  // Completion returns the server's new snapshot. Publish it before changing
  // routes so the newly unlocked unit never renders against the old cache.
  const acceptVerifiedProgress = useCallback((state: Partial<SavedProgress>) => {
    setProgress({
      ...normalizeProgress(state),
      isLoading: false,
      error: "",
    });
  }, []);

  useEffect(() => {
    setOwner(userId);
    setProgress({
      ...emptyProgress(),
      isLoading: !isLoaded || Boolean(userId),
      error: "",
    });
    if (!isLoaded || !userId) return;
    let mounted = true;
    let request = 0;
    let pending = false;
    const refresh = () => {
      const currentRequest = ++request;
      void api<Partial<SavedProgress>>("/api/me/progress")
        .then((state) => {
          pending = Object.values(state.submissions || {}).some(item =>
            ["submitted", "testing"].includes(item.status) ||
            (item.status === "awaiting_audit" && !item.auditId));
          if (mounted && currentRequest === request)
            setProgress({
              ...normalizeProgress(state),
              isLoading: false,
              error: "",
            });
        })
        .catch((error) => {
          if (!mounted || currentRequest !== request) return;
          setProgress((previous) => ({
            ...previous,
            isLoading: false,
            error:
              error instanceof Error
                ? error.message
                : "Progress is temporarily unavailable.",
          }));
        });
    };
    refresh();
    // Formal checks continue after a learner leaves the task. Reconcile the
    // server state on return, including audit-session creation.
    const poll = window.setInterval(() => {
      if (pending && document.visibilityState === "visible") refresh();
    }, 3000);
    window.addEventListener("gauntlex-progress", refresh);
    window.addEventListener("gauntlex-course-changed", refresh);
    return () => {
      mounted = false;
      window.clearInterval(poll);
      window.removeEventListener("gauntlex-progress", refresh);
      window.removeEventListener("gauntlex-course-changed", refresh);
    };
  }, [api, userId, isLoaded, learning.activePath]);

  const value: CurriculumProgressState =
    owner === userId
      ? { ...progress, acceptVerifiedProgress }
      : { ...emptyProgress(), isLoading: true, error: "", acceptVerifiedProgress };
  return createElement(ProgressContext.Provider, { value }, children);
}

export function useCurriculumProgress() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error("CurriculumProgressProvider is required.");
  return progress;
}
