<script lang="ts">
	import type { PerformanceBand } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';

	// A score (percent of target, up to 120) as a bar with its number. The 100% mark is the target.
	let { score, band = null, class: className = '' }: { score: number | null; band?: PerformanceBand | null; class?: string } = $props();
	const tone = $derived(
		band === 'Exceeds' || (band === null && (score ?? 0) >= 100)
			? 'bg-green-500'
			: band === 'Meets' || (band === null && (score ?? 0) >= 80)
				? 'bg-blue-500'
				: 'bg-brand-500'
	);
</script>

{#if score === null}
	<span class="text-sm text-neutral-400">—</span>
{:else}
	<span class={cn('inline-flex w-full min-w-28 items-center gap-2', className)}>
		<span class="relative h-2 flex-1 overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
			<span class="absolute inset-y-0 left-0 rounded-full {tone}" style:width="{(Math.min(score, 120) / 120) * 100}%"></span>
			<span class="absolute inset-y-0 w-px bg-neutral-400" style:left="{(100 / 120) * 100}%"></span>
		</span>
		<span class="w-12 text-right text-sm text-neutral-800 tabular-nums">{score}%</span>
	</span>
{/if}
