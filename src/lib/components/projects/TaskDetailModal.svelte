<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { createBoardCandidatesQuery, createTaskCommentsQuery, createTaskQuery, type BoardMutations } from '#lib/queries/projects.ts';
	import type { BoardMember, TaskDetail, TaskList, TaskUpdate, UserSummary } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import Avatar from '../ui/avatar/Avatar.svelte';
	import Button from '../ui/button/Button.svelte';
	import Dropdown from '../ui/dropdown/Dropdown.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import type { IconName } from '#lib/constants/icons.ts';
	import LazyImage from '../ui/image/LazyImage.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';
	import ErrorState from '../ui/state/ErrorState.svelte';
	import FileAttachments from '../files/FileAttachments.svelte';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { confirmDeleteCard, DELETE_CARD } from './card-actions';
	import Checkbox from '../ui/checkbox/Checkbox.svelte';
	import ColorSwatches from './ColorSwatches.svelte';
	import { coverSrc, FILE_COVER } from './cover';
	import { createFilesQuery, useFilesRefresh } from '#lib/queries/files.ts';
	import { fileService, MAX_FILE_MB, sendFile } from '#lib/services/index.ts';
	import { makeLabel, parseLabel, type LabelColor } from './labels';

	// Figma "Component 2": the open card. Title, list picker, cover / more / comments / close,
	// then Add · Labels · Dates · Checklist · Members and the description.
	export type CardPanel = 'labels' | 'dates' | 'checklist' | 'members' | 'cover' | null;
	interface Props {
		taskId: string | null;
		lists: TaskList[];
		members: BoardMember[];
		/** Labels already used on this board, offered as suggestions. */
		boardLabels: string[];
		mutations: BoardMutations;
		/** Offer "Delete card" (Projects "delete" permission and edit access to the board). */
		canDelete?: boolean;
		/** Board admins can add teammates who aren't on the board yet from the Members panel (it shares the board). */
		canShare?: boolean;
		/** Opened from a card action ("Edit labels", "Edit dates"…). */
		initialPanel?: CardPanel;
		onmoveboard: () => void;
		onclose: () => void;
	}
	let { taskId, lists, members, boardLabels, mutations, canDelete = false, canShare = false, initialPanel = null, onmoveboard, onclose }: Props = $props();

	const task = createTaskQuery(() => taskId);
	// Comments always show under the card (they used to hide behind a toggle that reset on every open).
	const comments = createTaskCommentsQuery(() => taskId);
	let commentInput = $state<HTMLInputElement | null>(null);

	let pickedPanel = $state<CardPanel | undefined>(undefined);
	const panel = $derived(pickedPanel === undefined ? initialPanel : pickedPanel);
	const togglePanel = (p: CardPanel) => (pickedPanel = panel === p ? null : p);

	let editingTitle = $state(false);
	let titleDraft = $state('');
	let descDraft = $state<string | null>(null);
	let labelDraft = $state('');
	let labelColor = $state<LabelColor | null>('green');
	/** The label being changed (clicked on the card), with its new colour and text. */
	let editingLabel = $state<string | null>(null);
	let editColor = $state<LabelColor | null>(null);
	let editText = $state('');
	let editEverywhere = $state(true);
	/** Cover upload in progress (0–1), or null. */
	let coverProgress = $state<number | null>(null);
	let coverInput = $state<HTMLInputElement | null>(null);
	/** New item text per checklist. */
	let checkDrafts = $state<Record<string, string>>({});
	let checklistTitle = $state('Checklist');
	let memberSearch = $state('');
	let commentDraft = $state('');

	function close() {
		pickedPanel = undefined;
		editingTitle = false;
		descDraft = null;
		labelDraft = commentDraft = memberSearch = '';
		labelColor = 'green';
		editingLabel = null;
		checkDrafts = {};
		checklistTitle = 'Checklist';
		onclose();
	}

	const save = (t: TaskDetail, body: TaskUpdate) => mutations.updateTask.mutateAsync({ taskId: t.id, body }).catch(() => {});

	function addLabel(t: TaskDetail, label = makeLabel(labelColor, labelDraft)) {
		if (label && !t.labels.includes(label)) save(t, { labels: [...t.labels, label] });
		labelDraft = '';
	}
	function startLabelEdit(label: string) {
		const l = parseLabel(label);
		editingLabel = label;
		editColor = l.color;
		editText = l.text;
		editEverywhere = true;
	}
	async function saveLabelEdit(t: TaskDetail) {
		const old = editingLabel!;
		const next = makeLabel(editColor, editText);
		if (!next) return;
		if (next !== old) {
			if (editEverywhere) await mutations.changeLabel.mutateAsync({ label: old, to: next }).catch(() => {});
			else await save(t, { labels: [...new Set(t.labels.map((l) => (l === old ? next : l)))] });
		}
		editingLabel = null;
	}
	const toggleMember = (t: TaskDetail, id: string) => {
		const ids = t.members.map((m) => m.id);
		return save(t, { memberIds: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
	};

	// Members panel: search the board's members; board admins can also pick teammates not on the board yet.
	const boardId = $derived(task.data?.boardId ?? '');
	const candidates = createBoardCandidatesQuery(() => boardId, () => panel === 'members' && canShare);
	const matches = (name: string, email?: string | null) => `${name} ${email ?? ''}`.toLowerCase().includes(memberSearch.trim().toLowerCase());
	const onBoard = $derived(members.filter((m) => matches(m.name, m.email)));
	/** Labels used elsewhere on the board, offered with one click. */
	const suggestions = $derived(boardLabels.filter((l) => !task.data?.labels.includes(l)));
	async function addTeammate(t: TaskDetail, person: UserSummary) {
		try {
			await mutations.share.mutateAsync({ user: person.email ?? person.name, access: 'Member' });
			await save(t, { memberIds: [...t.members.map((m) => m.id), person.id] });
			memberSearch = '';
		} catch {
			/* the mutation shows the error */
		}
	}

	// Cover: upload a photo (it joins the card's files and becomes the cover), or pick one of the card's photos.
	const cardFiles = createFilesQuery(() => ({ type: 'task', id: taskId }));
	const refreshFiles = useFilesRefresh();
	const cardPhotos = $derived((cardFiles.data ?? []).filter((f) => f.contentType.startsWith('image/') && !f.name.toLowerCase().endsWith('.heic')));
	async function uploadCover(t: TaskDetail, file: File | undefined) {
		if (coverInput) coverInput.value = '';
		if (!file) return;
		if (!file.type.startsWith('image/')) return void toast.error(`${file.name} isn't a picture`);
		if (file.size > MAX_FILE_MB * 1024 * 1024) return void toast.error(`${file.name} is over ${MAX_FILE_MB} MB`);
		coverProgress = 0;
		try {
			const ticket = await fileService.start('task', t.id, file);
			await sendFile(ticket, file, (p) => (coverProgress = p));
			await fileService.complete(ticket.file.id);
			refreshFiles('task', t.id);
			await save(t, { cover: `${FILE_COVER}${ticket.file.id}` });
			toast.success('Cover photo set');
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Upload failed');
		} finally {
			coverProgress = null;
		}
	}

	function addChecklist(t: TaskDetail) {
		const title = checklistTitle.trim();
		if (!title) return;
		mutations.addChecklist.mutate({ taskId: t.id, title });
		checklistTitle = 'Checklist';
		pickedPanel = null;
	}
	function addItem(t: TaskDetail, checklistId: string) {
		const text = (checkDrafts[checklistId] ?? '').trim();
		if (text) mutations.addChecklistItem.mutate({ taskId: t.id, text, checklistId });
		checkDrafts[checklistId] = '';
	}
	async function deleteChecklist(title: string, id: string) {
		if (await confirmAction({ title: 'Delete checklist?', message: `"${title}" and its items will be deleted.`, confirmLabel: 'Delete checklist' }))
			mutations.deleteChecklist.mutate(id);
	}

	const ACTIONS: { panel: Exclude<CardPanel, null | 'cover'>; label: string; icon: IconName }[] = [
		{ panel: 'labels', label: 'Labels', icon: 'tag' },
		{ panel: 'dates', label: 'Dates', icon: 'clock' },
		{ panel: 'checklist', label: 'Checklist', icon: 'checkSquare' },
		{ panel: 'members', label: 'Members', icon: 'user' }
	];

	async function onmore(t: TaskDetail, v: string) {
		if (v === 'complete') save(t, { completed: !t.completed });
		else if (v === 'copy') mutations.copyTask.mutate(t.id);
		else if (v === 'move') onmoveboard();
		else if (v === 'link') {
			navigator.clipboard?.writeText(`${location.origin}/projects/${t.boardId}?card=${t.id}`);
			toast.success('Card link copied');
		} else if (v === 'archive') {
			mutations.archiveTask.mutate(t.id);
			close();
		} else if (v === 'restore') {
			mutations.restoreTask.mutate(t.id);
		} else if (v === 'delete' && (await confirmDeleteCard(t.title))) {
			mutations.deleteTask.mutate(t.id);
			close();
		}
	}

	const timeLabel = (iso: string) =>
		new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
	const chip = 'inline-flex h-[38px] items-center gap-1.5 rounded-md border border-neutral-200 px-3 text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-50';
	const iconBtn = 'grid size-[38px] place-items-center rounded-md border border-neutral-200 text-neutral-700 hover:bg-neutral-50 disabled:opacity-50';
	const panelBox = 'flex flex-col gap-3 rounded-lg border border-neutral-200 p-3';
</script>

<Modal open={!!taskId} width={660} onclose={close}>
	{#if task.isPending}
		<div class="flex flex-col gap-4" aria-busy="true"><Skeleton width="60%" height="28px" /><Skeleton height="38px" /><Skeleton height="140px" rounded="lg" /></div>
	{:else if task.isError}
		<ErrorState error={task.error} onretry={() => task.refetch()} />
	{:else}
		{@const t = task.data}
		{@const editable = t.canEdit}
		<div class="flex flex-col gap-5">
			{#if t.archived}
				<div class="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800" role="status">
					<Icon name="archive" size={18} class="shrink-0" />
					<span class="min-w-0 flex-1">This card is archived and hidden from the board.</span>
					{#if editable}
						<Button size="sm" variant="outline-brand" loading={mutations.restoreTask.isPending} onclick={() => mutations.restoreTask.mutate(t.id)}>Restore</Button>
					{/if}
				</div>
			{/if}
			{#if t.cover}<LazyImage src={coverSrc(t.cover)!} alt="" aspect="16 / 6" class="rounded-lg" />{/if}

			<!-- Header -->
			<div class="flex flex-wrap items-center gap-3">
				<button
					type="button"
					class={cn('grid size-6 shrink-0 place-items-center rounded-full border', t.completed ? 'border-green-500 bg-green-500 text-white' : 'border-neutral-300 text-transparent hover:text-neutral-400')}
					aria-pressed={t.completed}
					aria-label={t.completed ? 'Mark as not complete' : 'Mark as complete'}
					disabled={!editable}
					onclick={() => save(t, { completed: !t.completed })}
				>
					<Icon name="check" size={14} />
				</button>
				{#if editingTitle}
					<form
						class="min-w-0 flex-1"
						onsubmit={(e) => {
							e.preventDefault();
							if (titleDraft.trim() && titleDraft.trim() !== t.title) save(t, { title: titleDraft.trim() });
							editingTitle = false;
						}}
					>
						<!-- svelte-ignore a11y_autofocus -->
						<input bind:value={titleDraft} autofocus aria-label="Card title" class="h-10 w-full rounded-md border border-brand-500 px-2 text-xl text-neutral-800 outline-none" onblur={(e) => e.currentTarget.form?.requestSubmit()} />
					</form>
				{:else}
					<button type="button" class="min-w-0 text-left text-xl text-neutral-800 disabled:cursor-default" disabled={!editable} onclick={() => ((titleDraft = t.title), (editingTitle = true))}>
						<h2 class="truncate">{t.title}</h2>
					</button>
				{/if}
				<Dropdown
					items={lists.map((l) => ({ value: l.id, label: l.title }))}
					selected={t.listId}
					placement="bottom-start"
					onselect={(v) => v !== t.listId && mutations.moveTask.mutate({ taskId: t.id, toListId: v })}
					triggerLabel="Move to list (now {t.listTitle})"
					triggerClass="inline-flex h-[38px] items-center gap-2 rounded-md border border-neutral-200 px-3 text-sm text-neutral-700 hover:bg-neutral-50"
				>
					{#snippet trigger()}{t.listTitle}<Icon name="chevronDown" size={18} class="text-brand-600" />{/snippet}
				</Dropdown>
				<div class="ml-auto flex items-center gap-2">
					<button type="button" class={iconBtn} aria-label="Change cover" disabled={!editable} onclick={() => togglePanel('cover')}><Icon name="image" size={20} /></button>
					<Dropdown
						items={[
							{ value: 'complete', label: t.completed ? 'Mark as not complete' : 'Mark as complete', icon: 'checkCircle', disabled: !editable },
							{ value: 'move', label: 'Move', icon: 'arrowRight', disabled: !editable },
							{ value: 'copy', label: 'Copy card', icon: 'copy', disabled: !editable },
							{ value: 'link', label: 'Copy link', icon: 'link' },
							t.archived
								? { value: 'restore', label: 'Restore to board', icon: 'archive', disabled: !editable }
								: { value: 'archive', label: 'Archive', icon: 'archive', danger: true, disabled: !editable },
							...(canDelete && editable ? [DELETE_CARD] : [])
						]}
						onselect={(v) => onmore(t, v)}
						triggerLabel="More card actions"
						triggerClass={iconBtn}
					>
						{#snippet trigger()}<Icon name="more" size={20} />{/snippet}
					</Dropdown>
					<button
						type="button"
						class={iconBtn}
						aria-label="Go to comments"
						onclick={() => {
							commentInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
							commentInput?.focus({ preventScroll: true });
						}}
					>
						<Icon name="inbox" size={20} />
					</button>
					<button type="button" class="grid size-[38px] place-items-center text-brand-600" aria-label="Close" onclick={close}><Icon name="close" size={22} /></button>
				</div>
			</div>

			<!-- Add · Labels · Dates · Checklist · Members -->
			{#if editable}
				<div class="flex flex-wrap gap-3">
					<Dropdown items={ACTIONS.map((a) => ({ value: a.panel, label: a.label, icon: a.icon }))} placement="bottom-start" onselect={(v) => togglePanel(v as CardPanel)} triggerLabel="Add to card" triggerClass={chip}>
						{#snippet trigger()}<Icon name="plus" size={18} />Add{/snippet}
					</Dropdown>
					{#each ACTIONS as a (a.panel)}
						<button type="button" class={cn(chip, panel === a.panel && 'border-brand-500 text-brand-600')} aria-expanded={panel === a.panel} onclick={() => togglePanel(a.panel)}>
							<Icon name={a.icon} size={18} />{a.label}
						</button>
					{/each}
				</div>
			{/if}

			{#if panel === 'cover' && editable}
				<div class={panelBox}>
					<h3 class="text-sm font-medium text-neutral-800">Cover</h3>
					<div class="flex flex-wrap items-center gap-2">
						<Button size="sm" icon="upload" loading={coverProgress !== null} onclick={() => coverInput?.click()}>Upload photo</Button>
						<input bind:this={coverInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="hidden" aria-label="Choose a cover photo" onchange={(e) => uploadCover(t, e.currentTarget.files?.[0])} />
						{#if t.cover}<Button variant="outline-brand" size="sm" onclick={() => save(t, { cover: null })}>Remove cover</Button>{/if}
						{#if coverProgress !== null}<span class="text-xs text-neutral-500 tabular-nums">Uploading… {Math.round(coverProgress * 100)}%</span>{/if}
					</div>
					{#if cardPhotos.length}
						<div class="flex flex-col gap-1.5">
							<span class="text-xs text-neutral-500">Or use a photo already on this card</span>
							<div class="flex flex-wrap gap-2">
								{#each cardPhotos as photo (photo.id)}
									{@const current = t.cover === `${FILE_COVER}${photo.id}`}
									<button
										type="button"
										class={cn('overflow-hidden rounded-md border-2', current ? 'border-brand-500' : 'border-transparent hover:border-neutral-300')}
										aria-label="Use {photo.name} as the cover"
										aria-pressed={current}
										title={photo.name}
										onclick={() => save(t, { cover: `${FILE_COVER}${photo.id}` })}
									>
										<img src={fileService.downloadHref(photo.id)} alt="" loading="lazy" class="h-14 w-20 object-cover" />
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if panel === 'labels' && editable}
				<div class={panelBox}>
					<h3 class="text-sm font-medium text-neutral-800">Labels</h3>
					<ColorSwatches value={labelColor} label="Label colour" onchange={(c) => (labelColor = c)} />
					<form class="flex gap-2" onsubmit={(e) => (e.preventDefault(), addLabel(t))}>
						<input bind:value={labelDraft} placeholder={labelColor ? 'Text (optional)' : 'Label text'} aria-label="Label text" maxlength="40" class="h-[38px] flex-1 rounded-md border border-neutral-200 px-3 text-sm outline-none focus:border-brand-500" />
						<Button type="submit" size="md" icon="plus" disabled={!makeLabel(labelColor, labelDraft)}>Add</Button>
					</form>
					{#if suggestions.length}
						<div class="flex flex-col gap-1.5">
							<span class="text-xs text-neutral-500">Used on this board</span>
							<div class="flex flex-wrap gap-1.5">
								{#each suggestions as label (label)}
									{@const l = parseLabel(label)}
									<button type="button" class={cn('inline-flex h-7 items-center rounded-md px-2 text-xs font-medium hover:opacity-80', l.text ? l.chip : `${l.bar} w-10`)} title="Add {l.title}" onclick={() => addLabel(t, label)}>
										{l.text}<span class="sr-only">Add label {l.title}</span>
									</button>
								{/each}
							</div>
						</div>
					{/if}
				</div>
			{/if}

			{#if panel === 'dates' && editable}
				<div class={panelBox}>
					<label class="flex flex-col gap-1.5 text-sm text-neutral-800">Due date
						<input type="date" value={t.dueDate ?? ''} class="h-[38px] rounded-md border border-neutral-200 px-3 text-sm" onchange={(e) => save(t, { dueDate: e.currentTarget.value || null })} />
					</label>
					{#if t.dueDate}<Button variant="outline-brand" size="sm" class="self-start" onclick={() => save(t, { dueDate: null })}>Remove date</Button>{/if}
				</div>
			{/if}

			{#if panel === 'members' && editable}
				<div class={panelBox}>
					<h3 class="text-sm font-medium text-neutral-800">Members</h3>
					<!-- svelte-ignore a11y_autofocus -->
					<input bind:value={memberSearch} type="search" autofocus placeholder="Search people" aria-label="Search people" class="h-[38px] rounded-md border border-neutral-200 px-3 text-sm outline-none focus:border-brand-500" />
					<span class="text-xs text-neutral-500">On this board</span>
					<ul class="flex flex-col gap-1">
						{#each onBoard as m (m.id)}
							{@const on = t.members.some((x) => x.id === m.id)}
							<li>
								<button type="button" class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-neutral-50" aria-pressed={on} onclick={() => toggleMember(t, m.id)}>
									<Avatar src={m.avatar} name={m.name} size={28} /><span class="flex-1">{m.name}</span>
									{#if on}<Icon name="check" size={18} class="text-brand-600" />{:else}<span class="text-xs text-neutral-500">Add</span>{/if}
								</button>
							</li>
						{:else}
							<li class="px-2 py-1.5 text-sm text-neutral-500">No one on the board matches.</li>
						{/each}
					</ul>
					{#if canShare}
						{@const others = (candidates.data ?? []).filter((c) => matches(c.name, c.email))}
						<span class="text-xs text-neutral-500">Your team (adding them also shares the board)</span>
						{#if candidates.isPending}
							<Skeleton height="36px" rounded="lg" />
						{:else}
							<ul class="flex max-h-56 flex-col gap-1 overflow-y-auto">
								{#each others as c (c.id)}
									<li>
										<button type="button" class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-neutral-50 disabled:opacity-50" disabled={mutations.share.isPending} onclick={() => addTeammate(t, c)}>
											<Avatar src={c.avatar} name={c.name} size={28} />
											<span class="flex min-w-0 flex-1 flex-col"><span class="truncate">{c.name}</span><span class="truncate text-xs text-neutral-500">{c.email}</span></span>
											<Icon name="plus" size={16} class="text-brand-600" />
										</button>
									</li>
								{:else}
									<li class="px-2 py-1.5 text-sm text-neutral-500">{memberSearch ? 'No teammate matches.' : 'Everyone is already on the board.'}</li>
								{/each}
							</ul>
						{/if}
					{:else}
						<p class="text-xs text-neutral-500">Only people on the board can be added. Ask a board admin to share the board with others.</p>
					{/if}
				</div>
			{/if}

			<!-- Current values -->
			{#if t.members.length || t.labels.length || t.dueDate}
				<div class="flex flex-wrap gap-6">
					{#if t.members.length}
						<div class="flex flex-col gap-1.5"><span class="text-xs text-neutral-500">Members</span>
							<div class="flex -space-x-1.5">{#each t.members as m (m.id)}<Avatar src={m.avatar} name={m.name} size={30} class="ring-2 ring-white" />{/each}</div>
						</div>
					{/if}
					{#if t.labels.length}
						<div class="flex flex-col gap-1.5"><span class="text-xs text-neutral-500">Labels</span>
							<div class="flex flex-wrap gap-1.5">
								{#each t.labels as label (label)}
									{@const l = parseLabel(label)}
									<span class={cn('inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-medium', l.text ? l.chip : `${l.bar} min-w-10 text-white`, editingLabel === label && 'ring-2 ring-neutral-800 ring-offset-1')} title={l.title}>
										{#if editable}
											<button type="button" class="min-h-5 min-w-5 hover:underline" aria-label="Change label {l.title}" title="Change colour or text" onclick={() => startLabelEdit(label)}>{l.text}</button>
											<button type="button" aria-label="Remove label {l.title}" onclick={() => save(t, { labels: t.labels.filter((x) => x !== label) })}><Icon name="close" size={12} /></button>
										{:else}
											{l.text}
										{/if}
									</span>
								{/each}
							</div>
						</div>
					{/if}
					{#if t.dueDate}
						<div class="flex flex-col gap-1.5"><span class="text-xs text-neutral-500">Due date</span>
							<span class="inline-flex h-7 items-center gap-1.5 text-sm text-neutral-800">
								{formatDate(t.dueDate)}
								{#if t.completed}<span class="rounded bg-green-50 px-1.5 text-xs text-green-600">Complete</span>{/if}
							</span>
						</div>
					{/if}
				</div>
			{/if}

			{#if editingLabel && editable}
				<form class={panelBox} onsubmit={(e) => (e.preventDefault(), saveLabelEdit(t))}>
					<h3 class="text-sm font-medium text-neutral-800">Change label</h3>
					<ColorSwatches value={editColor} label="New label colour" onchange={(c) => (editColor = c)} />
					<input bind:value={editText} placeholder={editColor ? 'Text (optional)' : 'Label text'} aria-label="Label text" maxlength="40" class="h-[38px] rounded-md border border-neutral-200 px-3 text-sm outline-none focus:border-brand-500" />
					<Checkbox bind:checked={editEverywhere} label="Change it on every card on this board" />
					<div class="flex gap-2">
						<Button type="submit" size="sm" loading={mutations.changeLabel.isPending} disabled={!makeLabel(editColor, editText)}>Save</Button>
						<Button variant="outline" size="sm" onclick={() => (editingLabel = null)}>Cancel</Button>
					</div>
				</form>
			{/if}

			<!-- Description: shown in full (line breaks kept); Edit opens a box that grows with the text -->
			<section class="flex flex-col gap-2">
				<h3 class="flex items-center gap-2 text-md text-neutral-800">
					<Icon name="text" size={20} />Description
					{#if editable && t.description && descDraft === null}
						<button type="button" class="ml-auto rounded-md px-2 py-1 text-sm text-brand-600 hover:bg-brand-50" onclick={() => (descDraft = t.description ?? '')}>Edit</button>
					{/if}
				</h3>
				{#if descDraft === null && t.description}
					<div class="max-h-[60vh] overflow-y-auto rounded-lg bg-neutral-50 px-3 py-2.5 text-sm break-words whitespace-pre-wrap text-neutral-800">{t.description}</div>
				{:else if descDraft === null}
					{#if editable}
						<button type="button" class="w-full rounded-lg border border-dashed border-neutral-200 px-3 py-4 text-left text-sm text-neutral-500 hover:bg-neutral-50" onclick={() => (descDraft = '')}>Add more detailed description</button>
					{:else}
						<p class="text-sm text-neutral-500">No description.</p>
					{/if}
				{:else}
					<!-- svelte-ignore a11y_autofocus -->
					<textarea
						value={descDraft}
						rows={Math.min(20, Math.max(4, descDraft.split('\n').length + 1))}
						autofocus
						placeholder="Add more detailed description"
						aria-label="Description"
						class="w-full resize-y rounded-lg border border-neutral-200 px-3 py-2.5 text-sm text-neutral-800 outline-none placeholder:text-neutral-500 focus:border-brand-500"
						oninput={(e) => (descDraft = e.currentTarget.value)}
					></textarea>
					<div class="flex gap-2">
						<Button size="sm" loading={mutations.updateTask.isPending} disabled={descDraft === (t.description ?? '')} onclick={() => save(t, { description: descDraft?.trim() || null }).then(() => (descDraft = null))}>Save</Button>
						<Button variant="outline" size="sm" onclick={() => (descDraft = null)}>Cancel</Button>
					</div>
				{/if}
			</section>

			<!-- Checklists: a card can have several ("Checklist" adds another) -->
			{#if panel === 'checklist' && editable}
				<form class={panelBox} onsubmit={(e) => (e.preventDefault(), addChecklist(t))}>
					<h3 class="text-sm font-medium text-neutral-800">Add checklist</h3>
					<div class="flex gap-2">
						<!-- svelte-ignore a11y_autofocus -->
						<input bind:value={checklistTitle} autofocus maxlength="200" aria-label="Checklist title" class="h-[38px] flex-1 rounded-md border border-neutral-200 px-3 text-sm outline-none focus:border-brand-500" />
						<Button type="submit" size="md" icon="plus" disabled={!checklistTitle.trim() || mutations.addChecklist.isPending}>Add</Button>
					</div>
				</form>
			{/if}
			{#each t.checklists as cl (cl.id)}
				{@const done = cl.items.filter((i) => i.done).length}
				<section class="flex flex-col gap-2" aria-label="Checklist {cl.title}">
					<h3 class="flex items-center gap-2 text-md text-neutral-800">
						<Icon name="checkSquare" size={20} /><span class="min-w-0 truncate">{cl.title}</span>
						<span class="ml-auto text-xs text-neutral-500">{done}/{cl.items.length}</span>
						{#if editable}
							<button type="button" class="rounded px-1.5 py-0.5 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-brand-600" onclick={() => deleteChecklist(cl.title, cl.id)}>Delete</button>
						{/if}
					</h3>
					{#if cl.items.length}
						<div class="h-1.5 overflow-hidden rounded-full bg-neutral-200" role="progressbar" aria-label="{cl.title} progress" aria-valuenow={done} aria-valuemax={cl.items.length}>
							<div class="h-full bg-brand-600 transition-[width]" style:width="{(done / cl.items.length) * 100}%"></div>
						</div>
					{/if}
					<ul class="flex flex-col gap-1">
						{#each cl.items as item (item.id)}
							<li class="group flex items-center gap-2 rounded px-1 py-1 hover:bg-neutral-50">
								<input type="checkbox" class="size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" checked={item.done} disabled={!editable} aria-label={item.text} onchange={(e) => mutations.toggleChecklistItem.mutate({ itemId: item.id, done: e.currentTarget.checked })} />
								<span class={cn('flex-1 text-sm', item.done ? 'text-neutral-400 line-through' : 'text-neutral-800')}>{item.text}</span>
								{#if editable}
									<button type="button" class="text-neutral-400 opacity-0 group-hover:opacity-100 hover:text-brand-600 focus:opacity-100" aria-label="Delete {item.text}" onclick={() => mutations.deleteChecklistItem.mutate(item.id)}><Icon name="trash" size={16} /></button>
								{/if}
							</li>
						{/each}
					</ul>
					{#if editable}
						<form class="flex gap-2" onsubmit={(e) => (e.preventDefault(), addItem(t, cl.id))}>
							<input bind:value={checkDrafts[cl.id]} placeholder="Add an item" aria-label="New item in {cl.title}" class="h-[38px] flex-1 rounded-md border border-neutral-200 px-3 text-sm outline-none focus:border-brand-500" />
							<Button type="submit" size="md" disabled={!(checkDrafts[cl.id] ?? '').trim()}>Add</Button>
						</form>
					{/if}
				</section>
			{/each}

			<FileAttachments
				entityType="task"
				entityId={t.id}
				canEdit={editable}
				cover={t.cover}
				oncover={editable ? (cover) => save(t, { cover }) : undefined}
			/>

			<!-- Comments -->
			<section class="flex flex-col gap-3 border-t border-neutral-100 pt-4" aria-label="Comments">
					<h3 class="flex items-center gap-2 text-md text-neutral-800"><Icon name="inbox" size={20} />Comments{#if comments.data?.length}<span class="text-sm text-neutral-500">({comments.data.length})</span>{/if}</h3>
					<form class="flex gap-2" onsubmit={(e) => (e.preventDefault(), commentDraft.trim() && mutations.addComment.mutate({ taskId: t.id, body: commentDraft.trim() }), (commentDraft = ''))}>
						<input bind:this={commentInput} bind:value={commentDraft} placeholder="Write a comment…" aria-label="Comment" class="h-[38px] flex-1 rounded-md border border-neutral-200 px-3 text-sm outline-none focus:border-brand-500" />
						<Button type="submit" size="md" icon="send" disabled={!commentDraft.trim()}>Send</Button>
					</form>
					{#if comments.isPending}
						<Skeleton height="44px" rounded="lg" />
					{:else if !comments.data?.length}
						<p class="text-sm text-neutral-500">No comments yet.</p>
					{:else}
						<ul class="flex flex-col gap-3">
							{#each comments.data as c (c.id)}
								<li class="flex gap-2.5">
									<Avatar src={c.author?.avatar} name={c.author?.name ?? 'Someone'} size={30} />
									<div class="flex min-w-0 flex-col gap-1">
										<p class="text-sm text-neutral-800">{c.author?.name ?? 'Former user'} <span class="text-xs text-brand-600">{timeLabel(c.createdAt)}</span></p>
										<p class="rounded-lg bg-neutral-100 px-3 py-2 text-sm whitespace-pre-wrap text-neutral-700">{c.body}</p>
									</div>
								</li>
							{/each}
						</ul>
					{/if}
				</section>
		</div>
	{/if}
</Modal>
