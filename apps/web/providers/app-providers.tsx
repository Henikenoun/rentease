"use client";

import type { ReactNode } from "react";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { AuthProvider } from "@/providers/auth-provider";
import { PreferencesProvider } from "@/providers/preferences-provider";

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <PreferencesProvider>
      <AuthProvider>
        {children}
        <PwaRegister />
      </AuthProvider>
    </PreferencesProvider>
  );
}
