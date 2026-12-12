<script lang="ts">
	import { createHrViewerQuery } from '#lib/queries/hr.ts';
	import { ui } from '#lib/stores/ui.svelte.ts';
	import Icon from '../ui/icon/Icon.svelte';

	// Above HR tables for people without HR access: they see only their own records, once HR has made
	// their account the "Login Account" of their employee record.
	const viewer = createHrViewerQuery(() => ui.companyId);
</script>

{#if viewer.data && !viewer.data.manage}
	<p class="flex items-start gap-2 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-700" role="note">
		<Icon name="user" size={18} class="mt-px shrink-0" />
		{#if viewer.data.employee}
			<span>You're seeing your own records only ({viewer.data.employee.name}, {viewer.data.employee.employeeNo}).</span>
		{:else}
			<span>Your account isn't linked to an employee record yet. Ask HR to choose you as the Login Account on your employee record to see your attendance, leave and payroll.</span>
		{/if}
	</p>
{/if}
