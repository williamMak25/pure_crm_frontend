/** REST paths, relative to API_BASE_URL. Adjust here when the backend contract changes. */
export const ENDPOINTS = {
	login: '/auth/login',
	refresh: '/auth/refresh',
	logout: '/auth/logout',
	businesses: '/businesses',
	me: '/me',

	dashboardSummary: '/dashboard/summary',
	dashboardTrend: '/dashboard/revenue-expenses',
	dashboardActivities: '/dashboard/activities',
	dashboardOutstanding: '/dashboard/outstanding-payments',
	dashboardUpcoming: '/dashboard/upcoming-work',
	dashboardAttention: '/dashboard/attention',
	dashboardRecentSales: '/dashboard/recent-sales',

	contacts: '/crm/contacts',
	leads: '/crm/leads',
	pipeline: '/crm/pipeline',
	universities: '/crm/universities',
	consultants: '/crm/consultants',
	deals: '/crm/deals',
	dealActivities: '/crm/deal-activities',
	crmPeople: '/crm/people',
	files: '/files',
	followUps: '/crm/follow-ups',
	dealStats: '/crm/deals/stats',
	savedFilters: '/crm/saved-filters',
	crmSearch: '/crm/search',
	crmDuplicates: '/crm/duplicates',
	leadFacets: '/crm/leads/facets',
	notifications: '/notifications',

	boards: '/projects/boards',
	projectSpaces: '/projects/spaces',
	taskLists: '/projects/lists',
	tasks: '/projects/tasks',
	checklistItems: '/projects/checklist-items',
	checklists: '/projects/checklists',
	boardMembers: '/projects/board-members',

	salesOrders: '/sales/orders',
	quotations: '/sales/quotations',
	products: '/sales/items',

	customerInvoices: '/invoices/customer-invoices',
	payments: '/invoices/payments',
	invoiceHistory: '/invoices/history',

	incomeExpenses: '/finance/income-expenses',
	transactions: '/finance/transactions',
	cashFlow: '/finance/cash-flow',

	employees: '/hr/employees',
	employeeOptions: '/hr/employees/options',
	employeeAccounts: '/hr/employees/accounts',
	hrViewer: '/hr/employees/me',
	salary: (employeeId: string) => `/hr/employees/${employeeId}/salary`,
	attendance: '/hr/attendance',
	attendanceSheet: '/hr/attendance/sheet',
	leaves: '/hr/leaves',
	leaveTypes: '/hr/leaves/types',
	leaveBalance: '/hr/leaves/balance',
	leaveDecision: (id: string, decision: 'approve' | 'reject') => `/hr/leaves/${id}/${decision}`,
	payroll: '/hr/payroll',
	payrollRun: '/hr/payroll/run',
	payrollPay: '/hr/payroll/pay',
	payrollSummary: '/hr/payroll/summary',
	payrollExport: '/hr/payroll/export',
	salaryHistoryExport: '/hr/salary-history/export',
	salaryHistory: '/hr/salary-history',
	performance: '/hr/performance',

	roles: '/settings/roles',
	company: '/settings/company',
	companies: '/settings/companies',
	users: '/settings/users',
	security: '/settings/security'
} as const;

export type ResourceEndpoint = keyof typeof ENDPOINTS;

/**
 * Paths the real backend already serves. While API_MOCK=true, requests under these
 * prefixes still go to the API and everything else is answered by src/lib/mocks.
 * Add a module's prefix here once its backend endpoints exist.
 */
export const LIVE_PREFIXES = ['/auth', '/me', '/businesses', '/crm', '/projects', '/settings', '/files', '/notifications', '/hr'] as const;
