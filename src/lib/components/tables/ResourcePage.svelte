<script lang="ts" generics="T extends { id: string }">
	import { untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import type { FormField } from '#lib/constants/forms.ts';
	import type { ModuleTab } from '#lib/constants/navigation.ts';
	import { createCreateMutation, createDeleteMutation } from '#lib/queries/resource.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import type { ResourceService } from '#lib/services/resource.service.ts';
	import FormDrawer from '../forms/FormDrawer.svelte';
	import ModuleLayout from '../layout/ModuleLayout.svelte';
	import Button from '../ui/button/Button.svelte';
	import RecordDetailModal from './RecordDetailModal.svelte';
	import ResourceTable from './ResourceTable.svelte';
	import type { Column } from './types';

	/**
	 * A complete tabbed list screen: module header + tabs + "Add …" button,
	 * searchable/paginated table and the matching "Add New …" drawer.
	 * Used by CRM, Sales, Invoices, Finance and HR tabs.
	 */
	interface Props {
		module: { title: string; description: string; tabs: ModuleTab[] };
		name: string;
		service: ResourceService<T, any>;
		columns: Column<T>[];
		addLabel: string;
		formTitle: string;
		fields: FormField[];
		rowHref?: (row: T) => string;
		onview?: (row: T) => void;
		cell?: Snippet<[T, Column<T>]>;
		headerCell?: Snippet<[Column<T>]>;
		filters?: Record<string, string | string[]>;
		filterControls?: Snippet;
		/** Hide "Add …" for roles that cannot create (the API refuses them too). */
		canAdd?: boolean;
		/** Pre-fill the table search, e.g. from `?q=` when coming from the navbar search. */
		initialSearch?: string;
		/** Shown above the table, e.g. a note on what the table includes. */
		intro?: Snippet;
		/** The table's search term whenever it changes. */
		onsearch?: (term: string) => void;
		/** Open the page's own form instead of the generic "Add New …" drawer. */
		onadd?: () => void;
		/** After the generic drawer created a record, e.g. to refresh other caches. */
		oncreated?: (row: T) => void;
		/** Show a delete button in each row (e.g. Super Admin only); `rowLabel` names the row in the confirm. */
		canDelete?: boolean;
		rowLabel?: (row: T) => string;
	}

	let {
		module,
		name,
		service,
		columns,
		addLabel,
		formTitle,
		fields,
		rowHref,
		onview,
		cell,
		headerCell,
		filters,
		filterControls,
		canAdd = true,
		initialSearch = '',
		onsearch,
		intro,
		onadd,
		oncreated,
		canDelete = false,
		rowLabel
	}: Props = $props();

	let formOpen = $state(false);
	let viewing = $state<T | null>(null);
	// Each route mounts its own ResourcePage, so these props are fixed for its lifetime.
	const what = untrack(() => formTitle.replace('Add New ', ''));
	const remove = untrack(() => createDeleteMutation(name, service, `${what} deleted`));
	async function confirmDelete(row: T) {
		const label = rowLabel?.(row) ?? `This ${what.toLowerCase()}`;
		if (await confirmAction({ title: `Delete ${what.toLowerCase()}?`, message: `${label} will be deleted. This can't be undone.`, confirmLabel: 'Delete' }))
			remove.mutate(row.id);
	}
	const create = untrack(() =>
		createCreateMutation(name, service, { successMessage: `${formTitle.replace('Add New ', '')} added`, onSuccess: oncreated })
	);
</script>

<ModuleLayout title={module.title} description={module.description} tabs={module.tabs}>
	{#snippet action()}
		{#if canAdd}<Button size="lg" icon="plus" onclick={() => (onadd ? onadd() : (formOpen = true))}>{addLabel}</Button>{/if}
	{/snippet}

	{@render intro?.()}
	<ResourceTable {name} {service} {columns} caption={addLabel.replace('Add ', '') + ' list'} {rowHref} {initialSearch} {onsearch}
		onview={onview ?? ((r) => (viewing = r))}
		ondelete={canDelete ? confirmDelete : undefined}
		{cell}
		{headerCell}
		{filters}
		{filterControls}
	/>
</ModuleLayout>

<RecordDetailModal row={viewing} {columns} title={formTitle.replace('Add New ', '') + ' Details'} onclose={() => (viewing = null)} />

<FormDrawer
	bind:open={formOpen}
	title={formTitle}
	{fields}
	pending={create.isPending}
	onsubmit={(payload) => create.mutateAsync(payload)}
	onclose={() => (formOpen = false)}
/>
