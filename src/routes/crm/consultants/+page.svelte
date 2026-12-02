<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import { queryKeys } from '#lib/queries/keys.ts';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import { FORMS } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { consultantService } from '#lib/services/index.ts';
	import type { Consultant } from '#lib/types/index.ts';

	const columns: Column<Consultant>[] = [
		{ key: 'name', label: 'Consultant Name' },
		{ key: 'country', label: 'Country' },
		{ key: 'email', label: 'Email' },
		{ key: 'company', label: 'Company' },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	// Each consultant here joins the company as a member, so they can be picked as a lead's Assigned Owner
	// and a card's "Consultant By": refresh those pickers once one is added.
	const client = useQueryClient();
</script>

<svelte:head><title>Consultants · PURE ERP</title></svelte:head>

<ResourcePage
	module={MODULES.crm}
	name="consultants"
	service={consultantService}
	{columns}
	addLabel="Add Consultant"
	formTitle="Add New Consultant"
	fields={FORMS.consultant}
	oncreated={() => client.invalidateQueries({ queryKey: queryKeys.crm.all })}
/>
