<script lang="ts">
	import FilterSelect from '#lib/components/hr/FilterSelect.svelte';
	import RowActions from '#lib/components/hr/RowActions.svelte';
	import { editPayload, initialValues } from '#lib/components/hr/form.ts';
	import FormDrawer from '#lib/components/forms/FormDrawer.svelte';
	import CellValue from '#lib/components/tables/CellValue.svelte';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import { FORMS, withOptions } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createEmployeeOptionsQuery, createHrMutation, useHrRefresh } from '#lib/queries/hr.ts';
	import { departmentService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { Department } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';

	const columns: Column<Department>[] = [
		{ key: 'name', label: 'Department Name' },
		{ key: 'head', label: 'Department Head' },
		{ key: 'employees', label: 'Employees', format: 'number' },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	const me = createMeQuery();
	const refresh = useHrRefresh();
	const canCreate = $derived(can(me.data, 'hr', 'create'));
	const canUpdate = $derived(can(me.data, 'hr', 'update'));
	const canDelete = $derived(can(me.data, 'hr', 'delete'));

	const employees = createEmployeeOptionsQuery(() => ui.companyId);
	const fields = $derived(
		withOptions(FORMS.department, { headId: (employees.data ?? []).map((e) => ({ label: `${e.name} (${e.employeeNo})`, value: e.id })) })
	);

	let status = $state('');
	const filters = $derived<Record<string, string>>(status ? { status } : {});

	let editing = $state<Department | null>(null);
	const editInitial = $derived(editing ? initialValues(fields, editing) : {});
	const update = createHrMutation(
		({ id, body }: { id: string; body: Record<string, unknown> }) => departmentService.update(id, body as Partial<Department>),
		{ success: 'Department saved', onDone: () => (editing = null) }
	);
	const remove = createHrMutation((id: string) => departmentService.remove(id), { success: 'Department deleted' });

	async function confirmDelete(department: Department) {
		const ok = await confirmAction({
			title: 'Delete department?',
			message: `${department.name} will be deleted. Its ${department.employees} employee(s) stay, without a department.`,
			confirmLabel: 'Delete department'
		});
		if (ok) remove.mutate(department.id);
	}
</script>

<svelte:head><title>Departments · PURE ERP</title></svelte:head>

{#snippet cell(department: Department, col: Column<Department>)}
	{#if col.format === 'view'}
		<RowActions
			label={department.name}
			onedit={canUpdate ? () => (editing = department) : undefined}
			ondelete={canDelete ? () => confirmDelete(department) : undefined}
			busy={remove.isPending}
		/>
	{:else if col.key === 'head'}
		{department.head ?? '—'}
	{:else}
		<CellValue row={department} {col} />
	{/if}
{/snippet}

{#snippet filterControls()}
	<FilterSelect bind:value={status} label="Status" placeholder="All statuses" options={['Active', 'Inactive']} />
{/snippet}

<ResourcePage
	module={MODULES.hr}
	name="departments"
	service={departmentService}
	{columns}
	{cell}
	{filters}
	{filterControls}
	addLabel="Add Department"
	formTitle="Add New Department"
	{fields}
	canAdd={canCreate}
	oncreated={refresh}
/>

{#key editing?.id}
	<FormDrawer
		open={!!editing}
		title="Edit Department"
		{fields}
		initial={editInitial}
		pending={update.isPending}
		onsubmit={(payload) => update.mutateAsync({ id: editing!.id, body: editPayload(fields, editInitial, payload) })}
		onclose={() => (editing = null)}
	/>
{/key}
