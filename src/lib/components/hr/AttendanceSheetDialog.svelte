<script lang="ts">
	import { createAttendanceSheetQuery, createHrMutation } from '#lib/queries/hr.ts';
	import { attendanceService } from '#lib/services/index.ts';
	import type { AttendanceMark, AttendanceSheetRow, AttendanceStatus } from '#lib/types/index.ts';
	import { cn } from '#lib/utils/cn.ts';
	import { parseTime, TIME_HINT } from '#lib/utils/time.ts';
	import Button from '../ui/button/Button.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import { todayIso } from './form';

	// "Mark Attendance": one day for every employee who isn't inactive. Days covered by approved leave start as
	// On Leave; saving creates or replaces each marked employee's row for the day.
	interface Props {
		open: boolean;
		onclose: () => void;
		/** Open on this day (e.g. a day clicked in the register) instead of the last one picked. */
		startDay?: string;
	}
	let { open, onclose, startDay }: Props = $props();

	const STATUSES: { value: AttendanceStatus; short: string; tone: string }[] = [
		{ value: 'Present', short: 'Present', tone: 'border-green-500 bg-green-50 text-green-600' },
		{ value: 'Late', short: 'Late', tone: 'border-amber-500 bg-amber-50 text-amber-600' },
		{ value: 'Absent', short: 'Absent', tone: 'border-brand-500 bg-brand-50 text-brand-600' },
		{ value: 'On Leave', short: 'Leave', tone: 'border-blue-500 bg-blue-50 text-blue-600' }
	];

	type Mark = { status: AttendanceStatus | ''; checkIn: string; checkOut: string };
	let day = $state(todayIso());
	$effect(() => {
		if (open && startDay) day = startDay;
	});
	let marks = $state<Record<string, Mark>>({});
	/** Employees whose row the user has changed: their status and times stay when another date is picked. */
	let edited = new Set<string>();
	let loadedFor = $state('');
	const sheet = createAttendanceSheetQuery(() => day, () => open);

	// Start from what is saved for the day (or the approved leave) whenever a day's sheet arrives.
	$effect(() => {
		const rows = sheet.data;
		if (!rows || loadedFor === day) return;
		marks = Object.fromEntries(rows.map((r) => [r.employeeId, edited.has(r.employeeId) && marks[r.employeeId] ? marks[r.employeeId] : startMark(r)]));
		loadedFor = day;
	});
	function startMark(r: AttendanceSheetRow): Mark {
		if (r.attendance) return { status: r.attendance.status, checkIn: r.attendance.checkIn ?? '', checkOut: r.attendance.checkOut ?? '' };
		return { status: r.onLeave ? 'On Leave' : '', checkIn: '', checkOut: '' };
	}

	const marked = $derived(Object.values(marks).filter((m) => m.status).length);
	const rows = $derived(sheet.data ?? []);
	const badTime = (t: string) => !!t && !parseTime(t);
	const timeError = (m: Mark) => {
		if (badTime(m.checkIn) || badTime(m.checkOut)) return TIME_HINT;
		const [inAt, outAt] = [parseTime(m.checkIn), parseTime(m.checkOut)];
		return inAt && outAt && outAt < inAt ? 'Check out is before check in' : '';
	};
	function edit(employeeId: string) {
		edited.add(employeeId);
	}
	function tidy(employeeId: string, key: 'checkIn' | 'checkOut') {
		const mark = marks[employeeId];
		// Closing the dialog blurs the focused box after its row is gone.
		if (mark) mark[key] = parseTime(mark[key]) ?? mark[key];
	}
	const invalid = $derived(Object.values(marks).some((m) => timeError(m)));

	function markAll(status: AttendanceStatus) {
		for (const r of rows)
			if (!marks[r.employeeId]?.status) {
				marks[r.employeeId] = { ...marks[r.employeeId], status };
				edit(r.employeeId);
			}
	}

	const save = createHrMutation(
		(entries: AttendanceMark[]) => attendanceService.saveSheet(day, entries),
		{ success: (saved) => `Attendance saved for ${saved.length} employee(s)`, onDone: () => close() }
	);
	function submit() {
		const entries = Object.entries(marks)
			.filter(([, m]) => m.status)
			.map(([employeeId, m]) => ({
				employeeId,
				status: m.status as AttendanceStatus,
				checkIn: m.status === 'Present' || m.status === 'Late' ? parseTime(m.checkIn) : null,
				checkOut: m.status === 'Present' || m.status === 'Late' ? parseTime(m.checkOut) : null
			}));
		if (entries.length) save.mutate(entries);
	}
	function close() {
		loadedFor = '';
		marks = {};
		edited = new Set();
		onclose();
	}
</script>

