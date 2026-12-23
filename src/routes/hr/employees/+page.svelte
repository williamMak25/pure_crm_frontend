<script lang="ts">
	import EmployeeDialog from '#lib/components/hr/EmployeeDialog.svelte';
	import FilterSelect from '#lib/components/hr/FilterSelect.svelte';
	import HrScopeNote from '#lib/components/hr/HrScopeNote.svelte';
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
	import { toast } from 'svelte-sonner';
	import TempPasswordModal from '#lib/components/settings/TempPasswordModal.svelte';
	import { createEmployeeAccountsQuery, createHrMutation } from '#lib/queries/hr.ts';
	import { createRolesQuery } from '#lib/queries/modules.ts';
	import { employeeService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { Employee } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';

	const columns: Column<Employee>[] = [
		{ key: 'employeeNo', label: 'Employee ID' },
		{ key: 'name', label: 'Name' },
		{ key: 'email', label: 'Email' },
		{ key: 'position', label: 'Position' },
		{ key: 'joinDate', label: 'Join Date', format: 'date', minWidth: 120 },
		{ key: 'salary', label: 'Basic Salary', format: 'money', minWidth: 130 },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	const me = createMeQuery();
	const canCreate = $derived(can(me.data, 'hr', 'create'));
	const canUpdate = $derived(can(me.data, 'hr', 'update'));
	const canDelete = $derived(can(me.data, 'hr', 'delete'));
	const canApprove = $derived(can(me.data, 'hr', 'approve'));

	let viewing = $state<Employee | null>(null);
	let editing = $state<Employee | null>(null);

	// "Login Account": a company member who then sees their own HR records, or a new Marketing login made from the
	// employee's name, email and phone. Every account is listed with its email; ones already linked to another
	// employee are shown greyed out with that employee's name.
	const NEW_LOGIN = 'new';
	const accounts = createEmployeeAccountsQuery(
		() => ui.companyId,
		() => canCreate || canUpdate
	);
	const accountOptions = (own?: string, offerNew = true) => [
		...(offerNew && canCreate ? [{ label: '+ Create new login', value: NEW_LOGIN }] : []),
		...(accounts.data ?? []).map((a) => {
			const taken = !!a.employeeId && a.employeeId !== own;
			return { label: `${a.name} (${a.email})${taken ? ` · linked to ${a.employee}` : ''}`, value: a.id, disabled: taken };
		})
	];
	// "Login Role" for a new login: Marketing unless someone who may add users (Setting · Create) picks another.
	const canPickRole = $derived(!!me.data && (me.data.isSuperuser || can(me.data, 'settings', 'create')));
	const roles = createRolesQuery();
	const roleOptions = $derived(
		(canPickRole ? (roles.data ?? []) : [])
			.filter((r) => !r.isSystem || me.data?.isCompanySuperAdmin)
			.map((r) => ({ label: r.name, value: r.id }))
	);
	const withRoles = (fields: typeof FORMS.employee) =>
		canPickRole ? withOptions(fields, { loginRoleId: roleOptions }) : fields.filter((f) => f.name !== 'loginRoleId');
	const addFields = $derived(withRoles(withOptions(FORMS.employee, { userId: accountOptions() })));
	// The salary changes through "Change Salary", so it is recorded in Salary History.
	const editFields = $derived(
		withRoles(withOptions(FORMS.employee, { userId: accountOptions(editing?.id, !editing?.userId) }))
			.filter((f) => f.name !== 'salary')
			.map((f) => (f.name === 'userId' ? { ...f, placeholder: 'No login account' } : f))
	);

	let adding = $state(false);
	let password = $state<{ user: { name: string; email: string }; temporaryPassword: string | null; emailed: boolean; emailProblem: string | null } | null>(null);
	const create = createHrMutation((body: Record<string, unknown>) => employeeService.create(body as Partial<Employee>), {
		success: (e) => `${e.name} added`
	});
	const login = createHrMutation(({ id, roleId }: { id: string; roleId?: string }) => employeeService.createLogin(id, roleId), {
		onDone: (r) => {
			if (r.temporaryPassword)
				password = { user: { name: r.name, email: r.email }, temporaryPassword: r.temporaryPassword, emailed: r.emailed, emailProblem: r.emailProblem };
			else toast.success(`${r.employee.name} is linked to the existing account ${r.email}`);
		}
	});

	/** Split "Create a new login" (and its role) off a form payload; it needs the employee's email. */
	function takeNewLogin(body: Record<string, unknown>, email: unknown): false | { roleId?: string } {
		const roleId = body.loginRoleId ? String(body.loginRoleId) : undefined;
		delete body.loginRoleId;
		if (body.userId !== NEW_LOGIN) return false;
		delete body.userId;
		if (!email) {
			toast.error('Add the employee\'s email to create their login: it is their sign-in name.');
			throw new Error('email required');
		}
		return { roleId };
	}
	/** The employee is saved either way; a failed login can be created again from their View. */
	async function createLogin(employee: Employee, roleId?: string) {
		try {
			await login.mutateAsync({ id: employee.id, roleId });
		} catch {
			/* the mutation toasts the error */
		}
	}
	function loginFromView() {
		const employee = viewing!;
		viewing = null;
		createLogin(employee);
	}
	async function submitAdd(payload: Record<string, string | number>) {
		const body: Record<string, unknown> = { ...payload };
		const wantsLogin = takeNewLogin(body, body.email);
		const employee = await create.mutateAsync(body);
		adding = false;
		if (wantsLogin) await createLogin(employee, wantsLogin.roleId);
	}
	async function submitEdit(payload: Record<string, string | number>) {
		const body: Record<string, unknown> = editPayload(editFields, editInitial, payload);
		const wantsLogin = takeNewLogin(body, payload.email);
		const employee = await update.mutateAsync({ id: editing!.id, body });
		if (wantsLogin) await createLogin(employee, wantsLogin.roleId);
	}

	let status = $state('');
	const filters = $derived<Record<string, string>>(status ? { status } : {});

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
	onadd={() => (adding = true)}
>
	{#snippet intro()}<HrScopeNote />{/snippet}
</ResourcePage>

<EmployeeDialog
	employee={viewing}
	onclose={() => (viewing = null)}
	onedit={canUpdate && viewing ? () => ((editing = viewing), (viewing = null)) : undefined}
	onsalary={canApprove && viewing ? () => ((salaryFor = viewing), (viewing = null)) : undefined}
	ondelete={canDelete && viewing ? () => confirmDelete(viewing!) : undefined}
	oncreatelogin={canCreate && viewing && !viewing.userId ? loginFromView : undefined}
/>

{#key editing?.id}
	<FormDrawer
		open={!!editing}
		title="Edit Employee"
		fields={editFields}
		initial={editInitial}
		pending={update.isPending}
		onsubmit={submitEdit}
		onclose={() => (editing = null)}
	/>
{/key}

<SalaryDialog open={!!salaryFor} employee={salaryFor} onclose={() => (salaryFor = null)} />

{#key adding}
	<FormDrawer open={adding} title="Add New Employee" fields={addFields} initial={{ status: 'Active' }} pending={create.isPending || login.isPending} onsubmit={submitAdd} onclose={() => (adding = false)} />
{/key}

<TempPasswordModal result={password} title="Login created" onclose={() => (password = null)} />
