/*
 * This file provides deterministic ID generation for mock-mode persistence.
 * Called by: repository create methods.
 * Calls: crypto.randomUUID (built-in runtime API).
 * Junior pitfall: using timestamps as IDs and causing collisions under concurrency.
 */

export const newId = (prefix: string): string => `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

