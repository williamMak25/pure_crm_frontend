import type { CurrentUser, PermissionAction, UserSummary } from '#lib/types/index.ts';

/**
 * Whether the signed-in user's role allows `action` in `module` in the selected company.
 * Only hides controls: the API enforces the same permission on every request.
 */
export const can = (user: CurrentUser | undefined, module: string, action: PermissionAction) =>
	!!user && (user.isSuperuser || !!user.permissions?.[module]?.includes(action));

/** Who can be a lead's Assigned Owner, which is also its card's "Consultant By". The API checks the same roles. */
export const CONSULTANT_ROLES = ['Super Admin', 'Admin', 'Consultant'];
export const canBeConsultant = (person: UserSummary) => CONSULTANT_ROLES.includes(person.role);
