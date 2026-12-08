<script lang="ts" generics="T extends { id: string }">
	import SocialLink from '../crm/SocialLink.svelte';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import { formatDate, formatMoney, formatNumber } from '#lib/utils/format.ts';
	import type { Column } from './types';

	// A table cell's value shown by its column's format. DataTable uses it; a page's `cell` snippet can fall back to it.
	let { row, col }: { row: T; col: Column<T> } = $props();
	const value = $derived(row[col.key]);
</script>

{#if col.format === 'status'}
	<StatusBadge status={String(value)} />
{:else if col.format === 'money'}
	{formatMoney(Number(value))}
{:else if col.format === 'number'}
	{formatNumber(Number(value))}
{:else if col.format === 'date'}
	{formatDate(value as string | null)}
{:else if col.format === 'link'}
	<SocialLink href={value as string | null} class="max-w-56" />
{:else}
	{value ?? ''}
{/if}
