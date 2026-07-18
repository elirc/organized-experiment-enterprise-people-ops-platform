/*
 * This file provides small JSON response helpers for API routes.
 * Called by: src/lib/api/withApiHandler.ts and route files.
 * Calls: N/A.
 * Junior pitfall: returning different response shapes for errors and making clients branch inconsistently.
 */

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: string;
    message: string;
  };
}

export const jsonSuccess = <T>(data: T, status = 200): Response =>
  Response.json({ ok: true, data } satisfies ApiSuccess<T>, { status });

export const jsonError = (code: string, message: string, status: number): Response =>
  Response.json(
    {
      ok: false,
      error: { code, message },
    } satisfies ApiFailure,
    { status },
  );

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

