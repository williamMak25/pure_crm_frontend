<script lang="ts">
	import { createAddProjectMutation, createProjectsQuery } from '#lib/queries/projects.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import Button from '../ui/button/Button.svelte';
	import Dropdown from '../ui/dropdown/Dropdown.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Input from '../ui/input/Input.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';

	// The Projects dropdown (it replaced the company switcher in the navbar): boards are listed per project.
	const NEW_PROJECT = '__new__';

	const projects = createProjectsQuery();
	const me = createMeQuery();
	const canAdd = $derived(!!me.data?.isCompanySuperAdmin);

	// No pick yet (or the picked project is gone): the main company's own boards.
	const current = $derived(
		projects.data?.find((p) => p.id === ui.projectId) ?? projects.data?.find((p) => p.name === me.data?.company)
	);
	$effect(() => {
		if (projects.data && ui.projectId && !projects.data.some((p) => p.id === ui.projectId)) ui.projectId = '';
	});

	const items = $derived([
		...(projects.data ?? []).map((p) => ({ value: p.id, label: p.name })),
		...(canAdd ? [{ value: NEW_PROJECT, label: 'New project', icon: 'plus' as const }] : [])
	]);

	let addOpen = $state(false);
	let name = $state('');
	let error = $state('');
	function closeAdd() {
		addOpen = false;
		name = '';
		error = '';
	}
	const add = createAddProjectMutation(closeAdd);
	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!name.trim()) {
			error = 'Project name is required';
			return;
		}
		add.mutate(name.trim());
	}
</script>

{#if projects.isPending}
	<Skeleton width="200px" height="38px" rounded="lg" />
{:else}
	<Dropdown
		{items}
		selected={current?.id}
		placement="bottom-start"
		triggerLabel="Switch project"
		triggerClass="inline-flex h-[38px] w-full items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-800 hover:bg-neutral-50 sm:w-[200px]"
		onselect={(id) => {
			if (id === NEW_PROJECT) addOpen = true;
			else ui.projectId = id;
		}}
	>
		{#snippet trigger()}
			<span class="flex min-w-0 items-center gap-2">
				<Icon name="board" size={18} class="shrink-0 text-brand-600" />
				<span class="truncate">{current?.name ?? 'Select project'}</span>
			</span>
			<Icon name="chevronDown" size={18} class="text-brand-600" />
		{/snippet}
	</Dropdown>
{/if}

<Modal open={addOpen} title="New Project" centerTitle width={426} onclose={closeAdd}>
	<form class="flex flex-col gap-6" onsubmit={submit} novalidate>
		<Input bind:value={name} label="Project Name" required placeholder="Enter Project Name" {error} oninput={() => (error = '')} />
		<Button type="submit" size="lg" fullWidth loading={add.isPending}>Create Project</Button>
	</form>
</Modal>
