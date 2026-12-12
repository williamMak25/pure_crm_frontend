<script lang="ts">
	import ExportButton from '#lib/components/hr/ExportButton.svelte';
	import HrScopeNote from '#lib/components/hr/HrScopeNote.svelte';
	import SalaryDialog from '#lib/components/hr/SalaryDialog.svelte';
	import CellValue from '#lib/components/tables/CellValue.svelte';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { salaryHistoryService } from '#lib/services/index.ts';
	import type { SalaryChange } from '#lib/types/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import { can } from '#lib/utils/permissions.ts';

	// Read-only: an entry is written whenever an employee's basic salary is set (on joining) or changed.
	const columns: Column<SalaryChange>[] = [
		{ key: 'employee', label: 'Employee' },
		{ key: 'previousSalary', label: 'Previous Salary', format: 'money', minWidth: 140 },
		{ key: 'newSalary', label: 'New Salary', format: 'money', minWidth: 140 },
		{ key: 'effectiveDate', label: 'Effective Date', format: 'date', minWidth: 120 },
		{ key: 'reason', label: 'Reason' },
		{ key: 'approvedBy', label: 'Approved By' },
		{ key: 'id', label: 'Notes', format: 'view' }
	];

	const me = createMeQuery();
	const canApprove = $derived(can(me.data, 'hr', 'approve'));
	let changing = $state(false);
	let search = $state('');
</script>

<svelte:head><title>Salary History · PURE ERP</title></svelte:head>

{#snippet cell(c: SalaryChange, col: Column<SalaryChange>)}
	{#if col.format === 'view'}
		<span class="block max-w-56 truncate text-neutral-500" title={c.notes ?? undefined}>{c.notes ?? '—'}</span>
	{:else if col.key === 'employee'}
		<span class="flex flex-col leading-tight"><span>{c.employee}</span><span class="text-xs text-neutral-500">{c.employeeNo}</span></span>
	{:else if col.key === 'previousSalary'}
		{c.previousSalary === null ? '—' : formatMoney(c.previousSalary)}
	{:else if col.key === 'newSalary'}
		<span class="font-medium text-neutral-900">{formatMoney(c.newSalary)}</span>
		{#if c.previousSalary !== null}
			{@const diff = c.newSalary - c.previousSalary}
			<span class="block text-xs {diff >= 0 ? 'text-green-600' : 'text-brand-600'}">{diff >= 0 ? '+' : '−'}{formatMoney(Math.abs(diff))}</span>
		{/if}
	{:else if col.key === 'approvedBy'}
		{c[col.key] ?? '—'}
	{:else}
		<CellValue row={c} {col} />
	{/if}
{/snippet}

{#snippet filterControls()}
	<ExportButton onexport={() => salaryHistoryService.exportExcel({ search })} />
{/snippet}

<ResourcePage
	module={MODULES.hr}
	name="salary-history"
	service={salaryHistoryService}
	{columns}
	{cell}
	{filterControls}
	onsearch={(term) => (search = term)}
	addLabel="Change Salary"
	formTitle="Change Salary"
	fields={[]}
	onadd={() => (changing = true)}
	canAdd={canApprove}
>
	{#snippet intro()}<HrScopeNote />{/snippet}
</ResourcePage>

<SalaryDialog open={changing} onclose={() => (changing = false)} />
