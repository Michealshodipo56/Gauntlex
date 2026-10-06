import { useAuth } from "./auth";
import { useCallback, useEffect, useRef } from "react";
import { apiFetch } from "./api";

/** Returns a fetch function pre-wired with the current Neon Auth JWT. */
export function useApi() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);

  useEffect(() => {
    getTokenRef.current = getToken;
  }, [getToken]);

  return useCallback(
    async <T,>(path: string, init?: RequestInit) => {
      const token = await getTokenRef.current();
      return apiFetch<T>(path, token, init);
    },
    [],
  );
}
