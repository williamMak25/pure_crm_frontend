<script lang="ts">
	import FilterSelect from '#lib/components/hr/FilterSelect.svelte';
	import HrScopeNote from '#lib/components/hr/HrScopeNote.svelte';
	import LeaveDialog from '#lib/components/hr/LeaveDialog.svelte';
	import LeaveTypesDialog from '#lib/components/hr/LeaveTypesDialog.svelte';
	import RowActions from '#lib/components/hr/RowActions.svelte';
	import CellValue from '#lib/components/tables/CellValue.svelte';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createHrMutation, createHrViewerQuery, createLeaveBalanceQuery } from '#lib/queries/hr.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { leaveService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import type { LeaveRequest } from '#lib/types/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { can } from '#lib/utils/permissions.ts';

	const columns: Column<LeaveRequest>[] = [
		{ key: 'employee', label: 'Employee' },
		{ key: 'leaveType', label: 'Leave Type' },
		{ key: 'startDate', label: 'From', format: 'date', minWidth: 120 },
		{ key: 'endDate', label: 'To', format: 'date', minWidth: 120 },
		{ key: 'days', label: 'Days' },
		{ key: 'reason', label: 'Reason' },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	const me = createMeQuery();
	const canCreate = $derived(can(me.data, 'hr', 'create'));
	const canUpdate = $derived(can(me.data, 'hr', 'update'));
	const canDelete = $derived(can(me.data, 'hr', 'delete'));
	const canApprove = $derived(can(me.data, 'hr', 'approve'));

	// Employees without HR access see their own requests, and their balance for this year.
	const viewer = createHrViewerQuery(() => ui.companyId);
	const ownEmployee = $derived(viewer.data && !viewer.data.manage ? (viewer.data.employee?.id ?? '') : '');
	// They request their own leave (without choosing an employee); HR enters leave for anyone.
	const self = $derived(!canCreate && viewer.data?.employee ? viewer.data.employee : null);
	const year = new Date().getFullYear();
	const balance = createLeaveBalanceQuery(() => ownEmployee, () => year);

	let status = $state('');
	const filters = $derived<Record<string, string>>(status ? { status } : {});

	let formOpen = $state(false);
	let editing = $state<LeaveRequest | null>(null);
	let typesOpen = $state(false);

	const decide = createHrMutation(
		({ id, decision }: { id: string; decision: 'approve' | 'reject' }) => leaveService.decide(id, decision),
		{ success: (r) => `${r.employee}'s ${r.leaveType} ${r.status.toLowerCase()}` }
	);
	const remove = createHrMutation((id: string) => leaveService.remove(id), { success: 'Leave request removed' });

	async function approve(r: LeaveRequest) {
		const ok = await confirmAction({
			title: 'Approve leave?',
			message: `${r.employee}: ${r.days} day(s) of ${r.leaveType}, ${formatDate(r.startDate)} – ${formatDate(r.endDate)}. Those days are marked On Leave in Attendance.`,
			confirmLabel: 'Approve',
			danger: false
		});
		if (ok) decide.mutate({ id: r.id, decision: 'approve' });
	}
	async function reject(r: LeaveRequest) {
		if (await confirmAction({ title: 'Reject leave?', message: `${r.employee}'s ${r.leaveType} request will be rejected.`, confirmLabel: 'Reject' }))
			decide.mutate({ id: r.id, decision: 'reject' });
	}
	async function confirmDelete(r: LeaveRequest) {
		const own = !canDelete;
		const ok = await confirmAction({
			title: own ? 'Cancel leave request?' : 'Delete leave request?',
			message: own ? `Your ${r.leaveType} request is withdrawn.` : `${r.employee}'s ${r.leaveType} request will be deleted.`,
			confirmLabel: own ? 'Cancel request' : 'Delete'
		});
		if (ok) remove.mutate(r.id);
	}
	const decisionButton = 'inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm disabled:opacity-40';
</script>

<svelte:head><title>Leave · PURE ERP</title></svelte:head>

{#snippet cell(r: LeaveRequest, col: Column<LeaveRequest>)}
	{#if col.format === 'view'}
		{@const pending = r.status === 'Pending'}
		<RowActions
			label="{r.employee}'s {r.leaveType}"
			onedit={pending && canUpdate ? () => ((editing = r), (formOpen = true)) : undefined}
			ondelete={(r.status !== 'Approved' && canDelete) || (pending && !!self && r.employeeId === self.id) ? () => confirmDelete(r) : undefined}
			busy={remove.isPending}
		>
			{#if pending && canApprove}
				<button type="button" class="{decisionButton} text-green-600 hover:bg-green-50" disabled={decide.isPending} onclick={() => approve(r)}>
					<Icon name="check" size={16} />Approve
				</button>
				<button type="button" class="{decisionButton} text-brand-600 hover:bg-brand-50" disabled={decide.isPending} onclick={() => reject(r)}>
					<Icon name="close" size={16} />Reject
				</button>
			{:else if !pending}
				<span class="px-1 text-xs text-neutral-500" title={r.decidedAt ? formatDate(r.decidedAt) : undefined}>{r.decidedBy ? `by ${r.decidedBy}` : ''}</span>
			{/if}
		</RowActions>
	{:else if col.key === 'employee'}
		<span class="flex flex-col leading-tight"><span>{r.employee}</span><span class="text-xs text-neutral-500">{r.employeeNo}</span></span>
	{:else if col.key === 'leaveType'}
		{r.leaveType}{r.isPaid ? '' : ' (unpaid)'}
	{:else if col.key === 'reason'}
		<span class="block max-w-56 truncate" title={r.reason ?? undefined}>{r.reason ?? '—'}</span>
	{:else}
		<CellValue row={r} {col} />
	{/if}
{/snippet}

{#snippet filterControls()}
	<FilterSelect bind:value={status} label="Status" placeholder="All statuses" options={['Pending', 'Approved', 'Rejected']} />
	<button type="button" class="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm text-neutral-700 hover:bg-neutral-100" onclick={() => (typesOpen = true)}>
		<Icon name="settings" size={16} />Leave Types
	</button>
{/snippet}

<ResourcePage
	module={MODULES.hr}
	name="leave"
	service={leaveService}
	{columns}
	{cell}
	{filters}
	{filterControls}
	addLabel={self ? 'Request Leave' : 'Add Leave Request'}
	formTitle="New Leave Request"
	fields={[]}
	onadd={() => ((editing = null), (formOpen = true))}
	canAdd={canCreate || !!self}
>
	{#snippet intro()}
		<HrScopeNote />
		{#if ownEmployee && balance.data}
			<dl class="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Your leave balance in {year}">
				{#each balance.data as b (b.leaveTypeId)}
					<div class="flex flex-col gap-1 rounded-xl bg-white p-4">
						<dt class="text-sm text-neutral-500">{b.leaveType}</dt>
						<dd class="text-lg font-medium text-neutral-900 tabular-nums">
							{b.remaining === null ? `${b.used} taken` : `${b.remaining} of ${b.allowance} left`}
						</dd>
						{#if b.pending}<dd class="text-xs text-neutral-500">{b.pending} day(s) pending</dd>{/if}
					</div>
				{/each}
			</dl>
		{/if}
	{/snippet}
</ResourcePage>

{#key `${formOpen}-${editing?.id ?? ''}`}
	<LeaveDialog open={formOpen} request={editing} {self} onclose={() => ((formOpen = false), (editing = null))} />
{/key}
<LeaveTypesDialog open={typesOpen} editable={canApprove} onclose={() => (typesOpen = false)} />
