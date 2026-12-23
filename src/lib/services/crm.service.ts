import { ENDPOINTS } from '#lib/constants/endpoints.ts';
import type {
	LeadInput,
	OdooImportResult,
	DealStats,
	SavedFilter,
	ActivityKind,
	Consultant,
	Contact,
	ContactProfile,
	ContactUsage,
	CrmPerson,
	Deal,
	DealActivity,
	DealChange,
	DealDetail,
	DealInput,
	DealMessage,
	DealMessageKind,
	DealUpdate,
	FollowUps,
	ID,
	Lead,
	LeadFacets,
	PipelineStage,
	SearchHit,
	SearchResults,
	University
} from '#lib/types/index.ts';
import { http, type Query } from './http';
import { createResourceService } from './resource.service';

/** Students (Contact List). */
export const contactService = {
	...createResourceService<Contact>(ENDPOINTS.contacts),
	/** Student details and parent / emergency contacts (any contact, including a pipeline card's). */
	profile: (id: ID, signal?: AbortSignal) => http.get<ContactProfile>(`${ENDPOINTS.contacts}/${id}/profile`, undefined, signal),
	/** What deleting the contact would remove (shown in the delete warning). */
	usage: (id: ID) => http.get<ContactUsage>(`${ENDPOINTS.contacts}/${id}/usage`),
	saveProfile: (id: ID, body: Omit<ContactProfile, 'id' | 'name' | 'email' | 'phone' | 'pipeline'>) =>
		http.put<ContactProfile>(`${ENDPOINTS.contacts}/${id}/profile`, body)
};
/** Leads tab. PATCH `{ status: 'Qualified' }` converts a lead to an opportunity (its pipeline card). */
export const leadService = {
	...createResourceService<Lead, LeadInput>(ENDPOINTS.leads),
	/** Values for the table's column filters, with counts. */
	facets: (signal?: AbortSignal) => http.get<LeadFacets>(ENDPOINTS.leadFacets, undefined, signal)
};
export const universityService = createResourceService<University>(ENDPOINTS.universities);
export const consultantService = createResourceService<Consultant>(ENDPOINTS.consultants);

/** The selected company's pipeline (the API scopes it via the X-Company header). */
export const pipelineService = {
	/** The board; `filters` as in pipeline-search.ts (only matching cards come back). */
	stages: (filters?: Query, signal?: AbortSignal) => http.get<PipelineStage[]>(ENDPOINTS.pipeline, filters, signal),
	/** Chart totals: `groupBy` (up to two), `measure`, plus the same filters as the board. */
	stats: (query: Query, signal?: AbortSignal) => http.get<DealStats>(ENDPOINTS.dealStats, query, signal),
	savedFilters: (page: string, signal?: AbortSignal) => http.get<SavedFilter[]>(ENDPOINTS.savedFilters, { page }, signal),
	/** Saving under an existing name replaces that search. */
	saveFilter: (body: { page: string; name: string; query: string }) => http.post<SavedFilter>(ENDPOINTS.savedFilters, body),
	deleteSavedFilter: (id: ID) => http.delete<void>(`${ENDPOINTS.savedFilters}/${id}`),
	createStage: (body: { name: string; color?: string }) =>
		http.post<PipelineStage>(ENDPOINTS.pipeline, body),
	/** Super Admin only. Cards keep their stage when it is renamed (they point at its id). */
	updateStage: (id: ID, body: Partial<Pick<PipelineStage, 'name' | 'color' | 'position'>>) =>
		http.patch<PipelineStage>(`${ENDPOINTS.pipeline}/${id}`, body),
	/** A stage that still has cards needs `moveTo` (another stage), else the API answers 409. */
	removeStage: (id: ID, moveTo?: ID) =>
		http.delete<void>(`${ENDPOINTS.pipeline}/${id}${moveTo ? `?moveTo=${encodeURIComponent(moveTo)}` : ''}`),

	/** "Import from Odoo": cards from an Odoo pipeline export (.xlsx). `dryRun` only previews. */
	importOdoo: (file: File, dryRun: boolean) => {
		const form = new FormData();
		form.append('data', file);
		return http.post<OdooImportResult>(`${ENDPOINTS.pipeline}/import`, form, { dryRun: String(dryRun) });
	},
	createDeal: (stageId: ID, body: DealInput) => http.post<Deal>(`${ENDPOINTS.pipeline}/${stageId}/deals`, body),
	deal: (id: ID, signal?: AbortSignal) => http.get<DealDetail>(`${ENDPOINTS.deals}/${id}`, undefined, signal),
	/** Also moves a card: pass `stageId` and/or `position`. */
	updateDeal: (id: ID, body: DealUpdate) => http.patch<DealDetail>(`${ENDPOINTS.deals}/${id}`, body),
	removeDeal: (id: ID) => http.delete<void>(`${ENDPOINTS.deals}/${id}`),

	/** Members of the company (Saleperson / Consultant By / Assigned to pickers). */
	people: () => http.get<CrmPerson[]>(ENDPOINTS.crmPeople),
	/** "New sales person": name only; they join as Marketing without sign-in. */
	createSalesperson: (name: string) => http.post<CrmPerson>(ENDPOINTS.crmPeople, { name }),

	/** System-written change history, newest first (read-only). */
	history: (dealId: ID, signal?: AbortSignal) =>
		http.get<DealChange[]>(`${ENDPOINTS.deals}/${dealId}/history`, undefined, signal),
	/** Follow-up tab: follow-up dates and open activities, as Overdue / Today / Upcoming in the company's timezone. */
	followUps: (signal?: AbortSignal) => http.get<FollowUps>(ENDPOINTS.followUps, undefined, signal),
	/** Navbar search across pipeline cards, leads and students. */
	search: (q: string, signal?: AbortSignal) => http.get<SearchResults>(ENDPOINTS.crmSearch, { q }, signal),
	/** Leads and pipeline cards with exactly this name, checked before adding one. */
	duplicates: (name: string) => http.get<SearchHit[]>(ENDPOINTS.crmDuplicates, { name }),

	messages: (dealId: ID, query: { kind?: DealMessageKind; search?: string } = {}, signal?: AbortSignal) =>
		http.get<DealMessage[]>(`${ENDPOINTS.deals}/${dealId}/messages`, query, signal),
	createMessage: (dealId: ID, body: { kind: DealMessageKind; body: string; to?: string; subject?: string }) =>
		http.post<DealMessage>(`${ENDPOINTS.deals}/${dealId}/messages`, body),

	activities: (dealId: ID, signal?: AbortSignal) =>
		http.get<DealActivity[]>(`${ENDPOINTS.deals}/${dealId}/activities`, undefined, signal),
	createActivity: (dealId: ID, body: { kind: ActivityKind; summary?: string; dueDate?: string; assignedTo?: string }) =>
		http.post<DealActivity>(`${ENDPOINTS.deals}/${dealId}/activities`, body),
	updateActivity: (id: ID, body: { done?: boolean }) => http.patch<DealActivity>(`${ENDPOINTS.dealActivities}/${id}`, body),
	removeActivity: (id: ID) => http.delete<void>(`${ENDPOINTS.dealActivities}/${id}`)
};
