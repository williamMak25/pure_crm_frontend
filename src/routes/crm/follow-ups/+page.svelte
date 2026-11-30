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
	import { createFollowUpsQuery, createUpdateDealMutation } from '#lib/queries/modules.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { FollowUp } from '#lib/types/index.ts';
	import { can } from '#lib/utils/permissions.ts';

	// Follow-up tab: a view of the pipeline, not a separate list. Each row is a pipeline card (same id),
	// still in its stage; rescheduling here updates that card (and its lead). "Today" is the company's today.
	const followUps = createFollowUpsQuery(() => ui.companyId);
	const me = createMeQuery();
	const canUpdate = $derived(can(me.data, 'crm', 'update'));
	const reschedule = createUpdateDealMutation({ success: 'Follow-up date updated' });
	let openDeal = $state<string | null>(null);

	const sections = $derived(
		followUps.data
			? [
					{ key: 'today', title: 'Today', items: followUps.data.dueToday, empty: 'No follow-ups due today.' },
					{ key: 'upcoming', title: 'Upcoming', items: followUps.data.upcoming, empty: 'Nothing scheduled after today.' }
				]
			: []
	);

	function changeDate(item: FollowUp, value: string) {
		if (!value || value === item.followUpDate || dateError(value)) return;
		reschedule.mutate({ id: item.id, body: { followUpDate: value } });
	}
</script>

<svelte:head><title>Follow-up · PURE ERP</title></svelte:head>

{#snippet row(item: FollowUp)}
	<li class="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
		<div class="flex min-w-0 flex-col gap-1.5">
			<div class="flex flex-wrap items-center gap-2">
				<button type="button" class="truncate text-left text-sm font-medium text-neutral-800 hover:text-brand-600 hover:underline" onclick={() => (openDeal = item.id)}>
					{item.name}
				</button>
				<span class="inline-flex h-6 items-center gap-1.5 rounded-md bg-neutral-100 px-2 text-xs text-neutral-700" title="Pipeline stage">
					<span class="size-2 rounded-full" style:background-color={item.stageColor}></span>{item.stageName}
				</span>
			</div>
			<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
				{#if item.owner}
					<span class="inline-flex items-center gap-1.5" title="Sales person"><Avatar src={item.owner.avatar} name={item.owner.name} size={20} />{item.owner.name}</span>
				{/if}
				{#if item.consultant}<span class="inline-flex items-center gap-1" title="Consultant"><Icon name="user" size={14} />{item.consultant.name}</span>{/if}
				{#if item.phone}<a href="tel:{item.phone}" class="inline-flex items-center gap-1 hover:text-brand-600"><Icon name="phone" size={14} />{item.phone}</a>{/if}
				{#if item.socialMediaLink}<SocialLink href={item.socialMediaLink} variant="compact" />{/if}
			</div>
		</div>
		<div class="flex shrink-0 items-center gap-2">
			{#if canUpdate}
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
			{:else}
				<span class="text-sm text-neutral-700">{describeDate(item.followUpDate, followUps.data?.today ?? item.followUpDate)}</span>
			{/if}
			<button type="button" class="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-sm text-neutral-700 hover:bg-neutral-100 hover:text-brand-600" onclick={() => (openDeal = item.id)}>
				Open<Icon name="arrowRight" size={16} />
			</button>
		</div>
	</li>
{/snippet}

<ModuleLayout {...MODULES.crm}>
	{#if !ui.companyId}
		<div class="rounded-xl bg-white"><EmptyState title="Pick a company" description="Choose a company in the switcher above." /></div>
	{:else if followUps.isPending}
		<div class="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-busy="true">
			{#each Array(2) as _, i (i)}
				<div class="flex flex-col gap-3 rounded-xl bg-white p-4"><Skeleton height="20px" width="30%" />{#each Array(3) as _, j (j)}<Skeleton height="64px" rounded="lg" />{/each}</div>
			{/each}
		</div>
	{:else if followUps.isError}
		<div class="rounded-xl bg-white"><ErrorState error={followUps.error} onretry={() => followUps.refetch()} /></div>
	{:else}
		<p class="text-xs text-neutral-500">
			Leads on the pipeline with a follow-up date, by the company's date ({describeDate(followUps.data.today, followUps.data.today).split(' · ')[0]}, {followUps.data.timezone}).
			Leads without a follow-up date, or with one in the past, are not listed.
		</p>
		<div class="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
			{#each sections as section (section.key)}
				<section class="flex flex-col gap-3 rounded-xl bg-neutral-50 p-3 sm:p-4" aria-labelledby="fu-{section.key}">
					<h2 id="fu-{section.key}" class="flex items-baseline gap-1.5 text-md font-medium text-neutral-800">
						{section.title}<span class="text-sm text-neutral-500 tabular-nums">({section.items.length})</span>
					</h2>
					{#if section.items.length}
						{#if section.key === 'upcoming'}
							<!-- Grouped by date so the next days read at a glance. -->
							{#each [...new Set(section.items.map((i) => i.followUpDate))] as date (date)}
								<h3 class="pt-1 text-xs font-medium tracking-wide text-neutral-500 uppercase">{describeDate(date, followUps.data.today)}</h3>
								<ul class="flex flex-col gap-2">
									{#each section.items.filter((i) => i.followUpDate === date) as item (item.id)}{@render row(item)}{/each}
								</ul>
							{/each}
						{:else}
							<ul class="flex flex-col gap-2">{#each section.items as item (item.id)}{@render row(item)}{/each}</ul>
						{/if}
					{:else}
						<div class="rounded-lg bg-white"><EmptyState title={section.empty} description="Set a follow-up date on a pipeline card to see it here." /></div>
					{/if}
				</section>
			{/each}
		</div>
	{/if}
</ModuleLayout>

<DealDialog dealId={openDeal} onclose={() => (openDeal = null)} />
