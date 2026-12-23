<script lang="ts">
	import { untrack } from 'svelte';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createHrMutation, createKpiMetricsQuery, createScorecardQuery } from '#lib/queries/hr.ts';
	import { performanceService } from '#lib/services/index.ts';
	import type { EmployeeRef, KpiMetric } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { isSuperAdminOrManager } from '#lib/utils/permissions.ts';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import { monthLabel } from './form';
	import KpiMetricDialog from './KpiMetricDialog.svelte';

	// "Set Targets": up to 8 KPIs for an employee's month, each with a target and a weight (adding up to 100%).
	// The page re-mounts this dialog per employee and month. Super Admin and Manager can also add the company's own
	// KPIs ("Add new KPI…" in the dropdown) and edit them (the pencil beside a custom KPI).
	interface Props {
		employee: EmployeeRef;
		month: string;
		onclose: () => void;
	}
	let { employee, month, onclose }: Props = $props();
	const { id, name, hasAccount } = untrack(() => employee);

	const metrics = createKpiMetricsQuery();
	const me = createMeQuery();
	const canManage = $derived(isSuperAdminOrManager(me.data));
	const NEW_KPI = '__new';
	/** The custom KPI dialog: which row it fills in, and the KPI being edited (none = a new one). */
	let kpiDialog = $state<{ row: number; metric: KpiMetric | null } | null>(null);
	function pick(i: number, value: string) {
		if (value === NEW_KPI) kpiDialog = { row: i, metric: null };
		else rows![i].metric = value;
	}
	const current = createScorecardQuery(() => id, () => month);
	type Row = { metric: string; target: string; weight: string };
	let rows = $state<Row[] | null>(null);
	$effect(() => {
		if (rows === null && current.data)
			rows = current.data.lines.map((l) => ({ metric: l.metric, target: String(l.target), weight: String(l.weight) }));
	});

	const byKey = $derived(new Map((metrics.data ?? []).map((m) => [m.key, m])));
	const groups = $derived(
		(metrics.data ?? []).reduce<Record<string, KpiMetric[]>>((out, m) => ((out[m.group] ??= []).push(m), out), {})
	);
	const total = $derived((rows ?? []).reduce((sum, r) => sum + (Number(r.weight) || 0), 0));
	const rowError = (r: Row) =>
		!r.metric ? 'Choose a KPI' : r.target === '' || Number(r.target) < 0 ? 'Enter a target' : !(Number(r.weight) >= 1) ? 'Weight 1–100' : '';
	const duplicate = $derived(new Set((rows ?? []).map((r) => r.metric)).size !== (rows ?? []).length);
	const invalid = $derived(!!rows && (rows.some((r) => rowError(r)) || duplicate || (rows.length > 0 && total !== 100)));

	function add() {
		const used = new Set(rows!.map((r) => r.metric));
		const next = (metrics.data ?? []).find((m) => !used.has(m.key));
		const left = Math.max(100 - total, 0);
		rows = [...rows!, { metric: next?.key ?? '', target: '', weight: String(left || 10) }];
	}
	const unitHint = (m?: KpiMetric) => (m?.unit === 'money' ? 'MMK' : m?.unit === 'percent' ? '%' : m?.unit === 'count' ? 'count' : '');

	const save = createHrMutation(
		() => performanceService.setTargets(id, month, rows!.map((r) => ({ metric: r.metric, target: Number(r.target), weight: Number(r.weight) }))),
		{ success: `KPI targets saved for ${name}`, onDone: () => onclose() }
	);
	const input = 'h-9 rounded-md border border-neutral-200 px-2 text-sm text-neutral-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-50';
</script>

