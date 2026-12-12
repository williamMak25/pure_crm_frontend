<script lang="ts">
	import { goto } from '$app/navigation';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { page } from '$app/state';
	import DealDialog from '#lib/components/crm/DealDialog.svelte';
	import OdooImportModal from '#lib/components/crm/OdooImportModal.svelte';
	import PipelineChart from '#lib/components/crm/PipelineChart.svelte';
	import PipelineColumn from '#lib/components/crm/PipelineColumn.svelte';
	import PipelineSearchBar from '#lib/components/crm/PipelineSearchBar.svelte';
	import { filterQuery, hasFilters, parseSearch, searchParams, type PipelineSearch } from '#lib/components/crm/pipeline-search.ts';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import { queryKeys } from '#lib/queries/keys.ts';
	import FormDrawer from '#lib/components/forms/FormDrawer.svelte';
	import ModuleLayout from '#lib/components/layout/ModuleLayout.svelte';
	import Button from '#lib/components/ui/button/Button.svelte';
	import Modal from '#lib/components/ui/modal/Modal.svelte';
	import Select from '#lib/components/ui/select/Select.svelte';
	import Skeleton from '#lib/components/ui/skeleton/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/state/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/state/ErrorState.svelte';
	import { FORMS } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import {
		createAddStageMutation,
		createDeleteDealMutation,
		createDeleteStageMutation,
		createMoveDealMutation,
		createPipelineQuery,
		createUpdateDealMutation,
		createUpdateStageMutation
	} from '#lib/queries/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { Deal, PipelineStage } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';

	// Filters, grouping and the view live in the URL (bookmark, share, or save as a Favorite).
	const search = $derived(parseSearch(page.url.searchParams));
	const filters = $derived(filterQuery(search));
	const filtered = $derived(hasFilters(search));
	function setSearch(next: PipelineSearch) {
		const params = searchParams(next);
		const deal = page.url.searchParams.get('deal');
		if (deal) params.set('deal', deal);
		goto(`?${params}`, { replace: true, reset: false });
	}
	const applySaved = (query: string) => goto(`?${query}`, { replace: true, reset: false });

	// Each business has its own pipeline; follow the navbar switcher. The API applies the filters.
	const pipeline = createPipelineQuery(
		() => ui.companyId,
		() => filters
	);
	// The whole board, for stage pickers and counts that must not depend on the filters
	// (one shared request when nothing is filtered).
	const fullPipeline = createPipelineQuery(() => ui.companyId);
	let stageOpen = $state(false);
	const addStage = createAddStageMutation();
	let dealStage = $state<PipelineStage | null>(null);
	// "Copy link", the Follow-up tab and the navbar search point here with ?deal=<id>.
	let openDeal = $state<string | null>(null);
	let linkedDeal = '';
	$effect.pre(() => {
		const id = page.url.searchParams.get('deal') ?? '';
		if (id !== linkedDeal) openDeal = (linkedDeal = id) || null;
	});
	// A notification about an activity opens the card on its Activity tab (?tab=activity).
	const dealTab = $derived((['note', 'activity', 'files'] as const).find((t) => t === page.url.searchParams.get('tab')));
	const updateDeal = createUpdateDealMutation();
	const deleteDeal = createDeleteDealMutation();
	const moveDeal = createMoveDealMutation(() => queryKeys.crm.pipeline(ui.companyId, JSON.stringify(filters)));

	// What the role may do (the API enforces the same rules). Stages are managed by the company's Super Admin.
	const me = createMeQuery();
	const canMove = $derived(can(me.data, 'crm', 'update'));
	const canAdd = $derived(can(me.data, 'crm', 'create'));
	const canDelete = $derived(can(me.data, 'crm', 'delete'));
	const manageStages = $derived(!!me.data?.isCompanySuperAdmin);
	let importOpen = $state(false);
	const stageRefs = $derived((fullPipeline.data ?? pipeline.data ?? []).map((s) => ({ id: s.id, name: s.name })));

	/* ---------- moving cards ---------- */
	// Drag and drop between stages (desktop); the card's ⋮ menu has "Move to …" for touch and keyboard.
	// Nothing is sent while dragging: one request on drop, applied optimistically (see createMoveDealMutation).
	let dragDeal = $state<Deal | null>(null);
	const END = 1_000_000; // the API puts the card last
	function moveToStage(dealId: string, stageId: string) {
		const target = pipeline.data?.find((s) => s.id === stageId);
		moveDeal.mutate({ id: dealId, stageId, position: END, index: target?.deals.length ?? 0 });
	}
	/**
	 * `index` counts the cards shown in the stage. On a filtered board some cards are hidden, so the
	 * stored position comes from the card it lands before (its place among all the stage's cards).
	 */
	function dropDeal(stageId: string, index: number) {
		const deal = dragDeal;
		dragDeal = null;
		stopScroll();
		if (!deal) return;
		const from = pipeline.data?.find((s) => s.deals.some((d) => d.id === deal.id));
		if (from?.id === stageId && index === from.deals.findIndex((d) => d.id === deal.id)) return; // dropped where it was
		const shown = (pipeline.data?.find((s) => s.id === stageId)?.deals ?? []).filter((d) => d.id !== deal.id);
		const sameStage = deal.stageId === stageId;
		const siblingIndex = (d: Deal) => d.position - (sameStage && deal.position < d.position ? 1 : 0);
		const position = index < shown.length ? siblingIndex(shown[index]) : shown.length ? siblingIndex(shown[shown.length - 1]) + 1 : END;
		moveDeal.mutate({ id: deal.id, stageId, position, index });
	}

	// Scroll the board sideways while dragging near its left / right edge, so far stages are reachable.
	let board = $state<HTMLElement | null>(null);
	let scrollSpeed = 0;
	let scrollFrame = 0;
	function edgeScroll(e: DragEvent) {
		if (!dragDeal || !board) return;
		const r = board.getBoundingClientRect();
		const edge = Math.min(96, r.width / 4);
		scrollSpeed = e.clientX < r.left + edge ? -12 : e.clientX > r.right - edge ? 12 : 0;
		if (scrollSpeed && !scrollFrame) {
			const step = () => {
				if (!scrollSpeed || !board) return void (scrollFrame = 0);
				board.scrollLeft += scrollSpeed;
				scrollFrame = requestAnimationFrame(step);
			};
			scrollFrame = requestAnimationFrame(step);
		}
	}
	function stopScroll() {
		scrollSpeed = 0;
		cancelAnimationFrame(scrollFrame);
		scrollFrame = 0;
	}

	async function confirmDelete(dealId: string) {
		const name = pipeline.data?.flatMap((s) => s.deals).find((d) => d.id === dealId)?.name ?? 'This card';
		if (await confirmAction({ title: 'Delete pipeline card?', message: `${name}'s card will be removed from the pipeline. The lead stays in Leads.`, confirmLabel: 'Delete card' }))
			deleteDeal.mutate(dealId);
	}

	/* ---------- managing stages (Super Admin) ---------- */
	let renaming = $state<PipelineStage | null>(null);
	const renameStage = createUpdateStageMutation({ success: 'Stage renamed' });
	const reorderStage = createUpdateStageMutation();
	let removing = $state<PipelineStage | null>(null);
	let moveTo = $state('');
	const removeStage = createDeleteStageMutation(() => (removing = null));
	const moveTargets = $derived((fullPipeline.data ?? []).filter((s) => s.id !== removing?.id).map((s) => ({ label: `${s.name} (${s.deals.length})`, value: s.id })));
	function startRemove(stage: PipelineStage) {
		// The real stage, with all its cards, not the filtered column.
		removing = fullPipeline.data?.find((s) => s.id === stage.id) ?? stage;
		moveTo = '';
	}
