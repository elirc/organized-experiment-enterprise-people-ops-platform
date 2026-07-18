"use client";

/*
 * This file initializes React Query for client-side data fetching and cache control.
 * Called by: src/app/page.tsx.
 * Calls: @tanstack/react-query.
 * Junior pitfall: recreating QueryClient on each render and losing cache stability.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactNode, useState } from "react";

export const QueryProvider = ({ children }: { children: ReactNode }) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
          },
        },
      }),
  );

  // SENIOR NOTE: Query client should be singleton per browser tab, not per component tree render.
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};
