<script lang="ts">
	import { createAttendanceRegisterQuery } from '#lib/queries/hr.ts';
	import type { Attendance, AttendanceRegisterRow, AttendanceStatus } from '#lib/types/index.ts';
	import Skeleton from '../ui/skeleton/Skeleton.svelte';
	import EmptyState from '../ui/state/EmptyState.svelte';
	import ErrorState from '../ui/state/ErrorState.svelte';

	// The monthly register (muster roll): one row per employee, one short code per day, the month's totals at the end.
	// Clicking a recorded day edits it; clicking an empty past day opens "Mark Attendance" for that day.
	interface Props {
		month: string;
		search: string;
		onedit?: (row: Attendance) => void;
		onmark?: (day: string) => void;
	}
	let { month, search, onedit, onmark }: Props = $props();

	const register = createAttendanceRegisterQuery(() => month);
	const rows = $derived(
		(register.data?.rows ?? []).filter((r) => !search.trim() || `${r.employee} ${r.employeeNo}`.toLowerCase().includes(search.trim().toLowerCase()))
	);

	const CODES: Record<AttendanceStatus, { code: string; tone: string }> = {
		Present: { code: 'P', tone: 'bg-green-50 text-green-600' },
		Late: { code: 'L', tone: 'bg-amber-50 text-amber-600' },
		Absent: { code: 'A', tone: 'bg-brand-50 text-brand-600' },
		'On Leave': { code: 'LV', tone: 'bg-blue-50 text-blue-600' }
	};
	const SOURCE: Record<string, string> = { Self: 'self check-in', Auto: 'auto: no check-in', Leave: 'approved leave', HR: 'entered by HR' };
	// The totals stay pinned on the right while the days scroll; each column is TOTAL_WIDTH px wide.
	const TOTAL_WIDTH = 36;
	const pinned = (i: number) => `right: ${(TOTALS.length - 1 - i) * TOTAL_WIDTH}px; width: ${TOTAL_WIDTH}px; min-width: ${TOTAL_WIDTH}px`;
	const TOTALS: { key: keyof Pick<AttendanceRegisterRow, 'present' | 'late' | 'absent' | 'onLeave'>; status: AttendanceStatus }[] = [
		{ key: 'present', status: 'Present' },
		{ key: 'late', status: 'Late' },
		{ key: 'absent', status: 'Absent' },
		{ key: 'onLeave', status: 'On Leave' }
	];

	const parse = (iso: string) => new Date(`${iso}T00:00:00`);
	const weekday = (iso: string) => parse(iso).toLocaleDateString('en-GB', { weekday: 'narrow' });
	const longDay = (iso: string) => parse(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
	const hours = (h: number) => `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`;

	function describe(day: string, a: Attendance | null): string {
		if (!a) return `${longDay(day)} · nothing recorded`;
		const times = a.checkIn ? ` · ${a.checkIn}–${a.checkOut ?? '…'}${a.hours !== null ? ` (${hours(a.hours)})` : ''}` : '';
		return `${longDay(day)} · ${a.status}${times}${SOURCE[a.source] ? ` · ${SOURCE[a.source]}` : ''}${a.notes ? ` · ${a.notes}` : ''}`;
	}
</script>

{#if register.isPending}
	<div class="flex flex-col gap-2 rounded-xl bg-white p-4">{#each Array(5) as _, i (i)}<Skeleton height="36px" rounded="lg" />{/each}</div>
{:else if register.isError}
	<div class="rounded-xl bg-white"><ErrorState error={register.error} onretry={() => register.refetch()} /></div>
{:else if !rows.length}
	<div class="rounded-xl bg-white"><EmptyState title="No employees" description={search ? 'Nothing matches the search.' : 'Add employees on the Employee tab first.'} /></div>
{:else}
	{@const data = register.data}
	<div class="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
		<table class="w-full border-separate border-spacing-0 text-sm">
			<caption class="sr-only">Attendance register for {month}</caption>
			<thead>
				<tr class="text-neutral-600">
					<th scope="col" class="sticky left-0 z-10 min-w-44 border-b border-neutral-200 bg-white px-3 py-2 text-left font-medium">Employee</th>
					{#each data.days as d (d.date)}
						<th
							scope="col"
							class="w-8 min-w-8 border-b border-neutral-200 px-0 py-1.5 text-center text-xs font-medium {d.workDay ? '' : 'bg-neutral-50 text-neutral-400'} {d.date === data.today ? 'text-brand-600' : ''}"
							title={longDay(d.date) + (d.workDay ? '' : ' · day off')}
						>
							<span class="block text-[10px] font-normal">{weekday(d.date)}</span>{Number(d.date.slice(8))}
						</th>
					{/each}
					{#each TOTALS as t, i (t.key)}
						<th
							scope="col"
							class="sticky z-10 border-b border-neutral-200 bg-white px-1 py-2 text-center text-xs font-medium {i === 0 ? 'border-l' : ''}"
							style={pinned(i)}
							title="{t.status} days"
						>
							{CODES[t.status].code}
						</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as row (row.employeeId)}
					<tr class="group">
						<th scope="row" class="sticky left-0 z-10 border-b border-neutral-100 bg-white px-3 py-1.5 text-left font-normal group-hover:bg-neutral-50">
							<span class="block truncate text-neutral-900">{row.employee}</span>
							<span class="block text-xs text-neutral-500">{row.employeeNo}</span>
						</th>
						{#each row.days as a, i (data.days[i].date)}
							{@const d = data.days[i]}
							{@const past = d.date <= data.today}
							{@const action = a ? (onedit ? () => onedit(a) : undefined) : past && onmark ? () => onmark(d.date) : undefined}
							<td class="border-b border-neutral-100 p-0.5 text-center {d.workDay ? '' : 'bg-neutral-50'} {d.date === data.today ? 'bg-brand-50/40' : ''}">
								{#if action}
									<button
										type="button"
										class="inline-flex size-7 items-center justify-center rounded text-xs font-medium hover:ring-2 hover:ring-neutral-300 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none {a ? CODES[a.status].tone : 'text-neutral-300'}"
										title={describe(d.date, a)}
										aria-label="{row.employee}, {describe(d.date, a)}"
										onclick={action}
									>
										{a ? CODES[a.status].code : d.workDay ? '–' : ''}
									</button>
								{:else}
									<span
										class="inline-flex size-7 items-center justify-center rounded text-xs font-medium {a ? CODES[a.status].tone : 'text-neutral-300'}"
										title={describe(d.date, a)}
									>
										{a ? CODES[a.status].code : d.workDay && past ? '–' : ''}
									</span>
								{/if}
							</td>
						{/each}
						{#each TOTALS as t, i (t.key)}
							<td
								class="sticky z-10 border-b border-neutral-100 bg-white px-1 text-center tabular-nums group-hover:bg-neutral-50 {i === 0 ? 'border-l border-l-neutral-200' : ''} {row[t.key] ? 'text-neutral-900' : 'text-neutral-300'}"
								style={pinned(i)}
							>
								{row[t.key]}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
	<div class="flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-neutral-600">
		{#each TOTALS as t (t.key)}
			<span class="inline-flex items-center gap-1.5">
				<span class="inline-flex h-5 min-w-5 items-center justify-center rounded px-1 font-medium {CODES[t.status].tone}">{CODES[t.status].code}</span>{t.status}
			</span>
		{/each}
		<span class="inline-flex items-center gap-1.5"><span class="inline-flex size-5 items-center justify-center rounded text-neutral-400">–</span>Nothing recorded</span>
		<span class="inline-flex items-center gap-1.5"><span class="size-5 rounded bg-neutral-100"></span>Day off</span>
		<span class="ml-auto">Hover a day for check-in times{onedit || onmark ? '; click one to change it' : ''}.</span>
	</div>
{/if}
