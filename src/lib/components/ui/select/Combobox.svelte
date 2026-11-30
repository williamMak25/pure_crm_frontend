<script lang="ts">
	import Field from '../input/Field.svelte';
	import Icon from '../icon/Icon.svelte';
	import { cn } from '#lib/utils/cn.ts';

	// Searchable single-select (ARIA combobox): type to filter, arrows + Enter to pick, Esc to close.
	// Only listed options can be chosen; free text is never submitted.
	export type ComboOption = { label: string; value: string; hint?: string };

	interface Props {
		value?: string;
		options: ComboOption[];
		label?: string;
		placeholder?: string;
		error?: string;
		required?: boolean;
		disabled?: boolean;
		loading?: boolean;
		/** Shown when nothing matches the typed text. */
		emptyText?: string;
		/** Allow clearing back to no selection. */
		clearable?: boolean;
		id?: string;
		class?: string;
	}

	let {
		value = $bindable(''),
		options,
		label,
		placeholder = 'Search…',
		error,
		required,
		disabled,
		loading = false,
		emptyText = 'No matches',
		clearable = true,
		id = `cb-${Math.random().toString(36).slice(2, 9)}`,
		class: className
	}: Props = $props();

	const listId = $derived(`${id}-list`);
	let open = $state(false);
	let query = $state('');
	let active = $state(0);
	let input = $state<HTMLInputElement | null>(null);

	const selected = $derived(options.find((o) => o.value === value));
	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return options;
		return options.filter((o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q));
	});

	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	function show() {
		clearTimeout(closeTimer);
		if (disabled) return;
		open = true;
		query = '';
		active = Math.max(0, filtered.findIndex((o) => o.value === value));
	}
	function pick(option: ComboOption) {
		value = option.value;
		open = false;
		query = '';
	}
	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			if (!open) return show();
			const step = e.key === 'ArrowDown' ? 1 : -1;
			active = (active + step + filtered.length) % Math.max(filtered.length, 1);
			document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: 'nearest' });
		} else if (e.key === 'Enter' && open) {
			e.preventDefault();
			if (filtered[active]) pick(filtered[active]);
		} else if (e.key === 'Escape' && open) {
			e.preventDefault();
			e.stopPropagation(); // keep the surrounding dialog open
			open = false;
			query = '';
		}
	}
</script>

<Field {id} {label} {required} {error} class={className}>
	<div class="relative">
		<div
			class={cn(
				'flex h-[42px] items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-50',
				disabled && 'cursor-not-allowed bg-neutral-100',
				error && 'border-brand-500'
			)}
		>
			<Icon name="search" size={16} class="shrink-0 text-neutral-400" />
			<input
				bind:this={input}
				{id}
				role="combobox"
				aria-expanded={open}
				aria-controls={listId}
				aria-autocomplete="list"
				aria-activedescendant={open && filtered[active] ? `${id}-opt-${active}` : undefined}
				aria-invalid={error ? 'true' : undefined}
				autocomplete="off"
				{disabled}
				class="h-full w-full min-w-0 border-0 bg-transparent p-0 text-sm text-neutral-800 outline-none placeholder:text-neutral-400 focus:ring-0 disabled:cursor-not-allowed"
				placeholder={selected ? selected.label : placeholder}
				value={open ? query : (selected?.label ?? '')}
				oninput={(e) => {
					clearTimeout(closeTimer);
					query = e.currentTarget.value;
					open = true;
					active = 0;
				}}
				onfocus={show}
				onclick={() => !open && show()}
				onblur={() => (closeTimer = setTimeout(() => (open = false), 120))}
				{onkeydown}
			/>
			{#if clearable && value && !disabled}
				<button
					type="button"
					class="shrink-0 text-neutral-400 hover:text-brand-600"
					aria-label="Clear {label ?? 'selection'}"
					onmousedown={(e) => e.preventDefault()}
					onclick={() => {
						value = '';
						input?.focus();
					}}
				>
					<Icon name="close" size={16} />
				</button>
			{/if}
			<Icon name="chevronDown" size={18} class="pointer-events-none shrink-0 text-neutral-600" />
		</div>
		{#if open}
			<ul
				id={listId}
				role="listbox"
				aria-label={label}
				class="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-neutral-200 bg-white p-1 shadow-pop"
			>
				{#if loading}
					<li class="px-3 py-2 text-sm text-neutral-500">Loading…</li>
				{:else if !filtered.length}
					<li class="px-3 py-2 text-sm text-neutral-500">{emptyText}</li>
				{:else}
					{#each filtered as option, i (option.value)}
						<!-- Keyboard selection is handled on the input (arrows + Enter), as in an ARIA combobox. -->
						<!-- svelte-ignore a11y_click_events_have_key_events -->
						<li
							id="{id}-opt-{i}"
							role="option"
							aria-selected={option.value === value}
							class={cn(
								'flex cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-sm text-neutral-800',
								i === active && 'bg-neutral-100',
								option.value === value && 'text-brand-600'
							)}
							onmousedown={(e) => e.preventDefault()}
							onmouseenter={() => (active = i)}
							onclick={() => pick(option)}
						>
							<span class="truncate">{option.label}</span>
							{#if option.hint}<span class="shrink-0 text-xs text-neutral-500">{option.hint}</span>{/if}
						</li>
					{/each}
				{/if}
			</ul>
		{/if}
	</div>
</Field>
