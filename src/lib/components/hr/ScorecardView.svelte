<script lang="ts">
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createHrMutation, createScorecardQuery } from '#lib/queries/hr.ts';
	import { performanceService } from '#lib/services/index.ts';
	import type { EmployeeRef, KpiLine } from '#lib/types/index.ts';
	import { isSuperAdminOrManager } from '#lib/utils/permissions.ts';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import ScoreBar from './ScoreBar.svelte';
	import { formatKpi } from './form';

	// One employee's KPIs for a month: target, the actual (counted by the system, or typed in by a Super Admin or
	// Manager), and how far along they are.
	let { employee, month }: { employee: EmployeeRef; month: string } = $props();
	const card = createScorecardQuery(() => employee.id, () => month);
	const me = createMeQuery();
	const canType = $derived(isSuperAdminOrManager(me.data));

	/** The KPI whose actual is being typed in, and the text typed so far. */
	let typing = $state<string | null>(null);
	/** A number input binds a number (or '' when empty). */
	let draft = $state<number | string>('');
	const setActual = createHrMutation(
		({ metric, actual }: { metric: string; actual: number | null }) => performanceService.setActual(employee.id, month, metric, actual),
		{ success: (c) => `Actual saved for ${c.employee.name}`, onDone: () => (typing = null) }
	);
	function startTyping(line: KpiLine) {
		typing = line.metric;
		draft = line.actual ?? '';
	}
	function saveTyped(line: KpiLine) {
		const value = Number(draft);
		if (String(draft).trim() === '' || !(value >= 0)) return;
		setActual.mutate({ metric: line.metric, actual: value });
	}
</script>

<div class="flex flex-col gap-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-col">
			<span class="text-lg font-medium text-neutral-900">{employee.name}</span>
			<span class="text-sm text-neutral-500">{employee.employeeNo}</span>
		</div>
		{#if card.data?.band}
			<div class="flex items-center gap-2">
				<span class="text-2xl font-medium text-neutral-900 tabular-nums">{card.data.score}%</span>
				<StatusBadge status={card.data.band} />
			</div>
		{/if}
	</div>
	{#if card.isPending}
		<p class="text-sm text-neutral-500">Loading…</p>
	{:else if card.isError}
		<p class="text-sm text-brand-600">{card.error.message}</p>
	{:else if !card.data.lines.length}
		<p class="rounded-lg bg-neutral-50 px-4 py-6 text-center text-sm text-neutral-500">No KPI targets for this month yet.</p>
	{:else}
		{#if !employee.hasAccount && card.data.lines.some((l) => l.actual === null)}
			<p class="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700">
				Sales, activity and project KPIs are counted from the employee's Login Account, which isn't set. Those KPIs are left out of the score.
			</p>
		{/if}
		{#if card.data.score !== null && card.data.measuredWeight < 100}
			<p class="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-700">
				This score is based on {card.data.measuredWeight}% of the weight: KPIs with nothing to measure this month are left out (not counted as 0).
			</p>
		{/if}
		<div class="overflow-x-auto rounded-lg border border-neutral-200">
			<table class="w-full min-w-[560px] text-sm">
				<thead class="bg-neutral-50 text-left text-neutral-600">
					<tr>
						<th class="px-3 py-2 font-medium">KPI</th>
						<th class="px-3 py-2 text-right font-medium">Target</th>
						<th class="px-3 py-2 text-right font-medium">Actual</th>
						<th class="w-44 px-3 py-2 font-medium">Achievement</th>
						<th class="px-3 py-2 text-right font-medium">Weight</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-neutral-100">
					{#each card.data.lines as line (line.metric)}
						<tr>
							<td class="px-3 py-2.5 text-neutral-800">
								{line.label}
								{#if !line.higherIsBetter}<span class="block text-xs text-neutral-500">Lower is better</span>{/if}
							</td>
							<td class="px-3 py-2.5 text-right text-neutral-600 tabular-nums">{formatKpi(line.target, line.unit)}</td>
							<td class="px-3 py-2.5 text-right text-neutral-900 tabular-nums">
								{#if typing === line.metric}
									<form class="flex items-center justify-end gap-1" onsubmit={(e) => (e.preventDefault(), saveTyped(line))}>
										<!-- svelte-ignore a11y_autofocus -->
										<input bind:value={draft} type="number" min="0" step="any" autofocus aria-label="Actual for {line.label}" class="h-8 w-24 rounded-md border border-neutral-200 px-2 text-right text-sm focus:border-brand-500" />
										<button type="submit" class="grid size-8 place-items-center rounded text-green-600 hover:bg-green-50" aria-label="Save actual" disabled={setActual.isPending}><Icon name="check" size={16} /></button>
										<button type="button" class="grid size-8 place-items-center rounded text-neutral-500 hover:bg-neutral-100" aria-label="Cancel" onclick={() => (typing = null)}><Icon name="close" size={16} /></button>
									</form>
									{#if line.manual && !line.custom}
										<button type="button" class="mt-1 text-xs text-brand-600 hover:underline" onclick={() => setActual.mutate({ metric: line.metric, actual: null })}>Use system value</button>
									{/if}
								{:else}
									<span class="inline-flex items-center justify-end gap-1">
										{line.actual === null && line.custom ? 'Not entered' : formatKpi(line.actual, line.unit)}
										{#if canType}
											<button type="button" class="grid size-7 place-items-center rounded text-neutral-400 hover:bg-neutral-100 hover:text-brand-600" aria-label="Type the actual for {line.label}" title="Type the actual" onclick={() => startTyping(line)}>
												<Icon name="edit" size={14} />
											</button>
										{/if}
									</span>
									{#if line.manual}<span class="block text-xs text-neutral-500">{line.custom ? 'Typed in' : 'Manual (typed in)'}</span>{/if}
								{/if}
							</td>
							<td class="px-3 py-2.5">
								{#if line.achievement === null}<span class="text-xs text-neutral-500">Nothing to measure</span>{:else}<ScoreBar score={line.achievement} />{/if}
							</td>
							<td class="px-3 py-2.5 text-right text-neutral-600 tabular-nums">{line.weight}%</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="text-xs text-neutral-500">
			Achievement is actual ÷ target, so beating the target goes over 100% (e.g. 100% attendance against a 95% target is 105.3%). Each KPI counts up to 120% of its
			target; 100%+ is Exceeds, 80–99% Meets, below 80% Below. Actuals are counted by the system as work is done; Custom KPIs (and any override) are typed in by a Super Admin or Manager.
		</p>
	{/if}
</div>
