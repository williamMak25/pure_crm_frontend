<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createAddDealMutation, createDealQuery, createUpdateDealMutation } from '#lib/queries/modules.ts';
	import type { LeadStatus, PipelineStage } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';
	import ErrorState from '../ui/state/ErrorState.svelte';
	import ContactProfileDialog from './ContactProfileDialog.svelte';
	import DealForm from './DealForm.svelte';
	import DealTimeline from './DealTimeline.svelte';

	// Figma "Edit Pipeline" (opened from a pipeline card) and the "+" on a stage (add mode).
	interface Props {
		/** Edit an existing deal. */
		dealId?: string | null;
		/** Add a deal to this stage. */
		stage?: PipelineStage | null;
		onclose: () => void;
		/** Tab the timeline opens on, e.g. "activity" from a notification. */
		tab?: 'note' | 'activity' | 'files';
	}
	let { dealId = null, stage = null, onclose, tab }: Props = $props();

	// Roles without CRM "update" (e.g. Consultant) see the card read-only; the API refuses their edits anyway.
	const me = createMeQuery();
	const canEdit = $derived(can(me.data, 'crm', 'update'));

	const deal = createDealQuery(() => dealId);
	const update = createUpdateDealMutation({ success: 'Deal saved' });
	const add = createAddDealMutation(() => onclose());
	let locked = $state(false);

	// Won / Lost (Odoo-style). Won moves the card to the Won stage; Lost takes it off the board until restored.
	const outcome = createUpdateDealMutation();
	async function mark(status: LeadStatus) {
		const name = deal.data?.name ?? 'This opportunity';
		if (
			status === 'Lost' &&
			!(await confirmAction({ title: 'Mark as lost?', message: `${name} will be marked Lost and leave the pipeline. You can restore it later.`, confirmLabel: 'Mark as lost' }))
		)
			return;
		try {
			const saved = await outcome.mutateAsync({ id: deal.data!.id, body: { status } });
			const text = { Won: `${name} won 🎉 (${saved.stageName})`, Lost: `${name} marked as lost`, Qualified: `${name} is back on the pipeline` };
			toast.success(text[status as 'Won' | 'Lost' | 'Qualified'] ?? `${name} is now ${saved.status}`);
		} catch {
			/* the mutation shows the error toast */
		}
	}
	/** The card's contact (shared with the Contact List): student details and parents. */
	let contactOpen = $state(false);
	const offBoard = $derived(deal.data?.status === 'Lost' || deal.data?.status === 'Unqualified');
</script>

<Modal
	open={!!dealId || !!stage}
	title={dealId ? 'Edit Pipeline' : `Add Deal to ${stage?.name ?? ''}`}
	width={dealId ? 1122 : 600}
	{onclose}
>
	<div class="-mx-3 -my-4 bg-neutral-50 p-3 sm:-mx-5 sm:p-5">
		{#if stage}
			<section class="rounded-xl bg-white p-4">
				<DealForm
					saving={add.isPending}
					oncreate={(body) => add.mutateAsync({ stageId: stage.id, body })}
					oncancel={onclose}
				/>
			</section>
		{:else if deal.isPending}
			<div class="grid grid-cols-1 gap-5 lg:grid-cols-2" aria-busy="true">
				{#each Array(2) as _, i (i)}
					<div class="flex flex-col gap-4 rounded-xl bg-white p-4">{#each Array(5) as _, j (j)}<Skeleton height="42px" rounded="lg" />{/each}</div>
				{/each}
			</div>
		{:else if deal.isError}
			<div class="rounded-xl bg-white"><ErrorState error={deal.error} onretry={() => deal.refetch()} /></div>
		{:else}
			<!-- On wide screens the timeline stays in view and scrolls on its own while the form scrolls. -->
			<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
				<section class="rounded-xl bg-white p-4" aria-label="Deal details">
					{#if deal.data.status}
						<div class="mb-4 flex flex-wrap items-center gap-2">
							<StatusBadge status={deal.data.status} />
							{#if offBoard}
								<span class="text-sm text-neutral-600">Not shown on the pipeline.</span>
							{/if}
							{#if canEdit}
								<span class="ml-auto flex gap-2">
									{#if offBoard}
										<Button size="sm" variant="outline" loading={outcome.isPending} onclick={() => mark('Qualified')}>Restore</Button>
									{:else}
										{#if deal.data.status !== 'Won'}
											<Button size="sm" icon="check" loading={outcome.isPending} onclick={() => mark('Won')}>Mark Won</Button>
										{/if}
										<Button size="sm" variant="outline" disabled={outcome.isPending} onclick={() => mark('Lost')}>Mark Lost</Button>
									{/if}
								</span>
							{/if}
						</div>
					{/if}
					{#if deal.data.contactId}
						<div class="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2">
							<span class="text-sm text-neutral-600">Student details, parents &amp; emergency contacts</span>
							<Button size="sm" variant="outline" icon="contacts" onclick={() => (contactOpen = true)}>Contact details</Button>
						</div>
					{/if}
					{#if !canEdit}
						<p class="mb-4 flex items-center gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
							<Icon name="eye" size={16} />View only: your role can't edit pipeline cards.
						</p>
					{/if}
					{#key deal.dataUpdatedAt}
						<DealForm
							deal={deal.data}
							locked={locked || !canEdit}
							saving={update.isPending}
							onupdate={(body) => update.mutateAsync({ id: deal.data.id, body })}
						/>
					{/key}
				</section>
				<DealTimeline deal={deal.data} bind:locked readonly={!canEdit} initialTab={tab} />
			</div>
		{/if}
	</div>
</Modal>

{#if contactOpen && deal.data?.contactId}
	<ContactProfileDialog contactId={deal.data.contactId} editable={canEdit} fromCard onclose={() => (contactOpen = false)} />
{/if}
