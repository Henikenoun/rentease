"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";

interface ApiResource<T> {
  data: T | null;
  status: "idle" | "loading" | "success" | "error";
  error: string | null;
  reload: () => void;
}

export function useApiResource<T>(path: string, enabled = true): ApiResource<T> {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<ApiResource<T>["status"]>(
    enabled ? "loading" : "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      if (!enabled) {
        setStatus("idle");
        return;
      }

      setStatus("loading");
      setError(null);
      try {
        const payload = await apiRequest<T>(path);
        if (!active) return;
        setData(payload);
        setStatus("success");
      } catch (caught) {
        if (!active) return;
        setError(
          caught instanceof Error ? caught.message : "Impossible de charger ces données.",
        );
        setStatus("error");
      }
    });

    return () => {
      active = false;
    };
  }, [attempt, enabled, path]);

  return { data, status, error, reload };
}
