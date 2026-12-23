<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { createDeleteFileMutation, createFilesQuery, useFilesRefresh } from '#lib/queries/files.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { FILE_EXTENSIONS, MAX_FILE_MB, fileService, sendFile } from '#lib/services/index.ts';
	import type { FileEntity, ID, StoredFile } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import Dropdown from '../ui/dropdown/Dropdown.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Spinner from '../ui/spinner/Spinner.svelte';

	// Files on one record (a lead / pipeline card, a project card…). Uploads go straight to the
	// file store with a signed link; the list and downloads go through the API's access checks.
	interface Props {
		entityType: FileEntity;
		entityId: ID;
		/** Add and delete files. Viewers only list and download. */
		canEdit: boolean;
		/** Without the outer border (inside a tab that already frames it). */
		bare?: boolean;
		class?: string;
		/** The record's cover (a project card): pictures get "Add cover photo" / "Remove cover photo" in a ⋯ menu. */
		cover?: string | null;
		/** Sets the cover to `file:<id>`, or clears it with null. */
		oncover?: (cover: string | null) => void;
	}
	let { entityType, entityId, canEdit, bare = false, class: className, cover = null, oncover }: Props = $props();

	const files = createFilesQuery(() => ({ type: entityType, id: entityId }));
	const refresh = useFilesRefresh();
	const remove = createDeleteFileMutation(
		() => entityType,
		() => entityId
	);

	/** `preview`: a local thumbnail for images while they upload (the original file is sent untouched). */
	type Upload = { key: string; name: string; size: number; progress: number; preview: string | null; controller: AbortController };
	let uploads = $state<Upload[]>([]);
	let dragOver = $state(false);
	let input = $state<HTMLInputElement | null>(null);

	const accept = FILE_EXTENSIONS.map((e) => `.${e}`).join(',');

	function problem(file: File) {
		const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
		if (!FILE_EXTENSIONS.includes(ext)) return `${file.name}: this file type can't be uploaded`;
		if (file.size > MAX_FILE_MB * 1024 * 1024) return `${file.name} is over ${MAX_FILE_MB} MB`;
		if (!file.size) return `${file.name} is empty`;
		return '';
	}

	async function uploadOne(file: File) {
		const error = problem(file);
		if (error) return void toast.error(error);
		const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : null;
		const upload: Upload = { key: crypto.randomUUID(), name: file.name, size: file.size, progress: 0, preview, controller: new AbortController() };
		uploads.push(upload);
		const row = () => uploads.find((u) => u.key === upload.key);
		try {
			const ticket = await fileService.start(entityType, entityId, file);
			await sendFile(ticket, file, (p) => row() && (row()!.progress = p), upload.controller.signal);
			await fileService.complete(ticket.file.id);
			refresh(entityType, entityId);
		} catch (e) {
			if (!(e instanceof DOMException && e.name === 'AbortError')) toast.error(e instanceof Error ? e.message : 'Upload failed');
		} finally {
			uploads = uploads.filter((u) => u.key !== upload.key);
			if (preview) URL.revokeObjectURL(preview);
		}
	}

	function addFiles(list: FileList | null | undefined) {
		for (const file of list ?? []) uploadOne(file);
		if (input) input.value = '';
	}

	async function confirmDelete(file: StoredFile) {
		if (await confirmAction({ title: 'Delete file?', message: `${file.name} will be deleted for everyone. This can't be undone.`, confirmLabel: 'Delete file' }))
			remove.mutate(file.id);
	}

	const sizeLabel = (bytes: number) =>
		bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	const isImage = (f: StoredFile) => f.contentType.startsWith('image/');
	/** Images whose preview couldn't load (e.g. HEIC in most browsers): they get the document look instead. */
	let broken = $state<Record<string, true>>({});
	/** The document-style thumbnail: the file type, coloured like the app it opens in. */
	const DOC_KINDS: { ext: string[]; label: string; tone: string }[] = [
		{ ext: ['pdf'], label: 'PDF', tone: 'bg-red-50 text-red-600 border-red-200' },
		{ ext: ['doc', 'docx'], label: 'DOC', tone: 'bg-blue-50 text-blue-600 border-blue-200' },
		{ ext: ['xls', 'xlsx', 'csv'], label: 'XLS', tone: 'bg-green-50 text-green-700 border-green-200' },
		{ ext: ['ppt', 'pptx'], label: 'PPT', tone: 'bg-orange-50 text-orange-600 border-orange-200' },
		{ ext: ['zip'], label: 'ZIP', tone: 'bg-amber-50 text-amber-700 border-amber-200' }
	];
	function docKind(f: StoredFile) {
		const ext = f.name.includes('.') ? f.name.split('.').pop()!.toLowerCase() : '';
		const kind = DOC_KINDS.find((k) => k.ext.includes(ext));
		if (kind) return kind;
		return { label: (ext || 'file').slice(0, 4).toUpperCase(), tone: 'bg-neutral-50 text-neutral-600 border-neutral-200' };
	}
</script>

<section
	class={cn('flex flex-col gap-3 rounded-lg transition-colors', bare ? 'border border-transparent' : 'border border-neutral-200 p-3', dragOver && 'border-brand-300 bg-brand-50/40', className)}
	aria-label="Files"
	ondragover={(e) => {
		if (!canEdit || !e.dataTransfer?.types.includes('Files')) return;
		e.preventDefault();
		dragOver = true;
	}}
	ondragleave={(e) => {
		if (!e.currentTarget.contains(e.relatedTarget as Node | null)) dragOver = false;
	}}
	ondrop={(e) => {
		if (!canEdit) return;
		e.preventDefault();
		dragOver = false;
		addFiles(e.dataTransfer?.files);
	}}
