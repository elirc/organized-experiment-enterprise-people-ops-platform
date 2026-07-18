"use client";

/*
 * This component renders a compact operational dashboard backed by backend APIs.
 * Called by: src/app/page.tsx.
 * Calls: useEmployees, useTasks, useHeadcountReport hooks.
 * Junior pitfall: triggering side effects during render instead of using query hooks and declarative state.
 */

import { useEmployees } from "@/hooks/useEmployees";
import { useCreateEmployee } from "@/hooks/useCreateEmployee";
import { useHeadcountReport } from "@/hooks/useHeadcountReport";
import { useTasks } from "@/hooks/useTasks";
import { ReactNode } from "react";

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="rounded-2xl border border-brand-100 bg-white p-6 shadow-sm">
    <h2 className="text-lg font-semibold text-brand-900">{title}</h2>
    <div className="mt-4 text-sm text-slate-700">{children}</div>
  </section>
);

export const Dashboard = () => {
  const employeesQuery = useEmployees();
  const tasksQuery = useTasks();
  const reportQuery = useHeadcountReport();
  const createEmployee = useCreateEmployee();

  // SENIOR NOTE: keep loading and failure states explicit for operational UIs.
  if (employeesQuery.isLoading || tasksQuery.isLoading || reportQuery.isLoading) {
    return <p className="text-sm text-slate-600">Loading people + ops data...</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card title="Employees">
        <button
          type="button"
          className="mb-3 rounded bg-brand-700 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-900"
          onClick={() =>
            createEmployee.mutate({
              employeeNumber: `A-${Math.floor(Math.random() * 900 + 100)}`,
              firstName: "New",
              lastName: "Hire",
              workEmail: `new.hire.${Date.now()}@acme.com`,
              jobTitle: "Operations Analyst",
              orgUnitId: "ou_acme_eng",
              managerId: "emp_acme_1",
              hiredAt: new Date().toISOString(),
            })
          }
        >
          Add Mock Employee
        </button>
        <ul className="space-y-2">
          {employeesQuery.data?.map((employee) => (
            <li key={employee.id}>
              <span className="font-medium">{employee.firstName} {employee.lastName}</span>
              <span className="ml-2 text-slate-500">{employee.jobTitle}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Open Tasks">
        <ul className="space-y-2">
          {tasksQuery.data?.map((task) => (
            <li key={task.id}>
              <span className="font-medium">{task.title}</span>
              <span className="ml-2 rounded bg-brand-50 px-2 py-0.5 text-xs text-brand-900">
                {task.status}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Headcount by Org Unit">
        <ul className="space-y-2">
          {reportQuery.data?.map((row) => (
            <li key={row.orgUnitId} className="flex items-center justify-between">
              <span>{row.orgUnitName}</span>
              <span className="font-semibold">{row.headcount}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};

