import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { toast } from 'svelte-sonner';
import { attendanceService, departmentService, employeeService, leaveService, payrollService } from '#lib/services/index.ts';
import type { Department, ID } from '#lib/types/index.ts';
import { queryKeys } from './keys';

/** Every HR list (tables use resource keys) and HR lookup, refreshed after any HR change. */
const HR_RESOURCES = ['employees', 'departments', 'attendance', 'leave', 'payroll', 'salary-history'];

export function createHrMutation<TVars, TData>(
	mutationFn: (vars: TVars) => Promise<TData>,
	opts: { success?: string | ((data: TData) => string); onDone?: (data: TData) => void } = {}
) {
	const client = useQueryClient();
	return createMutation(() => ({
		mutationFn,
		onSuccess: (data: TData) => {
			client.invalidateQueries({ queryKey: queryKeys.hr.all });
			for (const name of HR_RESOURCES) client.invalidateQueries({ queryKey: queryKeys.resource.all(name) });
			const message = typeof opts.success === 'function' ? opts.success(data) : opts.success;
			if (message) toast.success(message);
			opts.onDone?.(data);
		},
		onError: (e: Error) => toast.error(e.message || 'Something went wrong')
	}));
}

export const createEmployeeOptionsQuery = (company: () => string, enabled: () => boolean = () => true) =>
	createQuery(() => ({
		queryKey: queryKeys.hr.employeeOptions(company()),
		queryFn: ({ signal }: { signal: AbortSignal }) => employeeService.options(signal),
		enabled: !!company() && enabled(),
		staleTime: 30_000
	}));

export const createLeaveTypesQuery = (company: () => string) =>
	createQuery(() => ({
		queryKey: queryKeys.hr.leaveTypes(company()),
		queryFn: ({ signal }: { signal: AbortSignal }) => leaveService.types(signal),
		enabled: !!company(),
		staleTime: 60_000
	}));

export const createLeaveBalanceQuery = (employee: () => ID, year: () => number) =>
	createQuery(() => ({
		queryKey: queryKeys.hr.leaveBalance(employee(), year()),
		queryFn: ({ signal }: { signal: AbortSignal }) => leaveService.balance(employee(), year(), signal),
		enabled: !!employee()
	}));

export const createAttendanceSheetQuery = (day: () => string, enabled: () => boolean) =>
	createQuery(() => ({
		queryKey: queryKeys.hr.attendanceSheet(day()),
		queryFn: ({ signal }: { signal: AbortSignal }) => attendanceService.sheet(day(), signal),
		enabled: !!day() && enabled()
	}));

export const createPayrollSummaryQuery = (month: () => string) =>
	createQuery(() => ({
		queryKey: queryKeys.hr.payrollSummary(month()),
		queryFn: ({ signal }: { signal: AbortSignal }) => payrollService.summary(month(), signal),
		enabled: !!month()
	}));

/** The company's departments (up to 100) for dropdowns. */
export const createDepartmentOptionsQuery = (company: () => string) =>
	createQuery(() => ({
		queryKey: ['hr', 'department-options', company()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => departmentService.list({ pageSize: 100 }, signal),
		enabled: !!company(),
		staleTime: 30_000,
		select: (page: { items: Department[] }) => page.items
	}));

/** Refresh every HR list and lookup, e.g. after the generic "Add …" drawer created a record. */
export function useHrRefresh() {
	const client = useQueryClient();
	return () => {
		client.invalidateQueries({ queryKey: queryKeys.hr.all });
		for (const name of HR_RESOURCES) client.invalidateQueries({ queryKey: queryKeys.resource.all(name) });
	};
}
