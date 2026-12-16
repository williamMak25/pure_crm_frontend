<script lang="ts">
	import AttendanceSheetDialog from '#lib/components/hr/AttendanceSheetDialog.svelte';
	import FilterSelect from '#lib/components/hr/FilterSelect.svelte';
	import AttendanceSettingsDialog from '#lib/components/hr/AttendanceSettingsDialog.svelte';
	import CheckInCard from '#lib/components/hr/CheckInCard.svelte';
	import HrScopeNote from '#lib/components/hr/HrScopeNote.svelte';
	import StatusBadge from '#lib/components/ui/badge/StatusBadge.svelte';
	import Icon from '#lib/components/ui/icon/Icon.svelte';
	import RowActions from '#lib/components/hr/RowActions.svelte';
	import { editPayload, initialValues } from '#lib/components/hr/form.ts';
	import FormDrawer from '#lib/components/forms/FormDrawer.svelte';
	import CellValue from '#lib/components/tables/CellValue.svelte';
	import ResourcePage from '#lib/components/tables/ResourcePage.svelte';
	import type { Column } from '#lib/components/tables/types.ts';
	import { FORMS } from '#lib/constants/forms.ts';
	import { MODULES } from '#lib/constants/modules.ts';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { createHrMutation } from '#lib/queries/hr.ts';
	import { attendanceService } from '#lib/services/index.ts';
	import { confirmAction } from '#lib/stores/confirm.svelte.ts';
	import type { Attendance } from '#lib/types/index.ts';
	import { formatDate } from '#lib/utils/format.ts';
	import { can } from '#lib/utils/permissions.ts';

	const columns: Column<Attendance>[] = [
		{ key: 'date', label: 'Date', format: 'date', minWidth: 120 },
		{ key: 'employeeNo', label: 'Employee ID' },
		{ key: 'employee', label: 'Employee' },
		{ key: 'checkIn', label: 'Check In' },
		{ key: 'checkOut', label: 'Check Out' },
		{ key: 'hours', label: 'Hours' },
		{ key: 'status', label: 'Status', format: 'status' },
		{ key: 'id', label: 'Action', format: 'view' }
	];

	const me = createMeQuery();
	const canCreate = $derived(can(me.data, 'hr', 'create'));
	const canUpdate = $derived(can(me.data, 'hr', 'update'));
	const canDelete = $derived(can(me.data, 'hr', 'delete'));
	const canSettings = $derived(can(me.data, 'hr', 'approve'));
	let settingsOpen = $state(false);
	/** How a row was made, under its status: the employee checked in, or Absent was filled in automatically. */
	const SOURCE: Record<string, string> = { Self: 'self check-in', Auto: 'auto: no check-in', Leave: 'approved leave' };

	// A whole month, or one day (picking one clears the other).
	let month = $state('');
	let day = $state('');
	let status = $state('');
	const filters = $derived({ ...(month && !day && { month }), ...(day && { day }), ...(status && { status }) });

	let sheetOpen = $state(false);
	let editing = $state<Attendance | null>(null);
	const editFields = FORMS.attendance.filter((f) => f.name !== 'employeeId');
	const editInitial = $derived(editing ? initialValues(editFields, editing) : {});
	const update = createHrMutation(
		({ id, body }: { id: string; body: Record<string, unknown> }) => attendanceService.update(id, body as Partial<Attendance>),
		{ success: 'Attendance saved', onDone: () => (editing = null) }
	);
	const remove = createHrMutation((id: string) => attendanceService.remove(id), { success: 'Attendance deleted' });

	async function confirmDelete(row: Attendance) {
		const ok = await confirmAction({
			title: 'Delete attendance?',
			message: `${row.employee}'s attendance on ${formatDate(row.date)} will be deleted.`,
			confirmLabel: 'Delete'
		});
		if (ok) remove.mutate(row.id);
	}
	const hours = (h: number | null) => (h === null ? '—' : `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`);
</script>

<svelte:head><title>Attendance · PURE ERP</title></svelte:head>

{#snippet cell(row: Attendance, col: Column<Attendance>)}
	{#if col.format === 'view'}
		<RowActions
			label="{row.employee} on {formatDate(row.date)}"
			onedit={canUpdate ? () => (editing = row) : undefined}
			ondelete={canDelete ? () => confirmDelete(row) : undefined}
			busy={remove.isPending}
		/>
	{:else if col.key === 'status'}
		<span class="inline-flex flex-col items-center gap-0.5">
			<StatusBadge status={row.status} />
			{#if SOURCE[row.source]}<span class="text-[11px] text-neutral-500">{SOURCE[row.source]}</span>{/if}
		</span>
	{:else if col.key === 'hours'}
		{hours(row.hours)}
	{:else if col.key === 'checkIn' || col.key === 'checkOut'}
		{row[col.key] ?? '—'}
	{:else}
		<CellValue {row} {col} />
	{/if}
{/snippet}

{#snippet filterControls()}
	<input
		type="month"
		bind:value={month}
		oninput={() => (day = '')}
		aria-label="Month"
		title="Show one month"
		class="h-8 rounded-md border-0 bg-neutral-50 px-2.5 text-sm text-neutral-700 focus:ring-2 focus:ring-brand-50 {month && !day ? 'bg-brand-50 text-brand-600' : ''}"
	/>
	<input
		type="date"
		bind:value={day}
		oninput={() => (month = '')}
		aria-label="Day"
		title="Show one day"
		class="h-8 rounded-md border-0 bg-neutral-50 px-2.5 text-sm text-neutral-700 focus:ring-2 focus:ring-brand-50 {day ? 'bg-brand-50 text-brand-600' : ''}"
	/>
	<FilterSelect bind:value={status} label="Status" placeholder="All statuses" options={['Present', 'Late', 'Absent', 'On Leave']} />
	{#if canSettings}
		<button type="button" class="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm text-neutral-700 hover:bg-neutral-100" onclick={() => (settingsOpen = true)}>
			<Icon name="settings" size={16} />Settings
		</button>
	{/if}
	{#if month || day || status}
		<button type="button" class="h-8 rounded-md px-2 text-sm text-brand-600 hover:bg-brand-50" onclick={() => ((month = ''), (day = ''), (status = ''))}>Clear</button>
	{/if}
{/snippet}

<ResourcePage
	module={MODULES.hr}
	name="attendance"
	service={attendanceService}
	{columns}
	{cell}
	{filters}
	{filterControls}
	addLabel="Mark Attendance"
	formTitle="Mark Attendance"
	fields={[]}
	onadd={() => (sheetOpen = true)}
	canAdd={canCreate}
>
	{#snippet intro()}<CheckInCard /><HrScopeNote />{/snippet}
</ResourcePage>

<AttendanceSheetDialog open={sheetOpen} onclose={() => (sheetOpen = false)} />

{#key editing?.id}
	<FormDrawer
		open={!!editing}
		title={editing ? `Edit Attendance · ${editing.employee}` : 'Edit Attendance'}
		fields={editFields}
		initial={editInitial}
		pending={update.isPending}
		onsubmit={(payload) => update.mutateAsync({ id: editing!.id, body: editPayload(editFields, editInitial, payload) })}
		onclose={() => (editing = null)}
	/>
{/key}

<AttendanceSettingsDialog open={settingsOpen} onclose={() => (settingsOpen = false)} />
