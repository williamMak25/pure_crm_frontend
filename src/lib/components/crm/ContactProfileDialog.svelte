<script lang="ts">
	import { untrack } from 'svelte';
	import { createContactProfileQuery, createSaveContactProfileMutation } from '#lib/queries/modules.ts';
	import type { ContactPerson, ContactProfile, ContactRelationship } from '#lib/types/index.ts';
	import Button from '../ui/button/Button.svelte';
	import Checkbox from '../ui/checkbox/Checkbox.svelte';
	import Icon from '../ui/icon/Icon.svelte';
	import Input from '../ui/input/Input.svelte';
	import Textarea from '../ui/input/Textarea.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Select from '../ui/select/Select.svelte';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';
	import ErrorState from '../ui/state/ErrorState.svelte';

	// "Contact details": student details, parents / emergency contacts and other notes. A pipeline card and the
	// Contact List share one contact record, so this dialog shows (and saves) the same data from either place.
	interface Props {
		contactId: string;
		/** Roles without CRM "update" only read. */
		editable: boolean;
		/** Hide "Open card" when the dialog is opened from that card. */
		fromCard?: boolean;
		onclose: () => void;
	}
	let { contactId, editable, fromCard = false, onclose }: Props = $props();
	const id = untrack(() => contactId);

	const RELATIONSHIPS: ContactRelationship[] = ['Father', 'Mother', 'Guardian', 'Sibling', 'Spouse', 'Other'];
	const GENDERS = ['Male', 'Female', 'Other'];
	const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

	/** The form's copy: blank strings in place of nulls while editing. */
	type Draft = Record<'dateOfBirth' | 'gender' | 'nationality' | 'passportNo' | 'address' | 'education' | 'notes', string> & {
		people: (Omit<ContactPerson, 'phone' | 'email'> & { phone: string; email: string })[];
	};
	const profile = createContactProfileQuery(() => id);
	let draft = $state<Draft | null>(null);
	$effect(() => {
		if (draft === null && profile.data) draft = toDraft(profile.data);
	});
	function toDraft(p: ContactProfile): Draft {
		return {
			dateOfBirth: p.dateOfBirth ?? '',
			gender: p.gender ?? '',
			nationality: p.nationality ?? '',
			passportNo: p.passportNo ?? '',
			address: p.address ?? '',
			education: p.education ?? '',
			notes: p.notes ?? '',
			people: p.people.map((x) => ({ ...x, phone: x.phone ?? '', email: x.email ?? '' }))
		};
	}

	function addPerson() {
		draft!.people.push({ name: '', relationship: draft!.people.length ? 'Mother' : 'Father', phone: '', email: '', isEmergency: !draft!.people.length });
	}
	const personError = (p: Draft['people'][number]) => (!p.name.trim() ? 'Name is required' : p.email && !EMAIL.test(p.email.trim()) ? 'Enter a valid email' : '');
	const invalid = $derived(!!draft?.people.some((p) => personError(p)));
	let tried = $state(false);

	const save = createSaveContactProfileMutation(() => onclose());
	function submit() {
		tried = true;
		if (!draft || invalid) return;
		const blank = (v: string | null) => (v ?? '').trim() || null;
		save.mutate({
			id,
			body: {
				dateOfBirth: blank(draft.dateOfBirth),
				gender: blank(draft.gender),
				nationality: blank(draft.nationality),
				passportNo: blank(draft.passportNo),
				address: blank(draft.address),
				education: blank(draft.education),
				notes: blank(draft.notes),
				people: draft.people.map((p) => ({ ...p, name: p.name.trim(), phone: blank(p.phone), email: blank(p.email) }))
			}
		});
	}
</script>