<Modal open title="Set KPI Targets · {name}" width={760} {onclose}>
	<div class="flex flex-col gap-4">
		<p class="text-sm text-neutral-600">
			{monthLabel(month)}. The system counts each KPI's actual (Custom KPIs are typed in on the scorecard). Weights say how much each KPI counts and must add up to 100%.
		</p>
		{#if !hasAccount}
			<p class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
				{name} has no Login Account, so only Attendance KPIs can be measured. Set their Login Account on the Employee tab to measure sales, activities and projects.
			</p>
		{/if}
		{#if rows === null || metrics.isPending}
			<p class="text-sm text-neutral-500">Loading…</p>
		{:else}
			{#if !rows.length}
				<p class="rounded-lg bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">No KPIs yet. Add the ones this person is measured on.</p>
			{/if}
			<ul class="flex flex-col gap-3">
				{#each rows as row, i (i)}
					{@const metric = byKey.get(row.metric)}
					{@const error = rowError(row) || (rows.filter((r) => r.metric === row.metric).length > 1 ? 'Used twice' : '')}
					<li class="flex flex-col gap-1.5 rounded-lg border border-neutral-200 p-3">
						<div class="flex flex-wrap items-center gap-2">
							<select class="{input} min-w-0 flex-1" aria-label="KPI {i + 1}" value={row.metric} onchange={(e) => { pick(i, e.currentTarget.value); e.currentTarget.value = rows![i].metric; }}>
								<option value="" disabled>Choose a KPI</option>
								{#each Object.entries(groups) as [group, list] (group)}
									<optgroup label={group}>
										{#each list as m (m.key)}
											<option value={m.key} disabled={m.needsAccount && !hasAccount}>{m.label}{m.higherIsBetter ? '' : ' (lower is better)'}</option>
										{/each}
									</optgroup>
								{/each}
								{#if canManage}<option value={NEW_KPI}>+ Add new KPI…</option>{/if}
							</select>
							{#if canManage && metric?.custom}
								<button type="button" class="grid size-8 place-items-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-brand-600" aria-label="Edit {metric.label}" title="Edit this KPI" onclick={() => (kpiDialog = { row: i, metric })}>
									<Icon name="edit" size={16} />
								</button>
							{/if}
							<label class="flex items-center gap-1.5 text-sm text-neutral-600">
								Target
								<input class="{input} w-32" type="number" min="0" step="any" bind:value={row.target} aria-label="Target for KPI {i + 1}" />
								<span class="w-10 text-xs text-neutral-500">{unitHint(metric)}</span>
							</label>
							<label class="flex items-center gap-1.5 text-sm text-neutral-600">
								Weight
								<input class="{input} w-20" type="number" min="1" max="100" bind:value={row.weight} aria-label="Weight for KPI {i + 1}" />%
							</label>
							<button
								type="button"
								class="grid size-8 place-items-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-brand-600"
								aria-label="Remove KPI {i + 1}"
								onclick={() => (rows = rows!.filter((_, j) => j !== i))}
							>
								<Icon name="trash" size={18} />
							</button>
						</div>
						<p class={cn('text-xs', error ? 'text-brand-600' : 'text-neutral-500')}>{error || metric?.description}</p>
					</li>
				{/each}
			</ul>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<Button variant="outline" size="sm" icon="plus" onclick={add} disabled={rows.length >= 8}>Add KPI</Button>
				{#if rows.length}
					<span class={cn('text-sm tabular-nums', total === 100 ? 'text-green-600' : 'text-brand-600')}>Total weight {total}% {total === 100 ? '✓' : '(must be 100%)'}</span>
				{/if}
			</div>
		{/if}
	</div>
	{#snippet footer()}
		<Button variant="outline-brand" size="lg" fullWidth onclick={onclose} disabled={save.isPending}>Cancel</Button>
		<Button size="lg" fullWidth loading={save.isPending} disabled={rows === null || invalid} onclick={() => save.mutate(undefined)}>
			{rows?.length === 0 ? 'Clear Targets' : 'Save Targets'}
		</Button>
	{/snippet}
</Modal>

{#if kpiDialog}
	<KpiMetricDialog
		metric={kpiDialog.metric}
		onsaved={(m) => {
			if (rows && kpiDialog) rows[kpiDialog.row].metric = m.key;
			kpiDialog = null;
		}}
		ondeleted={(key) => {
			if (rows) rows = rows.map((r) => (r.metric === key ? { ...r, metric: '' } : r));
			kpiDialog = null;
		}}
		onclose={() => (kpiDialog = null)}
	/>
{/if}
