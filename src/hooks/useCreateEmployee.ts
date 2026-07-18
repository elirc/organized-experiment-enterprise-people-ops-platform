/*
 * This hook performs employee creation through REST mutation.
 * Called by: src/components/Dashboard.tsx.
 * Calls: /api/employees and React Query cache invalidation.
 * Junior pitfall: creating records without invalidating dependent query caches.
 */

"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { demoHeaders } from "@/lib/http/clientHeaders";

interface CreateEmployeeInput {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  workEmail: string;
  jobTitle: string;
  orgUnitId: string;
  managerId?: string;
  hiredAt: string;
}

export const useCreateEmployee = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateEmployeeInput) => {
      const response = await fetch("/api/employees", {
        method: "POST",
        headers: {
          ...demoHeaders,
          "content-type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error("Failed to create employee");
      }

      return response.json();
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
    },
  });
};

// SENIOR NOTE: Mutation retry strategy should avoid duplicate employee creation without idempotency keys.
