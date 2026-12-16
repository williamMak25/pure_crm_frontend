<script lang="ts">
	import { untrack } from 'svelte';
	import { createEmployeeOptionsQuery, createHrMutation, createLeaveBalanceQuery, createLeaveTypesQuery } from '#lib/queries/hr.ts';
	import { leaveService } from '#lib/services/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { LeaveRequest } from '#lib/types/index.ts';
	import Button from '../ui/button/Button.svelte';
	import Input from '../ui/input/Input.svelte';
	import Textarea from '../ui/input/Textarea.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Select from '../ui/select/Select.svelte';
	import { todayIso } from './form';

	// New or pending leave request, entered by HR. Shows the employee's balance for the year; an approver decides it.
	interface Props {
		open: boolean;
		/** A pending request to edit; null for a new one. */
		request?: LeaveRequest | null;
		/** An employee requesting their own leave: they're already chosen, and the request goes to the approvers. */
		self?: { id: string; name: string; employeeNo: string } | null;
		onclose: () => void;
	}
	let { open, request = null, self = null, onclose }: Props = $props();

	const blank = () => ({
		employeeId: request?.employeeId ?? self?.id ?? '',
		leaveTypeId: request?.leaveTypeId ?? '',
		startDate: request?.startDate ?? todayIso(),
		endDate: request?.endDate ?? todayIso(),
		halfDay: request ? request.days % 1 !== 0 : false,
		reason: request?.reason ?? ''
	});
	let form = $state(untrack(blank));
	let touched = $state(false);

	const employees = createEmployeeOptionsQuery(() => ui.companyId, () => open && !self);
	const types = createLeaveTypesQuery(() => ui.companyId);
	const year = $derived(Number(form.startDate.slice(0, 4)) || new Date().getFullYear());
	const balance = createLeaveBalanceQuery(() => (open ? form.employeeId : ''), () => year);

	const span = $derived(
		form.startDate && form.endDate && form.endDate >= form.startDate
			? Math.round((Date.parse(form.endDate) - Date.parse(form.startDate)) / 86_400_000) + 1
			: 0
	);
	const days = $derived(form.halfDay ? Math.max(span - 0.5, 0.5) : span);
	const selectedBalance = $derived(balance.data?.find((b) => b.leaveTypeId === form.leaveTypeId));
	const errors = $derived({
		employeeId: !form.employeeId ? 'Choose the employee' : '',
		leaveTypeId: !form.leaveTypeId ? 'Choose the leave type' : '',
		endDate: !span ? 'The leave must end on or after its first day' : form.endDate.slice(0, 4) !== form.startDate.slice(0, 4) ? 'Split leave across the new year into two requests' : ''
	});
	const invalid = $derived(Object.values(errors).some(Boolean));

	// The page re-mounts this dialog for each request, so `request` is fixed for its lifetime.
	const editing = untrack(() => request);
	const save = createHrMutation(
		(body: Record<string, unknown>) => (editing ? leaveService.update(editing.id, body) : leaveService.create(body as Partial<LeaveRequest>)),
		{
			success: editing ? 'Leave request saved' : untrack(() => self) ? 'Leave request sent for approval' : 'Leave request added',
			onDone: () => close()
		}
	);
	function submit(e: SubmitEvent) {
		e.preventDefault();
		touched = true;
		if (invalid) return;
		const body = {
			leaveTypeId: form.leaveTypeId,
			startDate: form.startDate,
			endDate: form.endDate,
			days,
			reason: form.reason.trim() || null
		};
		save.mutate(request || self ? body : { ...body, employeeId: form.employeeId });
	}
	function close() {
		form = blank();
		touched = false;
		onclose();
	}
	const describe = (b: NonNullable<typeof selectedBalance>) =>
		b.allowance === null
			? `${b.used} day(s) taken in ${year}${b.pending ? `, ${b.pending} pending` : ''} · no yearly limit`
			: `${b.remaining} of ${b.allowance} days left in ${year} (${b.used} taken${b.pending ? `, ${b.pending} pending` : ''})`;
</script>

<Modal {open} title={request ? 'Edit Leave Request' : self ? 'Request Leave' : 'New Leave Request'} width={564} onclose={close}>
	<form id="leave-form" novalidate onsubmit={submit} class="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
		{#if self && !request}
			<p class="flex flex-col gap-0.5 text-sm sm:col-span-2">
				<span class="text-neutral-500">Employee</span>
				<span class="font-medium text-neutral-800">{self.name} ({self.employeeNo})</span>
			</p>
		{:else}
		<div class="sm:col-span-2">
			<Select
				bind:value={form.employeeId}
				label="Employee"
				required
				disabled={!!request}
				placeholder="Select employee"
				options={request
					? [{ label: `${request.employee} (${request.employeeNo})`, value: request.employeeId }]
					: (employees.data ?? []).map((e) => ({ label: `${e.name} (${e.employeeNo})`, value: e.id }))}
				error={touched ? errors.employeeId : ''}
			/>
		</div>
		{/if}
		<div class="sm:col-span-2">
			<Select
				bind:value={form.leaveTypeId}
				label="Leave Type"
				required
				placeholder="Select leave type"
				options={(types.data ?? []).map((t) => ({ label: `${t.name}${t.isPaid ? '' : ' (unpaid)'}`, value: t.id }))}
				error={touched ? errors.leaveTypeId : ''}
			/>
			{#if form.employeeId && form.leaveTypeId && selectedBalance}
				<p class="mt-1.5 text-xs {selectedBalance.remaining !== null && selectedBalance.remaining < days ? 'text-brand-600' : 'text-neutral-500'}">
					{describe(selectedBalance)}
				</p>
			{/if}
		</div>
		<Input bind:value={form.startDate} type="date" label="From" required />
		<Input bind:value={form.endDate} type="date" label="To" required error={touched ? errors.endDate : ''} />
		<label class="flex items-center gap-2 text-sm text-neutral-700 sm:col-span-2">
			<input type="checkbox" bind:checked={form.halfDay} class="size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" />
			Half day ({span > 1 ? 'the last day is a half day' : 'morning or afternoon only'})
			<span class="ml-auto text-neutral-500">{days} day{days === 1 ? '' : 's'}</span>
		</label>
		<div class="sm:col-span-2">
			<Textarea bind:value={form.reason} label="Reason" rows={3} placeholder="Reason for leave" />
		</div>
	</form>
	{#snippet footer()}
		<Button variant="outline-brand" size="lg" fullWidth onclick={close} disabled={save.isPending}>Cancel</Button>
		<Button type="submit" form="leave-form" size="lg" fullWidth loading={save.isPending}>{request ? 'Save' : self ? 'Submit Request' : 'Add Request'}</Button>
	{/snippet}
</Modal>
