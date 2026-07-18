/*
 * This hook fetches employees through the REST API boundary.
 * Called by: src/components/Dashboard.tsx.
 * Calls: src/lib/http/clientHeaders.ts and React Query.
 * Junior pitfall: calling fetch directly in components and duplicating loading/error state logic.
 */

"use client";

import { useQuery } from "@tanstack/react-query";

import { demoHeaders } from "@/lib/http/clientHeaders";

interface EmployeeView {
  id: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
  status: string;
}

export const useEmployees = () =>
  useQuery({
    queryKey: ["employees"],
    queryFn: async (): Promise<EmployeeView[]> => {
      const response = await fetch("/api/employees", { headers: demoHeaders });
      const data = (await response.json()) as { ok: boolean; data: EmployeeView[] };
      return data.data;
    },
  });

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

