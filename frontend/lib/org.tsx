"use client";

import { createContext, useContext } from "react";
import type { OrgSummary, Role } from "@/lib/types";

interface OrgContextValue {
  org: OrgSummary;
  role: Role;
  can: (roles: readonly string[]) => boolean;
}

const OrgContext = createContext<OrgContextValue | null>(null);

export function OrgContextProvider({
  org,
  children,
}: {
  org: OrgSummary;
  children: React.ReactNode;
}) {
  const value: OrgContextValue = {
    org,
    role: org.role,
    can: (roles) => roles.includes(org.role),
  };
  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}

export function useOrg() {
  const context = useContext(OrgContext);
  if (!context) throw new Error("useOrg must be used inside OrgContextProvider");
  return context;
}
