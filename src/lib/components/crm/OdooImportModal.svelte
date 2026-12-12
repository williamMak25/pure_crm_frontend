<script lang="ts">
	import { useQueryClient } from '@tanstack/svelte-query';
	import { toast } from 'svelte-sonner';
	import { pipelineService } from '#lib/services/index.ts';
	import type { OdooImportResult } from '#lib/types/index.ts';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Modal from '../ui/modal/Modal.svelte';

	// "Import from Odoo": pick the Odoo pipeline export, see what it will add, then import.
	interface Props {
		open: boolean;
		onclose: () => void;
	}
	let { open, onclose }: Props = $props();

	const client = useQueryClient();
	let file = $state<File | null>(null);
	let preview = $state<OdooImportResult | null>(null);
	let done = $state<OdooImportResult | null>(null);
	let busy = $state(false);
	let error = $state('');
	let input = $state<HTMLInputElement>();

	function close() {
		file = preview = done = null;
		error = '';
		if (input) input.value = '';
		onclose();
	}

	async function pick(e: Event) {
		const picked = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		file = picked;
		preview = done = null;
		error = '';
		if (!picked) return;
		busy = true;
		try {
			preview = await pipelineService.importOdoo(picked, true);
		} catch (err) {
			error = (err as Error).message;
		} finally {
			busy = false;
		}
	}

	async function runImport() {
		if (!file) return;
		busy = true;
		try {
			done = await pipelineService.importOdoo(file, false);
			await client.invalidateQueries();
			toast.success(`${done.created} opportunities imported`);
		} catch (err) {
			error = (err as Error).message;
		} finally {
			busy = false;
		}
	}

	const shown = $derived(done ?? preview);
</script>

<Modal {open} title="Import from Odoo" centerTitle width={520} onclose={close}>
	<div class="flex flex-col gap-4 text-sm text-neutral-700">
		{#if !done}
			<p>Upload the pipeline export (.xlsx) from Odoo. Nothing is saved until you press Import.</p>
			<label
				class="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed border-neutral-300 px-4 py-3 hover:border-brand-500"
			>
				<span class="flex min-w-0 items-center gap-2">
					<Icon name="upload" size={20} class="shrink-0 text-brand-600" />
					<span class="truncate">{file ? file.name : 'Choose Excel file'}</span>
				</span>
				<span class="text-xs text-brand-600">{file ? 'Change' : 'Browse'}</span>
				<input bind:this={input} type="file" accept=".xlsx" class="sr-only" onchange={pick} />
			</label>
		{/if}

		{#if busy && !shown}
			<p class="text-neutral-500">Reading the file…</p>
		{/if}
		{#if error}
			<p class="rounded-lg bg-brand-50 px-3 py-2 text-brand-700" role="alert">{error}</p>
		{/if}

		{#if shown}
			<div class="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4">
				<p class="font-medium text-neutral-800">
					{#if done}Imported {done.created} of {done.rows} opportunities{:else}{shown.created} of {shown.rows} opportunities will be added{/if}
				</p>
				<ul class="flex flex-col gap-1">
					{#each Object.entries(shown.stages) as [stage, count] (stage)}
						<li class="flex justify-between"><span>{stage}</span><span class="text-neutral-800">{count}</span></li>
					{/each}
				</ul>
				<ul class="flex flex-col gap-1 border-t border-neutral-200 pt-3 text-xs text-neutral-600">
					<li>New contacts: {shown.newContacts}</li>
					{#if shown.skipped}<li>Already imported, skipped: {shown.skipped}</li>{/if}
					{#if shown.newUniversities.length}<li>New universities: {shown.newUniversities.join(', ')}</li>{/if}
					{#if shown.newSalespeople.length}
						<li>New sales people (no sign-in yet): {shown.newSalespeople.join(', ')}</li>
					{/if}
				</ul>
				{#if shown.warnings.length}
					<ul class="flex flex-col gap-1 border-t border-neutral-200 pt-3 text-xs text-amber-700">
						{#each shown.warnings as warning (warning)}<li>{warning}</li>{/each}
					</ul>
				{/if}
			</div>
		{/if}
	</div>
	{#snippet footer()}
		{#if done}
			<Button size="lg" fullWidth onclick={close}>Done</Button>
		{:else}
			<Button variant="outline-brand" size="lg" fullWidth onclick={close} disabled={busy}>Cancel</Button>
			<Button size="lg" fullWidth loading={busy && !!preview} disabled={!preview || !preview.created || busy} onclick={runImport}>
				Import
			</Button>
		{/if}
	{/snippet}
</Modal>
