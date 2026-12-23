import { ENDPOINTS } from '#lib/constants/endpoints.ts';
import type {
	Attendance,
	AttendanceMark,
	AttendanceRegister,
	AttendanceSettings,
	MyAttendanceToday,
	AttendanceSheetRow,
	Employee,
	EmployeeAccount,
	EmployeeLogin,
	HrViewer,
	KpiMetric,
	KpiMetricInput,
	KpiTargetInput,
	PerformanceReview,
	ReviewSummary,
	Scorecard,
	ScorecardSummary,
	ScoreTrend,
	ID,
	LeaveBalance,
	LeaveRequest,
	LeaveType,
	PaymentMethod,
	PayrollRecord,
	PayrollSummary,
	SalaryChange,
	SalaryChangeInput
} from '#lib/types/index.ts';
import { http, request, type Query } from './http';
import { createResourceService } from './resource.service';

// HR & Payroll (PURE Education).
export const employeeService = {
	...createResourceService<Employee>(ENDPOINTS.employees),
	/** Everyone who isn't inactive, by name: the employee pickers. */
	options: (signal?: AbortSignal) => http.get<Employee[]>(ENDPOINTS.employeeOptions, undefined, signal),
	/** Company members for "Login Account". */
	accounts: (signal?: AbortSignal) => http.get<EmployeeAccount[]>(ENDPOINTS.employeeAccounts, undefined, signal),
	/** Whether you see everyone, and your own employee record. */
	viewer: (signal?: AbortSignal) => http.get<HrViewer>(ENDPOINTS.hrViewer, undefined, signal),
	changeSalary: (id: ID, body: SalaryChangeInput) => http.post<SalaryChange>(ENDPOINTS.salary(id), body),
	/** A sign-in account from the employee's name, email and phone, linked as their Login Account. Role blank = Marketing. */
	createLogin: (id: ID, roleId?: ID) => http.post<EmployeeLogin>(`${ENDPOINTS.employees}/${id}/login`, roleId ? { roleId } : {})
};
export const salaryHistoryService = {
	...createResourceService<SalaryChange>(ENDPOINTS.salaryHistory),
	/** Every entry matching the search, as an Excel file. */
	exportExcel: (query: Query) => http.download(ENDPOINTS.salaryHistoryExport, query, 'salary-history.xlsx')
};
export const attendanceService = {
	...createResourceService<Attendance>(ENDPOINTS.attendance),
	sheet: (day: string, signal?: AbortSignal) => http.get<AttendanceSheetRow[]>(ENDPOINTS.attendanceSheet, { day }, signal),
	saveSheet: (date: string, entries: AttendanceMark[]) => http.post<Attendance[]>(ENDPOINTS.attendanceSheet, { date, entries }),
	/** A month at a glance: every employee × every day, with totals. */
	register: (month: string, signal?: AbortSignal) => http.get<AttendanceRegister>(`${ENDPOINTS.attendance}/register`, { month }, signal),
	/** Your Check In / Check Out card. */
	today: (signal?: AbortSignal) => http.get<MyAttendanceToday>(`${ENDPOINTS.attendance}/today`, undefined, signal),
	checkIn: () => http.post<MyAttendanceToday>(`${ENDPOINTS.attendance}/check-in`, {}),
	checkOut: () => http.post<MyAttendanceToday>(`${ENDPOINTS.attendance}/check-out`, {}),
	settings: (signal?: AbortSignal) => http.get<AttendanceSettings>(`${ENDPOINTS.attendance}/settings`, undefined, signal),
	saveSettings: (body: AttendanceSettings) => http.put<AttendanceSettings>(`${ENDPOINTS.attendance}/settings`, body)
};
export const leaveService = {
	...createResourceService<LeaveRequest>(ENDPOINTS.leaves),
	types: (signal?: AbortSignal) => http.get<LeaveType[]>(ENDPOINTS.leaveTypes, undefined, signal),
	createType: (body: Omit<LeaveType, 'id'>) => http.post<LeaveType>(ENDPOINTS.leaveTypes, body),
	updateType: (id: ID, body: Partial<Omit<LeaveType, 'id'>>) => http.patch<LeaveType>(`${ENDPOINTS.leaveTypes}/${id}`, body),
	removeType: (id: ID) => http.delete<void>(`${ENDPOINTS.leaveTypes}/${id}`),
	balance: (employee: ID, year?: number, signal?: AbortSignal) =>
		http.get<LeaveBalance[]>(ENDPOINTS.leaveBalance, year ? { employee, year } : { employee }, signal),
	decide: (id: ID, decision: 'approve' | 'reject') => http.post<LeaveRequest>(ENDPOINTS.leaveDecision(id, decision), {})
};
export const payrollService = {
	...createResourceService<PayrollRecord>(ENDPOINTS.payroll),
	run: (month: string) => http.post<{ month: string; created: number; skipped: number }>(ENDPOINTS.payrollRun, { month }),
	pay: (ids: ID[], paymentDate: string, paymentMethod: PaymentMethod) =>
		http.post<PayrollRecord[]>(ENDPOINTS.payrollPay, { ids, paymentDate, paymentMethod }),
	summary: (month: string, signal?: AbortSignal) => http.get<PayrollSummary>(ENDPOINTS.payrollSummary, { month }, signal),
	/** Undo "Run Payroll": the month's Pending lines go; paid ones stay. */
	deleteRun: (month: string) => request<{ deleted: number; paid: number }>('DELETE', ENDPOINTS.payrollRun, { query: { month } }),
	/** Back to Pending (e.g. marked paid by mistake). */
	undoPayment: (id: ID) => http.post<PayrollRecord>(`${ENDPOINTS.payroll}/${id}/unpay`, {}),
	/** Every line matching the filters (month, status, search), as an Excel file with totals. */
	exportExcel: (query: Query) => http.download(ENDPOINTS.payrollExport, query, 'payroll.xlsx')
};