>
	<header class="flex items-center gap-2">
		<Icon name="paperclip" size={18} class="text-neutral-500" />
		<h3 class="text-sm font-medium text-neutral-800">Files{#if files.data?.length}<span class="ml-1 text-neutral-500">({files.data.length})</span>{/if}</h3>
		{#if canEdit}
			<button type="button" class="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-brand-600 hover:bg-brand-50" onclick={() => input?.click()}>
				<Icon name="upload" size={16} />Add files
			</button>
			<input bind:this={input} type="file" multiple {accept} class="hidden" aria-label="Choose files to upload" onchange={(e) => addFiles(e.currentTarget.files)} />
		{/if}
	</header>

	{#each uploads as upload (upload.key)}
		<div class="flex items-center gap-3 rounded-md bg-neutral-50 px-3 py-2" aria-live="polite">
			{#if upload.preview}
				<img src={upload.preview} alt="" class="size-10 shrink-0 rounded object-cover" />
			{:else}
				<Spinner size={16} class="shrink-0 text-neutral-400" />
			{/if}
			<div class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="flex items-center gap-2 text-sm text-neutral-700">
					<span class="min-w-0 flex-1 truncate">{upload.name}</span>
					<span class="shrink-0 text-xs text-neutral-500 tabular-nums">{Math.round(upload.progress * 100)}% of {sizeLabel(upload.size)}</span>
				</span>
				<span class="h-1 overflow-hidden rounded-full bg-neutral-200" role="progressbar" aria-label="Uploading {upload.name}" aria-valuenow={Math.round(upload.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
					<span class="block h-full bg-brand-500 transition-[width]" style="width: {Math.round(upload.progress * 100)}%"></span>
				</span>
			</div>
			<button type="button" class="text-neutral-400 hover:text-brand-600" aria-label="Cancel upload of {upload.name}" onclick={() => upload.controller.abort()}>
				<Icon name="close" size={16} />
			</button>
		</div>
	{/each}

	{#if files.isPending}
		<p class="flex items-center gap-2 text-sm text-neutral-500"><Spinner size={14} />Loading files…</p>
	{:else if files.isError}
		<p class="text-sm text-brand-600">
			Could not load files: {files.error.message}
			<button type="button" class="underline" onclick={() => files.refetch()}>Retry</button>
		</p>
	{:else if files.data.length}
		<ul class="flex flex-col">
			{#each files.data as file (file.id)}
				<li class="group flex items-center gap-3 rounded-md px-1 py-1.5 hover:bg-neutral-50">
					<a href={fileService.downloadHref(file.id)} class="flex w-12 shrink-0 justify-center" aria-hidden="true" tabindex="-1">
						{#if isImage(file) && !broken[file.id]}
							<!-- The uploaded photo itself, small (loaded when it scrolls into view). -->
							<img
								src={fileService.downloadHref(file.id)}
								alt=""
								loading="lazy"
								class="size-12 rounded-md border border-neutral-200 bg-neutral-100 object-cover"
								onerror={() => (broken[file.id] = true)}
							/>
						{:else}
							{@const kind = docKind(file)}
							<!-- A page with a folded corner and the file type, like a document icon. -->
							<span class="relative grid h-12 w-10 place-items-end overflow-hidden rounded-md border {kind.tone}">
								<span class="absolute top-0 right-0 size-3 rounded-bl-sm border-b border-l border-inherit bg-white"></span>
								<span class="w-full pb-1 text-center text-[10px] leading-none font-semibold">{kind.label}</span>
							</span>
						{/if}
					</a>
					<a href={fileService.downloadHref(file.id)} class="flex min-w-0 flex-1 flex-col" title="Download {file.name}">
						<span class="truncate text-sm text-neutral-800 group-hover:text-brand-600">
							{file.name}{#if cover === `file:${file.id}`}<span class="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-600">Cover</span>{/if}
						</span>
						<span class="truncate text-xs text-neutral-500">
							{[sizeLabel(file.size), file.uploadedBy?.name, file.uploadedAt && formatDate(file.uploadedAt)].filter(Boolean).join(' · ')}
						</span>
					</a>
					<a href={fileService.downloadHref(file.id)} class="grid size-7 place-items-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-brand-600" aria-label="Download {file.name}">
						<Icon name="download" size={16} />
					</a>
					{#if oncover && isImage(file)}
						{@const isCover = cover === `file:${file.id}`}
						<Dropdown
							items={isCover ? [{ value: 'remove', label: 'Remove cover photo', icon: 'image' }] : [{ value: 'set', label: 'Add cover photo', icon: 'image' }]}
							onselect={(v) => oncover(v === 'set' ? `file:${file.id}` : null)}
							triggerLabel="More actions for {file.name}"
							triggerClass="grid size-7 place-items-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-brand-600"
						>
							{#snippet trigger()}<Icon name="more" size={16} />{/snippet}
						</Dropdown>
					{/if}
					{#if canEdit}
						<button
							type="button"
							class="grid size-7 place-items-center rounded text-neutral-500 hover:bg-neutral-100 hover:text-brand-600 disabled:opacity-40"
							aria-label="Delete {file.name}"
							disabled={remove.isPending}
							onclick={() => confirmDelete(file)}
						>
							<Icon name="trash" size={16} />
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	{:else if !uploads.length}
		<p class="text-sm text-neutral-500">
			No files yet.{#if canEdit} Drop files here or use Add files: PDF, images, Word, Excel, PowerPoint, text, CSV or ZIP, up to {MAX_FILE_MB} MB each.{/if}
		</p>
	{/if}
</section>
