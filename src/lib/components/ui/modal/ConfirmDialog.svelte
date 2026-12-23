<script lang="ts">
	import { confirmState, settleConfirm } from '#lib/stores/confirm.svelte.ts';
	import Button from '../button/Button.svelte';
	import Icon from '../icon/Icon.svelte';
	import Modal from './Modal.svelte';

	// The app's confirmation dialog (see confirmAction). Mounted once in the root layout.
	// Keeps showing the last question while it animates closed, so the text doesn't vanish mid-fade.
	const current = $derived(confirmState.current);
	let shown = $state(confirmState.current);
	$effect(() => {
		if (current) shown = current;
	});
</script>

<Modal open={!!current} title={shown?.title} width={shown?.alternative ? 560 : 420} raised role="alertdialog" onclose={() => settleConfirm(false)}>
	<div class="flex gap-3">
		{#if shown?.danger}
			<span class="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Icon name="alert" size={20} /></span>
		{/if}
		<p class="pt-1.5 text-sm text-neutral-600">{shown?.message}</p>
	</div>
	{#snippet footer()}
		<Button variant="outline" size="lg" fullWidth onclick={() => settleConfirm(false)}>Cancel</Button>
		{#if shown?.alternative}
			{@const alternative = shown.alternative}
			<Button variant="outline-brand" size="lg" fullWidth onclick={() => (settleConfirm(false), alternative.onselect())}>{alternative.label}</Button>
		{/if}
		<!-- Focus starts on Cancel's side of the page, but Enter on this button confirms. -->
		<Button size="lg" fullWidth class={shown?.danger ? '' : 'bg-neutral-800 hover:bg-neutral-900'} onclick={() => settleConfirm(true)}>
			{shown?.confirmLabel}
		</Button>
	{/snippet}
</Modal>
