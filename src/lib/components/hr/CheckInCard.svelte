<script lang="ts">
	import { createHrMutation, createMyAttendanceQuery } from '#lib/queries/hr.ts';
	import { attendanceService } from '#lib/services/index.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import Button from '../ui/button/Button.svelte';
	import StatusBadge from '../ui/badge/StatusBadge.svelte';
	import Icon from '../ui/icon/Icon.svelte';

	// Your own Check In / Check Out for today (company time, set by the server). Late after start + grace.
	// Shown to everyone whose account is an employee's Login Account.
	const card = createMyAttendanceQuery(() => ui.companyId);
	const checkIn = createHrMutation(() => attendanceService.checkIn(), {
		success: (c) => `Checked in at ${c.attendance?.checkIn}${c.attendance?.status === 'Late' ? ' (Late)' : ''}`
	});
	const checkOut = createHrMutation(() => attendanceService.checkOut(), { success: (c) => `Checked out at ${c.attendance?.checkOut}` });
	const a = $derived(card.data?.attendance ?? null);
	const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
	const weekday = (iso: string) => DAYS[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];
</script>

{#if card.data?.employee && card.data.settings.selfCheckIn}
	{@const c = card.data}
	<section class="flex flex-col gap-4 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5" aria-labelledby="check-in-title">
		<div class="flex items-center gap-4">
			<span class="grid size-12 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-600"><Icon name="clock" size={24} /></span>
			<div class="flex flex-col gap-0.5">
				<h2 id="check-in-title" class="text-md font-medium text-neutral-900">{weekday(c.date)}, {formatDate(c.date)} · {c.now}</h2>
				<p class="text-sm text-neutral-600">
					{#if c.onLeave}
						You're on approved {c.onLeave} today.
					{:else if !a?.checkIn}
						{c.workDay ? `Work starts at ${c.settings.workStart}. Checking in after ${c.lateAfter} counts as Late.` : 'Not a working day.'}
					{:else if !a.checkOut}
						Checked in at <span class="font-medium text-neutral-900">{a.checkIn}</span>. Don't forget to check out.
					{:else}
						Checked in <span class="font-medium text-neutral-900">{a.checkIn}</span> · out <span class="font-medium text-neutral-900">{a.checkOut}</span>{a.hours !== null ? ` · ${a.hours} h` : ''}
					{/if}
				</p>
			</div>
		</div>
		<div class="flex items-center gap-3">
			{#if a}<StatusBadge status={a.status} />{/if}
			{#if c.onLeave}
				<!-- Nothing to do on a leave day. -->
			{:else if !a?.checkIn}
				<Button size="lg" icon="check" loading={checkIn.isPending} onclick={() => checkIn.mutate(undefined)}>Check In</Button>
			{:else if !a.checkOut}
				<Button size="lg" variant="outline-brand" icon="logout" loading={checkOut.isPending} onclick={() => checkOut.mutate(undefined)}>Check Out</Button>
			{:else}
				<span class="inline-flex items-center gap-1.5 text-sm text-green-600"><Icon name="checkCircle" size={18} />Done for today</span>
			{/if}
		</div>
	</section>
{/if}
