<script lang="ts">
	import DealDialog from '#lib/components/crm/DealDialog.svelte';
	import SocialLink from '#lib/components/crm/SocialLink.svelte';
	import ModuleLayout from '#lib/components/layout/ModuleLayout.svelte';
	import Avatar from '#lib/components/ui/avatar/Avatar.svelte';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import { dateError, describeDate } from '#lib/components/ui/input/DateField.svelte';
	import Skeleton from '#lib/components/ui/skeleton/Skeleton.svelte';
	import EmptyState from '#lib/components/ui/state/EmptyState.svelte';
	import ErrorState from '#lib/components/ui/state/ErrorState.svelte';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createFollowUpsQuery, createToggleActivityMutation, createUpdateDealMutation } from '#lib/queries/modules.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { FollowUp } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { can } from '#lib/utils/permissions.ts';

	// Follow-up tab: a view of the pipeline, not a separate list. Each row is a pipeline card (same id),
	// still in its stage: its follow-up date, or one of its open planned activities. Overdue (red) are
	// past due and not done; "today" is the company's today. Rescheduling or ticking done updates the card.
	const followUps = createFollowUpsQuery(() => ui.companyId);
	const me = createMeQuery();
	const canUpdate = $derived(can(me.data, 'crm', 'update'));
	const reschedule = createUpdateDealMutation({ success: 'Follow-up date updated' });
	const clearDate = createUpdateDealMutation({ success: 'Follow-up done' });
	const toggleActivity = createToggleActivityMutation();
	let openDeal = $state<{ id: string; tab?: 'activity' } | null>(null);

	const sections = $derived(
		followUps.data
			? [
					{ key: 'overdue', title: 'Overdue', items: followUps.data.overdue, empty: 'Nothing overdue. Well done!' },
					{ key: 'today', title: 'Today', items: followUps.data.dueToday, empty: 'Nothing due today.' },
					{ key: 'upcoming', title: 'Upcoming', items: followUps.data.upcoming, empty: 'Nothing scheduled after today.' }
				]
			: []
	);

	function changeDate(item: FollowUp, value: string) {
		if (!value || value === item.followUpDate || dateError(value)) return;
		reschedule.mutate({ id: item.id, body: { followUpDate: value } });
	}
	const key = (item: FollowUp) => `${item.kind}-${item.activity?.id ?? item.id}`;
	const dueLabel = (item: FollowUp) => describeDate(item.dueDate, followUps.data?.today ?? item.dueDate);
</script>

<svelte:head><title>Follow-up · PURE ERP</title></svelte:head>

