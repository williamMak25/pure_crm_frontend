<script lang="ts">
	import { untrack } from 'svelte';
	import { createListQuery } from '#lib/queries/resource.ts';
	import { createCrmPeopleQuery, createDealStatsQuery, createPipelineQuery, createSavedFilterMutations, createSavedFiltersQuery } from '#lib/queries/modules.ts';
	import { universityService } from '#lib/services/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { canBeConsultant } from '#lib/utils/permissions.ts';
	import Icon from '../ui/icon/Icon.svelte';
	import {
		DATE_GROUP_OPTIONS,
		emptyFilters,
		GROUP_OPTIONS,
		INTERVALS,
		PLATFORM_OPTIONS,
		PRESET_GROUPS,
		facets,
		groupLabel,
		searchParams,
		type ListFilter,
		type PipelineSearch,
		type Preset
	} from './pipeline-search';

	// Odoo-style search: typed text plus filter chips, and a panel with Filters, Group By and
	// Favorites. Every change goes back to the page as a new search (kept in the URL).
	interface Props {
		search: PipelineSearch;
		onchange: (next: PipelineSearch) => void;
		/** Apply a saved search (its URL query string). */
		onapply: (query: string) => void;
	}
	let { search, onchange, onapply }: Props = $props();

	let open = $state(false);
	let root = $state<HTMLElement | null>(null);
	let input = $state<HTMLInputElement | null>(null);
	let draft = $state(untrack(() => search.q));
	let draftFor = untrack(() => search.q);
	// Follow the URL when the search text changes from outside (a chip removed, a Favorite applied).
	$effect.pre(() => {
		if (search.q !== draftFor) draft = draftFor = search.q;
	});
	let typing: ReturnType<typeof setTimeout> | undefined;
	function type(value: string) {
		draft = value;
		clearTimeout(typing);
		typing = setTimeout(() => value.trim() !== search.q.trim() && onchange({ ...search, q: (draftFor = value) }), 300);
	}

	// Names for chips and the panel's pick lists. Tags and stages load once the panel opens.
	const people = createCrmPeopleQuery(() => ui.companyId);
	const universities = createListQuery(() => ({ name: 'universities', service: universityService, params: { pageSize: 100 } }));
	const allStages = createPipelineQuery(() => ui.companyId);
	const tagStats = createDealStatsQuery(
		() => ui.companyId,
		() => ({ groupBy: 'tag' }),
		() => open
	);
	const saved = createSavedFiltersQuery(() => ui.companyId, 'pipeline');
	const savedMutations = createSavedFilterMutations(() => ui.companyId, 'pipeline');

	const pickLists = $derived<{ field: ListFilter; label: string; options: { value: string; label: string }[] }[]>([
		{ field: 'owner', label: 'Sales person', options: (people.data ?? []).map((p) => ({ value: p.id, label: p.name })) },
		{
			field: 'consultant',
			label: 'Consultant',
			options: [...(people.data ?? []).filter(canBeConsultant).map((p) => ({ value: p.id, label: p.name })), { value: 'none', label: 'No consultant' }]
		},
		{
			field: 'university',
			label: 'University',
			options: [...(universities.data?.items ?? []).map((u) => ({ value: u.id, label: u.name })), { value: 'none', label: 'No university' }]
		},
		{ field: 'stage', label: 'Stage', options: (allStages.data ?? []).map((s) => ({ value: s.id, label: s.name })) },
		{ field: 'tag', label: 'Campaign ID', options: (tagStats.data?.groups ?? []).filter((g) => g.key !== 'none').map((g) => ({ value: g.key, label: g.label })) },
		{ field: 'platform', label: 'Social platform', options: PLATFORM_OPTIONS }
	]);

	function nameOf(field: ListFilter, value: string) {
		if (value === 'me') return 'Me';
		return pickLists.find((l) => l.field === field)?.options.find((o) => o.value === value)?.label ?? (field === 'tag' ? value : '…');
	}
	const chips = $derived(facets(search, nameOf));
	const anything = $derived(chips.length > 0 || search.groupBy.length > 0 || !!draft.trim());

	/* ---------- changing the search ---------- */
	const toggleValue = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
	function setFilter(field: ListFilter, values: string[]) {
		onchange({ ...search, filters: { ...search.filters, [field]: values } });
	}
	function togglePreset(p: Preset) {
		if (p.field === 'priority') onchange({ ...search, priority: search.priority === Number(p.value) ? 0 : Number(p.value) });
		else setFilter(p.field, toggleValue(search.filters[p.field], p.value));
	}
	const presetOn = (p: Preset) => (p.field === 'priority' ? search.priority === Number(p.value) : search.filters[p.field].includes(p.value));
	function removeChip(field: string) {
		if (field === 'q') onchange({ ...search, q: (draft = draftFor = '') });
		else if (field === 'priority') onchange({ ...search, priority: 0 });
		else setFilter(field as ListFilter, []);
	}
	/** Up to two groupings; picking a third replaces the second. A date field takes one interval. */
	function toggleGroup(group: string) {
		const dimension = group.split(':')[0];
		const current = search.groupBy;
		const same = current.find((g) => g.split(':')[0] === dimension);
		let next: string[];
		if (same === group) next = current.filter((g) => g !== group);
		else if (same) next = current.map((g) => (g === same ? group : g));
		else next = current.length < 2 ? [...current, group] : [current[0], group];
		onchange({ ...search, groupBy: next, view: next.length ? 'chart' : search.view });
	}
	const groupIndex = (dimension: string) => search.groupBy.findIndex((g) => g.split(':')[0] === dimension);
	function clearAll() {
		draft = draftFor = '';
		onchange({ ...search, q: '', filters: emptyFilters(), priority: 0, groupBy: [] });
		input?.focus();
	}

	/* ---------- favorites ---------- */
	let saving = $state(false);
	let saveName = $state('');
	function saveCurrent(e: SubmitEvent) {
		e.preventDefault();
		if (!saveName.trim()) return;
		savedMutations.save.mutate({ name: saveName.trim(), query: searchParams(search).toString() }, { onSuccess: () => ((saving = false), (saveName = '')) });
	}
	function applySaved(query: string) {
		onapply(query);
		open = false;
	}

	let expanded = $state<string | null>(null);
	const toggleExpand = (key: string) => (expanded = expanded === key ? null : key);

	function onwindowclick(e: MouseEvent) {
		if (open && root && !root.contains(e.target as Node)) open = false;
	}
	function onkeydown(e: KeyboardEvent) {
		// Escape closes the panel wherever focus is (a removed chip leaves it on the page).
		if (e.key === 'Escape' && open) {
			open = false;
			input?.focus();
		} else if (e.key === 'Backspace' && !draft && chips.length && e.target === input) {
			removeChip(chips[chips.length - 1].field);
		}
	}

	const row = 'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-neutral-800 hover:bg-neutral-100';
	const heading = 'flex items-center gap-2 px-2 pb-1 text-xs font-medium tracking-wide text-neutral-500 uppercase';
