<script lang="ts">
	import { goto } from '$app/navigation';
	import { createMeQuery } from '#lib/queries/dashboard.ts';

	// Settings opens User Management for the Super Admin, and My Profile for everyone else.
	const me = createMeQuery();
	$effect(() => {
		if (me.data) goto(me.data.isCompanySuperAdmin ? '/settings/users' : '/settings/profile', { replace: true });
	});
</script>
