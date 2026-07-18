/*
 * This file centralizes database client initialization for production mode.
 * Called by: future Prisma-based repositories when DATA_MODE="prisma".
 * Calls: @prisma/client.
 * Junior pitfall: instantiating PrismaClient per request and exhausting DB connections.
 */

import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var __prisma__: PrismaClient | undefined;
}

export const prisma = global.__prisma__ ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.__prisma__ = prisma;
}

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

