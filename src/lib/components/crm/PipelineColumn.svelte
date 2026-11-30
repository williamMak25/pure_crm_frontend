<script lang="ts">
	import type { Deal, PipelineStage } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import Dropdown from '../ui/dropdown/Dropdown.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import PipelineCard from './PipelineCard.svelte';

	// Figma "Pipeline List Card": 252px white column, stage header with its lead count ("New (12)").
	// Also a drop zone: deals can be dragged here from any stage.
	interface Props {
		stage: PipelineStage;
		onadd: () => void;
		onopen: (dealId: string) => void;
		ondelete: (dealId: string) => void;
		onrate?: (dealId: string, rating: number) => void;
		/** Every stage of the board, for the card's "Move to …" menu. */
		allStages: { id: string; name: string }[];
		onmovedeal: (dealId: string, stageId: string) => void;
		/** The deal being dragged anywhere on the board, if any. */
		dragDealId: string | null;
		dragEnabled: boolean;
		ondragdeal: (deal: Deal | null) => void;
		/** `index` counts the stage's deals without the dragged one. */
		ondropdeal: (index: number) => void;
		/** Roles that can add / delete cards (the API checks the same permissions). */
		canAdd?: boolean;
		canDelete?: boolean;
		/** Super Admin: rename, reorder and remove the stage. */
		manage?: { onrename: () => void; onremove: () => void; onmove: (step: -1 | 1) => void; first: boolean; last: boolean };
	}
	let {
		stage,
		onadd,
		onopen,
		ondelete,
		onrate,
		allStages,
		onmovedeal,
		dragDealId,
		dragEnabled,
		ondragdeal,
		ondropdeal,
		canAdd = true,
		canDelete = true,
		manage
	}: Props = $props();
	const stageItems = $derived(
		manage
			? [
					{ value: 'rename', label: 'Rename stage', icon: 'edit' as const },
					{ value: 'left', label: 'Move left', icon: 'chevronLeft' as const, disabled: manage.first },
					{ value: 'right', label: 'Move right', icon: 'chevronRight' as const, disabled: manage.last },
					{ value: 'remove', label: 'Remove stage', icon: 'trash' as const, danger: true }
				]
			: []
	);
	const moveTargets = $derived(dragEnabled ? allStages.filter((s) => s.id !== stage.id) : []);

	let hoverIndex = $state<number | null>(null);
	const dropIndex = $derived(dragDealId ? hoverIndex : null);
	// The count follows the cards on screen, so it updates as soon as a card is moved, added or removed.
	const count = $derived(stage.deals.length);
	const fromHere = $derived(!!dragDealId && stage.deals.some((d) => d.id === dragDealId));
	const others = $derived(stage.deals.filter((d) => d.id !== dragDealId));
	const indexOf = $derived(new Map(others.map((d, i) => [d.id, i])));

	function indexAt(section: HTMLElement, y: number) {
		let index = 0;
		for (const el of section.querySelectorAll<HTMLElement>('[data-deal-id]')) {
			if (el.dataset.dealId === dragDealId) continue;
			const r = el.getBoundingClientRect();
			if (y > r.top + r.height / 2) index++;
			else break;
		}
		return index;
	}
</script>

{#snippet placeholder()}
	<div class="h-20 shrink-0 rounded-lg border-2 border-dashed border-brand-300 bg-brand-50/60" aria-hidden="true"></div>
{/snippet}

<section
	class={cn(
		'flex w-[252px] shrink-0 flex-col gap-3 self-start rounded-xl border bg-white p-3 transition-[border-color,box-shadow,background-color] duration-150',
		dropIndex !== null ? 'border-brand-300 bg-brand-50/40 ring-4 ring-brand-100' : dragDealId ? 'border-dashed border-neutral-300' : 'border-neutral-200'
	)}
	aria-label="{stage.name} stage, {count} {count === 1 ? 'lead' : 'leads'}"
	ondragover={(e) => {
		if (!dragDealId) return;
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
		hoverIndex = indexAt(e.currentTarget, e.clientY);
	}}
	ondragleave={(e) => {
		if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hoverIndex = null;
	}}
	ondrop={(e) => {
		if (!dragDealId) return;
		e.preventDefault();
		ondropdeal(hoverIndex ?? others.length);
		hoverIndex = null;
	}}
>
	<header class="flex items-center justify-between gap-2 border-b-2 pb-2" style:border-color={stage.color}>
		<h2 class="flex min-w-0 items-baseline gap-1 text-sm font-medium text-neutral-800">
			<span class="truncate" title={stage.name}>{stage.name}</span>
			<span class="shrink-0 text-neutral-500 tabular-nums" aria-hidden="true">({count})</span>
		</h2>
		<div class="flex shrink-0 items-center gap-0.5">
			{#if dropIndex !== null && !fromHere}<span class="text-xs text-brand-600">Drop here</span>{/if}
			{#if canAdd}
				<button type="button" class="grid size-6 place-items-center rounded text-neutral-700 hover:bg-neutral-100" aria-label="Add deal to {stage.name}" onclick={onadd}>
					<Icon name="plus" size={18} />
				</button>
			{/if}
			{#if manage}
				<Dropdown
					items={stageItems}
					onselect={(v) => (v === 'rename' ? manage.onrename() : v === 'remove' ? manage.onremove() : manage.onmove(v === 'left' ? -1 : 1))}
					triggerLabel="Manage {stage.name} stage"
					triggerClass="grid size-6 place-items-center rounded text-neutral-700 hover:bg-neutral-100"
				>
					{#snippet trigger()}<Icon name="moreVertical" size={18} />{/snippet}
				</Dropdown>
			{/if}
		</div>
	</header>
	{#if !stage.deals.length && dropIndex === null}
		<p class="rounded-lg border border-dashed border-neutral-200 px-3 py-6 text-center text-xs text-neutral-400">
			{dragDealId ? 'Drop a card here' : 'No leads in this stage'}
		</p>
	{:else}
		<div class="flex flex-col gap-3">
			{#each stage.deals as deal (deal.id)}
				{#if dropIndex !== null && indexOf.get(deal.id) === dropIndex}{@render placeholder()}{/if}
				<PipelineCard
					{deal}
					{canDelete}
					onopen={() => onopen(deal.id)}
					ondelete={() => ondelete(deal.id)}
					onrate={(r) => onrate?.(deal.id, r)}
					{moveTargets}
					onmove={(stageId) => onmovedeal(deal.id, stageId)}
					draggable={dragEnabled}
					dragging={dragDealId === deal.id}
					ondragstart={() => ondragdeal(deal)}
					ondragend={() => {
						hoverIndex = null;
						ondragdeal(null);
					}}
				/>
			{/each}
			{#if dropIndex !== null && dropIndex >= others.length}{@render placeholder()}{/if}
		</div>
	{/if}
</section>