{#snippet row(item: FollowUp, overdue: boolean)}
	<li
		class={cn(
			'flex flex-col gap-3 rounded-lg border bg-white p-3',
			overdue ? 'border-brand-200 border-l-4 border-l-brand-500' : 'border-neutral-200'
		)}
	>
		<div class="flex min-w-0 flex-col gap-1.5">
			<div class="flex items-center justify-between gap-2">
				<button
					type="button"
					class="min-w-0 truncate text-left text-sm font-medium text-neutral-800 hover:text-brand-600 hover:underline"
					onclick={() => (openDeal = { id: item.id, tab: item.kind === 'activity' ? 'activity' : undefined })}
				>
					{item.name}
				</button>
				<span class="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md bg-neutral-100 px-2 text-xs text-neutral-700" title="Pipeline stage">
					<span class="size-2 rounded-full" style:background-color={item.stageColor}></span>{item.stageName}
				</span>
			</div>
			<!-- What is due, and when. -->
			<p class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
				{#if item.activity}
					<span class="inline-flex items-center gap-1 text-neutral-800"><Icon name="calendar" size={14} class="text-neutral-500" />{item.activity.kind}: {item.activity.summary}</span>
				{:else}
					<span class="inline-flex items-center gap-1 text-neutral-800"><Icon name="clock" size={14} class="text-neutral-500" />Follow-up</span>
				{/if}
				<span class={cn('text-xs', overdue ? 'font-medium text-brand-600' : 'text-neutral-500')}>
					{overdue ? 'Overdue · due' : 'Due'} {formatDate(item.dueDate)}{overdue ? ` (${dueLabel(item).split(' · ').at(-1)})` : ''}
				</span>
			</p>
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
				{#if item.activity?.assignedTo}
					<span class="inline-flex items-center gap-1.5" title="Assigned to"><Avatar src={item.activity.assignedTo.avatar} name={item.activity.assignedTo.name} size={20} />{item.activity.assignedTo.name}</span>
				{:else if item.owner}
					<span class="inline-flex items-center gap-1.5" title="Sales person"><Avatar src={item.owner.avatar} name={item.owner.name} size={20} />{item.owner.name}</span>
				{/if}
				{#if item.consultant}<span class="inline-flex items-center gap-1" title="Consultant"><Icon name="user" size={14} />{item.consultant.name}</span>{/if}
				{#if item.phone}<a href="tel:{item.phone}" class="inline-flex items-center gap-1 hover:text-brand-600"><Icon name="phone" size={14} />{item.phone}</a>{/if}
				{#if item.socialMediaLink}<SocialLink href={item.socialMediaLink} variant="compact" />{/if}
			</div>
		</div>
		<div class="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-2">
			{#if canUpdate && item.activity}
				<button
					type="button"
					class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 text-sm text-neutral-700 hover:border-green-500 hover:text-green-600 disabled:opacity-50"
					disabled={toggleActivity.isPending}
					onclick={() => toggleActivity.mutate({ id: item.activity!.id, done: true })}
				>
					<Icon name="check" size={16} />Done
				</button>
			{:else if canUpdate}
				<label class="flex flex-col gap-0.5 text-xs text-neutral-500">
					<span class="sr-only">Follow-up date for {item.name}</span>
					<input
						type="date"
						value={item.followUpDate}
						min="2000-01-01"
						max="2100-12-31"
						disabled={reschedule.isPending}
						class="h-9 rounded-lg border border-neutral-200 px-2 text-sm text-neutral-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-50"
						onclick={(e) => e.currentTarget.showPicker?.()}
						onchange={(e) => changeDate(item, e.currentTarget.value)}
					/>
				</label>
				<button
					type="button"
					class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 px-2.5 text-sm text-neutral-700 hover:border-green-500 hover:text-green-600 disabled:opacity-50"
					title="Follow-up done: clears the date"
					disabled={clearDate.isPending}
					onclick={() => clearDate.mutate({ id: item.id, body: { followUpDone: true } })}
				>
					<Icon name="check" size={16} />Done
				</button>
			{/if}
			<button
				type="button"
				class="ml-auto inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm text-neutral-700 hover:bg-neutral-100 hover:text-brand-600"
				onclick={() => (openDeal = { id: item.id, tab: item.kind === 'activity' ? 'activity' : undefined })}
			>
				Open<Icon name="arrowRight" size={16} />
			</button>
		</div>
	</li>
{/snippet}

<ModuleLayout {...MODULES.crm}>
	{#if !ui.companyId}
		<div class="rounded-xl bg-white"><EmptyState title="Pick a company" description="Choose a company in the switcher above." /></div>
	{:else if followUps.isPending}
		<div class="grid grid-cols-1 gap-4 xl:grid-cols-3" aria-busy="true">
			{#each Array(3) as _, i (i)}
				<div class="flex flex-col gap-3 rounded-xl bg-white p-4"><Skeleton height="20px" width="30%" />{#each Array(3) as _, j (j)}<Skeleton height="64px" rounded="lg" />{/each}</div>
			{/each}
		</div>
	{:else if followUps.isError}
		<div class="rounded-xl bg-white"><ErrorState error={followUps.error} onretry={() => followUps.refetch()} /></div>
	{:else}
		<p class="text-xs text-neutral-500">
			Follow-up dates and planned activities of leads on the pipeline, by their due date ({describeDate(followUps.data.today, followUps.data.today).split(' · ')[0]},
			{followUps.data.timezone}). Overdue ones stay in red until they are done or rescheduled.
		</p>
		<div class="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
			{#each sections as section (section.key)}
				{@const overdue = section.key === 'overdue'}
				<section class={cn('flex flex-col gap-3 rounded-xl p-3 sm:p-4', overdue && section.items.length ? 'bg-brand-50/60' : 'bg-neutral-50')} aria-labelledby="fu-{section.key}">
					<h2 id="fu-{section.key}" class={cn('flex items-baseline gap-1.5 text-md font-medium', overdue && section.items.length ? 'text-brand-600' : 'text-neutral-800')}>
						{#if overdue && section.items.length}<Icon name="alert" size={16} class="self-center" />{/if}
						{section.title}<span class="text-sm text-neutral-500 tabular-nums">({section.items.length})</span>
					</h2>
					{#if section.items.length}
						{#if section.key === 'today'}
							<ul class="flex flex-col gap-2">{#each section.items as item (key(item))}{@render row(item, false)}{/each}</ul>
						{:else}
							<!-- Grouped by date so the days read at a glance. -->
							{#each [...new Set(section.items.map((i) => i.dueDate))] as date (date)}
								<h3 class={cn('pt-1 text-xs font-medium tracking-wide uppercase', overdue ? 'text-brand-600' : 'text-neutral-500')}>{describeDate(date, followUps.data.today)}</h3>
								<ul class="flex flex-col gap-2">
									{#each section.items.filter((i) => i.dueDate === date) as item (key(item))}{@render row(item, overdue)}{/each}
								</ul>
							{/each}
						{/if}
					{:else}
						<div class="rounded-lg bg-white"><EmptyState title={section.empty} description="Set a follow-up date or plan an activity on a pipeline card to see it here." /></div>
					{/if}
				</section>
			{/each}
		</div>
	{/if}
</ModuleLayout>

<DealDialog dealId={openDeal?.id ?? null} tab={openDeal?.tab} onclose={() => (openDeal = null)} />
