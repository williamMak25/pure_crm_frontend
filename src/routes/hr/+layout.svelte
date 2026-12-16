<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { MODULE_TABS } from '#lib/constants/navigation.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { can } from '#lib/utils/permissions.ts';
	import type { LayoutProps } from './$types';

	// HR tabs a role can't use (Employee, Performance, Reviews without HR access) send them to Attendance.
	let { children }: LayoutProps = $props();
	const me = createMeQuery();
	const allowed = $derived.by(() => {
		if (!me.data) return true;
		const tab = MODULE_TABS.hr.find((t) => page.url.pathname.startsWith(t.href));
		return !tab?.requires || can(me.data, tab.requires.module, tab.requires.action);
	});
	$effect(() => {
		if (!allowed) goto('/hr/attendance', { replace: true });
	});
</script>

{#if allowed}{@render children()}{/if}
