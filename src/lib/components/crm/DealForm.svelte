<script lang="ts">
	import { confirmNotDuplicate } from './duplicates';
	import { untrack } from 'svelte';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createCrmPeopleQuery } from '#lib/queries/modules.ts';
	import { createListQuery } from '#lib/queries/resource.ts';
	import { universityService } from '#lib/services/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { DealDetail, DealInput, DealUpdate } from '#lib/types/index.ts';
	import { can, canBeConsultant } from '#lib/utils/permissions.ts';
	import { normalizeSocialLink, socialLinkError } from '#lib/utils/social.ts';
	import Button from '../ui/button/Button.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import DateField, { dateError } from '../ui/input/DateField.svelte';
	import Input from '../ui/input/Input.svelte';
	import Combobox from '../ui/select/Combobox.svelte';
	import Select from '../ui/select/Select.svelte';
	import SalesPersonDialog from './SalesPersonDialog.svelte';
	import SocialLink from './SocialLink.svelte';

	// Figma "Edit Pipeline" left card: contact details, owner, Campaign ID (tags) and the lead's university.
	// Without `deal` it is the "Add Deal" form for a stage.
	interface Props {
		deal?: DealDetail;
		/** Lock button in the timeline header (or a read-only role) makes the form read-only. */
		locked?: boolean;
		saving?: boolean;
		oncreate?: (body: DealInput) => Promise<unknown>;
		onupdate?: (body: DealUpdate) => Promise<unknown>;
		oncancel?: () => void;
	}
	let { deal, locked = false, saving = false, oncreate, onupdate, oncancel }: Props = $props();

	// Pickers list the selected company's people (users) and universities.
	const me = createMeQuery();
	const people = createCrmPeopleQuery(() => ui.companyId);
	const universities = createListQuery(() => ({ name: 'universities', service: universityService, params: { pageSize: 100, status: 'Active' } }));
	// A new sales person is a name-only member of the company (no sign-in), so CRM create rights are enough.
	const canAddPeople = $derived(can(me.data, 'crm', 'create'));
	let addingPerson = $state(false);

	// "2026-10-14T13:45:00Z" ⇄ the local "2026-10-14T20:15" a datetime-local input needs.
	const toLocalInput = (iso: string) => {
		const d = new Date(iso);
		return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
	};

	function fromDeal(d?: DealDetail) {
		return {
			contact: d?.name ?? '',
			email: d?.email ?? '',
			phone: d?.phone ?? '',
			socialMediaLink: d?.socialMediaLink ?? '',
			openedAt: d ? toLocalInput(d.openedAt) : '',
			consultantId: d?.consultant?.id ?? '',
			owner: d?.owner?.id ?? '',
			followUpDate: d?.followUpDate ?? '',
			date: d?.date ?? '',
			intake: d?.intake ?? '',
			lostReason: d?.lostReason ?? '',
			tags: [...(d?.tags ?? [])],
			universityId: d?.university?.id ?? '',
			firstUniversityId: d?.firstUniversity?.id ?? '',
			secondUniversityId: d?.secondUniversity?.id ?? '',
			thirdUniversityId: d?.thirdUniversity?.id ?? ''
		};
	}
	// The parent re-keys this component when the saved deal changes.
	const initial = fromDeal(untrack(() => deal));
	let form = $state(fromDeal(untrack(() => deal)));
	let tagDraft = $state('');
	let submitted = $state(false);
	const dirty = $derived(!deal || JSON.stringify(form) !== JSON.stringify(initial));

	const errors = $derived({
		contact: form.contact.trim() ? '' : 'Contact is required',
		socialMediaLink: socialLinkError(normalizeSocialLink(form.socialMediaLink)),
		followUpDate: dateError(form.followUpDate),
		date: dateError(form.date)
	});
	const shown = (key: keyof typeof errors) => (submitted || key !== 'contact' ? errors[key] || undefined : undefined);

	function addTag() {
		const tag = tagDraft.trim();
		if (tag && !form.tags.includes(tag)) form.tags.push(tag);
		tagDraft = '';
	}
	const personOptions = $derived((people.data ?? []).map((p) => ({ label: p.name, value: p.id, hint: p.role })));
	// "Consultant By" (the lead's Assigned Owner) is a Consultant, Admin or Super Admin. Keep the saved
	// one listed even if they have left the company or changed role since.
	const consultantOptions = $derived.by(() => {
		const options = (people.data ?? []).filter(canBeConsultant).map((p) => ({ label: p.name, value: p.id, hint: p.role }));
		const saved = deal?.consultant;
		return saved && !options.some((o) => o.value === saved.id) ? [{ label: saved.name, value: saved.id, hint: 'Current' }, ...options] : options;
	});
	// Saved universities stay listed even if they are no longer active.
	const activeUniversities = $derived((universities.data?.items ?? []).map((u) => ({ label: u.name, value: u.id })));
	const withSaved = (saved: { id: string; name: string } | null | undefined, items: { label: string; value: string }[]) =>
		saved && !items.some((o) => o.value === saved.id) ? [{ label: saved.name, value: saved.id }, ...items] : items;
	const universityOptions = $derived(withSaved(deal?.university, activeUniversities));
	// 1st / 2nd / 3rd priority (the lead's, shared with the Leads tab): one university per priority.
	const PRIORITIES = [
		{ key: 'firstUniversityId', saved: 'firstUniversity', label: '1st Priority University' },
		{ key: 'secondUniversityId', saved: 'secondUniversity', label: '2nd Priority University' },
		{ key: 'thirdUniversityId', saved: 'thirdUniversity', label: '3rd Priority University' }
	] as const;
	const priorityOptions = (key: (typeof PRIORITIES)[number]['key'], saved: (typeof PRIORITIES)[number]['saved']) =>
		withSaved(deal?.[saved], activeUniversities).filter((o) => !PRIORITIES.some((p) => p.key !== key && form[p.key] === o.value));

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		submitted = true;
		if (Object.values(errors).some(Boolean)) return;
		const blank = (v: string) => v.trim() || null;
		const link = normalizeSocialLink(form.socialMediaLink);
		form.socialMediaLink = link;
		try {
			if (deal) {
				await onupdate?.({
					contact: form.contact.trim(),
					email: blank(form.email),
					phone: blank(form.phone),
					socialMediaLink: link || null,
					// Only when changed: the input is minute-precise and would otherwise drop the seconds on every save.
					openedAt: form.openedAt && form.openedAt !== initial.openedAt ? new Date(form.openedAt).toISOString() : undefined,
					consultantId: form.consultantId || null,
					owner: form.owner || undefined,
					followUpDate: form.followUpDate || null,
					date: form.date || null,
					intake: blank(form.intake),
					lostReason: blank(form.lostReason),
					tags: form.tags,
					universityId: form.universityId || null,
					firstUniversityId: form.firstUniversityId || null,
					secondUniversityId: form.secondUniversityId || null,
					thirdUniversityId: form.thirdUniversityId || null
				});
			} else {
				// The name is already a lead or a card: open that one, or create anyway.
				if (!(await confirmNotDuplicate(form.contact, oncancel))) return;
				await oncreate?.({
					name: form.contact.trim(),
					email: form.email.trim() || undefined,
					phone: form.phone.trim() || undefined,
					socialMediaLink: link || undefined,
					consultantId: form.consultantId || undefined,
					owner: form.owner || undefined,
					followUpDate: form.followUpDate || undefined,
					date: form.date || undefined,
					tags: form.tags,
					universityId: form.universityId || undefined,
					firstUniversityId: form.firstUniversityId || undefined,
					secondUniversityId: form.secondUniversityId || undefined,
					thirdUniversityId: form.thirdUniversityId || undefined
				});
			}
		} catch {
			/* the mutation shows the error toast */
		}
	}
