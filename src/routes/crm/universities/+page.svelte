<script lang="ts">
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import type { Column } from '#lib/components/tables/types.ts';
	import { FORMS } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { universityService } from '#lib/services/index.ts';
	import type { University } from '#lib/types/index.ts';

	const columns: Column<University>[] = [
		{ key: 'name', label: 'University Name' },
		{ key: 'country', label: 'Country' },
		{ key: 'phone', label: 'Phone Number' },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];
	// Deleting is for Super Admins only (the API checks it too).
	const me = createMeQuery();
</script>

<svelte:head><title>Universities · PURE ERP</title></svelte:head>

<ResourcePage
	module={MODULES.crm}
	name="universities"
	service={universityService}
	canDelete={!!me.data?.isCompanySuperAdmin}
	rowLabel={(row) => row.name}
	{columns}
	addLabel="Add University"
	formTitle="Add New University"
	fields={FORMS.university}
/>
