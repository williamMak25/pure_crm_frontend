<script lang="ts">
	import { FORMS, withOptions } from '#lib/constants/forms.ts';
	import { createEmployeeOptionsQuery, createHrMutation } from '#lib/queries/hr.ts';
	import { employeeService } from '#lib/services/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { Employee, SalaryChangeInput } from '#lib/types/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import FormDrawer from '../forms/FormDrawer.svelte';
	import { todayIso } from './form';

	// "Change Salary": sets the employee's new basic salary (used by the next payroll run) and records it in
	// Salary History, approved by you. Pick the employee here unless one is given.
	interface Props {
		open: boolean;
		employee?: Employee | null;
		onclose: () => void;
	}
	let { open, employee = null, onclose }: Props = $props();

	const options = createEmployeeOptionsQuery(
		() => ui.companyId,
		() => open && !employee
	);
	const fields = $derived(
		employee
			? FORMS.salaryChange.filter((f) => f.name !== 'employeeId')
			: withOptions(FORMS.salaryChange, {
					employeeId: (options.data ?? []).map((e) => ({ label: `${e.name} (${e.employeeNo}) · ${formatMoney(e.salary)}`, value: e.id }))
				})
	);
	const change = createHrMutation(
		({ id, body }: { id: string; body: SalaryChangeInput }) => employeeService.changeSalary(id, body),
		{ success: (c) => `${c.employee}'s salary is now ${formatMoney(c.newSalary)}` }
	);
</script>

{#key `${open}-${employee?.id ?? ''}`}
	<FormDrawer
		{open}
		title={employee ? `Change Salary · ${employee.name}` : 'Change Salary'}
		{fields}
		initial={{ newSalary: employee ? String(employee.salary) : '', effectiveDate: todayIso() }}
		submitLabel="Save Salary"
		pending={change.isPending}
		onsubmit={({ employeeId, ...body }) =>
			change.mutateAsync({ id: employee?.id ?? String(employeeId), body: body as unknown as SalaryChangeInput })}
		{onclose}
	/>
{/key}
