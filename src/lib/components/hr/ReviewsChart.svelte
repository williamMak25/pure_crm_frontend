<script lang="ts">
	import type { ChartData, ChartOptions } from 'chart.js';
	import type { ReviewSummary } from '#lib/types/index.ts';
	import ChartCanvas from '../charts/ChartCanvas.svelte';
	import ChartLegend from '../charts/ChartLegend.svelte';
	import { CHART_COLORS, SERIES_COLORS, referenceLine } from '../charts/chart-config';
	import EmptyState from '../ui/state/EmptyState.svelte';
	import { quarterLabel } from './form';

	// Graph view of a quarter's reviews: each final score split into what the KPIs gave (70%) and what the manager's
	// rating gave (30%), so the two parts add up to the final score. Drafts are marked; unrated reviews are left out.
	interface Props {
		rows: ReviewSummary[];
		quarter: string;
		kpiWeight?: number;
	}
	let { rows, quarter, kpiWeight = 70 }: Props = $props();

	const scored = $derived(
		rows
			.filter((r) => r.finalScore !== null)
			.map((r) => {
				// Without KPI targets the final score is the rating alone.
				const kpiPart = r.kpiScore === null ? 0 : Math.round(r.kpiScore * kpiWeight) / 100;
				const ratingPart = Math.round((r.finalScore! - kpiPart) * 10) / 10;
				return { ...r, kpiPart, ratingPart };
			})
			.sort((a, b) => b.finalScore! - a.finalScore!)
	);
	const parts = $derived([
		{ label: `KPI score (${kpiWeight}%)`, color: SERIES_COLORS[0] },
		{ label: `Manager rating (${100 - kpiWeight}%)`, color: SERIES_COLORS[1] }
	]);
	const data = $derived<ChartData<'bar'>>({
		labels: scored.map((r) => (r.status === 'Submitted' ? r.employee.name : `${r.employee.name} (draft)`)),
		datasets: [
			{
				label: parts[0].label,
				data: scored.map((r) => r.kpiPart),
				backgroundColor: parts[0].color,
				borderColor: '#ffffff',
				borderWidth: { right: 2 },
				borderSkipped: 'left',
				maxBarThickness: 22
			},
			{
				label: parts[1].label,
				data: scored.map((r) => r.ratingPart),
				backgroundColor: parts[1].color,
				borderRadius: { topRight: 4, bottomRight: 4 },
				borderSkipped: 'left',
				maxBarThickness: 22
			}
		]
	});
	const options: ChartOptions<'bar'> = {
		indexAxis: 'y',
		responsive: true,
		maintainAspectRatio: false,
		layout: { padding: { top: 16 } },
		interaction: { mode: 'index', intersect: false },
		plugins: {
			legend: { display: false },
			tooltip: {
				backgroundColor: '#262626',
				padding: 10,
				cornerRadius: 8,
				callbacks: {
					label: (ctx) => {
						const r = scored[ctx.dataIndex];
						return ctx.datasetIndex === 0
							? ` KPI ${r.kpiScore === null ? 'no targets' : `${r.kpiScore}%`} → ${r.kpiPart} points`
							: ` Rating ${r.managerRating}% → ${r.ratingPart} points`;
					},
					footer: (items) => {
						const r = scored[items[0].dataIndex];
						return `Final ${r.finalScore}%${r.status === 'Submitted' ? ` · ${r.band}` : ' · draft'}`;
					}
				}
			}
		},
		scales: {
			x: { stacked: true, beginAtZero: true, suggestedMax: 110, grid: { color: CHART_COLORS.grid }, border: { display: false }, ticks: { callback: (v) => `${v}%`, maxTicksLimit: 7 } },
			y: { stacked: true, grid: { display: false }, border: { color: CHART_COLORS.grid } }
		}
	};
	const target = referenceLine<'bar'>(100, '100%');
</script>

<section class="flex flex-col gap-3 rounded-xl bg-white p-4" aria-labelledby="reviews-chart">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 id="reviews-chart" class="text-md font-medium text-neutral-800">Final scores · {quarterLabel(quarter)}</h2>
		{#if scored.length}<ChartLegend items={parts} />{/if}
	</div>
	{#if !scored.length}
		<EmptyState compact title="No scores yet" description="A review's score appears once its competencies are rated." />
	{:else}
		<ChartCanvas type="bar" data={data} {options} plugins={[target]} height={Math.max(140, scored.length * 36 + 56)} label="Final review scores for {quarterLabel(quarter)}, split into KPI and manager rating" />
	{/if}
</section>
