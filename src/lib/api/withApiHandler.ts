/*
 * This file composes auth, permission checks, and Zod validation into one API boundary utility.
 * Called by: every route under src/app/api/**/route.ts.
 * Calls: src/lib/auth/session.ts, src/lib/auth/permissions.ts, src/lib/http/http.ts.
 * Junior pitfall: validating after side effects instead of enforcing input shape before service calls.
 */

import { ZodTypeAny } from "zod";

import { Permission, assertPermission } from "@/lib/auth/permissions";
import { resolveSessionFromRequest } from "@/lib/auth/session";
import { isAppError } from "@/lib/errors/appError";
import { jsonError, jsonSuccess } from "@/lib/http/http";
import { Session } from "@/types/domain";

interface HandlerArgs<TBody, TParams> {
  session: Session;
  body: TBody;
  params: TParams;
  request: Request;
}

interface RouteConfig<TBody, TResult, TParams = Record<string, string>> {
  permission: Permission;
  schema?: ZodTypeAny;
  handler: (args: HandlerArgs<TBody, TParams>) => Promise<TResult>;
}

export const withApiHandler = <TBody, TResult, TParams = Record<string, string>>(
  config: RouteConfig<TBody, TResult, TParams>,
) => {
  return async (request: Request, routeContext?: { params?: TParams }): Promise<Response> => {
    try {
      const session = await resolveSessionFromRequest(request);
      assertPermission(session, config.permission);

      let body = {} as TBody;

      if (config.schema) {
        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return jsonError("VALIDATION_ERROR", "Request body must be valid JSON", 400);
        }
        const parsed = config.schema.safeParse(raw);

        if (!parsed.success) {
          const firstIssue = parsed.error.issues[0]?.message ?? "Invalid payload";
          return jsonError("VALIDATION_ERROR", firstIssue, 400);
        }

        body = parsed.data as TBody;
      }

      const result = await config.handler({
        session,
        body,
        params: (routeContext?.params ?? ({} as TParams)) as TParams,
        request,
      });

      return jsonSuccess(result);
    } catch (error) {
      if (isAppError(error)) {
        return jsonError(error.code, error.message, error.status);
      }

      return jsonError("INTERNAL_ERROR", "Unexpected server error", 500);
    }
  };
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

