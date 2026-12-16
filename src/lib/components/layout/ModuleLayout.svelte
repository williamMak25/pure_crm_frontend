<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ModuleTab } from '#lib/constants/navigation.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { can } from '#lib/utils/permissions.ts';
	import LinkTabs from '../ui/tabs/LinkTabs.svelte';
	import PageHeader from './PageHeader.svelte';

	// Shared frame for tabbed modules (CRM, Sales, Invoices, Finance, HR):
	// title + description, divider, tab bar with a primary action, then content.
	interface Props {
		title: string;
		description: string;
		tabs: ModuleTab[];
		action?: Snippet;
		children: Snippet;
	}
	let { title, description, tabs, action, children }: Props = $props();
	// Tabs a role can't use are hidden (e.g. HR's Employee and Attendance for people without HR access).
	const me = createMeQuery();
	const visible = $derived(tabs.filter((t) => !t.requires || can(me.data, t.requires.module, t.requires.action)));
</script>

<div class="flex flex-col gap-4">
	<PageHeader {title} {description} divider />
	<div class="flex flex-col gap-3 rounded-lg bg-white p-2.5 sm:flex-row sm:items-center sm:justify-between">
		<LinkTabs tabs={visible} />
		{#if action}<div class="shrink-0">{@render action()}</div>{/if}
	</div>
	{@render children()}
</div>
