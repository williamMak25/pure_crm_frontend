<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import PageHeader from '#lib/components/layout/PageHeader.svelte';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// Figma: each settings page has its own title (the sidebar submenu replaces the old tab bar).
	// The user detail page has a back button instead of a title.
	const HEADERS: Record<string, { title: string; description: string }> = {
		'/settings/users': {
			title: 'User Management',
			description: 'Members of PURE Education and their roles.'
		},
		'/settings/roles': {
			title: 'Roles & Permissions',
			description: 'Create user roles and control access to ERP modules and actions.'
		},
		'/settings/profile': {
			title: 'My Profile',
			description: 'Your account: your details and password.'
		}
	};
	const header = $derived(HEADERS[page.url.pathname]);

	// User Management and Roles & Permissions are for the Super Admin only; everyone else gets My Profile.
	const me = createMeQuery();
	const superAdminPage = $derived(/^\/settings\/(users|roles)(\/|$)/.test(page.url.pathname));
	const allowed = $derived(!superAdminPage || !me.data || me.data.isCompanySuperAdmin);
	$effect(() => {
		if (!allowed) goto('/settings/profile', { replace: true });
	});
</script>

<div class="flex flex-col gap-4">
	{#if header}<PageHeader title={header.title} description={header.description} divider />{/if}
	{#if allowed}{@render children()}{/if}
</div>
