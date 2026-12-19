import { createMutation, createQuery, keepPreviousData, useQueryClient } from '@tanstack/svelte-query';
import { toast } from 'svelte-sonner';
import { attendanceService, employeeService, leaveService, payrollService, performanceService } from '#lib/services/index.ts';
import type { ID } from '#lib/types/index.ts';
import { queryKeys } from './keys';

/** Every HR list (tables use resource keys) and HR lookup, refreshed after any HR change. */
const HR_RESOURCES = ['employees', 'attendance', 'leave', 'payroll', 'salary-history'];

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

export const createAttendanceRegisterQuery = (month: () => string) =>
	createQuery(() => ({
		queryKey: queryKeys.hr.attendanceRegister(month()),
		queryFn: ({ signal }: { signal: AbortSignal }) => attendanceService.register(month(), signal),
		enabled: !!month(),
		placeholderData: keepPreviousData
	}));

export const createPayrollSummaryQuery = (month: () => string) =>
	createQuery(() => ({
		queryKey: queryKeys.hr.payrollSummary(month()),
		queryFn: ({ signal }: { signal: AbortSignal }) => payrollService.summary(month(), signal),
		enabled: !!month()
	}));

/** Whether the signed-in user sees every employee (HR) or only their own records. */
export const createHrViewerQuery = (company: () => string) =>
	createQuery(() => ({
		queryKey: ['hr', 'viewer', company()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => employeeService.viewer(signal),
		enabled: !!company(),
		staleTime: 60_000
	}));

/** Company members for an employee's "Login Account". */
export const createEmployeeAccountsQuery = (company: () => string, enabled: () => boolean) =>
	createQuery(() => ({
		queryKey: ['hr', 'accounts', company()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => employeeService.accounts(signal),
		enabled: !!company() && enabled()
	}));

/** Refresh every HR list and lookup, e.g. after the generic "Add …" drawer created a record. */
export function useHrRefresh() {
	const client = useQueryClient();
	return () => {
		client.invalidateQueries({ queryKey: queryKeys.hr.all });
		for (const name of HR_RESOURCES) client.invalidateQueries({ queryKey: queryKeys.resource.all(name) });
	};
}

/** KPI metrics the system counts (fixed list). */
export const createKpiMetricsQuery = () =>
	createQuery(() => ({
		queryKey: ['hr', 'kpi-metrics'] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => performanceService.metrics(signal),
		staleTime: Infinity
	}));

export const createScorecardsQuery = (company: () => string, month: () => string) =>
	createQuery(() => ({
		queryKey: ['hr', 'scorecards', company(), month()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => performanceService.scorecards(month(), signal),
		enabled: !!company() && !!month()
	}));

export const createScorecardQuery = (employee: () => ID, month: () => string) =>
	createQuery(() => ({
		queryKey: ['hr', 'scorecard', employee(), month()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => performanceService.scorecard(employee(), month(), signal),
		enabled: !!employee() && !!month()
	}));

export const createReviewsQuery = (company: () => string, quarter: () => string) =>
	createQuery(() => ({
		queryKey: ['hr', 'reviews', company(), quarter()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => performanceService.reviews(quarter(), signal),
		enabled: !!company() && !!quarter()
	}));

export const createReviewQuery = (employee: () => ID, quarter: () => string) =>
	createQuery(() => ({
		queryKey: ['hr', 'review', employee(), quarter()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => performanceService.review(employee(), quarter(), signal),
		enabled: !!employee() && !!quarter()
	}));

export const createScoreTrendQuery = (company: () => string, month: () => string, enabled: () => boolean) =>
	createQuery(() => ({
		queryKey: ['hr', 'score-trend', company(), month()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => performanceService.trend(month(), 6, signal),
		enabled: !!company() && !!month() && enabled()
	}));

/** Your Check In / Check Out card (refreshed every minute so the clock and status stay current). */
export const createMyAttendanceQuery = (company: () => string) =>
	createQuery(() => ({
		queryKey: ['hr', 'my-attendance', company()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => attendanceService.today(signal),
		enabled: !!company(),
		refetchInterval: 60_000
	}));

export const createAttendanceSettingsQuery = (company: () => string, enabled: () => boolean) =>
	createQuery(() => ({
		queryKey: ['hr', 'attendance-settings', company()] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => attendanceService.settings(signal),
		enabled: !!company() && enabled()
	}));