</script>

<svelte:head><title>Pipeline · PURE ERP</title></svelte:head>

<ModuleLayout {...MODULES.crm}>
	{#snippet action()}
		{#if canAdd}<Button variant="outline-brand" size="lg" icon="upload" onclick={() => (importOpen = true)}>Import from Odoo</Button>{/if}
		{#if manageStages}<Button size="lg" icon="plus" onclick={() => (stageOpen = true)}>Add Pipeline</Button>{/if}
	{/snippet}

	{#if ui.companyId}
		<div class="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start">
			<div class="min-w-0 flex-1"><PipelineSearchBar {search} onchange={setSearch} onapply={applySaved} /></div>
			<div class="inline-flex shrink-0 self-start rounded-lg border border-neutral-200 bg-white p-0.5" role="group" aria-label="View">
				{#each [{ value: 'kanban', label: 'Board', icon: 'board' }, { value: 'chart', label: 'Chart', icon: 'trendingUp' }] as const as v (v.value)}
					<button
						type="button"
						class="inline-flex h-[36px] items-center gap-1.5 rounded-md px-3 text-sm {search.view === v.value ? 'bg-neutral-800 text-white' : 'text-neutral-700 hover:bg-neutral-100'}"
						aria-pressed={search.view === v.value}
						onclick={() => setSearch({ ...search, view: v.value })}
					>
						<Icon name={v.icon} size={16} />{v.label}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	{#if !ui.companyId}
		<div class="rounded-xl bg-white"><EmptyState title="Pick a company" description="Each company has its own pipeline. Choose one in the switcher above." /></div>
	{:else if pipeline.isPending}
		<div class="flex gap-3 overflow-hidden" aria-busy="true">
			{#each [4, 2, 1, 0] as n, i (i)}
				<div class="flex w-[252px] shrink-0 flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-3">
					<Skeleton height="16px" width="40%" /><Skeleton height="6px" />
					{#each Array(n) as _, j (j)}<Skeleton height="120px" rounded="lg" />{/each}
				</div>
			{/each}
		</div>
	{:else if pipeline.isError}
		<div class="rounded-xl bg-white"><ErrorState error={pipeline.error} onretry={() => pipeline.refetch()} /></div>
	{:else if !pipeline.data.length}
		<div class="rounded-xl bg-white">
			<EmptyState
				title="No pipeline stages yet"
				description={manageStages ? 'Add a stage to start tracking opportunities.' : 'Ask a Super Admin to add the pipeline stages.'}
			/>
		</div>
	{:else if search.view === 'chart'}
		<PipelineChart {search} onchange={setSearch} />
	{:else}
		{#if filtered}
			<p class="mb-2 text-sm text-neutral-500" aria-live="polite">
				Showing {pipeline.data.reduce((n, s) => n + s.deals.length, 0)} of {(fullPipeline.data ?? []).reduce((n, s) => n + s.deals.length, 0)} cards.
			</p>
		{/if}
		<div
			bind:this={board}
			class="scrollbar-thin -mx-4 flex gap-3 overflow-x-auto px-4 pb-3 transition-opacity sm:-mx-5 sm:px-5 {pipeline.isPlaceholderData ? 'opacity-60' : ''}"
			role="region"
			aria-label="Pipeline board"
			ondragover={edgeScroll}
			ondragleave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && stopScroll()}
			ondrop={stopScroll}
		>
			{#each pipeline.data as stage, i (stage.id)}
				<PipelineColumn
					{stage}
					onadd={() => (dealStage = stage)}
					onopen={(id) => (openDeal = id)}
					allStages={stageRefs}
					onmovedeal={moveToStage}
					dragDealId={dragDeal?.id ?? null}
					dragEnabled={canMove}
					ondragdeal={(d) => {
						dragDeal = d;
						if (!d) stopScroll();
					}}
					ondropdeal={(index) => dropDeal(stage.id, index)}
					ondelete={confirmDelete}
					onrate={(id, rating) => updateDeal.mutate({ id, body: { rating } })}
					{canAdd}
					{canDelete}
					manage={manageStages
						? {
								onrename: () => (renaming = stage),
								onremove: () => startRemove(stage),
								onmove: (step) => reorderStage.mutate({ id: stage.id, body: { position: i + step } }),
								first: i === 0,
								last: i === pipeline.data.length - 1
							}
						: undefined}
				/>
			{/each}
		</div>
	{/if}
</ModuleLayout>

<FormDrawer
	bind:open={stageOpen}
	title="Add Pipeline Stage"
	fields={FORMS.pipeline}
	placement="center"
	width={426}
	pending={addStage.isPending}
	onsubmit={(p) => addStage.mutateAsync({ name: String(p.name).trim() })}
	onclose={() => (stageOpen = false)}
/>

{#if renaming}
	{@const stage = renaming}
	{#key stage.id}
		<FormDrawer
			open
			title="Rename Stage"
			fields={FORMS.pipeline}
			initial={{ name: stage.name }}
			submitLabel="Rename"
			placement="center"
			width={426}
			pending={renameStage.isPending}
			onsubmit={(p) => (String(p.name).trim() === stage.name ? undefined : renameStage.mutateAsync({ id: stage.id, body: { name: String(p.name).trim() } }))}
			onclose={() => (renaming = null)}
		/>
	{/key}
{/if}

<Modal open={!!removing} title="Remove {removing?.name ?? ''} stage" width={460} onclose={() => (removing = null)}>
	{#if removing}
		{#if removing.deals.length}
			<div class="flex flex-col gap-4">
				<p class="text-sm text-neutral-700">
					{removing.name} has {removing.deals.length}
					{removing.deals.length === 1 ? 'lead' : 'leads'}. Choose the stage to move {removing.deals.length === 1 ? 'it' : 'them'} to before the stage is removed.
					Nothing else about the leads changes.
				</p>
				<Select bind:value={moveTo} label="Move leads to" required placeholder="Select a stage" options={moveTargets} />
			</div>
		{:else}
			<p class="text-sm text-neutral-700">This stage has no leads. Remove it?</p>
		{/if}
	{/if}
	{#snippet footer()}
		<Button variant="outline-brand" size="lg" fullWidth onclick={() => (removing = null)} disabled={removeStage.isPending}>Cancel</Button>
		<Button
			size="lg"
			fullWidth
			loading={removeStage.isPending}
			disabled={!!removing?.deals.length && !moveTo}
			onclick={() => removing && removeStage.mutate({ id: removing.id, moveTo: removing.deals.length ? moveTo : undefined })}
		>
			{removing?.deals.length ? 'Move leads & remove' : 'Remove stage'}
		</Button>
	{/snippet}
</Modal>

<DealDialog
	dealId={openDeal}
	stage={dealStage}
	tab={dealTab}
	onclose={() => {
		openDeal = null;
		dealStage = null;
		// Drop ?deal= so the same link (search result, Follow-up row) opens the card again next time.
		if (page.url.searchParams.has('deal')) {
			const url = new URL(page.url.href);
			url.searchParams.delete('deal');
			url.searchParams.delete('tab');
			linkedDeal = '';
			goto(url, { replace: true, reset: false });
		}
	}}
/>

<OdooImportModal open={importOpen} onclose={() => (importOpen = false)} />
