/**
 * Pipeline search state: filters, grouping and the chart settings, kept in the page URL so a
 * view can be bookmarked, shared or saved as a Favorite. The API reads the same filter names
 * (GET /crm/pipeline and /crm/deals/stats). A repeated filter widens it (mine OR unassigned);
 * different filters narrow each other.
 */
export type PipelineView = 'kanban' | 'chart';
export type ChartKind = 'bar' | 'line' | 'pie';
export type Measure = 'count' | 'amount' | 'priority';

export const LIST_FILTERS = ['owner', 'consultant', 'university', 'stage', 'tag', 'platform', 'followUp', 'created', 'closing'] as const;
export type ListFilter = (typeof LIST_FILTERS)[number];

export interface PipelineSearch {
	q: string;
	filters: Record<ListFilter, string[]>;
	priority: number;
	/** Up to two: the first is the chart's x axis, the second splits it into series. */
	groupBy: string[];
	view: PipelineView;
	measure: Measure;
	chart: ChartKind;
	stacked: boolean;
	sort: '' | 'asc' | 'desc';
}

export const emptyFilters = () => Object.fromEntries(LIST_FILTERS.map((f) => [f, []])) as unknown as Record<ListFilter, string[]>;

export function parseSearch(params: Pick<URLSearchParams, 'get' | 'getAll'>): PipelineSearch {
	const filters = emptyFilters();
	for (const f of LIST_FILTERS) filters[f] = params.getAll(f).filter(Boolean);
	const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T) =>
		allowed.includes(value as T) ? (value as T) : fallback;
	return {
		q: params.get('q') ?? '',
		filters,
		priority: Math.min(5, Math.max(0, Number(params.get('priority')) || 0)),
		groupBy: params.getAll('groupBy').slice(0, 2),
		view: pick(params.get('view'), ['kanban', 'chart'], 'kanban'),
		measure: pick(params.get('measure'), ['count', 'amount', 'priority'], 'count'),
		chart: pick(params.get('chart'), ['bar', 'line', 'pie'], 'bar'),
		stacked: params.get('stacked') !== '0',
		sort: pick(params.get('sort'), ['', 'asc', 'desc'], '')
	};
}

/** The URL query for a search; defaults are left out so links stay short. `deal` is kept by the page. */
export function searchParams(s: PipelineSearch): URLSearchParams {
	const p = new URLSearchParams();
	if (s.q.trim()) p.set('q', s.q.trim());
	for (const f of LIST_FILTERS) for (const v of s.filters[f]) p.append(f, v);
	if (s.priority) p.set('priority', String(s.priority));
	for (const g of s.groupBy) p.append('groupBy', g);
	if (s.view !== 'kanban') p.set('view', s.view);
	if (s.measure !== 'count') p.set('measure', s.measure);
	if (s.chart !== 'bar') p.set('chart', s.chart);
	if (!s.stacked) p.set('stacked', '0');
	if (s.sort) p.set('sort', s.sort);
	return p;
}

/** Just the filters, as the API takes them. Stable order, so it also serves as a cache key. */
export function filterQuery(s: PipelineSearch): Record<string, string | string[]> {
	const q: Record<string, string | string[]> = {};
	if (s.q.trim()) q.q = s.q.trim();
	for (const f of LIST_FILTERS) if (s.filters[f].length) q[f] = [...s.filters[f]].sort();
	if (s.priority) q.priority = String(s.priority);
	return q;
}

export const hasFilters = (s: PipelineSearch) => !!s.q.trim() || !!s.priority || LIST_FILTERS.some((f) => s.filters[f].length);

/* ---------- options shown in the panel ---------- */
export interface Preset {
	field: ListFilter | 'priority';
	value: string;
	label: string;
	/** The value as it reads in a chip after the field name ("Follow-up: today"). */
	short: string;
}

