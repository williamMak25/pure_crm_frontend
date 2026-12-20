<script lang="ts">
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createBoardActions } from '#lib/queries/projects.ts';
	import type { Board } from '#lib/types/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { can } from '#lib/utils/permissions.ts';
	import Button from '../ui/button/Button.svelte';
	import Dropdown, { type DropdownItem } from '../ui/dropdown/Dropdown.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Input from '../ui/input/Input.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import ColorSwatches from './ColorSwatches.svelte';

	// Board ⋮ menu: rename and change colour (board editors) and delete (board admins with the Projects "delete" permission).
	// Hidden when the user can do neither. The API checks the same rights.
	interface Props {
		board: Board;
		triggerClass?: string;
		ondeleted?: () => void;
	}
	let { board, triggerClass = 'grid size-8 place-items-center rounded-md text-neutral-600 hover:bg-neutral-200', ondeleted }: Props = $props();

	const me = createMeQuery();
	const actions = createBoardActions();
	const canDelete = $derived(board.canManage && can(me.data, 'projects', 'delete'));
	const items = $derived<DropdownItem[]>([
		...(board.canEdit ? [{ value: 'rename', label: 'Rename board', icon: 'edit' as const }, { value: 'color', label: 'Change colour', icon: 'tag' as const }] : []),
		...(canDelete ? [{ value: 'delete', label: 'Delete board', icon: 'trash' as const, danger: true }] : [])
	]);

	let renaming = $state(false);
	let coloring = $state(false);
	let title = $state('');
	let error = $state('');

	function onselect(v: string) {
		if (v === 'rename') {
			title = board.title;
			error = '';
			renaming = true;
		} else if (v === 'color') {
			coloring = true;
		} else if (v === 'delete') {
			const n = board.taskCount;
			const cards = n ? `, with its ${n} card${n === 1 ? '' : 's'} and their files,` : '';
			confirmAction({ title: 'Delete board?', message: `"${board.title}"${cards} will be deleted. This can't be undone.`, confirmLabel: 'Delete board' }).then(
				(ok) => ok && actions.remove.mutate(board.id, { onSuccess: () => ondeleted?.() })
			);
		}
	}

	function rename(e: SubmitEvent) {
		e.preventDefault();
		const next = title.trim();
		if (!next) return void (error = 'Board title is required');
		if (next === board.title) return void (renaming = false);
		actions.rename.mutate({ id: board.id, title: next }, { onSuccess: () => (renaming = false) });
	}
</script>

{#if items.length}
	<Dropdown {items} {onselect} {triggerClass} triggerLabel="Board actions for {board.title}">
		{#snippet trigger()}<Icon name="more" size={18} />{/snippet}
	</Dropdown>
{/if}

<Modal open={renaming} title="Rename Board" centerTitle width={426} onclose={() => (renaming = false)}>
	<form class="flex flex-col gap-6" onsubmit={rename} novalidate>
		<Input bind:value={title} label="Board Title" required placeholder="Enter Board Title" {error} oninput={() => (error = '')} />
		<Button type="submit" size="lg" fullWidth loading={actions.rename.isPending}>Save</Button>
	</form>
</Modal>

<Modal open={coloring} title="Board Colour" centerTitle width={426} onclose={() => (coloring = false)}>
	<div class="flex flex-col gap-4">
		<p class="text-sm text-neutral-600">Pick a colour for "{board.title}". It shows on the board's card.</p>
		<ColorSwatches
			value={board.color}
			label="Board colour"
			onchange={(color) => actions.recolor.mutate({ id: board.id, color }, { onSuccess: () => (coloring = false) })}
		/>
	</div>
</Modal>