/** Monthly KPI targets (actuals counted by the API) and quarterly manager reviews. */
const PERF = ENDPOINTS.performance;
export const performanceService = {
	metrics: (signal?: AbortSignal) => http.get<KpiMetric[]>(`${PERF}/metrics`, undefined, signal),
	/** The company's own KPIs (Super Admin and Manager). */
	createMetric: (body: KpiMetricInput) => http.post<KpiMetric>(`${PERF}/metrics`, body),
	updateMetric: (key: string, body: KpiMetricInput) => http.put<KpiMetric>(`${PERF}/metrics/${key}`, body),
	deleteMetric: (key: string) => http.delete<void>(`${PERF}/metrics/${key}`),
	/** A typed-in actual for one KPI that month; `null` goes back to the system's count. */
	setActual: (employee: ID, month: string, metric: string, actual: number | null) =>
		request<Scorecard>('PUT', `${PERF}/actuals/${employee}`, { query: { month }, body: { metric, actual } }),
	scorecards: (month: string, signal?: AbortSignal) => http.get<ScorecardSummary[]>(`${PERF}/scorecards`, { month }, signal),
	scorecard: (employee: ID, month: string, signal?: AbortSignal) =>
		http.get<Scorecard>(`${PERF}/scorecards/${employee}`, { month }, signal),
	setTargets: (employee: ID, month: string, targets: KpiTargetInput[]) =>
		request<Scorecard>('PUT', `${PERF}/targets/${employee}`, { query: { month }, body: { targets } }),
	trend: (month: string, months = 6, signal?: AbortSignal) => http.get<ScoreTrend>(`${PERF}/trend`, { month, months }, signal),
	copyTargets: (fromMonth: string, toMonth: string) =>
		http.post<{ employees: number; skipped: number }>(`${PERF}/targets/copy`, { fromMonth, toMonth }),
	reviews: (quarter: string, signal?: AbortSignal) => http.get<ReviewSummary[]>(`${PERF}/reviews`, { quarter }, signal),
	review: (employee: ID, quarter: string, signal?: AbortSignal) =>
		http.get<PerformanceReview>(`${PERF}/reviews/${employee}`, { quarter }, signal),
	saveReview: (employee: ID, quarter: string, body: { ratings: Record<string, number>; comments: string | null }) =>
		request<PerformanceReview>('PUT', `${PERF}/reviews/${employee}`, { query: { quarter }, body }),
	submitReview: (employee: ID, quarter: string) =>
		request<PerformanceReview>('POST', `${PERF}/reviews/${employee}/submit`, { query: { quarter }, body: {} })
};
