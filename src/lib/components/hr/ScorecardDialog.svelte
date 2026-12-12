<script lang="ts">
	import type { EmployeeRef } from '#lib/types/index.ts';
	import Button from '../ui/button/Button.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import ScorecardView from './ScorecardView.svelte';
	import { monthLabel } from './form';

	// An employee's KPI scorecard for a month, with "Set Targets" for roles that may.
	interface Props {
		employee: EmployeeRef | null;
		month: string;
		onclose: () => void;
		/** "Set Targets", for roles that may. */
		onedit?: () => void;
	}
	let { employee, month, onclose, onedit }: Props = $props();
</script>

<Modal open={!!employee} title="KPI Scorecard · {monthLabel(month)}" width={720} {onclose}>
	{#if employee}
		<ScorecardView {employee} {month} />
	{/if}
	{#snippet footer()}
		<Button variant="outline-brand" size="lg" fullWidth onclick={onclose}>Close</Button>
		{#if onedit}<Button size="lg" fullWidth icon="edit" onclick={onedit}>Set Targets</Button>{/if}
	{/snippet}
</Modal>
