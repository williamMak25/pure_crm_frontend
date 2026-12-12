<script lang="ts">
	import HrScopeNote from '#lib/components/hr/HrScopeNote.svelte';
	import ReviewDialog from '#lib/components/hr/ReviewDialog.svelte';
	import ReviewsChart from '#lib/components/hr/ReviewsChart.svelte';
	import ScoreBar from '#lib/components/hr/ScoreBar.svelte';
	import { quarterLabel, quarterOf, recentQuarters } from '#lib/components/hr/form.ts';
	import ModuleLayout from '#lib/components/layout/ModuleLayout.svelte';
	import DataTable from '#lib/components/tables/DataTable.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import StatusBadge from '#lib/components/ui/badge/StatusBadge.svelte';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import Skeleton from '#lib/components/ui/skeleton/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/state/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/state/ErrorState.svelte';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createReviewsQuery } from '#lib/queries/hr.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { EmployeeRef, ReviewSummary } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';

	// Quarterly reviews: managers rate each employee; the final score is 70% the quarter's KPI score and 30% the
	// ratings. Employees see their own once submitted.
	type Row = ReviewSummary & { id: string };
	const columns: Column<Row>[] = [
		{ key: 'employee', label: 'Employee', align: 'left' },
		{ key: 'kpiScore', label: 'KPI Score', minWidth: 170 },
		{ key: 'managerRating', label: 'Manager Rating' },
		{ key: 'finalScore', label: 'Final Score', minWidth: 170 },
		{ key: 'band', label: 'Result' },
		{ key: 'status', label: 'Status' },
		{ key: 'id', label: 'Action' }
	];

	const me = createMeQuery();
	const canReview = $derived(can(me.data, 'hr', 'approve'));
	const quarters = recentQuarters();
	let quarter = $state(quarterOf());
	let view = $state<'table' | 'chart'>('table');
	let status = $state('');
	const reviews = createReviewsQuery(() => ui.companyId, () => quarter);
	const rows = $derived((reviews.data ?? []).map((r) => ({ ...r, id: r.employee.id })).filter((r) => !status || r.status === status));
	const counts = $derived(
		(reviews.data ?? []).reduce<Record<string, number>>((out, r) => ((out[r.status] = (out[r.status] ?? 0) + 1), out), {})
	);
	let open = $state<EmployeeRef | null>(null);
</script>

<svelte:head><title>Reviews · PURE ERP</title></svelte:head>

{#snippet cell(row: Row, col: Column<Row>)}
	{#if col.key === 'employee'}
		<span class="flex flex-col text-left leading-tight"><span>{row.employee.name}</span><span class="text-xs text-neutral-500">{row.employee.employeeNo}</span></span>
	{:else if col.key === 'kpiScore' || col.key === 'finalScore'}
		<ScoreBar score={row[col.key]} band={col.key === 'finalScore' ? row.band : null} />
	{:else if col.key === 'managerRating'}
		{row.managerRating === null ? '—' : `${row.managerRating}%`}
	{:else if col.key === 'band'}
		{#if row.status === 'Submitted' && row.band}<StatusBadge status={row.band} />{:else}<span class="text-sm text-neutral-400">—</span>{/if}
	{:else if col.key === 'status'}
		<StatusBadge status={row.status} />
	{:else}
		<button type="button" class="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-neutral-700 hover:text-brand-600" onclick={() => (open = row.employee)}>
			{#if canReview && row.status !== 'Submitted'}<Icon name="edit" size={16} />{row.status === 'Draft' ? 'Continue' : 'Review'}{:else}<Icon name="eye" size={18} />View{/if}
		</button>
	{/if}
{/snippet}

<ModuleLayout title={MODULES.hr.title} description={MODULES.hr.description} tabs={MODULES.hr.tabs}>
	<HrScopeNote />
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex flex-wrap items-center gap-3 rounded-xl bg-white p-2">
			<select bind:value={quarter} aria-label="Quarter" class="h-8 rounded-md border-0 bg-neutral-50 py-0 pr-8 pl-2.5 text-sm text-neutral-700">
				{#each quarters as q (q)}<option value={q}>{quarterLabel(q)}</option>{/each}
			</select>
			{#if canReview}
				<select bind:value={status} aria-label="Status" class="h-8 rounded-md border-0 bg-neutral-50 py-0 pr-8 pl-2.5 text-sm text-neutral-700">
					<option value="">All statuses</option>
					{#each ['Not started', 'Draft', 'Submitted'] as s (s)}<option value={s}>{s} ({counts[s] ?? 0})</option>{/each}
				</select>
			{/if}
		</div>
		<div class="flex flex-wrap items-center gap-3">
			{#if canReview}<p class="text-sm text-neutral-600">Final score = 70% KPI score + 30% manager rating</p>{/if}
			<div class="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5" role="group" aria-label="View">
			{#each [['table', 'Table', 'board'], ['chart', 'Chart', 'trendingUp']] as const as [value, label, icon] (value)}
				<button
					type="button"
					class="inline-flex h-[30px] items-center gap-1.5 rounded-md px-2.5 text-sm {view === value ? 'bg-neutral-800 text-white' : 'text-neutral-700 hover:bg-neutral-100'}"
					aria-pressed={view === value}
					onclick={() => (view = value)}
				>
					<Icon name={icon} size={16} />{label}
				</button>
			{/each}
		</div>
		</div>
	</div>

	{#if reviews.isPending}
		<div class="flex flex-col gap-2 rounded-xl bg-white p-4">{#each Array(4) as _, i (i)}<Skeleton height="44px" rounded="lg" />{/each}</div>
	{:else if reviews.isError}
		<div class="rounded-xl bg-white"><ErrorState error={reviews.error} onretry={() => reviews.refetch()} /></div>
	{:else if view === 'chart' && rows.length}
		<ReviewsChart {rows} {quarter} />
	{:else if !rows.length}
		<div class="rounded-xl bg-white">
			<EmptyState
				title={canReview ? 'No reviews to show' : 'No review yet'}
				description={canReview ? 'Nothing matches this filter.' : `Your ${quarterLabel(quarter)} review appears here once your manager submits it.`}
			/>
		</div>
	{:else}
		<DataTable {columns} {rows} {cell} caption="Reviews for {quarterLabel(quarter)}" />
	{/if}
</ModuleLayout>

{#if open}
	{#key `${open.id}-${quarter}`}
		<ReviewDialog employee={open} {quarter} editable={canReview} onclose={() => (open = null)} />
	{/key}
{/if}
