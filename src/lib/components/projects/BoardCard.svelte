<script lang="ts">
	import type { Board } from '#lib/types/index.ts';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import { formatDate } from '#lib/utils/format.ts';
	import BoardMenu from './BoardMenu.svelte';
	import { LABEL_COLORS } from './labels';

	// Figma "Project Card": the board's name as the header (the project is already picked in the dropdown),
	// task count + status, due date footer.
	let { board }: { board: Board } = $props();
	/** The board's colour: a stripe along the top and the dot before its name. */
	const tone = $derived(board.color ? LABEL_COLORS[board.color].bar : 'bg-brand-600');
</script>

<!-- The menu sits beside the link, not inside it (no buttons inside an <a>). -->
<div class="relative">
	<a
		href="/projects/{board.id}"
		class="group flex flex-col rounded-lg border border-neutral-200 bg-white shadow-card transition-shadow hover:shadow-pop focus-visible:outline-2"
	>
		{#if board.color}<span class="h-1.5 rounded-t-lg {tone}"></span>{/if}
		<div class="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 py-3 pr-12 pl-3 {board.color ? '' : 'rounded-t-lg'}">
			<span class="size-2.5 shrink-0 rounded-full {tone}"></span>
			<h2 class="min-w-0 truncate text-md font-medium text-neutral-800 group-hover:text-neutral-900" title={board.title}>{board.title}</h2>
		</div>
		<div class="flex items-center justify-between gap-2 border-b border-neutral-200 px-3 py-3">
			<p class="text-sm text-brand-600">{board.taskCount} Tasks</p>
			<StatusBadge status={board.status} />
		</div>
		<p class="flex items-center gap-1.5 px-3 py-3 text-sm text-neutral-600">
			<Icon name="calendar" size={18} />Due Date: {board.dueDate ? formatDate(board.dueDate) : 'Not set'}
		</p>
	</a>
	<div class="absolute top-2 right-2"><BoardMenu {board} /></div>
</div>
