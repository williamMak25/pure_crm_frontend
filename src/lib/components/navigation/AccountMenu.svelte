<script lang="ts">
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { authService } from '#lib/services/index.ts';
	import Dropdown from '../ui/dropdown/Dropdown.svelte';
	import Avatar from '../ui/avatar/Avatar.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import type { UserSummary } from '#lib/types/index.ts';

	// Figma "Student Acc Popup" — opened from the sidebar account row. The app's only sign-out.
	interface Props {
		user?: UserSummary;
		collapsed?: boolean;
	}
	let { user, collapsed = false }: Props = $props();

	// Settings (User Management, Roles & Permissions) is for the Super Admin; everyone has My Profile.
	const me = createMeQuery();
	const items = $derived([
		{ value: 'profile', label: 'My Profile', icon: 'user' as const },
		...(me.data?.isCompanySuperAdmin ? [{ value: 'settings', label: 'Settings', icon: 'settings' as const }] : []),
		{ value: 'logout', label: 'Log out', icon: 'logout' as const, danger: true }
	]);

	let signingOut = false;
	async function signOut() {
		if (signingOut) return;
		signingOut = true;
		try {
			await authService.logout();
		} catch {
			toast.error('Could not reach the server, signing out on this device anyway');
		} finally {
			// Full reload: drops every cached query from this session.
			window.location.assign('/login');
		}
	}

	function onselect(v: string) {
		if (v === 'profile') goto('/settings/profile');
		else if (v === 'settings') goto('/settings/users');
		else if (v === 'logout') signOut();
	}
</script>

<Dropdown {items} {onselect} placement="right-start" triggerClass="flex w-full items-center gap-2 rounded-lg py-1 text-left hover:bg-neutral-50" triggerLabel="Account menu">
	{#snippet trigger()}
		<Avatar src={user?.avatar} name={user?.name ?? 'User'} size={44} />
		{#if !collapsed}
			<span class="flex min-w-0 flex-1 flex-col gap-[3px]">
				<span class="truncate text-sm font-medium text-neutral-800">{user?.name ?? '—'}</span>
				<span class="truncate text-xs text-neutral-500">{user?.role ?? ''} Account</span>
			</span>
			<Icon name="chevronRight" class="text-neutral-800" />
		{/if}
	{/snippet}
</Dropdown>
