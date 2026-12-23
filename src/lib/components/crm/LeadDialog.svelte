<script lang="ts">
	import { confirmNotDuplicate } from './duplicates';
	import { useQueryClient } from '@tanstack/svelte-query';
	import { toast } from 'svelte-sonner';
	import { untrack } from 'svelte';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { queryKeys } from '#lib/queries/keys.ts';
	import { createCrmPeopleQuery } from '#lib/queries/modules.ts';
	import { createListQuery } from '#lib/queries/resource.ts';
	import { leadService, universityService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { Lead, LeadInput, LeadStatus } from '#lib/types/index.ts';
	import { can, canBeConsultant } from '#lib/utils/permissions.ts';
	import { normalizeSocialLink, socialLinkError } from '#lib/utils/social.ts';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import DateField, { dateError } from '../ui/input/DateField.svelte';
	import Input from '../ui/input/Input.svelte';
	import Textarea from '../ui/input/Textarea.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Select from '../ui/select/Select.svelte';
	import SocialLink from './SocialLink.svelte';

	// The lead form (like Odoo's): New, Save, Convert to Opportunity (Qualified), Unqualified, Lost. Name, social
	// link, Campaign ID and sales person first. These and the priority universities are shared with the pipeline card.
	interface Props {
		open: boolean;
		/** The lead to show; null starts a new one. */
		lead: Lead | null;
		onclose: () => void;
		onopendeal: (dealId: string) => void;
	}
	let { open, lead, onclose, onopendeal }: Props = $props();

	const client = useQueryClient();
	const me = createMeQuery();
	const people = createCrmPeopleQuery(() => ui.companyId);
	const universities = createListQuery(() => ({ name: 'universities', service: universityService, params: { pageSize: 100, status: 'Active' } }));

	let current = $state<Lead | null>(untrack(() => lead));
	const canEdit = $derived(can(me.data, 'crm', current ? 'update' : 'create'));
	const canCreate = $derived(can(me.data, 'crm', 'create'));

	type Form = {
		name: string;
		socialMediaLink: string;
		tags: string[];
		salespersonId: string;
		owner: string;
		email: string;
		phone: string;
		followUpDate: string;
		notes: string;
		firstUniversityId: string;
		secondUniversityId: string;
		thirdUniversityId: string;
	};
	const fromLead = (l: Lead | null): Form => ({
		name: l?.name ?? '',
		socialMediaLink: l?.socialMediaLink ?? '',
		tags: [...(l?.tags ?? [])],
		salespersonId: l?.salesperson?.id ?? (l ? '' : (me.data?.id ?? '')),
		owner: l?.ownerId ?? '',
		email: l?.email ?? '',
		phone: l?.phone ?? '',
		followUpDate: l?.followUpDate ?? '',
		notes: l?.notes ?? '',
		firstUniversityId: l?.firstUniversity?.id ?? '',
		secondUniversityId: l?.secondUniversity?.id ?? '',
		thirdUniversityId: l?.thirdUniversity?.id ?? ''
	});
	let form = $state<Form>(untrack(() => fromLead(lead)));
	let saved = $state(JSON.stringify(untrack(() => fromLead(lead))));
	const dirty = $derived(JSON.stringify(form) !== saved);
	function load(l: Lead | null) {
		current = l;
		form = fromLead(l);
		saved = JSON.stringify(form);
		submitted = false;
	}
	// Opening the dialog on another lead (or for a new one) loads it.
	let shownFor: string | null | undefined = untrack(() => lead?.id ?? null);
	$effect.pre(() => {
		const id = lead?.id ?? null;
		if (open && id !== shownFor) untrack(() => load(lead));
		shownFor = open ? id : undefined;
	});

	/* ---------- validation ---------- */
	let submitted = $state(false);
	const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	const errors = $derived({
		name: form.name.trim() ? '' : 'Give the lead a name',
		socialMediaLink: socialLinkError(normalizeSocialLink(form.socialMediaLink)),
		email: form.email.trim() && !EMAIL.test(form.email.trim()) ? 'Enter a valid email address' : '',
		followUpDate: dateError(form.followUpDate)
	});
	const shown = (key: keyof typeof errors) => (submitted || key !== 'name' ? errors[key] || undefined : undefined);

	/* ---------- options ---------- */
	const salespeople = $derived.by(() => {
		const items = (people.data ?? []).map((p) => ({ label: p.name, value: p.id }));
		const s = current?.salesperson;
		return s && !items.some((o) => o.value === s.id) ? [{ label: `${s.name} (former)`, value: s.id }, ...items] : items;
	});
	const consultants = $derived.by(() => {
		const items = (people.data ?? []).filter(canBeConsultant).map((p) => ({ label: `${p.name} (${p.role})`, value: p.id }));
		return current?.ownerId && current.owner && !items.some((o) => o.value === current!.ownerId)
			? [{ label: `${current.owner} (current)`, value: current.ownerId }, ...items]
			: items;
	});
	const PRIORITIES = [
		{ key: 'firstUniversityId', saved: 'firstUniversity', label: '1st Priority University' },
		{ key: 'secondUniversityId', saved: 'secondUniversity', label: '2nd Priority University' },
		{ key: 'thirdUniversityId', saved: 'thirdUniversity', label: '3rd Priority University' }
	] as const;
	function universityOptions(p: (typeof PRIORITIES)[number]) {
		const items = (universities.data?.items ?? []).map((u) => ({ label: u.name, value: u.id }));
		const keep = current?.[p.saved];
		const all = keep && !items.some((o) => o.value === keep.id) ? [{ label: keep.name, value: keep.id }, ...items] : items;
		// One university per priority.
		return all.filter((o) => !PRIORITIES.some((q) => q.key !== p.key && form[q.key] === o.value));
	}

	let tagDraft = $state('');
	function addTag() {
		const tag = tagDraft.trim().slice(0, 50);
		if (tag && !form.tags.includes(tag)) form.tags.push(tag);
		tagDraft = '';
	}

	/* ---------- saving ---------- */
	let busy = $state<'' | 'save' | 'convert' | 'lost' | 'unqualified' | 'restore'>('');
	const refresh = () => {
		client.invalidateQueries({ queryKey: queryKeys.resource.all('leads') });
		client.invalidateQueries({ queryKey: queryKeys.crm.all });
	};
	const body = (): LeadInput => {
		const blank = (v: string) => v.trim() || null;
		return {
			name: form.name.trim(),
			socialMediaLink: normalizeSocialLink(form.socialMediaLink) || null,
			tags: form.tags,
			salespersonId: form.salespersonId || null,
			owner: form.owner || null,
			email: blank(form.email),
			phone: blank(form.phone),
			followUpDate: form.followUpDate || null,
			notes: blank(form.notes),
			firstUniversityId: form.firstUniversityId || null,
			secondUniversityId: form.secondUniversityId || null,
			thirdUniversityId: form.thirdUniversityId || null
		};
	};

	/** Save the form (create or update). Returns the saved lead, or null when it isn't valid or fails. */
	async function save(extra: LeadInput = {}, quiet = false): Promise<Lead | null> {
		submitted = true;
		if (Object.values(errors).some(Boolean)) {
			toast.error('Check the highlighted fields');
			return null;
		}
		// A new lead whose name is already a lead or a pipeline card: open that one, or create anyway.
		if (!current && !(await confirmNotDuplicate(form.name, close))) return null;
		try {
			const result = current
				? await leadService.update(current.id, { ...(dirty ? body() : {}), ...extra })
				: await leadService.create({ ...body(), ...extra });
			const isNew = !current;
			load(result);
			refresh();
			if (!quiet) toast.success(isNew ? 'Lead created' : 'Lead saved');
			return result;
		} catch (e) {
			toast.error(e instanceof Error ? e.message : 'Could not save the lead');
			return null;
		}
	}
	async function run(kind: typeof busy, fn: () => Promise<unknown>) {
		busy = kind;
		try {
			await fn();
		} finally {
			busy = '';
		}
	}

	const onSave = () => run('save', () => save());
	const setStatus = (status: LeadStatus) => save({ status }, true);
	const onConvert = () =>
		run('convert', async () => {
			const result = await setStatus('Qualified');
			if (result?.dealId) {
				const dealId = result.dealId;
				toast.success(`${result.name} is now an opportunity in ${result.stage ?? 'the pipeline'}`, { action: { label: 'Open', onClick: () => onopendeal(dealId) } });
			}
		});
	const onLost = () =>
		run('lost', async () => {
			if (await confirmAction({ title: 'Mark as lost?', message: `${form.name.trim() || 'This lead'} will be marked as Lost. You can restore it later.`, confirmLabel: 'Mark as lost' })) {
				const result = await setStatus('Lost');
				if (result) toast.success(`${result.name} marked as lost`);
			}
		});
	const onUnqualified = () =>
		run('unqualified', async () => {
			const result = await setStatus('Unqualified');
			if (result) toast.success(result.dealId ? `${result.name} is unqualified and off the pipeline` : `${result.name} marked as unqualified`);
		});
	// A lead with a card goes back on the pipeline (Qualified); one without is simply open again.
	const onRestore = () =>
		run('restore', async () => {
			const result = await setStatus(current?.dealId ? 'Qualified' : 'Open');
			if (result) toast.success(result.dealId ? `${result.name} is back on the pipeline` : `${result.name} is open again`);
		});

	async function onNew() {
		if (dirty && !(await confirmAction({ title: 'Discard changes?', message: 'Your unsaved changes to this lead will be lost.', confirmLabel: 'Discard', danger: true }))) return;
		load(null);
	}
	async function close() {
		if (dirty && canEdit && !(await confirmAction({ title: 'Discard changes?', message: 'Your unsaved changes to this lead will be lost.', confirmLabel: 'Discard' }))) return;
		onclose();
	}

	const status = $derived(current?.status ?? 'Open');
	// Unqualified and Lost leads are kept off the pipeline, even when they have a card.
	const closed = $derived(status === 'Lost' || status === 'Unqualified');
	const inPipeline = $derived(!!current?.dealId && !closed);
	const linkPreview = $derived(normalizeSocialLink(form.socialMediaLink));
</script>

<Modal {open} title={current ? 'Lead' : 'New lead'} width={920} onclose={close}>
	<div class="flex flex-col gap-5">
		<!-- Actions -->
		<div class="flex flex-wrap items-center gap-2">
			{#if canEdit}
				{#if closed}
					<Button size="md" loading={busy === 'restore'} disabled={!!busy} onclick={onRestore}>Restore</Button>
				{:else if inPipeline && current?.dealId}
					<Button size="md" icon="arrowRight" onclick={() => current?.dealId && onopendeal(current.dealId)}>Open opportunity</Button>
				{:else}
					<Button size="md" loading={busy === 'convert'} disabled={!!busy} onclick={onConvert}>Convert to Opportunity</Button>
				{/if}
				{#if !closed && status !== 'Won'}
					{#if current}
						<Button variant="outline" size="md" loading={busy === 'unqualified'} disabled={!!busy} onclick={onUnqualified}>Unqualified</Button>
					{/if}
					<Button variant="outline" size="md" loading={busy === 'lost'} disabled={!!busy} onclick={onLost}>Lost</Button>
				{/if}
			{:else}
				<p class="flex items-center gap-2 text-sm text-neutral-600"><Icon name="eye" size={16} />View only: your role can't edit leads.</p>
			{/if}
			<span class="ml-auto"><StatusBadge status={status} /></span>
			{#if canCreate && current}
				<Button variant="outline" size="md" icon="plus" disabled={!!busy} onclick={onNew}>New</Button>
			{/if}
			{#if canEdit}
				{#if dirty && current}
					<Button variant="ghost" size="md" disabled={!!busy} onclick={() => load(current)}>Discard</Button>
				{/if}
				<Button variant="outline-brand" size="md" icon="check" loading={busy === 'save'} disabled={!!busy || (!!current && !dirty)} onclick={onSave}>Save</Button>
			{/if}
		</div>
		{#if inPipeline}
			<p class="rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
				{status === 'Won' ? 'This opportunity was won' : 'This lead is an opportunity'} in <b class="font-medium text-neutral-800">{current?.stage}</b>. Sales person, Campaign ID and
				priority universities are shared with its pipeline card.
			</p>
		{/if}

		<form
			class="flex flex-col gap-5"
			novalidate
			onsubmit={(e) => {
				e.preventDefault();
				if (canEdit) onSave();
			}}
		>
			<fieldset disabled={!canEdit} class="contents">
				<!-- Name -->
				<label class="flex flex-col gap-1">
					<span class="sr-only">Lead name</span>
					<input
						bind:value={form.name}
						placeholder="e.g. Kristopher"
						aria-invalid={shown('name') ? 'true' : undefined}
						class="w-full border-0 border-b border-neutral-200 bg-transparent px-0 pb-2 text-2xl text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-brand-500 focus:ring-0 disabled:text-neutral-700 sm:text-3xl"
					/>
					{#if shown('name')}<span class="text-xs text-brand-600">{shown('name')}</span>{/if}
				</label>

				<div class="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2">
					<!-- Main fields -->
					<div class="flex flex-col gap-4">
						<div class="flex flex-col gap-1.5">
							<Input
								bind:value={form.socialMediaLink}
								label="Social Media Link"
								type="url"
								inputmode="url"
								placeholder="https://www.facebook.com/page"
								error={shown('socialMediaLink')}
								onblur={() => (form.socialMediaLink = normalizeSocialLink(form.socialMediaLink))}
							/>
							{#if linkPreview && !errors.socialMediaLink}<SocialLink href={linkPreview} class="text-sm" />{/if}
						</div>
						<div class="flex flex-col gap-1.5">
							<label for="lead-tags" class="text-sm text-neutral-800">Campaign ID</label>
							<div class="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-lg border border-neutral-200 px-2 py-1.5 focus-within:border-brand-500">
								{#each form.tags as tag (tag)}
									<span class="inline-flex items-center gap-1 rounded-full bg-brand-50 py-0.5 pr-1 pl-2.5 text-xs text-brand-700">
										{tag}
										{#if canEdit}
											<button type="button" class="grid size-4 place-items-center rounded-full hover:bg-brand-100" aria-label="Remove Campaign ID {tag}" onclick={() => (form.tags = form.tags.filter((t) => t !== tag))}>
												<Icon name="close" size={12} />
											</button>
										{/if}
									</span>
								{/each}
								{#if canEdit}
									<input
										id="lead-tags"
										bind:value={tagDraft}
										placeholder={form.tags.length ? 'Add Campaign ID' : 'e.g. KS27112026'}
										class="min-w-[8rem] flex-1 border-0 bg-transparent p-1 text-sm outline-none focus:ring-0"
										onkeydown={(e) => {
											if (e.key === 'Enter' || e.key === ',') {
												e.preventDefault();
												addTag();
											} else if (e.key === 'Backspace' && !tagDraft && form.tags.length) form.tags.pop();
										}}
										onblur={addTag}
									/>
								{:else if !form.tags.length}
									<span class="px-1 text-sm text-neutral-400">No Campaign ID</span>
								{/if}
							</div>
						</div>
						<Input bind:value={form.email} label="Email" type="email" placeholder="name@example.com" error={shown('email')} />
						<Input bind:value={form.phone} label="Phone Number" type="tel" placeholder="09 xxx xxx xxx" />
					</div>
					<div class="flex flex-col gap-4">
						<Select bind:value={form.salespersonId} label="Salesperson" placeholder="Select sales person" options={salespeople} />
						<Select bind:value={form.owner} label="Assigned Owner (Consultant)" placeholder="Select a consultant" options={consultants} />
						<DateField bind:value={form.followUpDate} label="Follow-up Date" disabled={!canEdit} />
					</div>
				</div>

				<section class="flex flex-col gap-3 border-t border-neutral-100 pt-4" aria-label="Universities">
					<h3 class="text-sm font-medium text-neutral-800">Priority universities</h3>
					<div class="grid grid-cols-1 gap-4 md:grid-cols-3">
						{#each PRIORITIES as p (p.key)}
							<Select bind:value={form[p.key]} label={p.label} placeholder="Select university" options={universityOptions(p)} />
						{/each}
					</div>
				</section>

				<Textarea bind:value={form.notes} label="Notes" rows={3} placeholder="Where did this lead come from?" />
			</fieldset>
		</form>
	</div>
</Modal>
