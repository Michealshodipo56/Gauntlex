import { useEffect, useState } from "react";
import { readProgress, writeProgress, type SavedProgress } from "./curriculum";
import { useApi } from "./useApi";

export function useCurriculumProgress() {
  const api = useApi();
  const [progress, setProgress] = useState(readProgress);
  useEffect(() => {
    let hydrated = false;
    api<{state?: Partial<SavedProgress>}>("/api/me/platform-state").then(({state}) => {
      if (state?.updatedAt) {
        const local = readProgress();
        if (new Date(state.updatedAt).getTime() > new Date(local.updatedAt).getTime()) {
          writeProgress({ ...local, ...state } as SavedProgress);
        }
      }
    }).catch(() => undefined).finally(() => { hydrated = true; });
    const refresh = () => {
      const next = readProgress();
      setProgress(next);
      if (hydrated) void api("/api/me/platform-state", { method: "PUT", body: JSON.stringify({state: next}) }).catch(() => undefined);
    };
    window.addEventListener("gauntlex-progress", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("gauntlex-progress", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [api]);
  return progress;
}
