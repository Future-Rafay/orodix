"use client";

import { createContext, useContext } from "react";

import type { CurrentTenantContextValue } from "@/features/tenant/types";

const CurrentTenantContext = createContext<CurrentTenantContextValue | null>(null);

type CurrentTenantProviderProps = {
  value: CurrentTenantContextValue;
  children: React.ReactNode;
};

export function CurrentTenantProvider({
  value,
  children,
}: CurrentTenantProviderProps) {
  return (
    <CurrentTenantContext.Provider value={value}>{children}</CurrentTenantContext.Provider>
  );
}

export function useCurrentTenant() {
  const context = useContext(CurrentTenantContext);

  if (!context) {
    throw new Error("useCurrentTenant must be used within CurrentTenantProvider.");
  }

  return context;
}
