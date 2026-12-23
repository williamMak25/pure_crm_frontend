import type { CrmPerson, CurrentUser, PermissionAction } from '#lib/types/index.ts';

/**
 * Whether the signed-in user's role allows `action` in `module` in the selected company.
 * Only hides controls: the API enforces the same permission on every request.
 */
export const can = (user: CurrentUser | undefined, module: string, action: PermissionAction) =>
	!!user && (user.isSuperuser || !!user.permissions?.[module]?.includes(action));

/**
 * Who can be a lead's Assigned Owner, which is also its card's "Consultant By": people on the Consultants tab,
 * members with the Consultant role, Admins and the Super Admin. The API works this out (and checks it again).
 */
export const canBeConsultant = (person: CrmPerson) => person.consultant;

/**
 * The client's choice for editing submitted reviews, adding the company's own KPIs and typing in KPI actuals:
 * the Super Admin and the Manager role. The API checks the same.
 */
export const isSuperAdminOrManager = (user: CurrentUser | undefined) =>
	!!user && (user.isSuperuser || user.isCompanySuperAdmin || user.role === 'Manager');
