<script lang="ts">
	import { createHrMutation, createLeaveTypesQuery } from '#lib/queries/hr.ts';
	import { leaveService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { LeaveType } from '#lib/types/index.ts';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Modal from '../ui/modal/Modal.svelte';

	// The company's leave types: paid or not, and days per year (blank = no limit). Unpaid leave is deducted in payroll.
	interface Props {
		open: boolean;
		/** Approvers may change them. */
		editable: boolean;
		onclose: () => void;
	}
	let { open, editable, onclose }: Props = $props();

	const types = createLeaveTypesQuery(() => ui.companyId);
	type Draft = { name: string; isPaid: boolean; days: string };
	let drafts = $state<Record<string, Draft>>({});
	let adding = $state<Draft>({ name: '', isPaid: true, days: '' });

	const draftOf = (t: LeaveType): Draft => drafts[t.id] ?? { name: t.name, isPaid: t.isPaid, days: t.daysPerYear === null ? '' : String(t.daysPerYear) };
	const body = (d: Draft) => ({ name: d.name.trim(), isPaid: d.isPaid, daysPerYear: d.days === '' ? null : Number(d.days) });
	const changed = (t: LeaveType) => {
		const d = drafts[t.id];
		return !!d && (d.name.trim() !== t.name || d.isPaid !== t.isPaid || (d.days === '' ? null : Number(d.days)) !== t.daysPerYear);
	};
	const valid = (d: Draft) => !!d.name.trim() && (d.days === '' || (Number.isInteger(Number(d.days)) && Number(d.days) >= 0 && Number(d.days) <= 366));

	const update = createHrMutation(({ id, d }: { id: string; d: Draft }) => leaveService.updateType(id, body(d)), {
		success: (t) => `${t.name} saved`,
		onDone: (t) => delete drafts[t.id]
	});
	const create = createHrMutation((d: Draft) => leaveService.createType(body(d)), {
		success: (t) => `${t.name} added`,
		onDone: () => (adding = { name: '', isPaid: true, days: '' })
	});
	const remove = createHrMutation((id: string) => leaveService.removeType(id), { success: 'Leave type deleted' });
	async function confirmDelete(t: LeaveType) {
		if (await confirmAction({ title: 'Delete leave type?', message: `${t.name} will be deleted. Types used by leave requests can't be deleted.`, confirmLabel: 'Delete' }))
			remove.mutate(t.id);
	}
	const input = 'h-9 rounded-md border border-neutral-200 px-2 text-sm text-neutral-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-50 disabled:bg-neutral-50';
</script>

{#snippet fields(d: Draft, set: (d: Draft) => void, label: string)}
	<input class="{input} min-w-0 flex-1" aria-label="{label} name" disabled={!editable} value={d.name} oninput={(e) => set({ ...d, name: e.currentTarget.value })} placeholder="Leave type name" />
	<label class="flex items-center gap-1.5 text-sm text-neutral-700">
		<input type="checkbox" class="size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" disabled={!editable} checked={d.isPaid} onchange={(e) => set({ ...d, isPaid: e.currentTarget.checked })} />
		Paid
	</label>
	<input
		class="{input} w-24"
		type="number"
		min="0"
		max="366"
		aria-label="{label} days per year"
		placeholder="No limit"
		disabled={!editable}
		value={d.days}
		oninput={(e) => set({ ...d, days: e.currentTarget.value })}
	/>
{/snippet}

<Modal {open} title="Leave Types" width={600} {onclose}>
	<div class="flex flex-col gap-3">
		<p class="text-sm text-neutral-500">Days per year limit approvals; blank means no limit. Approved unpaid leave is deducted in the payroll run.</p>
		{#if types.isPending}
			<p class="text-sm text-neutral-500">Loading…</p>
		{:else if types.data}
			<ul class="flex flex-col gap-2">
				{#each types.data as t (t.id)}
					{@const d = draftOf(t)}
					<li class="flex flex-wrap items-center gap-2">
						{@render fields(d, (next) => (drafts[t.id] = next), t.name)}
						{#if editable}
							<Button size="sm" disabled={!changed(t) || !valid(d)} loading={update.isPending && update.variables?.id === t.id} onclick={() => update.mutate({ id: t.id, d })}>Save</Button>
							<button type="button" class="grid size-8 place-items-center rounded text-neutral-600 hover:bg-neutral-100 hover:text-brand-600" aria-label="Delete {t.name}" onclick={() => confirmDelete(t)}>
								<Icon name="trash" size={18} />
							</button>
						{/if}
					</li>
				{/each}
			</ul>
			{#if editable}
				<form class="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3" onsubmit={(e) => (e.preventDefault(), valid(adding) && create.mutate(adding))}>
					{@render fields(adding, (next) => (adding = next), 'New leave type')}
					<Button type="submit" size="sm" icon="plus" disabled={!valid(adding)} loading={create.isPending}>Add</Button>
				</form>
			{/if}
		{/if}
	</div>
</Modal>
