<script lang="ts">
	import { createArchivedTasksQuery, type BoardMutations } from '#lib/queries/projects.ts';
	import type { ArchivedTask } from '#lib/types/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';
	import EmptyState from '../ui/state/EmptyState.svelte';
	import ErrorState from '../ui/state/ErrorState.svelte';
	import { confirmDeleteCard } from './card-actions';

	// The board's archived cards: open, put back on the board, or delete for good.
	interface Props {
		open: boolean;
		boardId: string;
		mutations: BoardMutations;
		canEdit: boolean;
		canDelete: boolean;
		onopencard: (taskId: string) => void;
		onclose: () => void;
	}
	let { open, boardId, mutations, canEdit, canDelete, onopencard, onclose }: Props = $props();

	const archived = createArchivedTasksQuery(
		() => boardId,
		() => open
	);
	// Which card a Restore / Delete button is busy for.
	let busy = $state<string | null>(null);
	const done = { onSettled: () => (busy = null) };

	function restore(card: ArchivedTask) {
		busy = card.id;
		mutations.restoreTask.mutate(card.id, done);
	}
	async function remove(card: ArchivedTask) {
		if (!(await confirmDeleteCard(card.title))) return;
		busy = card.id;
		mutations.deleteTask.mutate(card.id, done);
	}
</script>

<Modal {open} title="Archived cards" placement="drawer" width={480} {onclose}>
	{#if archived.isPending}
		<div class="flex flex-col gap-3" aria-busy="true">
			{#each [0, 1, 2] as i (i)}<Skeleton height="72px" rounded="lg" />{/each}
		</div>
	{:else if archived.isError}
		<ErrorState error={archived.error} onretry={() => archived.refetch()} />
	{:else if !archived.data.length}
		<EmptyState title="No archived cards" description="Cards you archive are kept here, so you can put them back on the board or delete them for good." />
	{:else}
		<p class="mb-3 text-sm text-neutral-500">
			{archived.data.length} archived card{archived.data.length === 1 ? '' : 's'}. Restoring puts a card back at the bottom of its list.
		</p>
		<ul class="flex flex-col gap-2">
			{#each archived.data as card (card.id)}
				<li class="flex flex-col gap-2 rounded-lg border border-neutral-200 p-3">
					<button type="button" class="flex flex-col gap-0.5 text-left" onclick={() => onopencard(card.id)} aria-label="Open archived card {card.title}">
						<span class="text-sm font-medium text-neutral-800 hover:text-brand-600">{card.title}</span>
						<span class="text-xs text-neutral-500">In {card.listTitle} · archived {formatDate(card.archivedAt)}</span>
					</button>
					{#if canEdit || canDelete}
						<div class="flex gap-2">
							{#if canEdit}
								<Button size="sm" variant="outline" loading={busy === card.id && mutations.restoreTask.isPending} disabled={!!busy} aria-label="Restore {card.title}" onclick={() => restore(card)}>
									<Icon name="archive" size={16} />Restore
								</Button>
							{/if}
							{#if canDelete}
								<Button size="sm" variant="ghost" class="text-brand-600" loading={busy === card.id && mutations.deleteTask.isPending} disabled={!!busy} aria-label="Delete {card.title}" onclick={() => remove(card)}>
									<Icon name="trash" size={16} />Delete
								</Button>
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</Modal>
