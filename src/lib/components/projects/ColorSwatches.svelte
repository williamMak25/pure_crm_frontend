<script lang="ts">
	import { cn } from '#lib/utils/cn.ts';
	import { LABEL_COLORS, type LabelColor } from './labels';

	// The label palette as a row of swatches (card labels and board colours), with an optional "No colour".
	interface Props {
		value: LabelColor | null;
		label: string;
		onchange: (color: LabelColor | null) => void;
		/** Offer "No colour". */
		allowNone?: boolean;
	}
	let { value, label, onchange, allowNone = true }: Props = $props();
</script>

<div class="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={label}>
	{#each Object.entries(LABEL_COLORS) as [key, c] (key)}
		<button
			type="button"
			role="radio"
			aria-checked={value === key}
			aria-label={c.name}
			title={c.name}
			class={cn('h-7 w-10 rounded-md ring-offset-2', c.bar, value === key && 'ring-2 ring-neutral-800')}
			onclick={() => onchange(key as LabelColor)}
		></button>
	{/each}
	{#if allowNone}
		<button
			type="button"
			role="radio"
			aria-checked={value === null}
			class={cn('h-7 rounded-md border border-neutral-200 px-2 text-xs text-neutral-600', value === null && 'ring-2 ring-neutral-800 ring-offset-2')}
			onclick={() => onchange(null)}
		>
			No colour
		</button>
	{/if}
</div>
