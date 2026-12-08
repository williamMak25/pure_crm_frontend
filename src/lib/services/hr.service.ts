import { ENDPOINTS } from '#lib/constants/endpoints.ts';
import type {
	Attendance,
	AttendanceMark,
	AttendanceSheetRow,
	Department,
	Employee,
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
import { http, type Query } from './http';
import { createResourceService } from './resource.service';

// HR & Payroll for the selected company (X-Company).
export const employeeService = {
	...createResourceService<Employee>(ENDPOINTS.employees),
	/** Everyone who isn't inactive, by name: the employee pickers. */
	options: (signal?: AbortSignal) => http.get<Employee[]>(ENDPOINTS.employeeOptions, undefined, signal),
	changeSalary: (id: ID, body: SalaryChangeInput) => http.post<SalaryChange>(ENDPOINTS.salary(id), body)
};
export const departmentService = createResourceService<Department>(ENDPOINTS.departments);
export const salaryHistoryService = {
	...createResourceService<SalaryChange>(ENDPOINTS.salaryHistory),
	/** Every entry matching the search, as an Excel file. */
	exportExcel: (query: Query) => http.download(ENDPOINTS.salaryHistoryExport, query, 'salary-history.xlsx')
};
export const attendanceService = {
	...createResourceService<Attendance>(ENDPOINTS.attendance),
	sheet: (day: string, signal?: AbortSignal) => http.get<AttendanceSheetRow[]>(ENDPOINTS.attendanceSheet, { day }, signal),
	saveSheet: (date: string, entries: AttendanceMark[]) => http.post<Attendance[]>(ENDPOINTS.attendanceSheet, { date, entries })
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
	/** Every line matching the filters (month, status, search), as an Excel file with totals. */
	exportExcel: (query: Query) => http.download(ENDPOINTS.payrollExport, query, 'payroll.xlsx')
};
