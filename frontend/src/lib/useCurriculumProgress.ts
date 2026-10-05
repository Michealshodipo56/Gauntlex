import { useEffect, useState } from "react";
import { type SavedProgress } from "./curriculum";
import { useApi } from "./useApi";

export type CurriculumProgressState = SavedProgress & {
  isLoading: boolean;
  error: string;
};

const emptyProgress = (): SavedProgress => ({
  completed: [], submitted: [], attempts: {}, auditPassed: [], completedAt: {},
  codingSeconds: 0, unlocked: [], locked: [], current: "", xp: 0, streak: 0,
  total: 0, recentActivity: [], submissions: {}, achievements: [],
  updatedAt: new Date(0).toISOString(),
});

function normalizeProgress(state: Partial<SavedProgress>): SavedProgress {
  return {
    ...emptyProgress(), ...state,
    completed: state.completed || [], submitted: state.submitted || [],
    attempts: state.attempts || {}, auditPassed: state.auditPassed || [],
    completedAt: state.completedAt || {}, unlocked: state.unlocked || [],
    locked: state.locked || [], recentActivity: state.recentActivity || [],
    submissions: state.submissions || {}, achievements: state.achievements || [],
  };
}

export function useCurriculumProgress() {
  const api = useApi();
  const [progress, setProgress] = useState<CurriculumProgressState>(() => ({
    ...emptyProgress(), isLoading: true, error: "",
  }));

  useEffect(() => {
    let mounted = true;
    const refresh = () => {
      void api<Partial<SavedProgress>>("/api/me/progress")
        .then(state => {
          if (mounted) setProgress({ ...normalizeProgress(state), isLoading: false, error: "" });
        })
        .catch(error => {
          if (!mounted) return;
          setProgress({
            ...emptyProgress(), isLoading: false,
            error: error instanceof Error ? error.message : "Progress is temporarily unavailable.",
          });
        });
    };
    refresh();
    window.addEventListener("gauntlex-progress", refresh);
    return () => {
      mounted = false;
      window.removeEventListener("gauntlex-progress", refresh);
    };
  }, [api]);

  return progress;
}
