<script lang="ts">
	import { createAttendanceSettingsQuery, createHrMutation } from '#lib/queries/hr.ts';
	import { attendanceService } from '#lib/services/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import type { AttendanceSettings } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import Button from '../ui/button/Button.svelte';
	import Modal from '../ui/modal/Modal.svelte';

	// Working hours for self check-in (HR, Manager, Admin): start time and grace (Late after them), working days,
	// and whether a working day without check-in becomes Absent once it is over.
	let { open, onclose }: { open: boolean; onclose: () => void } = $props();
	const settings = createAttendanceSettingsQuery(() => ui.companyId, () => open);
	let draft = $state<AttendanceSettings | null>(null);
	$effect(() => {
		if (open && draft === null && settings.data) draft = { ...settings.data, workDays: [...settings.data.workDays] };
	});
	const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
	const lateAfter = $derived.by(() => {
		if (!draft?.workStart) return '';
		const [h, m] = draft.workStart.split(':').map(Number);
		const total = h * 60 + m + (Number(draft.graceMinutes) || 0);
		return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
	});
	const valid = $derived(!!draft && /^\d{2}:\d{2}$/.test(draft.workStart) && draft.graceMinutes >= 0 && draft.graceMinutes <= 240 && draft.workDays.length > 0);
	const save = createHrMutation(() => attendanceService.saveSettings({ ...draft!, graceMinutes: Number(draft!.graceMinutes) }), {
		success: 'Attendance settings saved',
		onDone: () => close()
	});
	function toggleDay(day: number) {
		draft!.workDays = draft!.workDays.includes(day) ? draft!.workDays.filter((d) => d !== day) : [...draft!.workDays, day].sort();
	}
	function close() {
		draft = null;
		onclose();
	}
	const input = 'h-[42px] rounded-lg border border-neutral-200 px-3 text-sm text-neutral-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-50';
</script>

<Modal {open} title="Attendance Settings" width={520} onclose={close}>
	{#if !draft}
		<p class="text-sm text-neutral-500">Loading…</p>
	{:else}
		<div class="flex flex-col gap-5">
			<div class="grid grid-cols-2 gap-4">
				<label class="flex flex-col gap-1.5 text-sm text-neutral-800">
					Work starts
					<input class="{input} w-full" type="time" bind:value={draft.workStart} />
				</label>
				<label class="flex flex-col gap-1.5 text-sm text-neutral-800">
					Grace (minutes)
					<input class="{input} w-full" type="number" min="0" max="240" bind:value={draft.graceMinutes} />
				</label>
			</div>
			<p class="-mt-2 text-xs text-neutral-500">Checking in after <span class="font-medium text-neutral-700">{lateAfter}</span> on a working day counts as Late.</p>

			<fieldset class="flex flex-col gap-2">
				<legend class="mb-2 text-sm text-neutral-800">Working days</legend>
				<div class="flex flex-wrap gap-1.5">
					{#each DAYS as label, i (label)}
						<button
							type="button"
							aria-pressed={draft.workDays.includes(i + 1)}
							class={cn(
								'h-9 min-w-12 rounded-md border px-2 text-sm',
								draft.workDays.includes(i + 1) ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
							)}
							onclick={() => toggleDay(i + 1)}
						>
							{label}
						</button>
					{/each}
				</div>
			</fieldset>

			<label class="flex items-start gap-2.5 text-sm text-neutral-800">
				<input type="checkbox" class="mt-0.5 size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" bind:checked={draft.selfCheckIn} />
				<span>Employees check themselves in and out<span class="block text-xs text-neutral-500">Everyone with a Login Account sees Check In / Check Out on the Attendance tab.</span></span>
			</label>
			<label class="flex items-start gap-2.5 text-sm text-neutral-800">
				<input type="checkbox" class="mt-0.5 size-4 rounded border-neutral-300 text-brand-600 focus:ring-brand-500" bind:checked={draft.autoAbsent} />
				<span>
					Mark Absent automatically
					<span class="block text-xs text-neutral-500">
						After a working day is over, employees with a Login Account who didn't check in (and weren't on approved leave) are marked Absent. HR can still change it.
					</span>
				</span>
			</label>
		</div>
	{/if}
	{#snippet footer()}
		<Button variant="outline-brand" size="lg" fullWidth onclick={close} disabled={save.isPending}>Cancel</Button>
		<Button size="lg" fullWidth loading={save.isPending} disabled={!valid} onclick={() => save.mutate(undefined)}>Save</Button>
	{/snippet}
</Modal>
