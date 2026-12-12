<script lang="ts">
	import { createScorecardQuery } from '#lib/queries/hr.ts';
	import type { EmployeeRef } from '#lib/types/index.ts';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import ScoreBar from './ScoreBar.svelte';
	import { formatKpi } from './form';

	// One employee's KPIs for a month: target, what the system counted, and how far along they are.
	let { employee, month }: { employee: EmployeeRef; month: string } = $props();
	const card = createScorecardQuery(() => employee.id, () => month);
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
							<td class="px-3 py-2.5 text-right text-neutral-900 tabular-nums">{formatKpi(line.actual, line.unit)}</td>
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
			Actuals are counted by the system and update as work is done. Each KPI counts up to 120% of its target; 100%+ is Exceeds, 80–99% Meets, below 80% Below.
		</p>
	{/if}
</div>