<Modal {open} title="Mark Attendance" width={880} onclose={close}>
	<div class="flex flex-col gap-4">
		<div class="flex flex-wrap items-end justify-between gap-3">
			<label class="flex flex-col gap-1 text-sm text-neutral-700">
				Date
				<input
					type="date"
					bind:value={day}
					max={todayIso()}
					class="h-[42px] rounded-lg border border-neutral-200 px-3 text-sm text-neutral-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-50"
				/>
			</label>
			<div class="flex flex-wrap items-center gap-2 text-sm">
				<span class="text-neutral-500">Unmarked:</span>
				<Button variant="outline" size="sm" onclick={() => markAll('Present')} disabled={!rows.length}>All Present</Button>
				<Button variant="outline" size="sm" onclick={() => markAll('Absent')} disabled={!rows.length}>All Absent</Button>
			</div>
		</div>

		{#if sheet.isPending}
			<p class="py-6 text-center text-sm text-neutral-500">Loading employees…</p>
		{:else if sheet.isError}
			<p class="py-6 text-center text-sm text-brand-600">Could not load the day. <button type="button" class="underline" onclick={() => sheet.refetch()}>Try again</button></p>
		{:else if !rows.length}
			<p class="py-6 text-center text-sm text-neutral-500">No active employees had joined by this day. Add employees first.</p>
		{:else if loadedFor !== day}
			<p class="py-6 text-center text-sm text-neutral-500">Loading employees…</p>
		{:else}
			<ul class="flex flex-col divide-y divide-neutral-100 rounded-lg border border-neutral-200">
				{#each rows as r (r.employeeId)}
					{@const m = marks[r.employeeId] ?? { status: '', checkIn: '', checkOut: '' }}
					{@const working = m.status === 'Present' || m.status === 'Late'}
					<li class="flex flex-col gap-2 px-3 py-2.5 lg:flex-row lg:items-center lg:gap-4">
						<div class="flex min-w-0 flex-col lg:w-52">
							<span class="truncate text-sm font-medium text-neutral-800">{r.employee}</span>
							<span class="truncate text-xs text-neutral-500">
								{r.employeeNo}{r.onLeave ? ` · ${r.onLeave} (approved)` : ''}
							</span>
						</div>
						<div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Attendance for {r.employee}">
							{#each STATUSES as s (s.value)}
								<button
									type="button"
									role="radio"
									aria-checked={m.status === s.value}
									class={cn(
										'h-8 rounded-md border px-2.5 text-sm',
										m.status === s.value ? s.tone : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
									)}
									onclick={() => ((marks[r.employeeId] = { ...m, status: m.status === s.value ? '' : s.value }), edit(r.employeeId))}
								>
									{s.short}
								</button>
							{/each}
						</div>
						<div class="flex items-center gap-2 lg:ml-auto">
							<label class="flex items-center gap-1 text-xs text-neutral-500">
								In
								<!-- Bound straight to the row's mark: rebuilding the mark on every keystroke cleared a half-typed time. -->
								<input
									type="text"
									placeholder="09:00"
									autocomplete="off"
									title={TIME_HINT}
									disabled={!working}
									bind:value={marks[r.employeeId].checkIn}
									oninput={() => edit(r.employeeId)}
									onblur={() => tidy(r.employeeId, 'checkIn')}
									aria-invalid={badTime(m.checkIn)}
									class="h-8 w-24 rounded-md border border-neutral-200 px-2 text-sm text-neutral-800 tabular-nums disabled:bg-neutral-50 disabled:text-neutral-300 aria-invalid:border-brand-500"
								/>
							</label>
							<label class="flex items-center gap-1 text-xs text-neutral-500">
								Out
								<input
									type="text"
									placeholder="17:30"
									autocomplete="off"
									title={TIME_HINT}
									disabled={!working}
									bind:value={marks[r.employeeId].checkOut}
									oninput={() => edit(r.employeeId)}
									onblur={() => tidy(r.employeeId, 'checkOut')}
									aria-invalid={!!timeError(m)}
									class="h-8 w-24 rounded-md border border-neutral-200 px-2 text-sm text-neutral-800 tabular-nums disabled:bg-neutral-50 disabled:text-neutral-300 aria-invalid:border-brand-500"
								/>
							</label>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
	{#snippet footer()}
		<p class="hidden flex-1 self-center text-sm text-neutral-500 sm:block">{marked} of {rows.length} marked{invalid ? ' · fix the highlighted times' : ''}</p>
		<Button variant="outline-brand" size="lg" onclick={close} disabled={save.isPending}>Cancel</Button>
		<Button size="lg" loading={save.isPending} disabled={!marked || invalid} onclick={submit}>Save Attendance</Button>
	{/snippet}
</Modal>
