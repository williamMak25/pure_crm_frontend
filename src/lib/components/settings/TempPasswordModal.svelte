<script lang="ts">
	import { toast } from 'svelte-sonner';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Modal from '../ui/modal/Modal.svelte';

	// Shown once after "Add User", "Reset password" or an employee's "Create a new login". The sign-in details are
	// emailed to the person; the password is shown here too, to pass on if the email didn't go out.
	type Result = { user: { name: string; email: string }; temporaryPassword: string | null; emailed?: boolean; emailProblem?: string | null };
	let { result, title, onclose }: { result: Result | null; title: string; onclose: () => void } = $props();

	async function copy() {
		if (!result?.temporaryPassword) return;
		await navigator.clipboard?.writeText(result.temporaryPassword);
		toast.success('Password copied');
	}
</script>

<Modal open={!!result} {title} width={460} {onclose}>
	{#if result}
		<div class="flex flex-col gap-4">
			{#if result.emailed}
				<p class="flex gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
					<Icon name="check" size={18} class="mt-0.5 shrink-0" />
					<span>The sign-in details were emailed to <span class="font-medium">{result.user.email}</span>. Ask {result.user.name} to check their inbox (and spam folder).</span>
				</p>
			{:else}
				<p class="flex gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
					<Icon name="alert" size={18} class="mt-0.5 shrink-0" />
					<span>The email couldn't be sent{result.emailProblem ? ` (${result.emailProblem})` : ''}. Share the password below with {result.user.name} yourself.</span>
				</p>
			{/if}
			<p class="text-sm text-neutral-700">
				Temporary password for <span class="font-medium text-neutral-800">{result.user.name}</span> ({result.user.email}). It won't be shown
				again; they can change it under My Profile after signing in.
			</p>
			<div class="flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2.5">
				<code class="flex-1 font-mono text-md tracking-wide text-neutral-800" aria-label="Temporary password">{result.temporaryPassword}</code>
				<button type="button" class="grid size-8 place-items-center rounded-md text-neutral-600 hover:bg-neutral-200" aria-label="Copy password" onclick={copy}>
					<Icon name="copy" size={18} />
				</button>
			</div>
		</div>
	{/if}
	{#snippet footer()}
		<Button size="lg" fullWidth onclick={onclose}>Done</Button>
	{/snippet}
</Modal>