</script>

<svelte:window onclick={onwindowclick} {onkeydown} />

<div bind:this={root} class="relative w-full" role="search">
	<div class="flex min-h-[42px] items-stretch rounded-lg border border-neutral-200 bg-white focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-50">
		<div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 px-3 py-1.5">
			<Icon name="search" size={18} class="shrink-0 text-neutral-400" />
			{#each chips as chip (chip.field)}
				<span class="inline-flex max-w-full items-center gap-1 rounded-md bg-neutral-100 py-0.5 pr-1 pl-2 text-xs text-neutral-700">
					<span class="font-medium text-neutral-500">{chip.label}:</span>
					<span class="truncate">{chip.values}</span>
					<button type="button" class="grid size-4 place-items-center rounded text-neutral-500 hover:bg-neutral-200 hover:text-brand-600" aria-label="Remove {chip.label} filter" onclick={() => removeChip(chip.field)}>
						<Icon name="close" size={12} />
					</button>
				</span>
			{/each}
			{#each search.groupBy as group (group)}
				<span class="inline-flex items-center gap-1 rounded-md bg-brand-50 py-0.5 pr-1 pl-2 text-xs text-brand-700">
					<span class="font-medium">Group</span>{groupLabel(group)}
					<button type="button" class="grid size-4 place-items-center rounded hover:bg-brand-100" aria-label="Stop grouping by {groupLabel(group)}" onclick={() => toggleGroup(group)}>
						<Icon name="close" size={12} />
					</button>
				</span>
			{/each}
			<input
				bind:this={input}
				value={draft}
				oninput={(e) => type(e.currentTarget.value)}
				type="search"
				placeholder={chips.length ? 'Search…' : 'Search name, email, phone or link…'}
				aria-label="Search the pipeline"
				class="min-w-[8rem] flex-1 border-0 bg-transparent p-0 text-sm outline-none placeholder:text-neutral-400 focus:ring-0"
			/>
			{#if anything}
				<button type="button" class="text-xs text-neutral-500 hover:text-brand-600" onclick={clearAll}>Clear</button>
			{/if}
		</div>
		<button
			type="button"
			class={cn('grid w-11 shrink-0 place-items-center rounded-r-lg border-l border-neutral-200 text-neutral-700 hover:bg-neutral-50', open && 'bg-neutral-100')}
			aria-expanded={open}
			aria-controls="pipeline-search-panel"
			aria-label="Filters, grouping and favorites"
			onclick={() => (open = !open)}
		>
			<Icon name="chevronDown" size={18} class={cn('transition-transform', open && 'rotate-180')} />
		</button>
	</div>

	{#if open}
		<div
			id="pipeline-search-panel"
			class="absolute inset-x-0 top-full z-30 mt-1 grid max-h-[70dvh] grid-cols-1 gap-4 overflow-y-auto rounded-lg border border-neutral-200 bg-white p-3 shadow-pop md:grid-cols-3"
		>
			<!-- Filters -->
			<section aria-label="Filters" class="flex flex-col gap-1">
				<p class={heading}><Icon name="filter" size={14} />Filters</p>
				{#each PRESET_GROUPS as group, i (i)}
					{#if i}<hr class="my-1 border-neutral-100" />{/if}
					{#each group as preset (preset.field + preset.value)}
						<button type="button" class={row} aria-pressed={presetOn(preset)} onclick={() => togglePreset(preset)}>
							<Icon name="check" size={16} class={presetOn(preset) ? 'text-brand-600' : 'text-transparent'} />{preset.label}
						</button>
					{/each}
				{/each}
				<hr class="my-1 border-neutral-100" />
				{#each pickLists as list (list.field)}
					{@const chosen = search.filters[list.field]}
					<button type="button" class={row} aria-expanded={expanded === list.field} onclick={() => toggleExpand(list.field)}>
						<Icon name="chevronRight" size={16} class={cn('text-neutral-400 transition-transform', expanded === list.field && 'rotate-90')} />
						<span class="flex-1">{list.label}</span>
						{#if chosen.length}<span class="rounded-full bg-brand-50 px-1.5 text-xs text-brand-700">{chosen.length}</span>{/if}
					</button>
					{#if expanded === list.field}
						<div class="ml-6 flex max-h-56 flex-col overflow-y-auto">
							{#each list.options as option (option.value)}
								<label class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm text-neutral-700 hover:bg-neutral-50">
									<input type="checkbox" class="size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" checked={chosen.includes(option.value)} onchange={() => setFilter(list.field, toggleValue(chosen, option.value))} />
									<span class="truncate">{option.label}</span>
								</label>
							{:else}
								<p class="px-2 py-1 text-xs text-neutral-500">Nothing to pick yet.</p>
							{/each}
						</div>
					{/if}
				{/each}
			</section>

			<!-- Group By -->
			<section aria-label="Group by" class="flex flex-col gap-1 border-t border-neutral-100 pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-4">
				<p class={heading}><Icon name="activity" size={14} />Group By</p>
				<p class="px-2 pb-1 text-xs text-neutral-500">Shown in the chart. The first is the x axis, a second one splits it by colour.</p>
				{#each GROUP_OPTIONS as option (option.value)}
					{@const at = groupIndex(option.value)}
					<button type="button" class={row} aria-pressed={at >= 0} onclick={() => toggleGroup(option.value)}>
						<span class={cn('grid size-4 place-items-center rounded-full text-[10px]', at >= 0 && 'bg-brand-600 text-white')} aria-hidden="true">{at >= 0 ? at + 1 : ''}</span>{option.label}
					</button>
				{/each}
				<hr class="my-1 border-neutral-100" />
				{#each DATE_GROUP_OPTIONS as option (option.value)}
					{@const at = groupIndex(option.value)}
					<button type="button" class={row} aria-expanded={expanded === option.value} onclick={() => toggleExpand(option.value)}>
						<span class={cn('grid size-4 place-items-center rounded-full text-[10px]', at >= 0 && 'bg-brand-600 text-white')} aria-hidden="true">{at >= 0 ? at + 1 : ''}</span>
						<span class="flex-1">{option.label}</span>
						<Icon name="chevronDown" size={16} class={cn('text-neutral-400 transition-transform', expanded === option.value && 'rotate-180')} />
					</button>
					{#if expanded === option.value}
						<div class="ml-6 flex flex-col">
							{#each INTERVALS as interval (interval.value)}
								{@const value = `${option.value}:${interval.value}`}
								<button type="button" class={row} aria-pressed={search.groupBy.includes(value)} onclick={() => toggleGroup(value)}>
									<Icon name="check" size={16} class={search.groupBy.includes(value) ? 'text-brand-600' : 'text-transparent'} />{interval.label}
								</button>
							{/each}
						</div>
					{/if}
				{/each}
			</section>

			<!-- Favorites -->
			<section aria-label="Favorites" class="flex flex-col gap-1 border-t border-neutral-100 pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-4">
				<p class={heading}><Icon name="star" size={14} />Favorites</p>
				{#each saved.data ?? [] as fav (fav.id)}
					<div class="group flex items-center gap-1">
						<button type="button" class={cn(row, 'flex-1')} onclick={() => applySaved(fav.query)}>
							<Icon name="star" size={16} class="text-amber-500" /><span class="truncate">{fav.name}</span>
						</button>
						<button
							type="button"
							class="grid size-7 shrink-0 place-items-center rounded text-neutral-400 hover:bg-neutral-100 hover:text-brand-600"
							aria-label="Delete saved search {fav.name}"
							onclick={() => savedMutations.remove.mutate(fav.id)}
						>
							<Icon name="trash" size={14} />
						</button>
					</div>
				{:else}
					<p class="px-2 py-1 text-xs text-neutral-500">{saved.isPending ? 'Loading…' : 'No saved searches yet. Set filters, then save them here.'}</p>
				{/each}
				<hr class="my-1 border-neutral-100" />
				<button type="button" class={row} aria-expanded={saving} onclick={() => (saving = !saving)}>
					<Icon name="chevronDown" size={16} class={cn('text-neutral-400 transition-transform', saving && 'rotate-180')} />Save current search
				</button>
				{#if saving}
					<form class="flex flex-col gap-2 px-2 pt-1" onsubmit={saveCurrent}>
						<input
							bind:value={saveName}
							maxlength={80}
							placeholder="Name, e.g. My follow-ups this week"
							aria-label="Name of the saved search"
							class="h-[38px] rounded-md border border-neutral-200 px-3 text-sm outline-none focus:border-brand-500"
						/>
						<button type="submit" disabled={!saveName.trim() || savedMutations.save.isPending} class="h-[34px] rounded-md bg-brand-600 text-sm text-white hover:bg-brand-700 disabled:opacity-50">Save</button>
						<p class="text-xs text-neutral-500">Only you see your saved searches. Saving under an existing name replaces it.</p>
					</form>
				{/if}
			</section>
		</div>
	{/if}
</div>
