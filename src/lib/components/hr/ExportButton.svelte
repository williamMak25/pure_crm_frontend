<script lang="ts">
	import { toast } from 'svelte-sonner';
	import Icon from '../ui/icon/Icon.svelte';
	import Spinner from '../ui/spinner/Spinner.svelte';

	// "Export Excel" beside a table's filters: downloads what the table shows (every page, not just this one).
	interface Props {
		onexport: () => Promise<void>;
		label?: string;
	}
	let { onexport, label = 'Export Excel' }: Props = $props();
	let busy = $state(false);

	async function run() {
		busy = true;
		try {
			await onexport();
		} catch (e) {
			toast.error((e as Error).message || 'The export failed');
		} finally {
			busy = false;
		}
	}
</script>

<button
	type="button"
	class="inline-flex h-8 items-center gap-1.5 rounded-md border border-neutral-200 bg-white px-2.5 text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-60"
	disabled={busy}
	aria-busy={busy}
	onclick={run}
>
	{#if busy}<Spinner size={14} />{:else}<Icon name="download" size={16} />{/if}{label}
</button>
