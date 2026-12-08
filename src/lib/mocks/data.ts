/**
 * DEVELOPMENT FIXTURES ONLY.
 * Loaded exclusively through the mock router when API_MOCK=true. The content
 * mirrors what is shown in the Figma file so screens can be reviewed before
 * the backend exists. Production builds never import this file.
 */
import type {
	Activity,
	AttentionItem,
	Business,
	CashFlow,
	Consultant,
	Contact,
	CustomerInvoice,
	IncomeExpense,
	InvoiceHistory,
	OutstandingPayment,
	Payment,
	PipelineStage,
	Product,
	Quotation,
	QuotationDetail,
	SaleInvoiceRow,
	SalesOrder,
	SalesOrderDetail,
	StatSummary,
	Status,
	Transaction,
	TrendRange,
	TrendSeries,
	University,
	UserSummary,
	WorkItem
} from '#lib/types/index.ts';

const pick = <T>(arr: readonly T[], i: number) => arr[i % arr.length];
const BUSINESSES = ['PURE Education', 'Anime House', 'GPM'] as const;
const day = (i: number) => `${String(((i * 7) % 27) + 1).padStart(2, '0')} Oct 2026`;



/* ---------- Dashboard ---------- */
export const summary: StatSummary[] = [
	{ key: 'contacts', label: 'Total Contacts', value: 1270, caption: 'Customers & leads' },
	{ key: 'orders', label: 'Total Sales Orders', value: 86, caption: '12 awaiting confirmation' },
	{ key: 'invoices', label: 'Pending Invoices', value: 45, caption: '5 overdue' },
	{ key: 'expenses', label: 'Monthly Expenses', value: 1800000, unit: 'MMK', caption: 'Current month' }
];

export const trend: Record<TrendRange, TrendSeries> = {
	weekly: {
		labels: ['Mon', 'Tues', 'Wed', 'Thur', 'Fri', 'Sat', 'Sun'],
		revenue: [560000, 600000, 790000, 550000, 290000, 630000, 160000],
		expenses: [200000, 470000, 240000, 25000, 950000, 240000, 270000]
	},
	monthly: {
		labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'],
		revenue: [2400000, 3100000, 2750000, 3600000],
		expenses: [1500000, 1800000, 2100000, 1700000]
	},
	yearly: {
		labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
		revenue: [9, 11, 10, 13, 12, 15, 14, 16, 15, 18, 17, 19].map((v) => v * 1_000_000),
		expenses: [6, 7, 8, 7, 9, 8, 10, 9, 11, 10, 12, 11].map((v) => v * 1_000_000)
	}
};

export const activities: Activity[] = [
	['New customer added', 'Admin', '10 min ago'],
	['New sale created', 'Staff', '24 min ago'],
	['Invoice generated', 'Admin', '01 hr ago'],
	['Payment received', 'Finance', '45 min ago'],
	['Invoice overdue', 'Admin', '03 hr ago']
].map(([title, actor, timeAgo], i) => ({ id: `a${i}`, title, actor, timeAgo }));

export const outstanding: OutstandingPayment[] = Array.from({ length: 4 }, (_, i) => ({
	id: `op${i}`,
	invoiceNo: 'INV - 903',
	customer: 'Customer A',
	dueDate: '12 Oct 2026',
	amount: 1200000
}));

export const upcoming: WorkItem[] = (['In Progress', 'To Do', 'In Progress', 'To Do', 'In Progress'] as const).map(
	(status, i) => ({ id: `w${i}`, title: '14 approvals waiting on you', date: '12 Oct 2026', status })
);

export const attention: AttentionItem[] = Array.from({ length: 5 }, (_, i) => ({
	id: `at${i}`,
	title: '14 approvals waiting on you',
	description: '40,000 MMK across POs, quotes and journals',
	timeAgo: '10 min ago'
}));

