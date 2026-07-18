/*
 * This hook fetches headcount reporting data.
 * Called by: src/components/Dashboard.tsx.
 * Calls: src/lib/http/clientHeaders.ts and React Query.
 * Junior pitfall: putting report aggregation in UI instead of server-side reporting service.
 */

"use client";

import { useQuery } from "@tanstack/react-query";

import { demoHeaders } from "@/lib/http/clientHeaders";

interface HeadcountRow {
  orgUnitId: string;
  orgUnitName: string;
  headcount: number;
}

export const useHeadcountReport = () =>
  useQuery({
    queryKey: ["report", "headcount"],
    queryFn: async (): Promise<HeadcountRow[]> => {
      const response = await fetch("/api/reports/headcount", { headers: demoHeaders });
      const data = (await response.json()) as { ok: boolean; data: HeadcountRow[] };
      return data.data;
    },
  });

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

