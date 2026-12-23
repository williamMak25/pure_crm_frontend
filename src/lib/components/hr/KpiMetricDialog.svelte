<script lang="ts">
	import { untrack } from 'svelte';
	import { createHrMutation } from '#lib/queries/hr.ts';
	import { performanceService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import type { KpiMetric, KpiMetricInput } from '#lib/types/index.ts';
	import Button from '../ui/button/Button.svelte';
	import Input from '../ui/input/Input.svelte';
	import Textarea from '../ui/input/Textarea.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Select from '../ui/select/Select.svelte';

	// A company's own KPI (Super Admin and Manager): new from the KPI dropdown's "Add new KPI…", or edited from a
	// custom KPI's pencil. Its actuals are typed in on the scorecard each month.
	interface Props {
		/** Edit this custom KPI; without it, a new one. */
		metric?: KpiMetric | null;
		onsaved: (metric: KpiMetric) => void;
		ondeleted?: (key: string) => void;
		onclose: () => void;
	}
	let { metric = null, onsaved, ondeleted, onclose }: Props = $props();
	const editing = untrack(() => metric);

	const UNITS = [
		{ label: 'Count (e.g. articles, posts)', value: 'count' },
		{ label: 'Percent (%)', value: 'percent' },
		{ label: 'Amount (MMK)', value: 'money' }
	];
	let label = $state(editing?.label ?? '');
	let unit = $state<KpiMetric['unit']>(editing?.unit ?? 'count');
	let direction = $state(editing && !editing.higherIsBetter ? 'lower' : 'higher');
	let description = $state(editing?.description ?? '');
	let error = $state('');

	const body = (): KpiMetricInput => ({ label: label.trim(), unit, higherIsBetter: direction === 'higher', description: description.trim() || null });
	const save = createHrMutation((b: KpiMetricInput) => (editing ? performanceService.updateMetric(editing.key, b) : performanceService.createMetric(b)), {
		success: (m) => (editing ? `${m.label} updated` : `${m.label} added`),
		onDone: (m) => onsaved(m)
	});
	const remove = createHrMutation((key: string) => performanceService.deleteMetric(key), {
		success: 'KPI deleted',
		onDone: () => ondeleted?.(editing!.key)
	});

	function submit(e: SubmitEvent) {
		e.preventDefault();
		if (!label.trim()) return void (error = 'Give the KPI a name');
		save.mutate(body());
	}
	async function confirmDelete() {
		if (await confirmAction({ title: 'Delete KPI?', message: `${editing!.label} will be removed from the list. KPIs still set as someone's target can't be deleted.`, confirmLabel: 'Delete KPI' }))
			remove.mutate(editing!.key);
	}
</script>

<Modal open title={editing ? 'Edit KPI' : 'New KPI'} width={520} {onclose}>
	<form id="kpi-metric-form" class="flex flex-col gap-4" onsubmit={submit} novalidate>
		<Input bind:value={label} label="KPI name" required placeholder="e.g. Articles written" maxlength={100} {error} oninput={() => (error = '')} />
		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<Select bind:value={unit as string} label="Measured in" options={UNITS} />
			<Select bind:value={direction} label="Better when" options={[{ label: 'Higher is better', value: 'higher' }, { label: 'Lower is better', value: 'lower' }]} />
		</div>
		<Textarea bind:value={description} label="How it's measured (optional)" rows={2} placeholder="Shown under the KPI when targets are set" />
		<p class="rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
			The system can't count this one: each month, a Super Admin or Manager types the actual on the employee's scorecard.
		</p>
	</form>
	{#snippet footer()}
		{#if editing}
			<Button variant="outline-brand" size="lg" loading={remove.isPending} disabled={save.isPending} onclick={confirmDelete}>Delete</Button>
		{/if}
		<Button variant="outline-brand" size="lg" fullWidth onclick={onclose} disabled={save.isPending}>Cancel</Button>
		<Button type="submit" form="kpi-metric-form" size="lg" fullWidth loading={save.isPending}>{editing ? 'Save' : 'Add KPI'}</Button>
	{/snippet}
</Modal>
