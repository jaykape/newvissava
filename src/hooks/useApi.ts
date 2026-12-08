import { useEffect, useState } from "react";
import { api } from "../api";

export type ApiState<T> = {
  data: T | null;
  error: string | null;
  reload: () => void;
};

// Loads `path` when the tab is active, again each time the tab reopens,
// and again when the path changes. Pass null to load nothing yet.
export function useApi<T>(path: string | null, isActive: boolean): ApiState<T> {
  const [result, setResult] = useState<{ path: string; data: T } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0); // bump to load again

  useEffect(() => {
    if (!path || !isActive) return;
    let cancelled = false; // a newer request started, so ignore this one's answer
    api<T>(path)
      .then((data) => {
        if (!cancelled) {
          setResult({ path, data });
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [path, isActive, version]);

  // Only return data that belongs to the current path.
  const data = result && result.path === path ? result.data : null;
  return { data, error, reload: () => setVersion((v) => v + 1) };
}