const saleStatuses: Status[] = ['Active', 'Pending', 'Unpaid', 'Active', 'Active', 'Unpaid', 'Pending', 'Active', 'Unpaid', 'Active'];
const saleBiz = ['PURE Education', 'Anime House', 'PURE Education', 'GPM', 'Anime House', 'GPM'];
export const recentSales: SaleInvoiceRow[] = Array.from({ length: 57 }, (_, i) => ({
	id: `rs${i + 1}`,
	orderId: `OD-${String(i + 1).padStart(3, '0')}`,
	invoiceId: i === 9 ? 'INV-10' : `INV-${String(i + 1).padStart(3, '0')}`,
	customer: 'Customer A',
	business: pick(saleBiz, i),
	date: '15 Oct 2026',
	total: 1200000,
	status: pick(saleStatuses, i)
}));

/* ---------- Sales ---------- */
const customers = ['Aung Aung', 'Customer A', 'Min Thu', 'Khin Myo', 'Lay Lay'];
const methods = ['KBZ Pay', 'Cash', 'Bank Transfer', 'Wave Pay', 'AYA Pay'];
export const salesOrders: SalesOrder[] = Array.from({ length: 57 }, (_, i) => ({
	id: `so${i + 1}`,
	orderNo: `SO-${String(i + 1).padStart(3, '0')}`,
	customer: pick(customers, i),
	business: pick(BUSINESSES, i),
	date: day(i),
	total: 250000 + (i % 5) * 150000,
	paymentMethod: pick(methods, i),
	status: pick(['Paid', 'Pending', 'Unpaid', 'Paid', 'Draft'] as Status[], i)
}));

export const quotations: Quotation[] = Array.from({ length: 34 }, (_, i) => ({
	id: `q${i + 1}`,
	quotationNo: `QT-${String(i + 1).padStart(3, '0')}`,
	customer: pick(customers, i),
	business: pick(BUSINESSES, i),
	date: day(i),
	validUntil: day(i + 3),
	total: 400000 + (i % 4) * 200000,
	status: pick(['Draft', 'Sent', 'Accepted', 'Rejected'] as Status[], i)
}));

export const quotationDetail = (id: string): QuotationDetail => {
	const q = quotations.find((x) => x.id === id) ?? quotations[0];
	return {
		id: q.id,
		quotationNo: q.quotationNo,
		quotationDate: q.date,
		expiryDate: q.validUntil,
		status: q.status,
		business: q.business,
		customer: { name: q.customer, phone: '09 123 456 789', email: 'aung@gmail.com', type: 'Individual' },
		items: [{ product: 'UI/UX Design Course', quantity: 1, unitPrice: q.total, amount: q.total }],
		notes: 'Price valid until the expiry date. Includes course materials.'
	};
};

const productNames = ['UI/UX Design Course', 'IELTS Preparation', 'Study Abroad Package', 'Anime Figure Set', 'Japanese N5 Course', 'Visa Consultation'];
export const products: Product[] = Array.from({ length: 28 }, (_, i) => ({
	id: `p${i + 1}`,
	code: `ITM-${String(i + 1).padStart(3, '0')}`,
	name: pick(productNames, i),
	category: pick(['Course', 'Course', 'Service', 'Merchandise', 'Course', 'Service'], i),
	business: pick(['PURE Education', 'PURE Education', 'GPM', 'Anime House', 'PURE Education', 'GPM'], i),
	unitPrice: 250000 + (i % 3) * 100000,
	stock: 10 + ((i * 13) % 90),
	status: pick(['Active', 'Active', 'Inactive'] as Status[], i)
}));

export const orderDetail = (id: string): SalesOrderDetail => {
	const o = salesOrders.find((x) => x.id === id) ?? salesOrders[0];
	return {
		id: o.id,
		orderNo: o.orderNo,
		orderDate: '15 Oct 2026',
		business: 'PURE Education',
		createdBy: 'Micheal Jame',
		customer: { name: 'Aung Aung', phone: '09 123 456 789', email: 'aung@gmail.com', type: 'Individual' },
		items: [{ product: 'UI/UX Design Course', quantity: 1, unitPrice: 250000, amount: 250000 }],
		payment: {
			status: 'Paid',
			method: 'KBZ Pay',
			paidAmount: 250000,
			date: '15 Oct 2026',
			transactionId: 'KP-20261015',
			notes: 'Customer enrolled in UI/UX Design Course. Payment completed successfully.'
		}
	};
};

