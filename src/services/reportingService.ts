/*
 * This file implements report-style aggregations for operational dashboards.
 * Called by: src/app/api/reports/headcount/route.ts.
 * Calls: employee and org unit repositories.
 * Junior pitfall: counting all statuses as active and inflating headcount metrics.
 */

import { employeeRepository } from "@/repositories/employeeRepository";
import { orgUnitRepository } from "@/repositories/orgUnitRepository";
import { Session } from "@/types/domain";

export const reportingService = {
  async headcountByOrgUnit(session: Session) {
    const scope = { tenantId: session.tenantId };
    const [orgUnits, employees] = await Promise.all([
      orgUnitRepository.list(scope),
      employeeRepository.list(scope),
    ]);

    return orgUnits.map((org) => ({
      orgUnitId: org.id,
      orgUnitName: org.name,
      headcount: employees.filter((employee) => employee.orgUnitId === org.id && employee.status === "ACTIVE")
        .length,
    }));
  },
};

// SENIOR NOTE: Review this boundary carefully; incorrect changes here can cause security, data integrity, or maintainability regressions.

