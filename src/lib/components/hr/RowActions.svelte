<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from '../ui/icon/Icon.svelte';

	// The Action column of HR tables: View, then Edit / Delete when the role may, plus any extra buttons.
	interface Props {
		label: string;
		onview?: () => void;
		onedit?: () => void;
		ondelete?: () => void;
		busy?: boolean;
		children?: Snippet;
	}
	let { label, onview, onedit, ondelete, busy = false, children }: Props = $props();
	const iconButton = 'grid size-8 place-items-center rounded text-neutral-700 hover:bg-neutral-100 hover:text-brand-600 disabled:opacity-40';
</script>

<span class="inline-flex items-center gap-1">
	{#if onview}
		<button type="button" class="inline-flex items-center gap-1.5 rounded px-1 text-neutral-700 hover:text-brand-600" onclick={onview}>
			<Icon name="eye" size={20} /> View
		</button>
	{/if}
	{@render children?.()}
	{#if onedit}
		<button type="button" class={iconButton} aria-label="Edit {label}" title="Edit" onclick={onedit}><Icon name="edit" size={18} /></button>
	{/if}
	{#if ondelete}
		<button type="button" class={iconButton} aria-label="Delete {label}" title="Delete" disabled={busy} onclick={ondelete}><Icon name="trash" size={18} /></button>
	{/if}
</span>
