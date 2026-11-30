<script lang="ts">
	import type { ChartData, ChartOptions } from 'chart.js';
	import { createDealStatsQuery } from '#lib/queries/modules.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { formatMoney, formatNumber } from '#lib/utils/format.ts';
	import ChartCanvas from '../charts/ChartCanvas.svelte';
	import ChartLegend from '../charts/ChartLegend.svelte';
	import { CHART_COLORS } from '../charts/chart-config';
	import Dropdown from '../ui/dropdown/Dropdown.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import ChartSkeleton from '../ui/skeleton/ChartSkeleton.svelte';
	import EmptyState from '../ui/state/EmptyState.svelte';
	import ErrorState from '../ui/state/ErrorState.svelte';
	import { MEASURES, filterQuery, groupLabel, type ChartKind, type PipelineSearch } from './pipeline-search';

	// Pipeline chart (Odoo's graph view): a measure per group over the board's filters. The API
	// does the totals. A second grouping splits each bar / line into one series per value.
	interface Props {
		search: PipelineSearch;
		onchange: (next: PipelineSearch) => void;
	}
	let { search, onchange }: Props = $props();

	const groupBy = $derived(search.groupBy.length ? search.groupBy : ['stage']);
	const stats = createDealStatsQuery(
		() => ui.companyId,
		() => ({ ...filterQuery(search), groupBy, measure: search.measure }),
		() => true
	);

	/** Categorical series colours, assigned in this fixed order (checked for colour-blind separation). */
	const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
	const OTHER = '#a3a3a3';
	const MAX_SERIES = SERIES.length;

	const format = (v: number) =>
		search.measure === 'amount' ? formatMoney(v) : search.measure === 'priority' ? v.toFixed(1) : formatNumber(v);
	const measureLabel = $derived(MEASURES.find((m) => m.value === search.measure)?.label ?? 'Count');

	/** Groups (optionally sorted by total) and series (beyond eight folded into "Other"). */
	const table = $derived.by(() => {
		const data = stats.data;
		if (!data) return null;
		let series = data.series.map((s) => ({ label: s.label || measureLabel, values: s.values }));
		if (series.length > MAX_SERIES) {
			const rest = series.slice(MAX_SERIES - 1);
			const sum = rest[0].values.map((_, i) => rest.reduce((t, s) => t + s.values[i], 0));
			series = [...series.slice(0, MAX_SERIES - 1), { label: `Other (${rest.length})`, values: sum }];
		}
		let order = data.groups.map((_, i) => i);
		const total = (i: number) => series.reduce((t, s) => t + s.values[i], 0);
		if (search.sort) order = order.sort((a, b) => (search.sort === 'asc' ? total(a) - total(b) : total(b) - total(a)));
		return {
			labels: order.map((i) => data.groups[i].label),
			series: series.map((s, n) => ({
				...s,
				values: order.map((i) => s.values[i]),
				color: series.length === 1 ? CHART_COLORS.brand : s.label.startsWith('Other (') ? OTHER : SERIES[n]
			})),
			totals: order.map(total)
		};
	});
	const multi = $derived((table?.series.length ?? 0) > 1);
	// Priority is an average: adding averages up means nothing, so it is never stacked, totalled or a pie.
	const averages = $derived(search.measure === 'priority');
	const canStack = $derived(multi && search.chart !== 'pie' && !averages);
	const stacked = $derived(canStack && search.stacked);
	const kind = $derived<ChartKind>(averages && search.chart === 'pie' ? 'bar' : search.chart);
	// The table follows the chart: per-series columns, except for the pie (one slice per row, in its colour).
	const columns = $derived(multi && kind !== 'pie');

	const tooltip = {
		backgroundColor: '#262626',
		padding: 10,
		cornerRadius: 8,
		callbacks: { label: (ctx: { dataset: { label?: string }; parsed: number | { y: number }; label: string }) => {
			const value = typeof ctx.parsed === 'number' ? ctx.parsed : ctx.parsed.y;
			return ` ${multi ? ctx.dataset.label : ctx.label}: ${format(value)}`;
		} }
	};
	const axis = (stack: boolean) => ({
		x: { stacked: stack, grid: { display: false }, border: { color: CHART_COLORS.grid }, ticks: { maxRotation: 50, autoSkip: false } },
		y: {
			stacked: stack,
			beginAtZero: true,
			grid: { color: CHART_COLORS.grid },
			border: { display: false },
			ticks: { maxTicksLimit: 6, callback: (v: number | string) => (search.measure === 'amount' ? formatNumber(Number(v)) : String(v)) }
		}
	});

	const barData = $derived<ChartData<'bar'>>({
		labels: table?.labels ?? [],
		datasets: (table?.series ?? []).map((s) => ({
			label: s.label,
			data: s.values,
			backgroundColor: s.color,
			borderRadius: stacked ? 0 : { topLeft: 4, topRight: 4 },
			borderColor: '#ffffff',
			borderWidth: stacked ? { top: 2 } : 0,
			maxBarThickness: 40
		}))
	});
	const barOptions = $derived<ChartOptions<'bar'>>({
		responsive: true,
		maintainAspectRatio: false,
		interaction: { mode: 'index', intersect: false },
		plugins: { legend: { display: false }, tooltip: tooltip as never },
		datasets: { bar: { categoryPercentage: 0.7, barPercentage: 0.9 } },
		scales: axis(stacked) as never
	});

	const lineData = $derived<ChartData<'line'>>({
		labels: table?.labels ?? [],
		datasets: (table?.series ?? []).map((s, i) => ({
			label: s.label,
			data: s.values,
			borderColor: s.color,
			backgroundColor: `${s.color}33`,
			pointBackgroundColor: s.color,
			pointBorderColor: '#ffffff',
			pointBorderWidth: 2,
			pointRadius: 4,
			pointHoverRadius: 6,
			borderWidth: 2,
			tension: 0.3,
			fill: stacked ? (i === 0 ? 'origin' : '-1') : 'origin'
		}))
	});
	const lineOptions = $derived<ChartOptions<'line'>>({
		responsive: true,
		maintainAspectRatio: false,
		interaction: { mode: 'index', intersect: false },
		plugins: { legend: { display: false }, tooltip: tooltip as never },
		scales: axis(stacked) as never
	});

	// Pie: one slice per group (series added up). Slices past eight fold into "Other".
	const pie = $derived.by(() => {
		if (!table) return { labels: [], values: [], colors: [] };
		const rows = table.labels.map((label, i) => ({ label, value: table.totals[i] })).filter((r) => r.value > 0);
		const kept = rows.length > MAX_SERIES ? rows.slice(0, MAX_SERIES - 1) : rows;
		const rest = rows.slice(kept.length);
		const all = rest.length ? [...kept, { label: `Other (${rest.length})`, value: rest.reduce((t, r) => t + r.value, 0) }] : kept;
		return { labels: all.map((r) => r.label), values: all.map((r) => r.value), colors: all.map((r, i) => (r.label.startsWith('Other (') ? OTHER : SERIES[i])) };
	});
	const pieData = $derived<ChartData<'doughnut'>>({
		labels: pie.labels,
		datasets: [{ data: pie.values, backgroundColor: pie.colors, borderColor: '#ffffff', borderWidth: 2 }]
	});
	const pieOptions: ChartOptions<'doughnut'> = {
		responsive: true,
		maintainAspectRatio: false,
		cutout: '55%',
		plugins: { legend: { display: false }, tooltip: tooltip as never }
	};

	const KINDS: { value: ChartKind; label: string; icon: 'board' | 'trendingUp' | 'activity' }[] = [
		{ value: 'bar', label: 'Bar', icon: 'board' },
		{ value: 'line', label: 'Line', icon: 'trendingUp' },
		{ value: 'pie', label: 'Pie', icon: 'activity' }
	];
	const SORTS = [
		{ value: '', label: 'Default order' },
		{ value: 'desc', label: 'Highest first' },
		{ value: 'asc', label: 'Lowest first' }
	];
	const control = 'inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-700 hover:bg-neutral-50';
	const chartLabel = $derived(`${measureLabel} by ${groupBy.map(groupLabel).join(' and ')}`);
	const legend = $derived(
		kind === 'pie' ? pie.labels.map((label, i) => ({ label, color: pie.colors[i] })) : multi ? (table?.series ?? []).map((s) => ({ label: s.label, color: s.color })) : []
	);
