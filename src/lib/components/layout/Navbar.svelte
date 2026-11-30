<script lang="ts">
	import { useSwitchCompany } from '#lib/queries/company.ts';
	import { createBusinessesQuery, createMeQuery } from '#lib/queries/dashboard.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import Dropdown from '../ui/dropdown/Dropdown.svelte';
	import GlobalSearch from './GlobalSearch.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';

	const businesses = createBusinessesQuery();
	const me = createMeQuery();
	let searchOpen = $state(false);

	const switchCompany = useSwitchCompany();
	const items = $derived((businesses.data ?? []).map((b) => ({ value: b.id, label: b.name })));

	// Keep the switcher on a company the user belongs to: the remembered one, else the one the API
	// picked for this session (`me.company`), else the first. Matching by id also follows renames.
	$effect(() => {
		const list = businesses.data;
		if (!list?.length || (!ui.companyId && !me.data)) return; // first visit: wait for the API's pick
		const current =
			list.find((b) => b.id === ui.companyId) ??
			(ui.companyId ? undefined : list.find((b) => b.name === me.data?.company)) ??
			list[0];
		if (ui.companyId && current.id !== ui.companyId) switchCompany(current);
		else {
			ui.companyId = current.id;
			ui.business = current.name;
		}
	});
</script>

<!-- Figma "Navbar": 84px, company switcher · 540px search · bell. The account (and sign-out) is in the sidebar. -->
<header class="sticky top-0 z-20 flex h-[72px] items-center gap-3 bg-white px-4 sm:px-5 lg:h-[84px] lg:pr-6">
	<button
		type="button"
		class="grid size-10 place-items-center rounded-lg text-neutral-800 hover:bg-neutral-100 lg:hidden"
		aria-label="Open menu"
		onclick={() => (ui.mobileNavOpen = true)}
	>
		<Icon name="menu" size={22} />
	</button>

	{#if businesses.isPending}
		<Skeleton width="174px" height="42px" rounded="lg" />
	{:else}
		<Dropdown
			{items}
			selected={ui.companyId}
			placement="bottom-start"
			onselect={(id) => {
				const company = businesses.data?.find((b) => b.id === id);
				if (company) switchCompany(company);
			}}
			triggerLabel="Switch company"
			triggerClass="flex h-[42px] w-[150px] items-center justify-between gap-2 rounded-lg border border-neutral-200 px-3 text-md text-neutral-800 hover:bg-neutral-50 sm:w-[174px]"
		>
			{#snippet trigger()}
				<span class="truncate">{ui.business}</span>
				<Icon name="chevronDown" class="text-brand-600" />
			{/snippet}
		</Dropdown>
	{/if}

	<!-- Search and notifications sit together on the right. -->
	<div class="flex flex-1 items-center justify-end gap-2 lg:gap-3">
		<GlobalSearch bind:mobileOpen={searchOpen} />
		<button type="button" class="grid size-10 place-items-center rounded-lg text-neutral-800 hover:bg-neutral-100 md:hidden" aria-label="Search" onclick={() => (searchOpen = !searchOpen)}>
			<Icon name="search" />
		</button>
		<button type="button" class="relative grid size-10 place-items-center rounded-lg text-neutral-800 hover:bg-neutral-100" aria-label="Notifications, 1 unread">
			<Icon name="bell" />
			<span class="absolute top-2 right-2.5 size-2 rounded-full border border-white bg-brand-600"></span>
		</button>
	</div>
</header>
