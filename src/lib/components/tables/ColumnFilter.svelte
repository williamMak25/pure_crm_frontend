<script lang="ts">
	import { Popover, Portal } from '@skeletonlabs/skeleton-svelte';
	import type { FacetValue } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import Icon from '../ui/icon/Icon.svelte';

	// Excel-style column filter: sort A→Z / Z→A, then tick the values to show (with counts and a search box).
	// Ticking every value is the same as no filter.
	interface Props {
		label: string;
		/** Values to tick; omit for a sort-only column. */
		values?: FacetValue[];
		loading?: boolean;
		/** The values currently shown (empty = no filter). */
		selected?: string[];
		onfilter?: (values: string[]) => void;
		/** The column's sort key; `sort` is the table's current sort ("name" or "-name"). */
		sortKey?: string;
		sort?: string;
		onsort?: (sort: string) => void;
		/** Labels of the two sort directions, e.g. "Oldest first". */
		sortLabels?: [string, string];
	}
	let { label, values, loading = false, selected = [], onfilter, sortKey, sort = '', onsort, sortLabels = ['Sort A → Z', 'Sort Z → A'] }: Props = $props();

	let open = $state(false);
	let query = $state('');
	let ticked = $state<Set<string>>(new Set());
	const active = $derived(selected.length > 0 || (!!sortKey && sort.replace(/^-/, '') === sortKey));
	const shown = $derived((values ?? []).filter((v) => v.label.toLowerCase().includes(query.trim().toLowerCase())));
	const allTicked = $derived(shown.length > 0 && shown.every((v) => ticked.has(v.value)));

	function onOpenChange(next: boolean) {
		open = next;
		if (next) {
			// Start from the current filter, or everything ticked when there is none.
			ticked = new Set(selected.length ? selected : (values ?? []).map((v) => v.value));
			query = '';
		}
	}
	function toggle(value: string) {
		const next = new Set(ticked);
		if (next.has(value)) next.delete(value);
		else next.add(value);
		ticked = next;
	}
	function toggleAll() {
		const next = new Set(ticked);
		for (const v of shown) {
			if (allTicked) next.delete(v.value);
			else next.add(v.value);
		}
		ticked = next;
	}
	function apply() {
		const all = values ?? [];
		const picked = all.filter((v) => ticked.has(v.value)).map((v) => v.value);
		onfilter?.(picked.length === all.length ? [] : picked);
		open = false;
	}
	function sortBy(direction: '' | '-') {
		onsort?.(`${direction}${sortKey}`);
		open = false;
	}
</script>

<Popover {open} onOpenChange={(e) => onOpenChange(e.open)} positioning={{ placement: 'bottom-start', gutter: 6 }}>
	<Popover.Trigger
		class={cn(
			'grid size-6 place-items-center rounded hover:bg-neutral-100',
			active ? 'bg-brand-50 text-brand-600 hover:bg-brand-100' : 'text-neutral-400 hover:text-neutral-700'
		)}
		aria-label={active ? `Filter ${label} (filtered)` : `Filter ${label}`}
		title={active ? `${label}: filtered or sorted` : `Sort or filter ${label}`}
	>
		<Icon name="filter" size={14} />
	</Popover.Trigger>
	<Portal>
		<Popover.Positioner class="z-50">
			<Popover.Content class="flex w-64 flex-col gap-2 rounded-xl bg-white p-2 text-left text-sm font-normal shadow-pop">
				<Popover.Title class="sr-only">Sort and filter {label}</Popover.Title>
				{#if sortKey}
					<div class="flex flex-col">
						{#each [['', sortLabels[0]], ['-', sortLabels[1]]] as [direction, text] (direction)}
							{@const current = sort === `${direction}${sortKey}`}
							<button
								type="button"
								class={cn('flex h-9 items-center gap-2 rounded-md px-2 hover:bg-neutral-50', current ? 'text-brand-600' : 'text-neutral-700')}
								aria-pressed={current}
								onclick={() => sortBy(direction as '' | '-')}
							>
								<Icon name={direction ? 'trendingDown' : 'trendingUp'} size={16} />{text}
								{#if current}<Icon name="check" size={16} class="ml-auto" />{/if}
							</button>
						{/each}
					</div>
				{/if}
				{#if values || loading}
					{#if sortKey}<hr class="border-neutral-100" />{/if}
					<input
						bind:value={query}
						type="search"
						placeholder="Search {label.toLowerCase()}"
						aria-label="Search {label} values"
						class="h-9 rounded-md border border-neutral-200 px-2 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-50"
					/>
					<div class="scrollbar-thin flex max-h-56 flex-col overflow-y-auto">
						{#if loading}
							<p class="px-2 py-3 text-neutral-500">Loading…</p>
						{:else if !shown.length}
							<p class="px-2 py-3 text-neutral-500">No values</p>
						{:else}
							<label class="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 font-medium text-neutral-800 hover:bg-neutral-50">
								<input type="checkbox" class="size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" checked={allTicked} onchange={toggleAll} />
								(Select all)
							</label>
							{#each shown as v (v.value)}
								<label class="flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-neutral-700 hover:bg-neutral-50">
									<input type="checkbox" class="size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" checked={ticked.has(v.value)} onchange={() => toggle(v.value)} />
									<span class="min-w-0 flex-1 truncate">{v.label}</span>
									<span class="text-xs text-neutral-400 tabular-nums">{v.count}</span>
								</label>
							{/each}
						{/if}
					</div>
					<div class="flex justify-end gap-2 border-t border-neutral-100 pt-2">
						{#if selected.length}
							<button type="button" class="h-8 rounded-md px-3 text-neutral-600 hover:bg-neutral-100" onclick={() => (onfilter?.([]), (open = false))}>Clear</button>
						{/if}
						<button type="button" class="h-8 rounded-md bg-brand-600 px-3 text-white hover:bg-brand-700 disabled:opacity-50" disabled={!ticked.size || loading} onclick={apply}>
							Apply
						</button>
					</div>
				{/if}
			</Popover.Content>
		</Popover.Positioner>
	</Portal>
</Popover>