</script>

<form class="flex flex-col gap-4" onsubmit={submit} novalidate>
	<fieldset disabled={locked} class="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
		<Input bind:value={form.contact} label="Contact" required placeholder="Enter contact name" error={shown('contact')} />
		<Input bind:value={form.email} label="Email" type="email" placeholder="name@example.com" />
		<Input bind:value={form.phone} label="Phone Number" type="tel" placeholder="+959 xxx xxx xxx" />
		<div class="flex min-w-0 flex-col gap-1.5">
			<Input
				bind:value={form.socialMediaLink}
				label="Social Media Link"
				type="url"
				inputmode="url"
				placeholder="https://www.facebook.com/page"
				error={shown('socialMediaLink')}
				onblur={() => (form.socialMediaLink = normalizeSocialLink(form.socialMediaLink))}
			/>
			{#if form.socialMediaLink && !errors.socialMediaLink}
				<SocialLink href={normalizeSocialLink(form.socialMediaLink)} class="text-xs" />
			{/if}
		</div>
		{#if deal}
			<Input bind:value={form.openedAt} label="Created On" type="datetime-local" required />
		{/if}
		<Combobox
			bind:value={form.consultantId}
			label="Consultant By"
			placeholder="Search users"
			options={consultantOptions}
			loading={people.isPending}
			emptyText="No consultant matches. Add consultants on the Consultants tab of {ui.business}."
			disabled={locked}
		/>
		<div class="flex flex-col gap-1.5">
			<Select bind:value={form.owner} label="Saleperson" placeholder={me.data?.name ? `${me.data.name} (you)` : 'You'} options={personOptions} />
			{#if canAddPeople && !locked}
				<button type="button" class="inline-flex items-center gap-1 self-start text-xs text-brand-600 hover:underline" onclick={() => (addingPerson = true)}>
					<Icon name="plus" size={14} />New sales person
				</button>
			{/if}
		</div>
		<DateField bind:value={form.followUpDate} label="Follow-up Date" disabled={locked} error={shown('followUpDate')} />
		<DateField bind:value={form.date} label="Expected Closing" disabled={locked} error={shown('date')} />
		{#if deal}
			<Input bind:value={form.intake} label="Intake" placeholder="e.g. Jan 2027" maxlength={100} disabled={locked} />
			<Input bind:value={form.lostReason} label="Lost Reason" placeholder="Why the student didn't go ahead" maxlength={300} disabled={locked} />
		{/if}

		<div class="flex flex-col gap-2 sm:col-span-2">
			<label for="deal-tags" class="text-sm text-neutral-800">Campaign ID</label>
			<div class="flex h-[42px] items-center gap-2 rounded-lg border border-neutral-200 px-3 focus-within:border-brand-500">
				<input
					id="deal-tags"
					bind:value={tagDraft}
					placeholder="Add Campaign ID"
					class="h-full w-full border-0 bg-transparent p-0 text-sm outline-none placeholder:text-neutral-400 focus:ring-0"
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							e.preventDefault();
							addTag();
						}
					}}
				/>
				<button type="button" class="text-neutral-700 hover:text-brand-600" aria-label="Add Campaign ID" onclick={addTag}><Icon name="plus" size={20} /></button>
			</div>
			{#if form.tags.length}
				<div class="flex flex-wrap gap-2">
					{#each form.tags as tag (tag)}
						<span class="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-2.5 py-1 text-xs text-neutral-700">
							{tag}
							<button type="button" aria-label="Remove {tag}" class="text-neutral-700 hover:text-brand-600" onclick={() => (form.tags = form.tags.filter((t) => t !== tag))}>
								<Icon name="close" size={14} />
							</button>
						</span>
					{/each}
				</div>
			{/if}
		</div>

		<div class="flex flex-col gap-1.5 sm:col-span-2">
			<Select bind:value={form.universityId} label="Selected University" placeholder="Select university" options={universityOptions} />
			{#if universities.isSuccess && !universityOptions.length}
				<span class="text-xs text-neutral-500">No active universities in {ui.business} yet.</span>
			{/if}
		</div>
		{#each PRIORITIES as p (p.key)}
			<Select bind:value={form[p.key]} label={p.label} placeholder="Select university" options={priorityOptions(p.key, p.saved)} />
		{/each}
	</fieldset>

	{#if !locked}
		<div class="flex justify-end gap-3 border-t border-neutral-100 pt-4">
			{#if deal}
				<Button variant="outline" size="md" disabled={!dirty} onclick={() => ((form = fromDeal(deal)), (submitted = false))}>Reset</Button>
			{:else}
				<Button variant="outline" size="md" onclick={oncancel}>Cancel</Button>
			{/if}
			<Button type="submit" size="md" disabled={!dirty} loading={saving}>{deal ? 'Save Changes' : 'Add Deal'}</Button>
		</div>
	{/if}
</form>

<SalesPersonDialog open={addingPerson} onclose={() => (addingPerson = false)} oncreated={(id) => (form.owner = id)} />
