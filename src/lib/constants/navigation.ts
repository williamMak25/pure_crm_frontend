import type { PermissionAction } from '#lib/types/index.ts';
import type { IconName } from './icons';

export interface NavItem {
	label: string;
	href: string;
	icon: IconName;
	/** Paths that should mark this item active. */
	match: string;
	children?: { label: string; href: string; superAdminOnly?: boolean }[];
}

export const NAV_ITEMS: NavItem[] = [
	{ label: 'Overview', href: '/', icon: 'overview', match: '/' },
	{ label: 'CRM & Contacts', href: '/crm/contacts', icon: 'contacts', match: '/crm' },
	{ label: 'Project & Board', href: '/projects', icon: 'board', match: '/projects' },
	{ label: 'Sales', href: '/sales/orders', icon: 'sales', match: '/sales' },
	{ label: 'Invoices', href: '/invoices/customer-invoices', icon: 'invoices', match: '/invoices' },
	{ label: 'Finance', href: '/finance/income-expense', icon: 'finance', match: '/finance' },
	{ label: 'HR & Payroll', href: '/hr', icon: 'hr', match: '/hr' },
	{
		label: 'Setting',
		href: '/settings',
		icon: 'settings',
		match: '/settings',
		// User Management and Roles & Permissions are for the Super Admin; everyone has My Profile.
		children: [
			{ label: 'User Management', href: '/settings/users', superAdminOnly: true },
			{ label: 'Roles & Permissions', href: '/settings/roles', superAdminOnly: true },
			{ label: 'My Profile', href: '/settings/profile' }
		]
	}
];

export interface ModuleTab {
	label: string;
	href: string;
	/** Only for roles with this permission (others don't see the tab, and its page sends them elsewhere). */
	requires?: { module: string; action: PermissionAction };
}

/** HR screens about everyone: for roles with HR access. Others see their own Attendance, Leave, Payroll and Salary History. */
const HR_MANAGE = { module: 'hr', action: 'read' } as const;

export const MODULE_TABS = {
	crm: [
		{ label: 'Contact List', href: '/crm/contacts' },
		{ label: 'Leads', href: '/crm/leads' },
		{ label: 'Pipeline', href: '/crm/pipeline' },
		{ label: 'Follow-up', href: '/crm/follow-ups' },
		{ label: 'Universities', href: '/crm/universities' },
		{ label: 'Consultant', href: '/crm/consultants' }
	],
	sales: [
		{ label: 'Orders', href: '/sales/orders' },
		{ label: 'Quotations', href: '/sales/quotations' },
		{ label: 'Items', href: '/sales/items' }
	],
	invoices: [
		{ label: 'Customer Invoices', href: '/invoices/customer-invoices' },
		{ label: 'Payments', href: '/invoices/payments' },
		{ label: 'Invoice History', href: '/invoices/history' }
	],
	finance: [
		{ label: 'Income & Expense', href: '/finance/income-expense' },
		{ label: 'Transactions', href: '/finance/transactions' },
		{ label: 'Cash Flow', href: '/finance/cash-flow' }
	],
	hr: [
		{ label: 'Employee', href: '/hr/employees', requires: HR_MANAGE },
		// Everyone: employees check themselves in and see their own attendance.
		{ label: 'Attendance', href: '/hr/attendance' },
		{ label: 'Leave', href: '/hr/leave' },
		{ label: 'Payroll', href: '/hr/payroll' },
		{ label: 'Salary History', href: '/hr/salary-history' },
		{ label: 'Performance', href: '/hr/performance', requires: HR_MANAGE },
		{ label: 'Reviews', href: '/hr/reviews', requires: HR_MANAGE }
	]
} satisfies Record<string, ModuleTab[]>;
