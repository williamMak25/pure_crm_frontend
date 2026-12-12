<script lang="ts" generics="TType extends 'line' | 'bar' | 'doughnut'">
	import type { ChartData, ChartOptions, Plugin } from 'chart.js';
	import { untrack } from 'svelte';
	import { Chart } from './chart-config';

	interface Props {
		type: TType;
		data: ChartData<TType>;
		options: ChartOptions<TType>;
		height?: number;
		label: string;
		/** Extra drawing for this chart, e.g. a target line. */
		plugins?: Plugin<TType>[];
	}

	let { type, data, options, height = 320, label, plugins = [] }: Props = $props();
	let canvas: HTMLCanvasElement;
	let chart: Chart<TType> | undefined;

	// Chart.js is an imperative library: create once, then push data updates into it.
	$effect(() => {
		chart = untrack(
			() => new Chart(canvas, { type, data: $state.snapshot(data) as ChartData<TType>, options, plugins })
		);
		return () => chart?.destroy();
	});

	$effect(() => {
		const next = $state.snapshot(data) as ChartData<TType>;
		if (!chart) return;
		chart.data = next;
		chart.update();
	});
</script>

<!-- Container controls size; Chart.js resizes with it (responsive + maintainAspectRatio:false). -->
<div class="relative w-full" style:height="{height}px">
	<canvas bind:this={canvas} aria-label={label}>{label}</canvas>
</div>
