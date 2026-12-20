<script lang="ts">
	import { page } from '$app/state';
	import ContactProfileDialog from '#lib/components/crm/ContactProfileDialog.svelte';
	import CellValue from '#lib/components/tables/CellValue.svelte';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import { FORMS } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { contactService } from '#lib/services/index.ts';
	import type { Contact } from '#lib/types/index.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { can } from '#lib/utils/permissions.ts';

	const me = createMeQuery();

	const columns: Column<Contact>[] = [
		{ key: 'name', label: 'Contact Name' },
		{ key: 'email', label: 'Email' },
		{ key: 'phone', label: 'Phone' },
		{ key: 'pipeline', label: 'Pipeline' },
		{ key: 'owner', label: 'Assigned Owner' },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];
	// "View" opens Contact details (student details, parents / emergency contacts), shared with the pipeline card.
	let viewing = $state<Contact | null>(null);
</script>

<svelte:head><title>Contacts · PURE ERP</title></svelte:head>

{#snippet cell(row: Contact, col: Column<Contact>)}
	{#if col.key === 'pipeline'}
		{#if row.pipeline}
			<a class="inline-flex h-6 items-center rounded-md bg-blue-50 px-2 text-sm whitespace-nowrap text-blue-600 hover:underline" href="/crm/pipeline?deal={row.pipeline.dealId}" title="Open the pipeline card">
				{row.pipeline.stage}
			</a>
		{:else}
			<span class="text-sm text-neutral-400">—</span>
		{/if}
	{:else if col.format === 'view'}
		<button type="button" class="inline-flex items-center gap-1.5 rounded px-1 text-neutral-700 hover:text-brand-600" onclick={() => (viewing = row)}>
			<Icon name="eye" size={20} /> View
		</button>
	{:else}
		<CellValue {row} {col} />
	{/if}
{/snippet}

<ResourcePage
	module={MODULES.crm}
	name="contacts"
	service={contactService}
	{columns}
	addLabel="Add Contact"
	formTitle="Add New Contact"
	fields={FORMS.contact}
	canAdd={can(me.data, 'crm', 'create')}
	initialSearch={page.url.searchParams.get('q') ?? ''}
	{cell}
/>

{#if viewing}
	{#key viewing.id}
		<ContactProfileDialog contactId={viewing.id} editable={can(me.data, 'crm', 'update')} onclose={() => (viewing = null)} />
	{/key}
{/if}
