<script lang="ts">
	import type { ChartData, ChartOptions } from 'chart.js';
	import { createScoreTrendQuery } from '#lib/queries/hr.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { ScorecardSummary } from '#lib/types/index.ts';
	import ChartCanvas from '../charts/ChartCanvas.svelte';
	import ChartLegend from '../charts/ChartLegend.svelte';
	import { CHART_COLORS, SERIES_COLORS, referenceLine } from '../charts/chart-config';
	import ChartSkeleton from '../ui/skeleton/ChartSkeleton.svelte';
	import EmptyState from '../ui/state/EmptyState.svelte';
	import { monthLabel } from './form';

	// Graph view of the monthly KPIs: everyone's score this month (bars, against the 100% target), and the score
	// over the last six months (the team average, and one employee to compare). Employees see only their own.
	interface Props {
		rows: ScorecardSummary[];
		month: string;
		/** HR: the team average and an employee to compare. */
		team: boolean;
	}
	let { rows, month, team }: Props = $props();

	const tooltip = { backgroundColor: '#262626', padding: 10, cornerRadius: 8 };
	/** "Dec ’26" */
	const shortMonth = (mo: string) => `${new Date(`${mo}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })} ’${mo.slice(2, 4)}`;
	const barTarget = referenceLine<'bar'>(100, 'Target 100%');
	const lineTarget = referenceLine<'line'>(100, 'Target 100%');

	// ---------- this month ----------
	const scored = $derived([...rows].filter((r) => r.score !== null).sort((a, b) => b.score! - a.score!));
	const barData = $derived<ChartData<'bar'>>({
		labels: scored.map((r) => r.employee.name),
		datasets: [
			{
				label: 'KPI score',
				data: scored.map((r) => r.score!),
				backgroundColor: SERIES_COLORS[0],
				borderRadius: { topRight: 4, bottomRight: 4 },
				borderSkipped: 'left',
				maxBarThickness: 22
			}
		]
	});
	const barOptions: ChartOptions<'bar'> = {
		indexAxis: 'y',
		responsive: true,
		maintainAspectRatio: false,
		layout: { padding: { top: 16 } },
		plugins: {
			legend: { display: false },
			tooltip: {
				...tooltip,
				callbacks: {
					label: (ctx) => {
						const row = scored[ctx.dataIndex];
						return ` ${row.score}% · ${row.band} (${row.targets} KPI${row.targets === 1 ? '' : 's'})`;
					}
				}
			}
		},
		scales: {
			x: { beginAtZero: true, suggestedMax: 120, grid: { color: CHART_COLORS.grid }, border: { display: false }, ticks: { callback: (v) => `${v}%`, maxTicksLimit: 7 } },
			y: { grid: { display: false }, border: { color: CHART_COLORS.grid } }
		}
	};

	// ---------- trend ----------
	const trend = createScoreTrendQuery(() => ui.companyId, () => month, () => true);
	let compare = $state('');
	const people = $derived(trend.data?.employees ?? []);
	const own = $derived(!team ? people[0] : people.find((p) => p.employee.id === compare));
	const series = $derived.by(() => {
		const data = trend.data;
		if (!data) return [];
		const out: { label: string; values: (number | null)[]; color: string }[] = [];
		if (team) out.push({ label: 'Team average', values: data.team, color: SERIES_COLORS[0] });
		if (own) out.push({ label: own.employee.name, values: own.scores, color: SERIES_COLORS[team ? 1 : 0] });
		return out;
	});
	const lineData = $derived<ChartData<'line'>>({
		labels: (trend.data?.months ?? []).map(shortMonth),
		datasets: series.map((s) => ({
			label: s.label,
			data: s.values,
			borderColor: s.color,
			backgroundColor: s.color,
			pointBackgroundColor: s.color,
			pointBorderColor: '#ffffff',
			pointBorderWidth: 2,
			pointRadius: 4,
			pointHoverRadius: 6,
			borderWidth: 2,
			tension: 0.25,
			spanGaps: false
		}))
	});
	const lineOptions: ChartOptions<'line'> = {
		responsive: true,
		maintainAspectRatio: false,
		layout: { padding: { top: 8 } },
		interaction: { mode: 'index', intersect: false },
		plugins: {
			legend: { display: false },
			tooltip: { ...tooltip, callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y === null ? 'no score' : `${ctx.parsed.y}%`}` } }
		},
		scales: {
			x: { grid: { display: false }, border: { color: CHART_COLORS.grid } },
			y: { beginAtZero: true, suggestedMax: 120, grid: { color: CHART_COLORS.grid }, border: { display: false }, ticks: { callback: (v) => `${v}%`, maxTicksLimit: 7 } }
		}
	};
	const hasTrend = $derived(series.some((s) => s.values.some((v) => v !== null)));
</script>

<div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
	<section class="flex flex-col gap-3 rounded-xl bg-white p-4" aria-labelledby="kpi-chart-month">
		<h2 id="kpi-chart-month" class="text-md font-medium text-neutral-800">{team ? 'Scores' : 'Your score'} · {monthLabel(month)}</h2>
		{#if !scored.length}
			<EmptyState compact title="No scores yet" description="Scores appear once KPI targets are set for this month and there is something to measure." />
		{:else}
			<ChartCanvas type="bar" data={barData} options={barOptions} plugins={[barTarget]} height={Math.max(140, scored.length * 36 + 56)} label="KPI score per employee for {monthLabel(month)}" />
		{/if}
	</section>

	<section class="flex flex-col gap-3 rounded-xl bg-white p-4" aria-labelledby="kpi-chart-trend">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 id="kpi-chart-trend" class="text-md font-medium text-neutral-800">Last 6 months</h2>
			{#if team && people.length}
				<select bind:value={compare} aria-label="Compare an employee" class="h-8 max-w-56 rounded-md border-0 bg-neutral-50 py-0 pr-8 pl-2.5 text-sm text-neutral-700">
					<option value="">Compare an employee…</option>
					{#each people as p (p.employee.id)}<option value={p.employee.id}>{p.employee.name}</option>{/each}
				</select>
			{/if}
		</div>
		{#if trend.isPending}
			<ChartSkeleton />
		{:else if trend.isError}
			<p class="text-sm text-brand-600">{trend.error.message}</p>
		{:else if !hasTrend}
			<EmptyState compact title="No scores in the last 6 months" description="Set KPI targets to start tracking the trend." />
		{:else}
			{#if series.length > 1}<ChartLegend items={series.map((s) => ({ label: s.label, color: s.color }))} />{/if}
			<ChartCanvas type="line" data={lineData} options={lineOptions} plugins={[lineTarget]} height={260} label="KPI score over the last 6 months" />
		{/if}
	</section>
</div>
