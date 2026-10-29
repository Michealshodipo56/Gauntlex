import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useUser } from "./auth";
import { useApi } from "./useApi";
import { readSignupDraft, type SignupDraft } from "./learningPaths";
import {
  loadLearningSelection,
  saveLearningSelection,
} from "./learningPathsApi";

export interface LearningState {
  activePath: string;
  enrolledPaths: string[];
}
interface LearningContextValue extends LearningState {
  isLoading: boolean;
  error: string;
  refresh: () => void;
  selectPath: (path: string, profile?: SignupDraft | null) => Promise<void>;
}
const Context = createContext<LearningContextValue | null>(null);
const empty = (): LearningState => ({ activePath: "", enrolledPaths: [] });

export function LearningPathsProvider({ children }: { children: ReactNode }) {
  const api = useApi();
  const { user, isLoaded } = useUser();
  const userId = user?.id || null;
  const email = user?.primaryEmailAddress.emailAddress;
  const [state, setState] = useState<LearningState>(empty);
  const [owner, setOwner] = useState<string | null>(null);
  const [isLoading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    setOwner(userId);
    setState(empty());
    setError("");
    setLoading(!isLoaded || Boolean(userId));
    if (isLoaded && userId)
      void loadLearningSelection(api, Boolean(readSignupDraft(email)))
        .then((value) => {
          if (active) {
            setState(value);
            setLoading(false);
          }
        })
        .catch((reason) => {
          if (active) {
            setError(
              reason instanceof Error
                ? reason.message
                : "Could not load learning paths.",
            );
            setLoading(false);
          }
        });
    return () => {
      active = false;
    };
  }, [api, userId, email, isLoaded, revision]);
  const selectPath = async (path: string, profile?: SignupDraft | null) => {
    const value = await saveLearningSelection(api, path, profile);
    setState(value);
    window.dispatchEvent(
      new CustomEvent("gauntlex-course-changed", { detail: { path } }),
    );
  };
  return (
    <Context.Provider
      value={{
        ...(owner === userId ? state : empty()),
        isLoading: isLoading || owner !== userId,
        error,
        refresh,
        selectPath,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function useLearningPaths() {
  const context = useContext(Context);
  if (!context) throw new Error("LearningPathsProvider is required.");
  return context;
}