<Modal open title="Contact details" width={760} {onclose}>
	{#if profile.isPending || (profile.data && !draft)}
		<div class="flex flex-col gap-3" aria-busy="true">{#each Array(4) as _, i (i)}<Skeleton height="42px" rounded="lg" />{/each}</div>
	{:else if profile.isError}
		<ErrorState error={profile.error} onretry={() => profile.refetch()} />
	{:else if draft && profile.data}
		{@const p = profile.data}
		<div class="flex flex-col gap-6">
			<div class="flex flex-wrap items-start justify-between gap-3">
				<div class="flex min-w-0 flex-col">
					<span class="text-lg font-medium text-neutral-900">{p.name}</span>
					<span class="text-sm text-neutral-500">{[p.phone, p.email].filter(Boolean).join(' · ') || 'No phone or email yet'}</span>
				</div>
				{#if p.pipeline}
					<span class="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-2.5 py-1.5 text-sm text-blue-600">
						<Icon name="overview" size={16} />On pipeline · {p.pipeline.stage}
						{#if !fromCard}<a class="font-medium underline" href="/crm/pipeline?deal={p.pipeline.dealId}">Open card</a>{/if}
					</span>
				{/if}
			</div>

			<section class="flex flex-col gap-3" aria-labelledby="cp-details">
				<h3 id="cp-details" class="text-sm font-medium text-neutral-800">Student details</h3>
				<div class="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
					<Input bind:value={draft.dateOfBirth} label="Date of birth" type="date" disabled={!editable} />
					<Select bind:value={draft.gender} label="Gender" options={GENDERS} placeholder="Select gender" disabled={!editable} />
					<Input bind:value={draft.nationality} label="Nationality" placeholder="e.g. Myanmar" disabled={!editable} />
					<Input bind:value={draft.passportNo} label="Passport no." placeholder="e.g. MA1234567" disabled={!editable} />
					<div class="sm:col-span-2">
						<Input bind:value={draft.education} label="Current education / school" placeholder="e.g. Grade 12, BEHS 1 Dagon" disabled={!editable} />
					</div>
					<div class="sm:col-span-2">
						<Textarea bind:value={draft.address} label="Address" rows={2} disabled={!editable} />
					</div>
				</div>
			</section>

			<section class="flex flex-col gap-3" aria-labelledby="cp-people">
				<div class="flex items-center justify-between gap-3">
					<h3 id="cp-people" class="text-sm font-medium text-neutral-800">Parents &amp; emergency contacts</h3>
					{#if editable}<Button size="sm" variant="outline" icon="plus" onclick={addPerson}>Add person</Button>{/if}
				</div>
				{#if !draft.people.length}
					<p class="rounded-lg border border-dashed border-neutral-200 px-3 py-4 text-center text-sm text-neutral-500">
						No parent or emergency contact yet.{editable ? ' Use "Add person".' : ''}
					</p>
				{:else}
					<ul class="flex flex-col gap-3">
						{#each draft.people as person, i (i)}
							<li class="flex flex-col gap-3 rounded-lg border border-neutral-200 p-3">
								<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
									<Input bind:value={person.name} label="Name" required disabled={!editable} error={tried ? (personError(person) === 'Name is required' ? personError(person) : undefined) : undefined} />
									<Select bind:value={person.relationship} label="Relationship" options={RELATIONSHIPS} disabled={!editable} />
									<Input bind:value={person.phone} label="Phone" type="tel" placeholder="09 xxx xxx xxx" disabled={!editable} />
									<Input bind:value={person.email} label="Email" type="email" placeholder="name@example.com" disabled={!editable} error={tried && person.email && !EMAIL.test(person.email.trim()) ? 'Enter a valid email' : undefined} />
								</div>
								<div class="flex items-center justify-between gap-3">
									<Checkbox bind:checked={person.isEmergency} label="Emergency contact" disabled={!editable} />
									{#if editable}
										<button type="button" class="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm text-neutral-600 hover:bg-neutral-100 hover:text-brand-600" onclick={() => draft!.people.splice(i, 1)}>
											<Icon name="trash" size={16} />Remove
										</button>
									{/if}
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<Textarea bind:value={draft.notes} label="Other notes" rows={3} placeholder={editable ? 'Anything else worth knowing' : ''} disabled={!editable} />
		</div>
	{/if}
	{#snippet footer()}
		{#if editable}
			<Button variant="outline-brand" size="lg" fullWidth disabled={save.isPending} onclick={onclose}>Cancel</Button>
			<Button size="lg" fullWidth loading={save.isPending} disabled={!draft} onclick={submit}>Save</Button>
		{:else}
			<Button size="lg" fullWidth onclick={onclose}>Close</Button>
		{/if}
	{/snippet}
</Modal>
