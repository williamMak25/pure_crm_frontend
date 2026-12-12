<script lang="ts">
	import { createBusinessesQuery, createMeQuery } from '#lib/queries/dashboard.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import GlobalSearch from './GlobalSearch.svelte';
	import NotificationBell from './NotificationBell.svelte';
	import Icon from '../ui/icon/Icon.svelte';

	const businesses = createBusinessesQuery();
	const me = createMeQuery();
	let searchOpen = $state(false);

	// The app works in one company (PURE Education); the API picks it. Remember its id and name for the
	// pages that key their queries on it.
	$effect(() => {
		const name = me.data?.company;
		if (!name) return;
		ui.business = name;
		ui.companyId = businesses.data?.find((b) => b.name === name)?.id ?? name;
	});
</script>

<!-- Figma "Navbar": 84px, 540px search · bell. The account (and sign-out) is in the sidebar. -->
<header class="sticky top-0 z-20 flex h-[72px] items-center gap-3 bg-white px-4 sm:px-5 lg:h-[84px] lg:pr-6">
	<button
		type="button"
		class="grid size-10 place-items-center rounded-lg text-neutral-800 hover:bg-neutral-100 lg:hidden"
		aria-label="Open menu"
		onclick={() => (ui.mobileNavOpen = true)}
	>
		<Icon name="menu" size={22} />
	</button>


	<!-- Search and notifications sit together on the right. -->
	<div class="flex flex-1 items-center justify-end gap-2 lg:gap-3">
		<GlobalSearch bind:mobileOpen={searchOpen} />
		<button type="button" class="grid size-10 place-items-center rounded-lg text-neutral-800 hover:bg-neutral-100 md:hidden" aria-label="Search" onclick={() => (searchOpen = !searchOpen)}>
			<Icon name="search" />
		</button>
		<NotificationBell />
	</div>
</header>
