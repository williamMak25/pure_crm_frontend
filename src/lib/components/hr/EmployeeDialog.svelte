<script lang="ts">
	import { createQuery } from '@tanstack/svelte-query';
	import { salaryHistoryService } from '#lib/services/index.ts';
	import type { Employee } from '#lib/types/index.ts';
	import { formatDate, formatMoney } from '#lib/utils/format.ts';
	import Button from '../ui/button/Button.svelte';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import Modal from '../ui/modal/Modal.svelte';

	// An employee's details and salary history, with Edit / Change Salary / Delete for roles that may.
	interface Props {
		employee: Employee | null;
		onclose: () => void;
		onedit?: () => void;
		onsalary?: () => void;
		ondelete?: () => void;
		/** "Create a new login" for an employee without a Login Account. */
		oncreatelogin?: () => void;
	}
	let { employee, onclose, onedit, onsalary, ondelete, oncreatelogin }: Props = $props();

	const history = createQuery(() => ({
		queryKey: ['resource', 'salary-history', 'employee', employee?.id ?? ''] as const,
		queryFn: ({ signal }: { signal: AbortSignal }) => salaryHistoryService.list({ employee: employee!.id, pageSize: 50 }, signal),
		enabled: !!employee
	}));
	const details = $derived(
		employee
			? [
					['Employee ID', employee.employeeNo],
					['Login Account', employee.account],
					['Position', employee.position],
					['Join Date', formatDate(employee.joinDate)],
					['Email', employee.email],
					['Phone', employee.phone]
				]
			: []
	);
</script>

<Modal open={!!employee} title="Employee Details" width={600} {onclose}>
	{#if employee}
		<div class="flex flex-col gap-5">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex flex-col">
					<span class="text-lg font-medium text-neutral-900">{employee.name}</span>
					<span class="text-sm text-neutral-500">Basic salary {formatMoney(employee.salary)}</span>
				</div>
				<StatusBadge status={employee.status} />
			</div>
			<dl class="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
				{#each details as [label, value] (label)}
					<div class="flex flex-col gap-0.5">
						<dt class="text-sm text-neutral-500">{label}</dt>
						<dd class="text-sm text-neutral-800">
							{value || '—'}
							{#if label === 'Login Account' && !value && oncreatelogin}
								<button type="button" class="ml-2 text-sm text-brand-600 hover:underline" onclick={oncreatelogin}>Create a login</button>
							{/if}
						</dd>
					</div>
				{/each}
			</dl>
			<section class="flex flex-col gap-2" aria-labelledby="salary-history-title">
				<h3 id="salary-history-title" class="text-sm font-medium text-neutral-800">Salary History</h3>
				{#if history.isPending}
					<p class="text-sm text-neutral-500">Loading…</p>
				{:else if history.isError}
					<p class="text-sm text-brand-600">Could not load the salary history.</p>
				{:else if !history.data.items.length}
					<p class="text-sm text-neutral-500">No salary recorded yet.</p>
				{:else}
					<ul class="flex flex-col divide-y divide-neutral-100 rounded-lg border border-neutral-200">
						{#each history.data.items as change (change.id)}
							<li class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-3 py-2 text-sm">
								<span class="text-neutral-800">
									{change.previousSalary === null ? '' : `${formatMoney(change.previousSalary)} → `}<span class="font-medium">{formatMoney(change.newSalary)}</span>
								</span>
								<span class="text-xs text-neutral-500">{change.reason} · from {formatDate(change.effectiveDate)}{change.approvedBy ? ` · ${change.approvedBy}` : ''}</span>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		</div>
	{/if}
	{#snippet footer()}
		{#if ondelete}<Button variant="outline" size="lg" icon="trash" onclick={ondelete}>Delete</Button>{/if}
		<span class="flex-1"></span>
		{#if onsalary}<Button variant="outline-brand" size="lg" icon="banknote" onclick={onsalary}>Change Salary</Button>{/if}
		{#if onedit}<Button size="lg" icon="edit" onclick={onedit}>Edit</Button>{/if}
	{/snippet}
</Modal>
