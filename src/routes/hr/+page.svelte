<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMeQuery } from '#lib/queries/dashboard.ts';
	import { can } from '#lib/utils/permissions.ts';

	// "HR & Payroll" opens Employees for HR, and Attendance (Check In) for everyone else.
	const me = createMeQuery();
	$effect(() => {
		if (me.data) goto(can(me.data, 'hr', 'read') ? '/hr/employees' : '/hr/attendance', { replace: true });
	});
</script>
