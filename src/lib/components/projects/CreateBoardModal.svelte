<script lang="ts">
	import { createCreateBoardMutation } from '#lib/queries/projects.ts';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Input from '../ui/input/Input.svelte';
	import Modal from '../ui/modal/Modal.svelte';

	// Figma "Popup / Create Board" (426px).
	let { open, onclose }: { open: boolean; onclose: () => void } = $props();

	let title = $state('');
	let error = $state('');

	function reset() {
		title = '';
		error = '';
		onclose();
	}

	const create = createCreateBoardMutation(reset);

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!title.trim()) {
			error = 'Board title is required';
			return;
		}
		create.mutate({ title: title.trim() });
	}
</script>

<Modal {open} title="Create Board" centerTitle width={426} onclose={reset}>
	<form class="flex flex-col gap-6" onsubmit={submit} novalidate>
		<Input bind:value={title} label="Board Title" required placeholder="Enter Board Title" {error} oninput={() => (error = '')} />
		<p class="flex gap-2 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">
			<Icon name="lock" size={16} class="mt-0.5" />
			Only you can see this board until you share it. Super Admins and Admins see every board.
		</p>
		<Button type="submit" size="lg" fullWidth loading={create.isPending}>Create Board</Button>
	</form>
</Modal>
