<script lang="ts">
	import type { FormField } from '#lib/constants/forms.ts';
	import { createAddSalespersonMutation } from '#lib/queries/modules.ts';
	import FormDrawer from '../forms/FormDrawer.svelte';

	// "New sales person" from the deal form: just a name. They join this company as a Marketing member who can't
	// sign in; Settings → Users can give them a real account later.
	interface Props {
		open: boolean;
		onclose: () => void;
		/** The new person's user id, to select them as the Saleperson. */
		oncreated: (userId: string) => void;
	}
	let { open, onclose, oncreated }: Props = $props();

	const fields: FormField[] = [{ name: 'name', label: 'Full Name', required: true, placeholder: 'Enter full name', full: true }];
	const add = createAddSalespersonMutation((person) => oncreated(person.id));
</script>

<FormDrawer
	{open}
	title="New Sales Person"
	{fields}
	placement="center"
	width={480}
	submitLabel="Add Sales Person"
	pending={add.isPending}
	onsubmit={(p) => add.mutateAsync(String(p.name).trim())}
	{onclose}
/>
