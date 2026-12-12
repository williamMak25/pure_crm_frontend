<script lang="ts">
	import HrScopeNote from '#lib/components/hr/HrScopeNote.svelte';
	import PerformanceCharts from '#lib/components/hr/PerformanceCharts.svelte';
	import ScoreBar from '#lib/components/hr/ScoreBar.svelte';
	import ScorecardDialog from '#lib/components/hr/ScorecardDialog.svelte';
	import ScorecardView from '#lib/components/hr/ScorecardView.svelte';
	import TargetsDialog from '#lib/components/hr/TargetsDialog.svelte';
	import { monthLabel, monthOf } from '#lib/components/hr/form.ts';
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
	import { createHrMutation, createScorecardsQuery } from '#lib/queries/hr.ts';
	import { performanceService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { EmployeeRef, PerformanceBand } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';

	// Monthly KPIs: each employee's score for the month, counted live from their work. HR, managers and admins
	// set the targets; everyone else sees their own scorecard.
	type Row = { id: string; employee: string; employeeNo: string; targets: number; score: number | null; band: PerformanceBand | null; ref: EmployeeRef };
	const columns: Column<Row>[] = [
		{ key: 'employee', label: 'Employee', align: 'left' },
		{ key: 'targets', label: 'KPIs' },
		{ key: 'score', label: 'Score', minWidth: 200 },
		{ key: 'band', label: 'Result' },
		{ key: 'ref', label: 'Action' }
	];

	const me = createMeQuery();
	const canSet = $derived(can(me.data, 'hr', 'approve'));
	let month = $state(monthOf());
	let view = $state<'table' | 'chart'>('table');
	let search = $state('');
	const cards = createScorecardsQuery(() => ui.companyId, () => month);
	const rows = $derived(
		(cards.data ?? [])
			.map((s) => ({ id: s.employee.id, employee: s.employee.name, employeeNo: s.employee.employeeNo, targets: s.targets, score: s.score, band: s.band, ref: s.employee }))
			.filter((r) => !search.trim() || `${r.employee} ${r.employeeNo}`.toLowerCase().includes(search.trim().toLowerCase()))
	);
	const withTargets = $derived((cards.data ?? []).filter((s) => s.targets).length);

	let viewing = $state<EmployeeRef | null>(null);
	let editing = $state<EmployeeRef | null>(null);

	const previous = $derived.by(() => {
		const [y, m] = month.split('-').map(Number);
		return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
	});
	const copy = createHrMutation(() => performanceService.copyTargets(previous, month), {
		success: (r) =>
			r.employees
				? `Copied ${monthLabel(previous)}'s targets for ${r.employees} employee(s)${r.skipped ? ` (${r.skipped} already had targets)` : ''}`
				: `Nothing to copy: no new targets in ${monthLabel(previous)}`
	});
	async function confirmCopy() {
		const ok = await confirmAction({
			title: `Copy ${monthLabel(previous)}'s targets?`,
			message: `Every employee's KPI targets from ${monthLabel(previous)} are copied to ${monthLabel(month)}, except for employees who already have targets this month.`,
			confirmLabel: 'Copy targets',
			danger: false
		});
		if (ok) copy.mutate(undefined);
	}
</script>

<svelte:head><title>Performance · PURE ERP</title></svelte:head>

{#snippet cell(row: Row, col: Column<Row>)}
	{#if col.key === 'employee'}
		<span class="flex flex-col text-left leading-tight"><span>{row.employee}</span><span class="text-xs text-neutral-500">{row.employeeNo}{row.ref.hasAccount ? '' : ' · no login'}</span></span>
	{:else if col.key === 'targets'}
		{row.targets || '—'}
	{:else if col.key === 'score'}
		<ScoreBar score={row.score} band={row.band} />
	{:else if col.key === 'band'}
		{#if row.band}<StatusBadge status={row.band} />{:else}<span class="text-sm text-neutral-400">{row.targets ? 'Nothing measured yet' : 'No targets'}</span>{/if}
	{:else}
		<span class="inline-flex items-center gap-1">
			<button type="button" class="inline-flex items-center gap-1.5 rounded px-1 text-neutral-700 hover:text-brand-600" onclick={() => (viewing = row.ref)}>
				<Icon name="eye" size={20} /> View
			</button>
			{#if canSet}
				<button type="button" class="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm text-brand-600 hover:bg-brand-50" onclick={() => (editing = row.ref)}>
					<Icon name="edit" size={16} />{row.targets ? 'Targets' : 'Set targets'}
				</button>
			{/if}
		</span>
	{/if}
{/snippet}

<ModuleLayout title={MODULES.hr.title} description={MODULES.hr.description} tabs={MODULES.hr.tabs}>
	<HrScopeNote />
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex flex-wrap items-center gap-3 rounded-xl bg-white p-2">
			{#if canSet}
				<input
					bind:value={search}
					type="search"
					placeholder="Search"
					aria-label="Search employees"
					class="h-8 w-full rounded-md border-0 bg-neutral-50 px-2.5 text-sm sm:w-56"
				/>
			{/if}
			<input type="month" bind:value={month} required aria-label="Month" class="h-8 rounded-md border-0 bg-neutral-50 px-2.5 text-sm text-neutral-700" />
			{#if canSet}
				<button
					type="button"
					class="inline-flex h-8 items-center gap-1.5 rounded-md border border-neutral-200 px-2.5 text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
					disabled={copy.isPending}
					onclick={confirmCopy}
				>
					<Icon name="copy" size={16} />Copy {monthLabel(previous)}'s targets
				</button>
			{/if}
		</div>
		<div class="flex flex-wrap items-center gap-3">
			{#if cards.data && canSet}
				<p class="text-sm text-neutral-600">{withTargets} of {cards.data.length} employees have targets for {monthLabel(month)}</p>
			{/if}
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

	{#if cards.isPending}
		<div class="flex flex-col gap-2 rounded-xl bg-white p-4">{#each Array(4) as _, i (i)}<Skeleton height="44px" rounded="lg" />{/each}</div>
	{:else if cards.isError}
		<div class="rounded-xl bg-white"><ErrorState error={cards.error} onretry={() => cards.refetch()} /></div>
	{:else if view === 'chart'}
		<PerformanceCharts rows={cards.data.filter((s) => rows.some((r) => r.id === s.employee.id))} {month} team={canSet} />
	{:else if !canSet && cards.data.length === 1}
		<!-- An employee sees their own scorecard straight away. -->
		<div class="rounded-xl bg-white p-4"><ScorecardView employee={cards.data[0].employee} {month} /></div>
	{:else if !rows.length}
		<div class="rounded-xl bg-white"><EmptyState title="No employees" description={search ? 'Nothing matches the search.' : 'Add employees on the Employee tab first.'} /></div>
	{:else}
		<DataTable {columns} {rows} {cell} caption="KPI scores for {monthLabel(month)}" />
	{/if}
</ModuleLayout>

<ScorecardDialog employee={viewing} {month} onclose={() => (viewing = null)} onedit={canSet && viewing ? () => ((editing = viewing), (viewing = null)) : undefined} />
{#if editing}
	{#key `${editing.id}-${month}`}
		<TargetsDialog employee={editing} {month} onclose={() => (editing = null)} />
	{/key}
{/if}
