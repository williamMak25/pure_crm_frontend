<script lang="ts">
	import { untrack } from 'svelte';
	import { toast } from 'svelte-sonner';
	import type { IconName } from '#lib/constants/icons.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import {
		createAddActivityMutation,
		createCrmPeopleQuery,
		createDealActivitiesQuery,
		createDealHistoryQuery,
		createDealMessagesQuery,
		createDeleteActivityMutation,
		createSendMessageMutation,
		createToggleActivityMutation
	} from '#lib/queries/modules.ts';
	import type { ActivityKind, DealActivity, DealChange, DealDetail, DealMessage } from '#lib/types/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { debounced } from '#lib/utils/debounce.svelte.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { createFilesQuery } from '#lib/queries/files.ts';
	import FileAttachments from '../files/FileAttachments.svelte';
	import Avatar from '../ui/avatar/Avatar.svelte';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Input from '../ui/input/Input.svelte';
	import Select from '../ui/select/Select.svelte';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';
	import EmptyState from '../ui/state/EmptyState.svelte';

	// Figma "Edit Pipeline" right card: search, link / lock, then Send Message · Log Note · Activity.
	// `readonly`: roles without CRM update (e.g. Consultant) can read the timeline but not write to it.
	// `initialTab`: where it opens, e.g. "activity" when coming from a notification.
	let {
		deal,
		locked = $bindable(false),
		readonly = false,
		initialTab
	}: { deal: DealDetail; locked?: boolean; readonly?: boolean; initialTab?: 'note' | 'activity' | 'files' } = $props();

	/**
	 * "Send Message" emails the contact (the API sends it through Resend). Set to false to hide the tab;
	 * sent emails still show under Log Note.
	 */
	const SEND_MESSAGE_ENABLED = true;

	type Tab = 'message' | 'note' | 'activity' | 'files';
	// Files are the lead's (shared with the Leads tab); the count comes from the same cached list.
	const files = createFilesQuery(() => ({ type: 'contact', id: deal.contactId }));
	const TABS = $derived([
		...(SEND_MESSAGE_ENABLED ? [{ v: 'message' as Tab, l: 'Send Message' }] : []),
		{ v: 'note' as Tab, l: 'Log Note' },
		{ v: 'activity' as Tab, l: 'Activity' },
		{ v: 'files' as Tab, l: files.data?.length ? `Files (${files.data.length})` : 'Files' }
	]);
	let tab = $state<Tab>(untrack(() => initialTab) ?? 'note');
	let search = $state('');
	const term = debounced(() => search);

	const me = createMeQuery();
	const people = createCrmPeopleQuery(() => ui.companyId);
	// "Send Message" shows the sent emails; "Log Note" everything (notes, emails and the change history).
	const messages = createDealMessagesQuery(
		() => deal.id,
		() => (tab === 'message' ? 'message' : undefined),
		() => term.current
	);
	const changes = createDealHistoryQuery(() => deal.id);
	const activities = createDealActivitiesQuery(() => deal.id);
	// Open activities due before today (the browser's date) show in red.
	const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
	const isOverdue = (a: DealActivity) => !a.done && !!a.dueDate && a.dueDate < todayIso;
	// People added by name only can't sign in, so they won't see the notification.
	const assigneeOptions = $derived(
		(people.data ?? []).map((p) => ({ label: p.canSignIn ? p.name : `${p.name} (no sign-in)`, value: p.id }))
	);

	/* ---------- composers ---------- */
	// To defaults to the contact's email (following edits in the form) until the user types another address.
	let draft = $state<{ body: string; to: string | null; subject: string }>({ body: '', to: null, subject: '' });
	const draftTo = $derived(draft.to ?? deal.email ?? '');
	let noteDraft = $state('');
	const send = createSendMessageMutation(() => deal.id, () => (draft = { body: '', to: null, subject: '' }), 'Email sent');
	const logNote = createSendMessageMutation(() => deal.id, () => (noteDraft = ''));

	const ACTIVITY_KINDS: { kind: ActivityKind; icon: IconName }[] = [
		{ kind: 'To Do', icon: 'check' },
		{ kind: 'Email', icon: 'mail' },
		{ kind: 'Call', icon: 'phone' },
		{ kind: 'Meeting', icon: 'video' },
		{ kind: 'Document', icon: 'invoices' },
		{ kind: 'Signature', icon: 'signature' }
	];
	const blankActivity = () => ({ kind: 'To Do' as ActivityKind, summary: '', dueDate: '', assignedTo: '' });
	let activity = $state(blankActivity());
	const addActivity = createAddActivityMutation(() => deal.id, () => (activity = blankActivity()));
	const toggleActivity = createToggleActivityMutation();
	const deleteActivity = createDeleteActivityMutation();

	/* ---------- formatting ---------- */
	const dayLabel = (iso: string) =>
		new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).replace(',', '');
	const timeLabel = (iso: string) =>
		new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

	// Dates in the change history are stored as "2026-11-30" (or full ISO for "Created on").
	const DATE_FIELDS = new Set(['follow_up_date', 'expected_date']);
	const changeValue = (c: DealChange, v: string | null) => {
		if (!v) return 'empty';
		// A follow-up marked done is logged as "Done" (the date is cleared).
		if (c.field && DATE_FIELDS.has(c.field)) return /^\d{4}-/.test(v) ? formatDate(v) : v;
		if (c.field === 'opened_at') return timeLabel(v);
		if (c.field === 'rating') return `${v} ★`;
		return v;
	};
	const changeMatches = (c: DealChange, q: string) =>
		[c.label, c.oldValue, c.newValue, c.author?.name].some((v) => v?.toLowerCase().includes(q));

	type Entry = { kind: 'message'; at: string; msg: DealMessage } | { kind: 'change'; at: string; change: DealChange };
	// Newest first, grouped by calendar day for the "── Sep 12 2026 ──" separators.
	const grouped = $derived.by(() => {
		const q = term.current.trim().toLowerCase();
		const entries: Entry[] = (messages.data ?? []).map((msg) => ({ kind: 'message', at: msg.createdAt, msg }));
		if (tab === 'note') {
			for (const change of changes.data ?? []) if (!q || changeMatches(change, q)) entries.push({ kind: 'change', at: change.createdAt, change });
			entries.sort((a, b) => b.at.localeCompare(a.at));
		}
		const out: { day: string; items: Entry[] }[] = [];
		for (const entry of entries) {
			const day = dayLabel(entry.at);
			if (out.at(-1)?.day !== day) out.push({ day, items: [] });
			out.at(-1)!.items.push(entry);
		}
		return out;
	});
	const timelinePending = $derived(messages.isPending || (tab === 'note' && changes.isPending));

	async function copyLink() {
		const url = `${window.location.origin}/crm/pipeline?deal=${deal.id}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.success('Link to this deal copied');
		} catch {
			toast.error('Could not copy the link');
		}
	}
</script>

{#snippet separator(label: string)}
	<div class="flex items-center gap-3 text-sm text-neutral-400" role="separator">
		<span class="h-px flex-1 bg-neutral-200"></span>{label}<span class="h-px flex-1 bg-neutral-200"></span>
	</div>
{/snippet}

{#snippet change(c: DealChange)}
	<article class="flex gap-2.5" aria-label="Change by {c.author?.name ?? 'a former user'}">
		<Avatar src={c.author?.avatar} name={c.author?.name ?? 'Someone'} size={32} />
		<div class="flex min-w-0 flex-col gap-1">
			<p class="flex flex-wrap items-baseline gap-2 text-sm text-neutral-800">
				{c.author?.name ?? 'Former user'}
				<time datetime={c.createdAt} class="text-xs text-brand-600">{timeLabel(c.createdAt)}</time>
			</p>
			{#if c.action === 'create'}
				<span class="flex flex-wrap items-center gap-1.5 text-sm text-neutral-700">
					<Icon name="plus" size={14} class="text-neutral-500" />{c.label}
				</span>
			{:else if c.action === 'activity'}
				<!-- A planned activity: "Call planned: Call back · due 30 Nov 2026 · Aye Aye". -->
				<span class="flex flex-wrap items-center gap-1.5 text-sm text-neutral-700">
					<Icon name={c.label.endsWith(' done') ? 'checkCircle' : 'calendar'} size={14} class="text-neutral-500" />
					<span class="font-medium text-neutral-800">{c.label}:</span>
					<span class="break-all">{c.newValue}</span>
				</span>
			{:else}
				<span class="flex flex-wrap items-center gap-1.5 text-sm text-neutral-700">
					<Icon name="activity" size={14} class="text-neutral-500" />
					<span class="font-medium text-neutral-800">{c.label}:</span>
					<span class={cn(!c.oldValue && 'text-neutral-400 italic', 'break-all')}>{changeValue(c, c.oldValue)}</span>
					<Icon name="arrowRight" size={14} class="text-neutral-500" />
					<span class={cn(!c.newValue && 'text-neutral-400 italic', 'break-all')}>{changeValue(c, c.newValue)}</span>
				</span>
			{/if}
		</div>
	</article>
{/snippet}

{#snippet entry(msg: DealMessage)}
	<article class="flex gap-2.5">
		<Avatar src={msg.author?.avatar} name={msg.author?.name ?? 'Someone'} size={32} />
		<div class="flex min-w-0 flex-col gap-2">
			<p class="flex flex-wrap items-baseline gap-2 text-sm text-neutral-800">
				{msg.author?.name ?? 'Former user'}
				<time datetime={msg.createdAt} class="text-xs text-brand-600">{timeLabel(msg.createdAt)}</time>
			</p>
			{#if msg.kind === 'message'}
				<div class="flex flex-col gap-1 self-start rounded-lg bg-brand-50 px-2.5 py-2 text-sm text-neutral-700">
					<span class="inline-flex items-center gap-1 text-xs text-neutral-500"><Icon name="mail" size={14} />Email{msg.recipient ? ` to ${msg.recipient}` : ''}</span>
					{#if msg.subject}<span>Subject: {msg.subject}</span>{/if}
					<span class="whitespace-pre-wrap">{msg.body}</span>
				</div>
			{:else}
				<div class="flex flex-col gap-1 text-sm text-neutral-700">
					{#if msg.subject}<span>Subject: {msg.subject}</span>{/if}
					<span class="flex flex-wrap items-center gap-1.5">
						<span class="whitespace-pre-wrap">{msg.body}</span>
						{#if msg.stageName}<Icon name="chevronRight" size={16} class="text-neutral-500" />{msg.stageName} (Stage){/if}
					</span>
				</div>
			{/if}
		</div>
	</article>
{/snippet}

<!-- Fixed height: the header, tabs and composer stay put and only the list below scrolls
     (sticky on wide screens, so it stays beside the form while that scrolls). -->
<section
	class="flex h-[min(680px,75dvh)] min-h-0 flex-col gap-4 rounded-xl bg-white p-4 lg:sticky lg:top-0 lg:h-[min(760px,calc(92dvh-8rem))]"
	aria-label="Deal timeline"
>
	<div class="flex items-center gap-3">
		<Input bind:value={search} type="search" size="sm" appearance="subtle" icon="search" placeholder="Search notes and changes" class="flex-1" aria-label="Search notes and changes" />
		<button type="button" class="grid size-9 place-items-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50" aria-label="Copy link to this deal" title="Copy link to this deal" onclick={copyLink}>
			<Icon name="link" size={18} />
		</button>
		<button
			type="button"
			hidden={readonly}
			class={cn('grid size-9 place-items-center rounded-lg border', locked ? 'border-brand-500 text-brand-600' : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50')}
			aria-pressed={locked}
			aria-label={locked ? 'Unlock editing' : 'Lock editing'}
			title={locked ? 'Unlock editing' : 'Lock editing'}
			onclick={() => (locked = !locked)}
		>
			<Icon name="lock" size={18} />
		</button>
	</div>

	<div role="tablist" class={cn('grid shrink-0 gap-2', TABS.length === 4 ? 'grid-cols-4' : 'grid-cols-3')}>
		{#each TABS as t (t.v)}
			<Button role="tab" aria-selected={tab === t.v} size="md" variant={tab === t.v ? 'tab-active' : 'tab'} onclick={() => (tab = t.v)}>{t.l}</Button>
		{/each}
	</div>

	{#if tab === 'files'}
		<div class="scrollbar-thin -mr-2 min-h-0 flex-1 overflow-y-auto pr-2">
			{#if deal.contactId}
				<FileAttachments entityType="contact" entityId={deal.contactId} canEdit={!readonly} bare />
			{:else}
				<p class="text-sm text-neutral-500">Save the card's contact details first, then add files.</p>
			{/if}
		</div>
	{:else if tab === 'activity' && readonly}
		<div class="scrollbar-thin -mr-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-2">
			<h3 class="text-sm font-medium text-neutral-800">Planned activities</h3>
			{#if activities.isPending}
				<Skeleton height="40px" rounded="lg" />
			{:else if !activities.data?.length}
				<p class="text-sm text-neutral-500">Nothing planned yet.</p>
			{:else}
				<ul class="flex flex-col gap-2">
					{#each activities.data as a (a.id)}
						<li class="flex flex-col rounded-lg border border-neutral-100 px-3 py-2 text-sm">
							<span class={cn('text-neutral-800', a.done && 'text-neutral-400 line-through')}>{a.kind}: {a.summary}</span>
							<span class={cn('text-xs', isOverdue(a) ? 'text-brand-600' : 'text-neutral-500')}>
								{a.dueDate ? `${isOverdue(a) ? 'Overdue · due' : 'Due'} ${formatDate(a.dueDate)}` : 'No due date'}{a.assignedTo ? ` · ${a.assignedTo.name}` : ''}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{:else if tab === 'activity'}
		<form
			class="scrollbar-thin -mr-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-2"
			onsubmit={(e) => {
				e.preventDefault();
				addActivity.mutate({
					kind: activity.kind,
					summary: activity.summary.trim() || undefined,
					dueDate: activity.dueDate || undefined,
					assignedTo: activity.assignedTo || undefined
				});
			}}
		>
			<div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Activity type">
				{#each ACTIVITY_KINDS as k (k.kind)}
					<button
						type="button"
						role="radio"
						aria-checked={activity.kind === k.kind}
						class={cn(
							'inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-sm',
							activity.kind === k.kind ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-neutral-200 text-neutral-700 hover:bg-neutral-50'
						)}
						onclick={() => (activity.kind = k.kind)}
					>
						<Icon name={k.icon} size={16} />{k.kind}
					</button>
				{/each}
			</div>
			<Input bind:value={activity.summary} label="Summary" placeholder={activity.kind} />
			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<Input bind:value={activity.dueDate} label="Due Date" type="date" />
				<Select
					bind:value={activity.assignedTo}
					label="Assigned to"
					placeholder={me.data?.name ?? 'You'}
					options={assigneeOptions}
				/>
			</div>

			<div class="flex flex-1 flex-col gap-2">
				<h3 class="text-sm font-medium text-neutral-800">Planned activities</h3>
				{#if activities.isPending}
					<Skeleton height="40px" rounded="lg" />
				{:else if !activities.data?.length}
					<p class="text-sm text-neutral-500">Nothing planned yet.</p>
				{:else}
					<ul class="flex flex-col gap-2">
						{#each activities.data as a (a.id)}
							<li class="flex items-center gap-3 rounded-lg border border-neutral-100 px-3 py-2 text-sm">
								<input
									type="checkbox"
									class="size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500"
									checked={a.done}
									aria-label="Mark {a.summary} done"
									onchange={(e) => toggleActivity.mutate({ id: a.id, done: e.currentTarget.checked })}
								/>
								<div class="flex min-w-0 flex-1 flex-col">
									<span class={cn('text-neutral-800', a.done && 'text-neutral-400 line-through')}>{a.kind}: {a.summary}</span>
									<span class={cn('text-xs', isOverdue(a) ? 'text-brand-600' : 'text-neutral-500')}>
										{a.dueDate ? `${isOverdue(a) ? 'Overdue · due' : 'Due'} ${formatDate(a.dueDate)}` : 'No due date'}{a.assignedTo ? ` · ${a.assignedTo.name}` : ''}
									</span>
								</div>
								<button type="button" class="text-neutral-500 hover:text-brand-600" aria-label="Remove {a.summary}" onclick={() => deleteActivity.mutate(a.id)}>
									<Icon name="trash" size={16} />
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>

			<div class="grid grid-cols-2 gap-4">
				<Button variant="outline-brand" size="lg" onclick={() => (activity = blankActivity())}>Cancel</Button>
				<Button type="submit" size="lg" loading={addActivity.isPending}>Save</Button>
			</div>
		</form>
	{:else}
		{#if readonly}
			<!-- View-only roles: no composer. -->
		{:else if tab === 'message' && SEND_MESSAGE_ENABLED}
			<!-- An email to the contact, from the company's name; replies go to the sender's own inbox. -->
			<form
				class="flex flex-col gap-2"
				onsubmit={(e) => {
					e.preventDefault();
					if (!draft.body.trim() || !draft.subject.trim() || !draftTo.trim()) return;
					send.mutate({ kind: 'message', body: draft.body.trim(), to: draftTo.trim(), subject: draft.subject.trim() });
				}}
			>
				<label class="flex h-9 items-center gap-2 border-b border-neutral-200 text-sm text-neutral-500 focus-within:border-brand-500">
					<span class="w-16 shrink-0">To</span>
					<input
						type="email"
						required
						value={draftTo}
						oninput={(e) => (draft.to = e.currentTarget.value)}
						placeholder="name@example.com"
						class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-neutral-800 focus:ring-0"
					/>
				</label>
				<label class="flex h-9 items-center gap-2 border-b border-neutral-200 text-sm text-neutral-500 focus-within:border-brand-500">
					<span class="w-16 shrink-0">Subject</span>
					<input bind:value={draft.subject} required maxlength="200" class="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-neutral-800 focus:ring-0" />
				</label>
				<textarea
					bind:value={draft.body}
					required
					rows="4"
					maxlength="10000"
					placeholder="Write your email"
					aria-label="Email message"
					class="scrollbar-thin resize-y rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-800 placeholder:text-neutral-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-50"
				></textarea>
				<div class="flex items-center gap-3">
					<p class="min-w-0 flex-1 text-xs text-neutral-500">
						{#if me.data?.email && !me.data.email.endsWith('@no-login.invalid')}Replies go to {me.data.email}.{/if}
					</p>
					<button type="button" class="text-neutral-600 hover:text-brand-600 disabled:opacity-40" aria-label="Insert the contact's social media link" title="Insert the social media link" disabled={!deal.socialMediaLink} onclick={() => (draft.body = `${draft.body} ${deal.socialMediaLink}`.trim())}>
						<Icon name="link" size={18} />
					</button>
					<Button type="submit" size="sm" loading={send.isPending} disabled={!draft.body.trim() || !draft.subject.trim() || !draftTo.trim()}>
						<Icon name="send" size={16} />Send
					</Button>
				</div>
			</form>
		{:else}
			<form
				class="flex gap-2.5"
				onsubmit={(e) => {
					e.preventDefault();
					if (noteDraft.trim()) logNote.mutate({ kind: 'note', body: noteDraft.trim() });
				}}
			>
				<Avatar src={me.data?.avatar} name={me.data?.name ?? 'You'} size={32} />
				<div class="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-neutral-200 px-3 focus-within:border-brand-500">
					<input bind:value={noteDraft} placeholder="Log an internal note" aria-label="Note" class="h-[42px] w-full border-0 bg-transparent p-0 text-sm outline-none placeholder:text-neutral-400 focus:ring-0" />
				</div>
				<Button type="submit" size="md" loading={logNote.isPending} disabled={!noteDraft.trim()}>Log</Button>
			</form>
		{/if}

		<div class="scrollbar-thin -mr-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-2" aria-live="polite" tabindex="-1" aria-label="Log">
			{#if timelinePending}
				{#each Array(3) as _, i (i)}<Skeleton height="56px" rounded="lg" />{/each}
			{:else if messages.isError || (tab === 'note' && changes.isError)}
				<p class="text-sm text-brand-600">Could not load the log. <button type="button" class="underline" onclick={() => (messages.refetch(), changes.refetch())}>Try again</button></p>
			{:else if !grouped.length}
				<EmptyState
					title={term.current ? 'Nothing matches your search' : tab === 'note' ? 'No notes or changes yet' : 'No messages yet'}
					description={tab === 'note' ? 'Notes you log and every change to this card will appear here.' : 'New entries will appear here.'}
				/>
			{:else}
				{#each grouped as g (g.day)}
					{@render separator(g.day)}
					{#each g.items as item (item.kind === 'message' ? item.msg.id : item.change.id)}
						{#if item.kind === 'message'}{@render entry(item.msg)}{:else}{@render change(item.change)}{/if}
					{/each}
				{/each}
			{/if}
		</div>
	{/if}
</section>
