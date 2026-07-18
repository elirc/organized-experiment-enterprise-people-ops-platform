/*
 * This hook fetches tasks for the signed-in demo user.
 * Called by: src/components/Dashboard.tsx.
 * Calls: src/lib/http/clientHeaders.ts and React Query.
 * Junior pitfall: not centralizing task query key usage and causing inconsistent cache invalidation.
 */

"use client";

import { useQuery } from "@tanstack/react-query";

import { demoHeaders } from "@/lib/http/clientHeaders";

interface TaskView {
  id: string;
  title: string;
  status: string;
  dueDate?: string;
}

export const useTasks = () =>
  useQuery({
    queryKey: ["tasks"],
    queryFn: async (): Promise<TaskView[]> => {
      const response = await fetch("/api/tasks", { headers: demoHeaders });
      const data = (await response.json()) as { ok: boolean; data: TaskView[] };
      return data.data;
    },
  });

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

