/*
 * This file defines consistent API error types and mapping to HTTP status codes.
 * Called by: src/lib/api/withApiHandler.ts and service layers.
 * Calls: N/A.
 * Junior pitfall: throwing raw Error everywhere and losing actionable status metadata.
 */

export class AppError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export const badRequest = (message: string): AppError =>
  new AppError("BAD_REQUEST", message, 400);

export const unauthorized = (message = "Authentication required"): AppError =>
  new AppError("UNAUTHORIZED", message, 401);

export const forbidden = (message = "Forbidden"): AppError =>
  new AppError("FORBIDDEN", message, 403);

export const notFound = (message = "Not found"): AppError =>
  new AppError("NOT_FOUND", message, 404);

export const conflict = (message: string): AppError =>
  new AppError("CONFLICT", message, 409);

export const isAppError = (value: unknown): value is AppError =>
  value instanceof AppError;

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

