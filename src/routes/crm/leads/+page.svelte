<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import SocialLink from '#lib/components/crm/SocialLink.svelte';
	import LeadDialog from '#lib/components/crm/LeadDialog.svelte';
	import ColumnFilter from '#lib/components/tables/ColumnFilter.svelte';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import StatusBadge from '#lib/components/ui/badge/StatusBadge.svelte';
	import Dropdown from '#lib/components/ui/dropdown/Dropdown.svelte';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import { FORMS } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createDeleteLeadMutation, createLeadFacetsQuery, createLeadStatusMutation } from '#lib/queries/modules.ts';
	import { leadService } from '#lib/services/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { FacetValue, Lead, LeadFacets, LeadStatus } from '#lib/types/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { can } from '#lib/utils/permissions.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';

	// Leads are kept apart from students (Contact List). "Qualified" (Convert to Opportunity) puts a lead on
	// the pipeline's New stage, with a link to its card here; Won / Lost follow the card on the pipeline.
	const columns: Column<Lead>[] = [
		{ key: 'name', label: 'Lead Name' },
		{ key: 'socialMediaLink', label: 'Social Media Link', format: 'link' },
		{ key: 'tags', label: 'Campaign ID' },
		{ key: 'salesperson', label: 'Salesperson' },
		{ key: 'followUpDate', label: 'Follow-up Date', format: 'date' },
		{ key: 'status', label: 'Status', format: 'status', minWidth: 170 },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	// Super Admin and Manager can add, edit and delete; Consultant only views. The API checks the same role permissions.
	const me = createMeQuery();
	const canCreate = $derived(can(me.data, 'crm', 'create'));
	const canUpdate = $derived(can(me.data, 'crm', 'update'));
	const canDelete = $derived(can(me.data, 'crm', 'delete'));
	const openDeal = (dealId: string) => goto(`/crm/pipeline?deal=${dealId}`);
	const setStatus = createLeadStatusMutation(openDeal);

	// The lead form (New / Save / Convert to Opportunity / Lost). Null with `formOpen` = a new lead.
	let formOpen = $state(false);
	let formLead = $state<Lead | null>(null);
	const openLead = (lead: Lead | null) => ((formLead = lead), (formOpen = true));
	const remove = createDeleteLeadMutation();

	async function confirmDelete(lead: Lead) {
		const card = lead.dealId ? ' Its pipeline card and files are removed too.' : '';
		if (await confirmAction({ title: 'Delete lead?', message: `${lead.name} will be deleted.${card} This can't be undone.`, confirmLabel: 'Delete lead' }))
			remove.mutate(lead.id);
	}

	// Won is set from the pipeline. A lead that has a card can't go back to Open: Qualified restores it.
	const statusItems = (lead: Lead): { value: LeadStatus; label: string }[] => [
		...(lead.dealId ? [] : [{ value: 'Open' as const, label: 'Open' }]),
		{ value: 'Qualified', label: lead.dealId ? 'Qualified: back on the pipeline' : 'Qualified: convert to opportunity' },
		{ value: 'Unqualified', label: 'Unqualified' },
		{ value: 'Lost', label: 'Lost' }
	];
	const onPipeline = (lead: Lead) => !!lead.dealId && (lead.status === 'Qualified' || lead.status === 'Won');
	// Follow-up dates before today (the browser's date) show in red.
	const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

	/* ---------- Excel-style column filters ---------- */
	const facets = createLeadFacetsQuery(() => ui.companyId);
	type FilterKey = keyof LeadFacets;
	// Each column's value filter (`param`, offered by GET /crm/leads/facets) and sort key.
	const FILTERS: Partial<Record<keyof Lead, { param?: FilterKey; sort?: string; sortLabels?: [string, string] }>> = {
		name: { sort: 'name' },
		socialMediaLink: { param: 'platform' },
		tags: { param: 'campaign' },
		salesperson: { param: 'salesperson', sort: 'salesperson' },
		followUpDate: { param: 'followUp', sort: 'followUpDate', sortLabels: ['Earliest first', 'Latest first'] },
		status: { param: 'status', sort: 'status' }
	};
	let columnFilters = $state<Partial<Record<FilterKey, string[]>>>({});
	let sort = $state('');
	const filters = $derived({ ...Object.fromEntries(Object.entries(columnFilters).filter(([, v]) => v?.length)), ...(sort ? { sort } : {}) });
	const activeFilters = $derived(Object.values(columnFilters).filter((v) => v?.length).length);
	const facetValues = (param: FilterKey): FacetValue[] | undefined => facets.data?.[param];
</script>

<svelte:head><title>Leads · PURE ERP</title></svelte:head>

{#snippet cell(lead: Lead, col: Column<Lead>)}
	{#if col.key === 'status'}
		{#if onPipeline(lead)}
			<span class="inline-flex items-center gap-2">
				<StatusBadge status={lead.status} />
				<button type="button" class="inline-flex items-center gap-1 text-xs text-brand-600 hover:underline" onclick={() => openDeal(lead.dealId!)}>
					Open deal<Icon name="arrowRight" size={14} />
				</button>
			</span>
		{:else if canUpdate}
			<Dropdown
				items={statusItems(lead)}
				selected={lead.status}
				placement="bottom-start"
				onselect={(v) => v !== lead.status && setStatus.mutate({ id: lead.id, status: v as LeadStatus })}
				triggerLabel="Change status of {lead.name} (now {lead.status})"
				triggerClass="inline-flex items-center gap-1 rounded-md hover:bg-neutral-100"
			>
				{#snippet trigger()}<StatusBadge status={lead.status} /><Icon name="chevronDown" size={16} class="text-neutral-500" />{/snippet}
			</Dropdown>
		{:else}
			<StatusBadge status={lead.status} />
		{/if}
	{:else if col.key === 'socialMediaLink'}
		{#if lead.socialMediaLink}<SocialLink href={lead.socialMediaLink} class="max-w-56" />{:else}<span class="text-neutral-400">—</span>{/if}
	{:else if col.key === 'tags'}
		{#if lead.tags.length}
			<span class="flex max-w-56 flex-wrap gap-1">
				{#each lead.tags as tag (tag)}<span class="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{tag}</span>{/each}
			</span>
		{:else}<span class="text-neutral-400">—</span>{/if}
	{:else if col.key === 'salesperson'}
		{lead.salesperson?.name ?? ''}
	{:else if col.key === 'followUpDate'}
		{#if lead.followUpDate && lead.followUpDate < todayIso}
			<span class="inline-flex items-center gap-1 font-medium text-brand-600" title="Overdue">
				<Icon name="alert" size={14} />{formatDate(lead.followUpDate)}
			</span>
		{:else}
			{formatDate(lead.followUpDate)}
		{/if}
	{:else if col.format === 'view'}
		<span class="inline-flex items-center gap-1">
			<button type="button" class="inline-flex items-center gap-1.5 rounded px-1 text-neutral-700 hover:text-brand-600" onclick={() => openLead(lead)}>
				<Icon name="eye" size={20} /> View
			</button>
			{#if canUpdate}
				<button type="button" class="grid size-8 place-items-center rounded text-neutral-700 hover:bg-neutral-100 hover:text-brand-600" aria-label="Edit {lead.name}" title="Edit" onclick={() => openLead(lead)}>
					<Icon name="edit" size={18} />
				</button>
			{/if}
			{#if canDelete}
				<button
					type="button"
					class="grid size-8 place-items-center rounded text-neutral-700 hover:bg-neutral-100 hover:text-brand-600 disabled:opacity-40"
					aria-label="Delete {lead.name}"
					title="Delete"
					disabled={remove.isPending}
					onclick={() => confirmDelete(lead)}
				>
					<Icon name="trash" size={18} />
				</button>
			{/if}
		</span>
	{:else}
		{lead[col.key] ?? ''}
	{/if}
{/snippet}

{#snippet headerCell(col: Column<Lead>)}
	{@const f = FILTERS[col.key]}
	{#if f}
		{@const param = f.param}
		<ColumnFilter
			label={col.label}
			values={param ? facetValues(param) : undefined}
			loading={!!param && facets.isPending}
			selected={param ? (columnFilters[param] ?? []) : []}
			onfilter={(values) => param && (columnFilters = { ...columnFilters, [param]: values })}
			sortKey={f.sort}
			{sort}
			onsort={(next) => (sort = next)}
			sortLabels={f.sortLabels}
		/>
	{/if}
{/snippet}

{#snippet filterControls()}
	{#if activeFilters || sort}
		<button
			type="button"
			class="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-50 px-2.5 text-sm text-brand-600 hover:bg-brand-100"
			onclick={() => ((columnFilters = {}), (sort = ''))}
		>
			<Icon name="close" size={14} />Clear {activeFilters ? `${activeFilters} filter${activeFilters > 1 ? 's' : ''}` : 'sort'}
		</button>
	{/if}
{/snippet}

<ResourcePage
	module={MODULES.crm}
	name="leads"
	service={leadService}
	{columns}
	{cell}
	{headerCell}
	{filters}
	{filterControls}
	onview={(lead) => openLead(lead)}
	onadd={() => openLead(null)}
	addLabel="Add Lead"
	formTitle="Add New Lead"
	fields={FORMS.lead}
	canAdd={canCreate}
	initialSearch={page.url.searchParams.get('q') ?? ''}
/>

<LeadDialog open={formOpen} lead={formLead} onclose={() => (formOpen = false)} onopendeal={(id) => ((formOpen = false), openDeal(id))} />
