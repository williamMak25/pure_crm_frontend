<script lang="ts">
	import EmployeeDialog from '#lib/components/hr/EmployeeDialog.svelte';
	import FilterSelect from '#lib/components/hr/FilterSelect.svelte';
	import RowActions from '#lib/components/hr/RowActions.svelte';
	import SalaryDialog from '#lib/components/hr/SalaryDialog.svelte';
	import { editPayload, initialValues } from '#lib/components/hr/form.ts';
	import FormDrawer from '#lib/components/forms/FormDrawer.svelte';
	import CellValue from '#lib/components/tables/CellValue.svelte';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import { FORMS, withOptions } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createDepartmentOptionsQuery, createHrMutation, useHrRefresh } from '#lib/queries/hr.ts';
	import { employeeService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { Employee } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';

	const columns: Column<Employee>[] = [
		{ key: 'employeeNo', label: 'Employee ID' },
		{ key: 'name', label: 'Name' },
		{ key: 'department', label: 'Department' },
		{ key: 'position', label: 'Position' },
		{ key: 'joinDate', label: 'Join Date', format: 'date', minWidth: 120 },
		{ key: 'salary', label: 'Basic Salary', format: 'money', minWidth: 130 },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	const me = createMeQuery();
	const refresh = useHrRefresh();
	const canCreate = $derived(can(me.data, 'hr', 'create'));
	const canUpdate = $derived(can(me.data, 'hr', 'update'));
	const canDelete = $derived(can(me.data, 'hr', 'delete'));
	const canApprove = $derived(can(me.data, 'hr', 'approve'));

	const departments = createDepartmentOptionsQuery(() => ui.companyId);
	const departmentOptions = $derived((departments.data ?? []).map((d) => ({ label: d.name, value: d.id })));
	const addFields = $derived(withOptions(FORMS.employee, { departmentId: departmentOptions }));
	// The salary changes through "Change Salary", so it is recorded in Salary History.
	const editFields = $derived(addFields.filter((f) => f.name !== 'salary'));

	let department = $state('');
	let status = $state('');
	const filters = $derived({ ...(department && { department }), ...(status && { status }) });

	let viewing = $state<Employee | null>(null);
	let editing = $state<Employee | null>(null);
	let salaryFor = $state<Employee | null>(null);
	const editInitial = $derived(editing ? initialValues(editFields, editing) : {});

	const update = createHrMutation(
		({ id, body }: { id: string; body: Record<string, unknown> }) => employeeService.update(id, body as Partial<Employee>),
		{ success: 'Employee saved', onDone: () => (editing = null) }
	);
	const remove = createHrMutation((id: string) => employeeService.remove(id), { success: 'Employee deleted' });

	async function confirmDelete(employee: Employee) {
		const ok = await confirmAction({
			title: 'Delete employee?',
			message: `${employee.name} and their attendance, leave and salary history will be deleted. Employees with payroll can't be deleted: set them Inactive instead.`,
			confirmLabel: 'Delete employee'
		});
		if (ok) remove.mutate(employee.id, { onSuccess: () => (viewing = null) });
	}
</script>

<svelte:head><title>Employees · PURE ERP</title></svelte:head>

{#snippet cell(employee: Employee, col: Column<Employee>)}
	{#if col.format === 'view'}
		<RowActions
			label={employee.name}
			onview={() => (viewing = employee)}
			onedit={canUpdate ? () => (editing = employee) : undefined}
			ondelete={canDelete ? () => confirmDelete(employee) : undefined}
			busy={remove.isPending}
		/>
	{:else}
		<CellValue row={employee} {col} />
	{/if}
{/snippet}

{#snippet filterControls()}
	<FilterSelect bind:value={department} label="Department" placeholder="All departments" options={departmentOptions} />
	<FilterSelect bind:value={status} label="Status" placeholder="All statuses" options={['Active', 'On Leave', 'Inactive']} />
{/snippet}

<ResourcePage
	module={MODULES.hr}
	name="employees"
	service={employeeService}
	{columns}
	{cell}
	{filters}
	{filterControls}
	onview={(employee) => (viewing = employee)}
	addLabel="Add Employee"
	formTitle="Add New Employee"
	fields={addFields}
	canAdd={canCreate}
	oncreated={refresh}
/>

<EmployeeDialog
	employee={viewing}
	onclose={() => (viewing = null)}
	onedit={canUpdate && viewing ? () => ((editing = viewing), (viewing = null)) : undefined}
	onsalary={canApprove && viewing ? () => ((salaryFor = viewing), (viewing = null)) : undefined}
	ondelete={canDelete && viewing ? () => confirmDelete(viewing!) : undefined}
/>

{#key editing?.id}
	<FormDrawer
		open={!!editing}
		title="Edit Employee"
		fields={editFields}
		initial={editInitial}
		pending={update.isPending}
		onsubmit={(payload) => update.mutateAsync({ id: editing!.id, body: editPayload(editFields, editInitial, payload) })}
		onclose={() => (editing = null)}
	/>
{/key}

<SalaryDialog open={!!salaryFor} employee={salaryFor} onclose={() => (salaryFor = null)} />
