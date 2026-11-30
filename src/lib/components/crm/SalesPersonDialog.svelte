<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import type { FormField } from '#lib/constants/forms.ts';
	import { queryKeys } from '#lib/queries/keys.ts';
	import { createAddUserMutation } from '#lib/queries/modules.ts';
	import type { UserWithPassword } from '#lib/types/index.ts';
	import FormDrawer from '../forms/FormDrawer.svelte';
	import TempPasswordModal from '../settings/TempPasswordModal.svelte';

	// "New sales person" from the deal form. Reuses Settings → Add User, so a salesperson is a normal
	// user of this company (Staff role): a known email joins this company instead of creating a duplicate.
	interface Props {
		open: boolean;
		onclose: () => void;
		/** The new (or existing) user's id, to select them as the Saleperson. */
		oncreated: (userId: string) => void;
	}
	let { open, onclose, oncreated }: Props = $props();

	const fields: FormField[] = [
		{ name: 'name', label: 'Full Name', required: true, placeholder: 'Enter full name', full: true },
		{ name: 'email', label: 'Email', type: 'email', required: true, placeholder: 'name@example.com' },
		{ name: 'phone', label: 'Phone Number', type: 'tel', placeholder: '09 xxx xxx xxx' }
	];
	const client = useQueryClient();
	let result = $state<UserWithPassword | null>(null);
	const add = createAddUserMutation((r) => {
		client.invalidateQueries({ queryKey: queryKeys.crm.all }); // the Saleperson / Consultant pickers
		oncreated(r.user.id);
		if (r.temporaryPassword) result = r;
	});
</script>

<FormDrawer
	{open}
	title="New Sales Person"
	{fields}
	placement="center"
	width={480}
	submitLabel="Add Sales Person"
	pending={add.isPending}
	onsubmit={(p) => add.mutateAsync({ ...p, role: 'Staff' })}
	{onclose}
/>

<TempPasswordModal {result} title="Sales person added" onclose={() => (result = null)} />
