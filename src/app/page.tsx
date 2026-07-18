/*
 * This page composes the learning dashboard and establishes app-level context providers.
 * Called by: Next.js route for '/'.
 * Calls: src/components/QueryProvider.tsx and src/components/Dashboard.tsx.
 * Junior pitfall: fetching data in server component while also using client cache without a strategy.
 */

import { Dashboard } from "@/components/Dashboard";
import { QueryProvider } from "@/components/QueryProvider";

export default function HomePage() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <header className="mb-8 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-500 p-8 text-white">
        <p className="text-xs uppercase tracking-[0.2em] text-brand-100">Enterprise Platform</p>
        <h1 className="mt-2 text-3xl font-bold">People + Operations Command Center</h1>
        <p className="mt-2 max-w-2xl text-sm text-brand-50">
          Learning-first implementation of employee records, approvals, workflow operations, reporting, and audit boundaries.
        </p>
      </header>

      <QueryProvider>
        <Dashboard />
      </QueryProvider>
    </main>
  );
}

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