/** Ready-made filters, in groups (Odoo's "Filters" column). Each group is one field. */
export const PRESET_GROUPS: Preset[][] = [
	[
		{ field: 'owner', value: 'me', label: 'My pipeline', short: 'me' },
		{ field: 'owner', value: 'none', label: 'No sales person', short: 'none' }
	],
	[
		{ field: 'followUp', value: 'today', label: 'Follow-up today', short: 'today' },
		{ field: 'followUp', value: 'overdue', label: 'Follow-up overdue', short: 'overdue' },
		{ field: 'followUp', value: 'week', label: 'Follow-up in the next 7 days', short: 'next 7 days' },
		{ field: 'followUp', value: 'none', label: 'No follow-up date', short: 'no date' }
	],
	[
		{ field: 'priority', value: '1', label: 'Starred', short: 'starred' },
		{ field: 'priority', value: '3', label: 'Top priority (3 stars)', short: '3 stars' }
	],
	[
		{ field: 'created', value: 'month', label: 'Created this month', short: 'this month' },
		{ field: 'created', value: 'last30', label: 'Created in the last 30 days', short: 'last 30 days' },
		{ field: 'created', value: 'year', label: 'Created this year', short: 'this year' }
	],
	[
		{ field: 'closing', value: 'month', label: 'Closing this month', short: 'this month' },
		{ field: 'closing', value: 'next_month', label: 'Closing next month', short: 'next month' },
		{ field: 'closing', value: 'overdue', label: 'Past expected closing', short: 'past due' }
	]
];

export const PLATFORM_OPTIONS = [
	['facebook', 'Facebook'],
	['instagram', 'Instagram'],
	['messenger', 'Messenger'],
	['whatsapp', 'WhatsApp'],
	['tiktok', 'TikTok'],
	['linkedin', 'LinkedIn'],
	['x', 'X'],
	['youtube', 'YouTube'],
	['telegram', 'Telegram'],
	['other', 'Other site'],
	['none', 'No link']
].map(([value, label]) => ({ value, label }));

export const GROUP_OPTIONS = [
	{ value: 'owner', label: 'Sales person' },
	{ value: 'consultant', label: 'Consultant' },
	{ value: 'stage', label: 'Stage' },
	{ value: 'university', label: 'University' },
	{ value: 'platform', label: 'Social platform' },
	{ value: 'tag', label: 'Campaign ID' }
];
export const DATE_GROUP_OPTIONS = [
	{ value: 'created', label: 'Creation date' },
	{ value: 'closing', label: 'Expected closing' },
	{ value: 'followup', label: 'Follow-up date' }
];
export const INTERVALS = [
	{ value: 'year', label: 'Year' },
	{ value: 'month', label: 'Month' },
	{ value: 'week', label: 'Week' },
	{ value: 'day', label: 'Day' }
];

export const MEASURES: { value: Measure; label: string }[] = [
	{ value: 'count', label: 'Count' },
	{ value: 'amount', label: 'Amount' },
	{ value: 'priority', label: 'Priority (average stars)' }
];

export function groupLabel(group: string) {
	const [dimension, interval] = group.split(':');
	const base = [...GROUP_OPTIONS, ...DATE_GROUP_OPTIONS].find((o) => o.value === dimension)?.label ?? dimension;
	const by = INTERVALS.find((i) => i.value === interval)?.label;
	return by ? `${base}: ${by}` : base;
}

/* ---------- chips in the search bar ---------- */
export const FIELD_LABELS: Record<ListFilter | 'priority' | 'q', string> = {
	q: 'Search',
	owner: 'Sales person',
	consultant: 'Consultant',
	university: 'University',
	stage: 'Stage',
	tag: 'Campaign ID',
	platform: 'Platform',
	followUp: 'Follow-up',
	created: 'Created',
	closing: 'Closing',
	priority: 'Priority'
};

export interface Facet {
	field: ListFilter | 'priority' | 'q';
	label: string;
	values: string;
}

/** One chip per filtered field, values joined with "or" (Odoo-style facets). Typed text stays in the input. */
export function facets(s: PipelineSearch, name: (field: ListFilter, value: string) => string): Facet[] {
	const out: Facet[] = [];
	const preset = (field: string, value: string) =>
		PRESET_GROUPS.flat().find((p) => p.field === field && p.value === value)?.short;
	for (const f of LIST_FILTERS) {
		if (!s.filters[f].length) continue;
		out.push({ field: f, label: FIELD_LABELS[f], values: s.filters[f].map((v) => preset(f, v) ?? name(f, v)).join(' or ') });
	}
	if (s.priority) out.push({ field: 'priority', label: FIELD_LABELS.priority, values: preset('priority', String(s.priority)) ?? `${s.priority}+ stars` });
	return out;
}