/* ---------- Invoices ---------- */
export const customerInvoices: CustomerInvoice[] = Array.from({ length: 45 }, (_, i) => ({
	id: `ci${i + 1}`,
	invoiceNo: `INV-${String(i + 1).padStart(3, '0')}`,
	customer: pick(customers, i),
	business: pick(BUSINESSES, i),
	issueDate: day(i),
	dueDate: day(i + 4),
	amount: 1200000,
	status: pick(['Paid', 'Unpaid', 'Overdue', 'Pending'] as Status[], i)
}));

export const payments: Payment[] = Array.from({ length: 40 }, (_, i) => ({
	id: `pm${i + 1}`,
	paymentNo: `PAY-${String(i + 1).padStart(3, '0')}`,
	invoiceNo: `INV-${String(i + 1).padStart(3, '0')}`,
	customer: pick(customers, i),
	method: pick(methods, i),
	date: day(i),
	amount: 250000 + (i % 4) * 250000,
	status: pick(['Paid', 'Pending', 'Paid', 'Rejected'] as Status[], i)
}));

export const invoiceHistory: InvoiceHistory[] = Array.from({ length: 36 }, (_, i) => ({
	id: `ih${i + 1}`,
	invoiceNo: `INV-${String(i + 1).padStart(3, '0')}`,
	customer: pick(customers, i),
	action: pick(['Created', 'Sent', 'Payment received', 'Reminder sent', 'Marked overdue'], i),
	performedBy: pick(['Micheal Jame', 'Finance', 'Staff'], i),
	date: day(i),
	amount: 1200000,
	status: pick(['Draft', 'Sent', 'Paid', 'Pending', 'Overdue'] as Status[], i)
}));

/* ---------- Finance ---------- */
export const incomeExpenses: IncomeExpense[] = Array.from({ length: 48 }, (_, i) => {
	const type = i % 3 === 0 ? 'Expense' : 'Income';
	return {
		id: `ie${i + 1}`,
		refNo: `FIN-${String(i + 1).padStart(3, '0')}`,
		type,
		category: type === 'Income' ? pick(['Course Fees', 'Consultation', 'Merchandise'], i) : pick(['Salary', 'Rent', 'Utilities', 'Marketing'], i),
		business: pick(BUSINESSES, i),
		date: day(i),
		amount: type === 'Income' ? 1200000 : 450000,
		status: pick(['Approved', 'Pending', 'Approved', 'Rejected'] as Status[], i)
	};
});

export const transactions: Transaction[] = Array.from({ length: 52 }, (_, i) => ({
	id: `tx${i + 1}`,
	transactionNo: `TXN-${String(20261000 + i)}`,
	account: pick(['KBZ Bank - 0012', 'AYA Bank - 3304', 'Cash on hand', 'CB Bank - 7781'], i),
	type: i % 3 === 0 ? 'Expense' : 'Income',
	method: pick(methods, i),
	date: day(i),
	amount: 300000 + (i % 5) * 120000,
	status: pick(['Completed', 'Pending', 'Completed', 'Rejected'] as Status[], i)
}));

export const cashFlow = (range: TrendRange): CashFlow => {
	const t = trend[range];
	const income = t.revenue;
	const expense = t.expenses;
	const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
	return {
		labels: t.labels,
		income,
		expense,
		summary: { income: sum(income), expense: sum(expense), net: sum(income) - sum(expense) },
		byCategory: [
			{ label: 'Salary', value: 42 },
			{ label: 'Rent', value: 23 },
			{ label: 'Marketing', value: 18 },
			{ label: 'Utilities', value: 11 },
			{ label: 'Other', value: 6 }
		]
	};
};

