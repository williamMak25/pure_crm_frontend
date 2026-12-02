<script lang="ts">
	import { Popover, Portal } from '@skeletonlabs/skeleton-svelte';
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { createNotificationsQuery, createReadNotificationMutation } from '#lib/queries/modules.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { AppNotification } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { formatRelative } from '#lib/utils/format.ts';
	import Avatar from '../ui/avatar/Avatar.svelte';
	import Icon from '../ui/icon/Icon.svelte';

	// The navbar bell: notifications for the selected company (e.g. a planned activity assigned to you).
	// Polled every 30 s; a new one also pops a toast so it isn't missed.
	const notifications = createNotificationsQuery(() => ui.companyId);
	const read = createReadNotificationMutation(() => ui.companyId);
	let open = $state(false);
	const unread = $derived(notifications.data?.unread ?? 0);

	// Toast the ones that arrive while the app is open (not the backlog on first load or after a switch).
	let seen: Set<string> | null = null;
	let seenFor = '';
	$effect(() => {
		const items = notifications.data?.items;
		if (!items) return;
		if (seen === null || seenFor !== ui.companyId) {
			seen = new Set(items.map((n) => n.id));
			seenFor = ui.companyId;
			return;
		}
		for (const n of items) {
			if (seen.has(n.id)) continue;
			seen.add(n.id);
			if (!n.read) toast.info(n.title, { description: n.body ?? undefined, action: n.link ? { label: 'Open', onClick: () => openItem(n) } : undefined });
		}
	});

	function openItem(n: AppNotification) {
		if (!n.read) read.mutate(n.id);
		open = false;
		if (n.link) goto(n.link);
	}
</script>

<Popover {open} onOpenChange={(e) => (open = e.open)} positioning={{ placement: 'bottom-end', gutter: 6 }}>
	<Popover.Trigger
		class="relative grid size-10 place-items-center rounded-lg text-neutral-800 hover:bg-neutral-100"
		aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
	>
		<Icon name="bell" />
		{#if unread}
			<span class="absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full bg-brand-600 px-1 text-[10px] leading-none font-medium text-white tabular-nums">
				{unread > 9 ? '9+' : unread}
			</span>
		{/if}
	</Popover.Trigger>
	<Portal>
		<Popover.Positioner class="z-50">
			<Popover.Content class="flex max-h-[min(520px,80dvh)] w-[min(360px,calc(100vw-2rem))] flex-col rounded-xl bg-white shadow-pop">
				<div class="flex items-center justify-between gap-2 border-b border-neutral-100 px-4 py-3">
					<Popover.Title class="text-md text-neutral-800">Notifications</Popover.Title>
					{#if unread}
						<button type="button" class="text-xs text-brand-600 hover:underline" onclick={() => read.mutate('all')}>Mark all as read</button>
					{/if}
				</div>
				<div class="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-1">
					{#if notifications.isPending}
						<p class="px-3 py-6 text-center text-sm text-neutral-500">Loading…</p>
					{:else if notifications.isError}
						<p class="px-3 py-6 text-center text-sm text-brand-600">
							Could not load notifications. <button type="button" class="underline" onclick={() => notifications.refetch()}>Try again</button>
						</p>
					{:else if !notifications.data.items.length}
						<div class="flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-neutral-500">
							<Icon name="bell" class="text-neutral-300" size={28} />
							Nothing yet. You'll be told here when someone assigns you an activity.
						</div>
					{:else}
						<ul class="flex flex-col">
							{#each notifications.data.items as n (n.id)}
								<li>
									<button
										type="button"
										class={cn('flex w-full gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-neutral-50', !n.read && 'bg-brand-50/40')}
										onclick={() => openItem(n)}
									>
										<Avatar src={n.actor?.avatar} name={n.actor?.name ?? 'PURE ERP'} size={32} />
										<span class="flex min-w-0 flex-1 flex-col gap-0.5">
											<span class={cn('text-sm', n.read ? 'text-neutral-700' : 'font-medium text-neutral-900')}>{n.title}</span>
											{#if n.body}<span class="line-clamp-2 text-xs text-neutral-600">{n.body}</span>{/if}
											<time datetime={n.createdAt} class="text-xs text-neutral-400">{formatRelative(n.createdAt)}</time>
										</span>
										{#if !n.read}<span class="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread"></span>{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			</Popover.Content>
		</Popover.Positioner>
	</Portal>
</Popover>
