"use client";

import { createContext, useContext } from "react";
import type { AdminRole } from "@/lib/types";

export interface AdminCtx {
  role: AdminRole;
  signOut: () => Promise<void>;
}

export const AdminContext = createContext<AdminCtx | null>(null);

export function useAdmin(): AdminCtx {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminShell");
  return ctx;
}
