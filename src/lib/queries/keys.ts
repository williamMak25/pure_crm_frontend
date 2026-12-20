import type { ID, ListParams, TrendRange } from '#lib/types/index.ts';

/**
 * Centralised query keys. Every key starts with its domain so a whole domain
 * can be invalidated with e.g. `queryClient.invalidateQueries({ queryKey: queryKeys.crm.all })`.
 */
export const queryKeys = {
	app: {
		businesses: ['app', 'businesses'] as const,
		me: ['app', 'me'] as const
	},
	dashboard: {
		all: ['dashboard'] as const,
		summary: (business?: string) => ['dashboard', 'summary', { business }] as const,
		trend: (range: TrendRange, business?: string) => ['dashboard', 'trend', { range, business }] as const,
		activities: ['dashboard', 'activities'] as const,
		outstanding: ['dashboard', 'outstanding'] as const,
		upcoming: ['dashboard', 'upcoming'] as const,
		attention: ['dashboard', 'attention'] as const
	},
	/** Generic paginated collections (contacts, orders, invoices, employees, …). */
	resource: {
		all: (resource: string) => ['resource', resource] as const,
		list: (resource: string, params: ListParams) => ['resource', resource, 'list', params] as const,
		detail: (resource: string, id: ID) => ['resource', resource, 'detail', id] as const
	},
	crm: {
		all: ['crm'] as const,
		/** Without `filters`, matches every filtered board of the company too (partial key). */
		pipeline: (business: string, filters?: string) => ['crm', 'pipeline', filters === undefined ? { business } : { business, filters }] as const,
		stats: (business: string, query: string) => ['crm', 'stats', business, query] as const,
		savedFilters: (business: string, page: string) => ['crm', 'saved-filters', business, page] as const,
		deal: (id: ID) => ['crm', 'deal', id] as const,
		contactProfile: (id: ID) => ['crm', 'contact-profile', id] as const,
		messages: (id: ID, kind?: string, search?: string) => ['crm', 'deal', id, 'messages', { kind, search }] as const,
		activities: (id: ID) => ['crm', 'deal', id, 'activities'] as const,
		history: (id: ID) => ['crm', 'deal', id, 'history'] as const,
		people: (business: string) => ['crm', 'people', business] as const,
		followUps: (business: string) => ['crm', 'follow-ups', business] as const,
		search: (business: string, q: string) => ['crm', 'search', business, q] as const,
		leadFacets: (business: string) => ['crm', 'lead-facets', business] as const
	},
	notifications: (business: string) => ['notifications', business] as const,
	files: (entity: string, id: ID) => ['files', entity, id] as const,
	projects: ['projects', 'spaces'] as const,
	boards: {
		all: ['boards'] as const,
		detail: (id: ID) => ['boards', 'detail', id] as const,
		archived: (id: ID) => ['boards', 'archived', id] as const,
		task: (id: ID) => ['boards', 'task', id] as const,
		comments: (id: ID) => ['boards', 'task', id, 'comments'] as const,
		candidates: (id: ID) => ['boards', 'candidates', id] as const
	},
	finance: {
		cashFlow: (range: TrendRange) => ['finance', 'cash-flow', range] as const
	},
	hr: {
		all: ['hr'] as const,
		employeeOptions: (company: string) => ['hr', 'employee-options', company] as const,
		leaveTypes: (company: string) => ['hr', 'leave-types', company] as const,
		leaveBalance: (employee: ID, year: number) => ['hr', 'leave-balance', employee, year] as const,
		attendanceSheet: (day: string) => ['hr', 'attendance-sheet', day] as const,
		attendanceRegister: (month: string) => ['hr', 'attendance-register', month] as const,
		payrollSummary: (month: string) => ['hr', 'payroll-summary', month] as const
	},
	settings: {
		roles: ['settings', 'roles'] as const,
		permissions: (roleId: ID) => ['settings', 'permissions', roleId] as const,
		company: ['settings', 'company'] as const,
		security: ['settings', 'security'] as const
	}
};
