<script lang="ts">
	import { createHrMutation } from '#lib/queries/hr.ts';
	import { payrollService } from '#lib/services/index.ts';
	import type { PaymentMethod, PayrollRecord } from '#lib/types/index.ts';
	import { formatMoney } from '#lib/utils/format.ts';
	import Button from '../ui/button/Button.svelte';
	import Input from '../ui/input/Input.svelte';
	import Modal from '../ui/modal/Modal.svelte';
	import Select from '../ui/select/Select.svelte';
	import { PAYMENT_METHODS, todayIso } from './form';

	// "Mark Paid" for one or more Pending payroll lines: the payment date and method.
	interface Props {
		records: PayrollRecord[];
		onclose: () => void;
	}
	let { records, onclose }: Props = $props();

	let paymentDate = $state(todayIso());
	let method = $state<PaymentMethod>('Bank Transfer');
	const total = $derived(records.reduce((sum, r) => sum + r.netPay, 0));
	const pay = createHrMutation(() => payrollService.pay(records.map((r) => r.id), paymentDate, method), {
		success: (paid) => `${paid.length} payroll line(s) marked paid`,
		onDone: () => onclose()
	});
</script>

<Modal open={records.length > 0} title="Mark Paid" width={480} {onclose}>
	<div class="flex flex-col gap-4">
		<p class="text-sm text-neutral-700">
			{#if records.length === 1}
				{records[0].employee}: <span class="font-medium">{formatMoney(records[0].netPay)}</span>
			{:else}
				{records.length} employees, <span class="font-medium">{formatMoney(total)}</span> in total
			{/if}
		</p>
		<Input bind:value={paymentDate} type="date" label="Payment Date" required />
		<Select bind:value={method} label="Payment Method" required options={PAYMENT_METHODS} />
	</div>
	{#snippet footer()}
		<Button variant="outline-brand" size="lg" fullWidth onclick={onclose} disabled={pay.isPending}>Cancel</Button>
		<Button size="lg" fullWidth loading={pay.isPending} disabled={!paymentDate} onclick={() => pay.mutate(undefined)}>Mark Paid</Button>
	{/snippet}
</Modal>
