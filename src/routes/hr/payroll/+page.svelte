<script lang="ts">
	import ExportButton from '#lib/components/hr/ExportButton.svelte';
	import FilterSelect from '#lib/components/hr/FilterSelect.svelte';
	import HrScopeNote from '#lib/components/hr/HrScopeNote.svelte';
	import PayDialog from '#lib/components/hr/PayDialog.svelte';
	import RowActions from '#lib/components/hr/RowActions.svelte';
	import { editPayload, initialValues, monthLabel, monthOf } from '#lib/components/hr/form.ts';
	import FormDrawer from '#lib/components/forms/FormDrawer.svelte';
	import ModuleLayout from '#lib/components/layout/ModuleLayout.svelte';
	import CellValue from '#lib/components/tables/CellValue.svelte';
	import ResourceTable from '#lib/components/tables/ResourceTable.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import Button from '#lib/components/ui/button/Button.svelte';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import { FORMS } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createHrMutation, createPayrollSummaryQuery } from '#lib/queries/hr.ts';
	import { payrollService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import type { PayrollRecord } from '#lib/types/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import { can } from '#lib/utils/permissions.ts';

	// Payroll for one month: "Run Payroll" adds a Pending line per active employee (basic salary, minus unpaid
	// leave and absences); HR adjusts allowances, overtime, bonus and deductions, then an approver marks them paid.
	const columns: Column<PayrollRecord>[] = [
		{ key: 'employee', label: 'Employee' },
		{ key: 'basic', label: 'Basic Salary', format: 'money', minWidth: 130 },
		{ key: 'allowance', label: 'Allowances', format: 'money', minWidth: 120 },
		{ key: 'overtime', label: 'Overtime', format: 'money', minWidth: 120 },
		{ key: 'bonus', label: 'Bonus', format: 'money', minWidth: 120 },
		{ key: 'deduction', label: 'Deductions', format: 'money', minWidth: 130 },
		{ key: 'netPay', label: 'Net Salary', format: 'money', minWidth: 130 },
		{ key: 'paymentDate', label: 'Payment Date', format: 'date', minWidth: 120 },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	const me = createMeQuery();
	const canCreate = $derived(can(me.data, 'hr', 'create'));
	const canUpdate = $derived(can(me.data, 'hr', 'update'));
	const canDelete = $derived(can(me.data, 'hr', 'delete'));
	const canApprove = $derived(can(me.data, 'hr', 'approve'));

	let month = $state(monthOf());
	let status = $state('');
	const filters = $derived({ month, ...(status && { status }) });
	const summary = createPayrollSummaryQuery(() => month);
	let search = $state('');

	let editing = $state<PayrollRecord | null>(null);
	let paying = $state<PayrollRecord[]>([]);
	const editInitial = $derived(editing ? initialValues(FORMS.payroll, editing) : {});

	const run = createHrMutation((m: string) => payrollService.run(m), {
		success: (r) =>
			r.created
				? `Payroll for ${monthLabel(r.month)}: ${r.created} line(s) added${r.skipped ? `, ${r.skipped} already there` : ''}`
				: `Everyone already has a payroll line for ${monthLabel(r.month)}`
	});
	const update = createHrMutation(
		({ id, body }: { id: string; body: Record<string, unknown> }) => payrollService.update(id, body as Partial<PayrollRecord>),
		{ success: 'Payroll line saved', onDone: () => (editing = null) }
	);
	const remove = createHrMutation((id: string) => payrollService.remove(id), { success: 'Payroll line removed' });
	const loadPending = createHrMutation(() => payrollService.list({ month, status: 'Pending', pageSize: 100 }), {
		onDone: (page) => (paying = page.items)
	});

	const deleteRun = createHrMutation((m: string) => payrollService.deleteRun(m), {
		success: (r) =>
			`${r.deleted} pending line(s) deleted${r.paid ? `; ${r.paid} paid line(s) kept (undo their payment to delete them)` : ''}`
	});
	const undoPayment = createHrMutation((id: string) => payrollService.undoPayment(id), {
		success: (r) => `${r.employee}'s payroll is Pending again`
	});

	async function confirmDeleteRun() {
		const s = summary.data;
		const ok = await confirmAction({
			title: `Delete ${monthLabel(month)}'s payroll?`,
			message: `The ${s?.pendingCount ?? 0} Pending line(s) of ${monthLabel(month)} are deleted, so you can run the month again.${s?.paidCount ? ` The ${s.paidCount} paid line(s) stay: undo their payment first to delete them too.` : ''}`,
			confirmLabel: 'Delete payroll'
		});
		if (ok) deleteRun.mutate(month);
	}
	async function confirmUndo(r: PayrollRecord) {
		const ok = await confirmAction({
			title: 'Undo payment?',
			message: `${r.employee}'s ${monthLabel(r.month)} payroll goes back to Pending (payment date and method are cleared), so it can be changed or deleted.`,
			confirmLabel: 'Undo payment',
			danger: false
		});
		if (ok) undoPayment.mutate(r.id);
	}

	async function runPayroll() {
		const ok = await confirmAction({
			title: `Run payroll for ${monthLabel(month)}?`,
			message:
				'A Pending line is added for every employee who is not inactive and has no line for this month yet: their basic salary, minus approved unpaid leave and Absent days (basic ÷ days in the month per day). You can adjust each line before paying.',
			confirmLabel: 'Run Payroll',
			danger: false
		});
		if (ok) run.mutate(month);
	}
	async function confirmDelete(r: PayrollRecord) {
		const paid = r.status === 'Paid';
		const ok = await confirmAction({
			title: paid ? 'Delete a paid payroll line?' : 'Remove payroll line?',
			message: paid
				? `${r.employee}'s ${monthLabel(r.month)} pay of ${formatMoney(r.netPay)} was marked paid on ${formatDate(r.paymentDate)}. Deleting it removes that payment from the records for good. Run the month again to add a new Pending line.`
				: `${r.employee}'s ${monthLabel(r.month)} line will be removed. Run the month again to add it back.`,
			confirmLabel: paid ? 'Delete paid line' : 'Remove'
		});
		if (ok) remove.mutate(r.id);
	}

	const cards = $derived(
		summary.data
			? [
					{ label: 'Employees', value: String(summary.data.employees) },
					{ label: 'Total Net Salary', value: formatMoney(summary.data.total) },
					{ label: `Paid (${summary.data.paidCount})`, value: formatMoney(summary.data.paid) },
					{ label: `Pending (${summary.data.pendingCount})`, value: formatMoney(summary.data.pending) }
				]
			: []
	);
</script>

<svelte:head><title>Payroll · PURE ERP</title></svelte:head>

{#snippet cell(r: PayrollRecord, col: Column<PayrollRecord>)}
	{#if col.format === 'view'}
		{@const pending = r.status === 'Pending'}
		<RowActions
			label="{r.employee}'s payroll"
			onedit={pending && canUpdate ? () => (editing = r) : undefined}
			ondelete={canDelete ? () => confirmDelete(r) : undefined}
			busy={remove.isPending}
		>
			{#if pending && canApprove}
				<button type="button" class="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm text-green-600 hover:bg-green-50" onclick={() => (paying = [r])}>
					<Icon name="banknote" size={16} />Pay
				</button>
			{:else if !pending}
				{#if r.paymentMethod}<span class="px-1 text-xs text-neutral-500">{r.paymentMethod}</span>{/if}
				{#if canApprove}
					<button
						type="button"
						class="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
						title="Back to Pending, to change or delete it"
						disabled={undoPayment.isPending}
						onclick={() => confirmUndo(r)}
					>
						<Icon name="refresh" size={14} />Undo payment
					</button>
				{/if}
			{/if}
		</RowActions>
	{:else if col.key === 'employee'}
		<span class="flex flex-col leading-tight"><span>{r.employee}</span><span class="text-xs text-neutral-500">{r.employeeNo}</span></span>
	{:else if col.key === 'deduction'}
		<span title={r.unpaidDays ? `Includes ${r.unpaidDays} unpaid day(s)` : undefined}>
			{formatMoney(r.deduction)}{#if r.unpaidDays}<span class="block text-xs text-neutral-500">{r.unpaidDays} unpaid day(s)</span>{/if}
		</span>
	{:else if col.key === 'netPay'}
		<span class="font-medium text-neutral-900">{formatMoney(r.netPay)}</span>
	{:else}
		<CellValue row={r} {col} />
	{/if}
{/snippet}

{#snippet filterControls()}
	<input
		type="month"
		bind:value={month}
		aria-label="Pay month"
		required
		class="h-8 rounded-md border-0 bg-neutral-50 px-2.5 text-sm text-neutral-700 focus:ring-2 focus:ring-brand-50"
	/>
	<FilterSelect bind:value={status} label="Status" placeholder="All statuses" options={['Pending', 'Paid']} />
	<ExportButton onexport={() => payrollService.exportExcel({ ...filters, search })} />
	{#if canApprove && summary.data?.pendingCount}
		<button
			type="button"
			class="inline-flex h-8 items-center gap-1.5 rounded-md bg-green-50 px-2.5 text-sm text-green-600 hover:bg-green-100 disabled:opacity-50"
			disabled={loadPending.isPending}
			onclick={() => loadPending.mutate(undefined)}
		>
			<Icon name="banknote" size={16} />Pay all pending ({summary.data.pendingCount})
		</button>
	{/if}
	{#if canDelete && summary.data?.pendingCount}
		<button
			type="button"
			class="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm text-brand-600 hover:bg-brand-50 disabled:opacity-50"
			disabled={deleteRun.isPending}
			onclick={confirmDeleteRun}
		>
			<Icon name="trash" size={16} />Delete this month's payroll
		</button>
	{/if}
{/snippet}

<ModuleLayout title={MODULES.hr.title} description={MODULES.hr.description} tabs={MODULES.hr.tabs}>
	{#snippet action()}
		{#if canCreate}<Button size="lg" icon="refresh" loading={run.isPending} disabled={!month} onclick={runPayroll}>Run Payroll</Button>{/if}
	{/snippet}

	<HrScopeNote />

	{#if cards.length}
		<dl class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Payroll for {monthLabel(month)}">
			{#each cards as c (c.label)}
				<div class="flex flex-col gap-1 rounded-xl bg-white p-4">
					<dt class="text-sm text-neutral-500">{c.label}</dt>
					<dd class="text-lg font-medium text-neutral-900 tabular-nums">{c.value}</dd>
				</div>
			{/each}
		</dl>
	{/if}

	<ResourceTable
		name="payroll"
		service={payrollService}
		{columns}
		{cell}
		{filters}
		{filterControls}
		caption="Payroll for {monthLabel(month)}"
		onsearch={(term) => (search = term)}
		emptyTitle="No payroll for {monthLabel(month)} yet"
	/>
</ModuleLayout>

{#key editing?.id}
	<FormDrawer
		open={!!editing}
		title={editing ? `Edit Payroll · ${editing.employee}` : 'Edit Payroll'}
		fields={FORMS.payroll}
		initial={editInitial}
		pending={update.isPending}
		onsubmit={(payload) => update.mutateAsync({ id: editing!.id, body: editPayload(FORMS.payroll, editInitial, payload) })}
		onclose={() => (editing = null)}
	/>
{/key}

{#key paying.map((p) => p.id).join()}
	<PayDialog records={paying} onclose={() => (paying = [])} />
{/key}
