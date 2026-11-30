<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createCrmSearchQuery } from '#lib/queries/modules.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { SearchHit } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { debounced } from '#lib/utils/debounce.svelte.ts';
	import { can } from '#lib/utils/permissions.ts';
	import Icon from '../ui/icon/Icon.svelte';
	import Spinner from '../ui/spinner/Spinner.svelte';

	// Navbar search over CRM records: pipeline cards, leads and students (Contact List), by name,
	// email, phone or social link. One request per pause in typing (GET /crm/search).
	let { mobileOpen = $bindable(false) }: { mobileOpen?: boolean } = $props();

	const me = createMeQuery();
	const allowed = $derived(can(me.data, 'crm', 'read'));
	let q = $state('');
	let open = $state(false);
	let active = $state(0);
	let input = $state<HTMLInputElement | null>(null);
	// Closing on blur waits a moment (so a click on a result lands); focusing or typing again cancels it.
	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	const keepOpen = () => {
		clearTimeout(closeTimer);
		open = true;
	};
	const term = debounced(() => q.trim(), 250);
	const results = createCrmSearchQuery(() => ui.companyId, () => term.current, () => allowed && open);

	const GROUPS: { kind: SearchHit['kind']; label: string; icon: 'board' | 'user' | 'contacts' }[] = [
		{ kind: 'deal', label: 'Pipeline', icon: 'board' },
		{ kind: 'lead', label: 'Leads', icon: 'user' },
		{ kind: 'contact', label: 'Contacts', icon: 'contacts' }
	];
	// Only show results for what is typed now, never a previous term's.
	const fresh = $derived(results.data && results.data.query === term.current ? results.data.hits : null);
	const hits = $derived(fresh ? GROUPS.flatMap((g) => fresh.filter((h) => h.kind === g.kind)) : []);
	const typing = $derived(q.trim() !== term.current || (results.isFetching && !fresh));
	const tooShort = $derived(q.trim().length < 2);

	function go(hit: SearchHit) {
		open = mobileOpen = false;
		q = '';
		input?.blur();
		if (hit.kind === 'deal' && hit.dealId) goto(`/crm/pipeline?deal=${hit.dealId}`);
		else goto(`/crm/${hit.kind === 'lead' ? 'leads' : 'contacts'}?q=${encodeURIComponent(hit.name)}`);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			open = false;
			mobileOpen = false;
			input?.blur();
		} else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
			e.preventDefault();
			open = true;
			active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
			document.getElementById(`search-hit-${active}`)?.scrollIntoView({ block: 'nearest' });
		}
	}

	$effect(() => {
		if (mobileOpen) input?.focus();
	});
</script>

<form
	role="search"
	class={cn(
		'w-full max-w-[540px] md:relative md:block',
		mobileOpen ? 'absolute inset-x-0 top-full block border-b border-neutral-200 bg-white p-3 shadow-sm' : 'hidden'
	)}
	onsubmit={(e) => {
		e.preventDefault();
		const hit = hits[active] ?? hits[0];
		if (hit) go(hit);
	}}
>
	<label class="flex h-[42px] items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-50">
		<Icon name="search" class="shrink-0 text-neutral-400" />
		<span class="sr-only">Search leads, contacts and pipeline deals</span>
		<input
			bind:this={input}
			bind:value={q}
			type="search"
			role="combobox"
			aria-expanded={open}
			aria-controls="global-search-results"
			aria-autocomplete="list"
			aria-activedescendant={open && hits[active] ? `search-hit-${active}` : undefined}
			autocomplete="off"
			placeholder="Search leads, contacts, or pipeline deals…"
			class={cn(
				'w-full border-0 bg-transparent p-0 text-sm outline-none placeholder:text-neutral-400 focus:ring-0',
				mobileOpen && '[&::-webkit-search-cancel-button]:hidden'
			)}
			onfocus={keepOpen}
			oninput={() => (keepOpen(), (active = 0))}
			onblur={() => (closeTimer = setTimeout(() => (open = false), 150))}
			{onkeydown}
		/>
		{#if allowed && !tooShort && typing}<Spinner size={16} class="shrink-0 text-neutral-400" />{/if}
		{#if mobileOpen}
			<button type="button" class="shrink-0 text-neutral-500 md:hidden" aria-label="Close search" onclick={() => ((mobileOpen = false), (q = ''))}>
				<Icon name="close" size={18} />
			</button>
		{/if}
	</label>

	{#if open}
		<div
			id="global-search-results"
			role="listbox"
			aria-label="Search results"
			tabindex="-1"
			class="absolute inset-x-3 top-full z-30 mt-1 max-h-[420px] overflow-y-auto rounded-lg border border-neutral-200 bg-white p-1.5 shadow-pop md:inset-x-0"
			onmousedown={(e) => e.preventDefault()}
		>
			{#if !allowed}
				<p class="px-3 py-3 text-sm text-neutral-500">Search covers CRM records, which your role can't view in {ui.business}.</p>
			{:else if tooShort}
				<p class="px-3 py-3 text-sm text-neutral-500">
					Type at least 2 characters. Finds <span class="text-neutral-700">leads</span>, <span class="text-neutral-700">contacts</span> and
					<span class="text-neutral-700">pipeline deals</span> by name, email, phone or social link.
				</p>
			{:else if results.isError}
				<p class="px-3 py-3 text-sm text-brand-600">Search failed: {results.error.message}</p>
			{:else if !fresh}
				<p class="flex items-center gap-2 px-3 py-3 text-sm text-neutral-500"><Spinner size={14} />Searching…</p>
			{:else if !hits.length}
				<div class="px-3 py-3 text-sm">
					<p class="text-neutral-700">No leads, contacts or deals match “{term.current}”.</p>
					<p class="mt-1 text-xs text-neutral-500">Try part of a name, an email, a phone number or a social link.</p>
				</div>
			{:else}
				{#each GROUPS as group (group.kind)}
					{@const items = hits.filter((h) => h.kind === group.kind)}
					{#if items.length}
						<p class="px-3 pt-2 pb-1 text-xs font-medium tracking-wide text-neutral-500 uppercase">{group.label}</p>
						{#each items as hit (hit.kind + hit.id)}
							{@const index = hits.indexOf(hit)}
							<div
								id="search-hit-{index}"
								role="option"
								tabindex="-1"
								aria-selected={index === active}
								class={cn('flex cursor-pointer items-center gap-3 rounded-md px-3 py-2', index === active ? 'bg-neutral-100' : 'hover:bg-neutral-50')}
								onmouseenter={() => (active = index)}
								onclick={() => go(hit)}
								onkeydown={(e) => e.key === 'Enter' && go(hit)}
							>
								<Icon name={group.icon} size={16} class="shrink-0 text-neutral-400" />
								<span class="flex min-w-0 flex-col">
									<span class="truncate text-sm text-neutral-800">{hit.name}</span>
									{#if hit.detail}<span class="truncate text-xs text-neutral-500">{hit.detail}</span>{/if}
								</span>
							</div>
						{/each}
					{/if}
				{/each}
			{/if}
		</div>
	{/if}
</form>
