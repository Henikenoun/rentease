"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiRequest } from "@/lib/api-client";
import type { User } from "@/types/domain";

interface LoginCredentials {
  organizationSlug: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  status: "idle" | "loading" | "authenticated";
  login: (credentials: LoginCredentials) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function unwrapUser(response: User | { user: User }): User {
  return "user" in response ? response.user : response;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthContextValue["status"]>("idle");
  const refreshPromiseRef = useRef<Promise<User | null> | null>(null);

  const login = useCallback(async (credentials: LoginCredentials) => {
    setStatus("loading");
    try {
      const response = await apiRequest<User | { user: User }>("/auth/login", {
        method: "POST",
        body: credentials,
      });
      const authenticatedUser = unwrapUser(response);
      setUser(authenticatedUser);
      setStatus("authenticated");
      return authenticatedUser;
    } catch (error) {
      setStatus("idle");
      throw error;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest<void>("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setStatus("idle");
    }
  }, []);

  const refresh = useCallback(async () => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const request = (async (): Promise<User | null> => {
      setStatus("loading");
      try {
        const response = await apiRequest<User | { user: User }>("/auth/me");
        const authenticatedUser = unwrapUser(response);
        setUser(authenticatedUser);
        setStatus("authenticated");
        return authenticatedUser;
      } catch {
        setUser(null);
        setStatus("idle");
        return null;
      }
    })();

    refreshPromiseRef.current = request;
    void request.finally(() => {
      if (refreshPromiseRef.current === request) {
        refreshPromiseRef.current = null;
      }
    });
    return request;
  }, []);

  const value = useMemo(
    () => ({ user, status, login, logout, refresh }),
    [login, logout, refresh, status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth doit être utilisé dans AuthProvider.");
  }
  return context;
}
