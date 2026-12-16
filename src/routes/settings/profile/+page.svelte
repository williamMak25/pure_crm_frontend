<script lang="ts">
	import Avatar from '#lib/components/ui/avatar/Avatar.svelte';
	import StatusBadge from '#lib/components/ui/badge/StatusBadge.svelte';
	import Button from '#lib/components/ui/button/Button.svelte';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import Input from '#lib/components/ui/input/Input.svelte';
	import Skeleton from '#lib/components/ui/skeleton/Skeleton.svelte';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createChangePasswordMutation, createUpdateProfileMutation } from '#lib/queries/modules.ts';

	// "My Profile": everyone's own account. Name and phone numbers can be changed here; email and role are set by
	// the Super Admin in User Management.
	const me = createMeQuery();
	const save = createUpdateProfileMutation();
	let draft = $state<{ name: string; phones: string[] } | null>(null);
	$effect(() => {
		if (draft === null && me.data) draft = { name: me.data.name, phones: [...(me.data.phones ?? []), '', ''].slice(0, Math.max(2, me.data.phones?.length ?? 0)) };
	});
	const dirty = $derived(
		!!draft && !!me.data && (draft.name.trim() !== me.data.name || draft.phones.map((p) => p.trim()).filter(Boolean).join('|') !== (me.data.phones ?? []).join('|'))
	);
	function submitProfile(e: SubmitEvent) {
		e.preventDefault();
		if (!draft || !draft.name.trim()) return;
		save.mutate({ name: draft.name.trim(), phones: draft.phones.map((p) => p.trim()).filter(Boolean) });
	}

	let password = $state({ current: '', next: '', confirm: '' });
	const change = createChangePasswordMutation(() => (password = { current: '', next: '', confirm: '' }));
	const passwordError = $derived(
		password.next && password.next.length < 8 ? 'At least 8 characters' : password.confirm && password.confirm !== password.next ? "Passwords don't match" : ''
	);
	function submitPassword(e: SubmitEvent) {
		e.preventDefault();
		if (!password.current || !password.next || passwordError) return;
		change.mutate({ currentPassword: password.current, newPassword: password.next });
	}
</script>

<svelte:head><title>My Profile · PURE ERP</title></svelte:head>

<section class="flex flex-col gap-4 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:p-5" aria-label="Your account">
	{#if me.isPending || !me.data}
		<Skeleton width="72px" height="72px" rounded="full" />
		<div class="flex flex-1 flex-col gap-2"><Skeleton width="180px" height="20px" /><Skeleton width="240px" height="14px" /></div>
	{:else}
		<Avatar src={me.data.avatar} name={me.data.name} size={72} />
		<div class="flex flex-1 flex-col gap-1.5">
			<h2 class="text-md font-medium text-neutral-800">{me.data.name}</h2>
			<p class="flex items-center gap-1.5 text-xs text-neutral-600"><Icon name="mail" size={16} />{me.data.email}</p>
			{#if me.data.company}<p class="flex items-center gap-1.5 text-xs text-neutral-600"><Icon name="building" size={16} />{me.data.company}</p>{/if}
		</div>
		<StatusBadge status={me.data.role} tone="red" />
	{/if}
</section>

<div class="grid grid-cols-1 gap-4 xl:grid-cols-2">
	<form class="flex flex-col gap-4 rounded-xl bg-white p-4 sm:p-5" onsubmit={submitProfile} aria-labelledby="profile-details">
		<h2 id="profile-details" class="border-b border-neutral-200 pb-3 text-md font-medium text-neutral-800">Your details</h2>
		{#if draft}
			<Input bind:value={draft.name} label="Full Name" required error={draft.name.trim() ? '' : 'Enter your name'} />
			<Input value={me.data?.email ?? ''} label="Email" disabled hint="Your sign-in email. Ask the Super Admin to change it." />
			{#each draft.phones as _, i (i)}
				<Input bind:value={draft.phones[i]} type="tel" label={i === 0 ? 'Phone Number' : `Phone Number ${i + 1}`} placeholder="09 xxx xxx xxx" />
			{/each}
			<div class="flex justify-end">
				<Button type="submit" size="lg" loading={save.isPending} disabled={!dirty || !draft.name.trim()}>Save Details</Button>
			</div>
		{/if}
	</form>

	<form class="flex flex-col gap-4 rounded-xl bg-white p-4 sm:p-5" onsubmit={submitPassword} aria-labelledby="profile-password">
		<h2 id="profile-password" class="border-b border-neutral-200 pb-3 text-md font-medium text-neutral-800">Change Password</h2>
		<Input bind:value={password.current} type="password" label="Current Password" autocomplete="current-password" required />
		<Input bind:value={password.next} type="password" label="New Password" autocomplete="new-password" required hint="At least 8 characters" />
		<Input bind:value={password.confirm} type="password" label="Confirm New Password" autocomplete="new-password" required error={passwordError} />
		<p class="text-xs text-neutral-500">Other devices are signed out; this one stays signed in.</p>
		<div class="flex justify-end">
			<Button type="submit" size="lg" loading={change.isPending} disabled={!password.current || !password.next || !password.confirm || !!passwordError}>
				Update Password
			</Button>
		</div>
	</form>
</div>
