/*
 * This layout defines global shell and styling inclusion for the Next.js app.
 * Called by: Next.js App Router runtime.
 * Calls: src/app/globals.css.
 * Junior pitfall: mixing business logic into layout components.
 */

import type { Metadata } from "next";
import { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "People + Ops Platform",
  description: "Workday-like enterprise platform for learning backend product engineering",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