</script>

<section class="flex flex-col gap-4 rounded-xl bg-white p-4" aria-label="Pipeline chart">
	<div class="flex flex-wrap items-center gap-2">
		<Dropdown items={MEASURES} selected={search.measure} placement="bottom-start" onselect={(v) => onchange({ ...search, measure: v as PipelineSearch['measure'] })} triggerLabel="Measure: {measureLabel}" triggerClass="inline-flex h-[38px] items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-sm text-white hover:bg-brand-700">
			{#snippet trigger()}Measure: {measureLabel}<Icon name="chevronDown" size={16} />{/snippet}
		</Dropdown>
		<div class="inline-flex rounded-lg border border-neutral-200 p-0.5" role="group" aria-label="Chart type">
			{#each KINDS as option (option.value)}
				<button
					type="button"
					class={cn(
						'inline-flex h-[32px] items-center gap-1.5 rounded-md px-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-40',
						kind === option.value ? 'bg-neutral-800 text-white' : 'text-neutral-700 hover:bg-neutral-100'
					)}
					aria-pressed={kind === option.value}
					disabled={option.value === 'pie' && averages}
					title={option.value === 'pie' && averages ? "Averages don't add up to a whole, so there's no pie for priority" : undefined}
					onclick={() => onchange({ ...search, chart: option.value })}
				>
					<Icon name={option.icon} size={16} />{option.label}
				</button>
			{/each}
		</div>
		{#if canStack}
			<button type="button" class={cn(control, search.stacked && 'border-neutral-800')} aria-pressed={search.stacked} onclick={() => onchange({ ...search, stacked: !search.stacked })}>
				<Icon name={search.stacked ? 'checkSquare' : 'card'} size={16} />Stacked
			</button>
		{/if}
		<Dropdown items={SORTS} selected={search.sort} placement="bottom-start" onselect={(v) => onchange({ ...search, sort: v as PipelineSearch['sort'] })} triggerLabel="Sort" triggerClass={control}>
			{#snippet trigger()}{SORTS.find((s) => s.value === search.sort)?.label}<Icon name="chevronDown" size={16} />{/snippet}
		</Dropdown>
		<p class="ml-auto text-sm text-neutral-500">
			{chartLabel}{#if stats.data} · {stats.data.deals} {stats.data.deals === 1 ? 'card' : 'cards'}{/if}
		</p>
	</div>

	{#if stats.isPending}
		<ChartSkeleton />
	{:else if stats.isError}
		<ErrorState error={stats.error} onretry={() => stats.refetch()} />
	{:else if !stats.data.deals || !table}
		<EmptyState title="No cards match" description="Change or clear the filters to see the chart." />
	{:else}
		<div class={cn('transition-opacity', stats.isPlaceholderData && 'opacity-60')}>
			<div class="overflow-x-auto">
				<div style:min-width="{kind === 'pie' ? 0 : Math.max(table.labels.length * 56, 320)}px">
					{#key `${kind}-${stacked}-${search.measure}`}
						{#if kind === 'bar'}
							<ChartCanvas type="bar" data={barData} options={barOptions} height={380} label={chartLabel} />
						{:else if kind === 'line'}
							<ChartCanvas type="line" data={lineData} options={lineOptions} height={380} label={chartLabel} />
						{:else}
							<ChartCanvas type="doughnut" data={pieData} options={pieOptions} height={340} label={chartLabel} />
						{/if}
					{/key}
				</div>
			</div>
			{#if legend.length}<div class="mt-3"><ChartLegend items={legend} /></div>{/if}
		</div>

		<!-- The numbers behind the chart (also for readers who can't tell the colours apart). -->
		<details class="group rounded-lg border border-neutral-200" open={table.labels.length <= 12}>
			<summary class="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm text-neutral-700">
				<Icon name="chevronRight" size={16} class="transition-transform group-open:rotate-90" />Data table
			</summary>
			<div class="overflow-x-auto border-t border-neutral-200">
				<table class="w-full min-w-[420px] text-sm">
					<thead>
						<tr class="text-left text-xs text-neutral-500">
							<th class="px-3 py-2 font-medium">{groupLabel(groupBy[0])}</th>
							{#each columns ? table.series : [] as s (s.label)}<th class="px-3 py-2 text-right font-medium"><span class="mr-1.5 inline-block size-2.5 rounded-[2px]" style:background-color={s.color}></span>{s.label}</th>{/each}
							{#if !(columns && averages)}<th class="px-3 py-2 text-right font-medium">{columns ? 'Total' : measureLabel}</th>{/if}
						</tr>
					</thead>
					<tbody class="tabular-nums">
						{#each table.labels as label, i (label + i)}
							<tr class="border-t border-neutral-100">
								<td class="px-3 py-1.5 text-neutral-800">
									{#if kind === 'pie' && pie.labels.includes(label)}<span class="mr-1.5 inline-block size-2.5 rounded-[2px]" style:background-color={pie.colors[pie.labels.indexOf(label)]}></span>{/if}{label}
								</td>
								{#each columns ? table.series : [] as s (s.label)}<td class="px-3 py-1.5 text-right text-neutral-700">{format(s.values[i])}</td>{/each}
								{#if !(columns && averages)}<td class="px-3 py-1.5 text-right font-medium text-neutral-800">{format(table.totals[i])}</td>{/if}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</details>
	{/if}
</section>
