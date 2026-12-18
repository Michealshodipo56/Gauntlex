import { useEffect, useState } from "react";
import { checkSignupUsername, normalizeUsername, usernamePattern } from "./signupUsername";

type State = "idle" | "checking" | "available" | "taken" | "unavailable" | "error";

export function useSignupUsername(input: string, enabled: boolean): State {
  const username = normalizeUsername(input);
  const valid = enabled && usernamePattern.test(username);
  const [result, setResult] = useState<{ username: string; state: State } | null>(null);
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void checkSignupUsername(username, controller.signal).then(
        state => { if (!controller.signal.aborted) setResult({ username, state }); },
        () => { if (!controller.signal.aborted) setResult({ username, state: "error" }); },
      );
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [username, valid]);
  return valid ? result?.username === username ? result.state : "checking" : "idle";
}
