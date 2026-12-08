<script lang="ts">
	// A compact dropdown beside the table search, e.g. "All statuses". Empty value = no filter.
	interface Props {
		value: string;
		label: string;
		placeholder: string;
		options: (string | { label: string; value: string })[];
	}
	let { value = $bindable(), label, placeholder, options }: Props = $props();
	const opts = $derived(options.map((o) => (typeof o === 'string' ? { label: o, value: o } : o)));
</script>

<select
	bind:value
	aria-label={label}
	class="h-8 max-w-48 rounded-md border-0 bg-neutral-50 py-0 pr-8 pl-2.5 text-sm text-neutral-700 focus:ring-2 focus:ring-brand-50 {value ? 'bg-brand-50 text-brand-600' : ''}"
>
	<option value="">{placeholder}</option>
	{#each opts as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
</select>
