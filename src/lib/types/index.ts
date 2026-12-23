/* ---------- Shared ---------- */
export type ID = string;

export interface Paginated<T> {
	items: T[];
	total: number;
	page: number;
	pageSize: number;
}

export interface ListParams {
	page?: number;
	pageSize?: number;
	search?: string;
	business?: string;
	status?: string;
	/** Page-specific filters; a list repeats the query parameter. */
	[filter: string]: string | string[] | number | undefined;
}

export type Status =
	| 'Active'
	| 'Inactive'
	| 'Pending'
	| 'Unpaid'
	| 'Paid'
	| 'Lead'
	| 'Archived'
	| 'Completed'
	| 'Planning'
	| 'In Progress'
	| 'To Do'
	| 'Draft'
	| 'Sent'
	| 'Approved'
	| 'Accepted'
	| 'Rejected'
	| 'Overdue'
	| 'Present'
	| 'Absent'
	| 'Late'
	| 'On Leave'
	| 'Income'
	| 'Expense'
	| 'Open'
	| 'Qualified'
	| 'Unqualified'
	| 'Won'
	| 'Lost'
	| 'Exceeds'
	| 'Meets'
	| 'Below'
	| 'Submitted'
	| 'Not started';

export interface Business {
	id: ID;
	name: string;
}

export interface UserSummary {
	id: ID;
	name: string;
	role: string;
	avatar?: string | null;
	email?: string | null;
	phones?: string[];
}

/** GET /crm/people: a company member in the CRM pickers. */
export interface CrmPerson extends UserSummary {
	/** Can be a lead's Assigned Owner / a card's "Consultant By" (Consultants tab, Consultant role, Admin, Super Admin). */
	consultant: boolean;
	/** False for sales people and consultants added by name only, until they get a real account. */
	canSignIn: boolean;
}

/** The navbar bell (GET /notifications), for the selected company. */
export interface AppNotification {
	id: ID;
	kind: string;
	title: string;
	body: string | null;
	/** In-app path, e.g. "/crm/pipeline?deal=…&tab=activity". */
	link: string | null;
	actor: UserSummary | null;
	read: boolean;
	createdAt: string;
}

export interface NotificationList {
	items: AppNotification[];
	unread: number;
}

/** GET /me and POST /auth/login. `permissions` maps a module to its allowed actions. */
export interface CurrentUser extends UserSummary {
	isSuperuser: boolean;
	/** Allowed actions per module in `company`. Roles are per company. */
	permissions: Record<string, PermissionAction[]>;
	/** The company these apply to (the switcher's selection). */
	company: string | null;
	/** Super Admin of `company`: manages pipeline stages. */
	isCompanySuperAdmin: boolean;
}

/* ---------- Dashboard ---------- */
export interface StatSummary {
	key: 'contacts' | 'orders' | 'invoices' | 'expenses';
	label: string;
	value: number;
	unit?: string;
	caption: string;
}

export interface TrendSeries {
	labels: string[];
	revenue: number[];
	expenses: number[];
}

export type TrendRange = 'weekly' | 'monthly' | 'yearly';

export interface Activity {
	id: ID;
	title: string;
	actor: string;
	timeAgo: string;
}

export interface OutstandingPayment {
	id: ID;
	invoiceNo: string;
	customer: string;
	dueDate: string;
	amount: number;
}

export interface WorkItem {
	id: ID;
	title: string;
	date: string;
	status: 'In Progress' | 'To Do';
}

export interface AttentionItem {
	id: ID;
	title: string;
	description: string;
	timeAgo: string;
}

export interface SaleInvoiceRow {
	id: ID;
	orderId: string;
	invoiceId: string;
	customer: string;
	business: string;
	date: string;
	total: number;
	status: Status;
}

/* ---------- CRM ---------- */
// Dates are ISO strings ("2026-10-15"). Optional fields come back as null when empty.
export interface Contact {
	id: ID;
	name: string;
	company: string | null;
	email: string | null;
	phone: string | null;
	business: string;
	businessId: ID;
	owner: string | null;
	ownerId: ID | null;
	followUpDate: string | null;
	status: Status;
	notes: string | null;
	/** Set when the contact is on the pipeline: the Contact List and the card share this one record. */
	pipeline: ContactPipeline | null;
}

export interface ContactPipeline {
	dealId: ID;
	stage: string;
}

/** What deleting a contact would remove, or what stops it. */
export interface ContactUsage {
	/** Pipeline cards: deleted with the contact (with their notes and activities). */
	cards: SearchHit[];
	notes: number;
	activities: number;
	/** Parents / emergency contacts. */
	people: number;
	files: number;
	quotations: number;
	salesOrders: number;
	invoices: number;
	canDelete: boolean;
}

export type ContactRelationship = 'Father' | 'Mother' | 'Guardian' | 'Sibling' | 'Spouse' | 'Other';

/** A parent, guardian or emergency contact. */
export interface ContactPerson {
	name: string;
	relationship: ContactRelationship;
	phone: string | null;
	email: string | null;
	isEmergency: boolean;
}

/** Student details and parent / emergency contacts, the same on the Contact List and the pipeline card. */
export interface ContactProfile {
	id: ID;
	name: string;
	email: string | null;
	phone: string | null;
	dateOfBirth: string | null;
	gender: string | null;
	nationality: string | null;
	passportNo: string | null;
	address: string | null;
	education: string | null;
	/** "Other notes". */
	notes: string | null;
	people: ContactPerson[];
	pipeline: ContactPipeline | null;
}

export type LeadStatus = 'Qualified' | 'Unqualified' | 'Open' | 'Won' | 'Lost';

/**
 * Leads tab. "Convert to Opportunity" sets Qualified and puts the lead on the pipeline; marking its card
 * Won or Lost there sets Won / Lost. Unqualified and Lost leads are kept off the pipeline.
 */
export interface Lead {
	id: ID;
	name: string;
	/** Shown in place of the company (shared with its pipeline card). */
	socialMediaLink: string | null;
	email: string | null;
	phone: string | null;
	business: string;
	businessId: ID;
	/** Assigned Owner: the lead's consultant ("Consultant By" on its card). */
	owner: string | null;
	ownerId: ID | null;
	/** The card's "Saleperson" once on the pipeline (kept in sync). */
	salesperson: Ref | null;
	tags: string[];
	followUpDate: string | null;
	status: LeadStatus;
	notes: string | null;
	/** Its pipeline card once converted to an opportunity. */
	dealId: ID | null;
	stage: string | null;
	firstUniversity: Ref | null;
	secondUniversity: Ref | null;
	thirdUniversity: Ref | null;
}

/** What the lead form sends. Ids of null clear a field. */
export interface LeadInput {
	name?: string;
	socialMediaLink?: string | null;
	email?: string | null;
	phone?: string | null;
	owner?: string | null;
	salespersonId?: ID | null;
	tags?: string[];
	followUpDate?: string | null;
	status?: LeadStatus;
	notes?: string | null;
	firstUniversityId?: ID | null;
	secondUniversityId?: ID | null;
	thirdUniversityId?: ID | null;
}

export interface University {
	id: ID;
	name: string;
	country: string | null;
	email: string | null;
	phone: string | null;
	website: string | null;
	business: string;
	businessId: ID;
	status: Status;
}

export interface Consultant {
	id: ID;
	name: string;
	company: string | null;
	country: string | null;
	email: string | null;
	phone: string | null;
	business: string;
	businessId: ID;
	status: Status;
	/** The company member picked as "Consultant By". */
	userId: ID | null;
}

export interface Deal {
	id: ID;
	stageId: ID;
	contactId: ID | null;
	name: string;
	/** The contact's, shown in place of the company. */
	socialMediaLink: string | null;
	amount: number | null;
	tags: string[];
	rating: number;
	/** Expected closing. */
	date: string | null;
	/** The contact's follow-up date (shared with Leads and the Follow-up tab). */
	followUpDate: string | null;
	scheduled: boolean;
	position: number;
	owner: UserSummary | null;
}

export interface Ref {
	id: ID;
	name: string;
}

/** GET /crm/deals/{id}: the "Edit Pipeline" dialog. */
export interface DealDetail extends Deal {
	business: string;
	businessId: ID;
	stageName: string;
	email: string | null;
	phone: string | null;
	/** A company member. */
	consultant: Ref | null;
	/** ISO datetime ("Created On"). */
	openedAt: string;
	/** The selected university. */
	university: Ref | null;
	/** The lead's priority universities (shared with the Leads tab). */
	firstUniversity: Ref | null;
	secondUniversity: Ref | null;
	thirdUniversity: Ref | null;
	/** The lead's status; null when the card's contact isn't a lead. */
	status: LeadStatus | null;
	/** Study intake, e.g. "Jan 2027". */
	intake?: string | null;
	lostReason?: string | null;
}

/** What "Import from Odoo" did, or would do (`dryRun`). */
export interface OdooImportResult {
	dryRun: boolean;
	rows: number;
	created: number;
	/** Already imported (same contact and card name). */
	skipped: number;
	newContacts: number;
	newUniversities: string[];
	/** Added by name only (no sign-in). */
	newSalespeople: string[];
	/** Cards per app stage. */
	stages: Record<string, number>;
	warnings: string[];
}

export interface DealUpdate
	extends Partial<
		Omit<DealInput, 'email' | 'phone' | 'socialMediaLink' | 'followUpDate' | 'date' | 'consultantId' | 'universityId' | 'firstUniversityId' | 'secondUniversityId' | 'thirdUniversityId'>
	> {
	/** Expected closing; null clears it. */
	date?: string | null;
	stageId?: ID;
	position?: number;
	contact?: string;
	email?: string | null;
	phone?: string | null;
	socialMediaLink?: string | null;
	followUpDate?: string | null;
	/** The follow-up is done: clears the date and logs "Done". */
	followUpDone?: boolean;
	consultantId?: ID | null;
	openedAt?: string;
	intake?: string | null;
	lostReason?: string | null;
	universityId?: ID | null;
	firstUniversityId?: ID | null;
	secondUniversityId?: ID | null;
	thirdUniversityId?: ID | null;
	/** Mark Won (moves to the Won stage) / Lost (leaves the board), or Qualified to reopen. */
	status?: LeadStatus;
}

export type DealMessageKind = 'message' | 'note';

export interface DealMessage {
	id: ID;
	kind: DealMessageKind;
	author: UserSummary | null;
	recipient: string | null;
	subject: string | null;
	body: string;
	stageName: string | null;
	createdAt: string;
}

export type ActivityKind = 'To Do' | 'Email' | 'Call' | 'Meeting' | 'Document' | 'Signature';

export interface DealActivity {
	id: ID;
	kind: ActivityKind;
	summary: string;
	dueDate: string | null;
	assignedTo: UserSummary | null;
	done: boolean;
	createdAt: string;
}

export interface DealInput {
	name: string;
	contactId?: ID;
	email?: string;
	phone?: string;
	amount?: number;
	tags?: string[];
	rating?: number;
	date?: string;
	followUpDate?: string;
	scheduled?: boolean;
	owner?: string;
	socialMediaLink?: string;
	consultantId?: ID;
	universityId?: ID;
	firstUniversityId?: ID;
	secondUniversityId?: ID;
	thirdUniversityId?: ID;
}

export interface PipelineStage {
	id: ID;
	name: string;
	color: string;
	position: number;
	/** Number of deals in the stage. */
	count: number;
	/** Share of the business's deals in this stage, 0–1. */
	progress: number;
	total: number;
	deals: Deal[];
}

/** GET /crm/deals/{id}/history: one system-written change ("Stage changed from New to Contacted"). */
export interface DealChange {
	id: ID;
	/** "activity": a planned activity was added, done or reopened. */
	action: 'create' | 'update' | 'activity';
	field: string | null;
	label: string;
	oldValue: string | null;
	newValue: string | null;
	author: UserSummary | null;
	createdAt: string;
}

/**
 * A pipeline card's follow-up date, or one of its open planned activities (`kind: 'activity'`).
 * `id` is the deal's: it is the same record, not a copy.
 */
export interface FollowUp {
	kind: 'follow-up' | 'activity';
	id: ID;
	name: string;
	stageId: ID;
	stageName: string;
	stageColor: string;
	dueDate: string;
	followUpDate: string | null;
	activity: DealActivity | null;
	email: string | null;
	phone: string | null;
	socialMediaLink: string | null;
	owner: UserSummary | null;
	consultant: Ref | null;
}

/** GET /crm/follow-ups. `today` is in the company's timezone. */
export interface FollowUps {
	today: string;
	timezone: string;
	/** Due before today and not done. */
	overdue: FollowUp[];
	dueToday: FollowUp[];
	upcoming: FollowUp[];
}

/** GET /crm/search (navbar). */
export interface SearchHit {
	kind: 'deal' | 'lead' | 'contact';
	id: ID;
	name: string;
	detail: string | null;
	dealId: ID | null;
}

export interface SearchResults {
	query: string;
	hits: SearchHit[];
}

/* ---------- Project & Board ---------- */
export type BoardStatus = 'Completed' | 'Planning' | 'In Progress';
export type BoardAccess = 'Admin' | 'Member' | 'Viewer';
export type BoardColor = 'green' | 'yellow' | 'orange' | 'red' | 'purple' | 'blue' | 'sky' | 'pink';

/** Status and due date are worked out by the API from the board's cards. */
export interface Board {
	id: ID;
	business: string;
	businessId: ID;
	title: string;
	status: BoardStatus;
	taskCount: number;
	dueDate: string | null;
	/** The board's colour (the card label palette), or none. */
	color: BoardColor | null;
	/** Rename the board, add lists and cards. False for Viewers. */
	canEdit: boolean;
	/** Share, member access, delete. */
	canManage: boolean;
}

export interface Task {
	id: ID;
	listId: ID;
	title: string;
	cover: string | null;
	labels: string[];
	members: UserSummary[];
	/** First member, shown on the card. */
	assignee: UserSummary | null;
	dueDate: string | null;
	completed: boolean;
	hasDescription: boolean;
	/** The start of the description, shown on the card on the board. */
	descriptionPreview: string | null;
	attachments: number;
	checklistDone: number;
	checklistTotal: number;
	updatedAt: string;
}

export interface TaskList {
	id: ID;
	title: string;
	position: number;
	tasks: Task[];
}

export interface BoardMember extends UserSummary {
	memberId: ID;
	access: BoardAccess;
	label: string;
}

export interface BoardDetail extends Board {
	lists: TaskList[];
	members: BoardMember[];
}

export interface ChecklistItem {
	id: ID;
	text: string;
	done: boolean;
}

export interface Checklist {
	id: ID;
	title: string;
	items: ChecklistItem[];
}

/** The open card (Figma "Component 2"). */
export interface TaskDetail extends Task {
	boardId: ID;
	listTitle: string;
	description: string | null;
	/** Every item of every checklist in one list (the counts use it). */
	checklist: ChecklistItem[];
	/** The card's checklists, each with its items. */
	checklists: Checklist[];
	canEdit: boolean;
	/** Hidden from the board; restored from the board's "Archived cards". */
	archived: boolean;
}

/** A card in the board's "Archived cards" panel. */
export interface ArchivedTask extends Task {
	listTitle: string;
	archivedAt: string;
}

export interface TaskUpdate {
	title?: string;
	description?: string | null;
	cover?: string | null;
	labels?: string[];
	dueDate?: string | null;
	completed?: boolean;
	memberIds?: ID[];
}

export interface TaskComment {
	id: ID;
	author: UserSummary | null;
	body: string;
	createdAt: string;
}

/* ---------- Sales ---------- */
export interface SalesOrder {
	id: ID;
	orderNo: string;
	customer: string;
	business: string;
	date: string;
	total: number;
	paymentMethod: string;
	status: Status;
}

export interface Quotation {
	id: ID;
	quotationNo: string;
	customer: string;
	business: string;
	date: string;
	validUntil: string;
	total: number;
	status: Status;
}

export interface QuotationDetail {
	id: ID;
	quotationNo: string;
	quotationDate: string;
	expiryDate: string;
	status: Status;
	business: string;
	customer: { name: string; phone: string; email: string; type: string };
	items: OrderLine[];
	notes: string;
}

export interface Product {
	id: ID;
	code: string;
	name: string;
	category: string;
	business: string;
	unitPrice: number;
	stock: number;
	status: Status;
}

export interface OrderLine {
	product: string;
	quantity: number;
	unitPrice: number;
	amount: number;
}

export interface SalesOrderDetail {
	id: ID;
	orderNo: string;
	orderDate: string;
	business: string;
	createdBy: string;
	customer: { name: string; phone: string; email: string; type: string };
	items: OrderLine[];
	payment: {
		status: Status;
		method: string;
		paidAmount: number;
		date: string;
		transactionId: string;
		notes: string;
	};
}

/* ---------- Invoices ---------- */
export interface CustomerInvoice {
	id: ID;
	invoiceNo: string;
	customer: string;
	business: string;
	issueDate: string;
	dueDate: string;
	amount: number;
	status: Status;
}

export interface Payment {
	id: ID;
	paymentNo: string;
	invoiceNo: string;
	customer: string;
	method: string;
	date: string;
	amount: number;
	status: Status;
}

export interface InvoiceHistory {
	id: ID;
	invoiceNo: string;
	customer: string;
	action: string;
	performedBy: string;
	date: string;
	amount: number;
	status: Status;
}

/* ---------- Finance ---------- */
export interface IncomeExpense {
	id: ID;
	refNo: string;
	type: 'Income' | 'Expense';
	category: string;
	business: string;
	date: string;
	amount: number;
	status: Status;
}

export interface Transaction {
	id: ID;
	transactionNo: string;
	account: string;
	type: 'Income' | 'Expense';
	method: string;
	date: string;
	amount: number;
	status: Status;
}

export interface CashFlow {
	labels: string[];
	income: number[];
	expense: number[];
	summary: { income: number; expense: number; net: number };
	byCategory: { label: string; value: number }[];
}

/* ---------- HR & Payroll ---------- */
export type EmployeeStatus = 'Active' | 'On Leave' | 'Inactive';
export type AttendanceStatus = 'Present' | 'Late' | 'Absent' | 'On Leave';
export type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
export type PayrollStatus = 'Pending' | 'Paid';
export type PaymentMethod = 'Cash' | 'KBZ Pay' | 'AYA Pay' | 'Wave Pay' | 'Bank Transfer' | 'Card';

export interface Employee {
	id: ID;
	employeeNo: string;
	name: string;
	email: string | null;
	phone: string | null;
	/** The sign-in account linked to this employee: they see their own HR records. */
	userId: ID | null;
	/** That account's email. */
	account: string | null;
	position: string | null;
	joinDate: string | null;
	/** Basic salary; changed through "Change Salary" so it is recorded in Salary History. */
	salary: number;
	status: EmployeeStatus;
}

/** One salary change for an employee (HR → Salary History). */
export interface SalaryChange {
	id: ID;
	employeeId: ID;
	employeeNo: string;
	employee: string;
	/** Null for the starting salary. */
	previousSalary: number | null;
	newSalary: number;
	effectiveDate: string;
	reason: string;
	notes: string | null;
	approvedBy: string | null;
	createdAt: string;
}

/** A company member who can be an employee's "Login Account". */
export interface EmployeeAccount {
	id: ID;
	name: string;
	email: string;
	/** The employee already linked to it. */
	employeeId: ID | null;
	/** That employee's name. */
	employee: string | null;
}

/** After "Create a new login" for an employee: the temporary password is shown once. */
export interface EmployeeLogin {
	employee: Employee;
	name: string;
	email: string;
	/** Null when an existing account with that email was linked (it keeps its password). */
	temporaryPassword: string | null;
	existingAccount: boolean;
	/** The sign-in email went out. */
	emailed: boolean;
	/** Why it didn't (share the password another way). */
	emailProblem: string | null;
}

/* ---------- HR performance: monthly KPIs, quarterly reviews ---------- */
/** A KPI the system counts by itself. */
export interface KpiMetric {
	key: string;
	label: string;
	group: 'Sales' | 'Activities' | 'Projects' | 'Attendance' | 'Custom';
	unit: 'count' | 'money' | 'percent';
	higherIsBetter: boolean;
	/** Counted from the employee's Login Account (CRM and project work). */
	needsAccount: boolean;
	description: string;
	/** The company's own KPI: its actuals are typed in by a Super Admin or Manager. */
	custom: boolean;
}

/** A company's own KPI (Super Admin and Manager). */
export interface KpiMetricInput {
	label: string;
	unit: KpiMetric['unit'];
	higherIsBetter: boolean;
	description: string | null;
}

export interface KpiTargetInput {
	metric: string;
	target: number;
	/** Percent; an employee's weights for a month add up to 100. */
	weight: number;
}

export interface KpiLine extends KpiTargetInput {
	label: string;
	unit: KpiMetric['unit'];
	higherIsBetter: boolean;
	/** Null when there was nothing to measure (or no Login Account for a CRM KPI). */
	actual: number | null;
	/** Percent of target, capped at 120. */
	achievement: number | null;
	/** The actual was typed in by a Super Admin or Manager. */
	manual: boolean;
	/** The company's own KPI (actual only ever typed in). */
	custom: boolean;
}

export type PerformanceBand = 'Exceeds' | 'Meets' | 'Below';

export interface EmployeeRef {
	id: ID;
	employeeNo: string;
	name: string;
	hasAccount: boolean;
}

export interface ScorecardSummary {
	employee: EmployeeRef;
	targets: number;
	score: number | null;
	band: PerformanceBand | null;
}

export interface Scorecard {
	employee: EmployeeRef;
	month: string;
	lines: KpiLine[];
	score: number | null;
	band: PerformanceBand | null;
	/** How much of the weight the score rests on: KPIs with nothing to measure are left out. */
	measuredWeight: number;
}

/** KPI scores over recent months: each employee's (with any score) and the team average. */
export interface ScoreTrend {
	months: string[];
	team: (number | null)[];
	employees: { employee: EmployeeRef; scores: (number | null)[] }[];
}

export interface ReviewSummary {
	employee: EmployeeRef;
	/** "2026-Q4" */
	quarter: string;
	status: 'Not started' | 'Draft' | 'Submitted';
	kpiScore: number | null;
	/** Average competency rating as a percent (5/5 = 100). */
	managerRating: number | null;
	finalScore: number | null;
	band: PerformanceBand | null;
}

export interface PerformanceReview extends ReviewSummary {
	competencies: string[];
	/** Competency -> 1..5 */
	ratings: Record<string, number>;
	comments: string | null;
	months: { month: string; score: number | null; band: PerformanceBand | null }[];
	reviewer: string | null;
	submittedAt: string | null;
	/** Share of the KPI score in the final score (percent). */
	kpiWeight: number;
	/** Earlier submitted versions, newest first (HR only): kept each time a submitted review is edited. */
	history: ReviewVersion[];
	/** The viewer may edit it once submitted (Super Admin and Manager roles). */
	canEditSubmitted: boolean;
}

export interface ReviewVersion {
	version: number;
	ratings: Record<string, number>;
	comments: string | null;
	kpiScore: number | null;
	managerRating: number | null;
	finalScore: number | null;
	band: PerformanceBand | null;
	reviewer: string | null;
	submittedAt: string;
}

/** What the signed-in user may see in HR. */
export interface HrViewer {
	/** HR "read" permission: every employee's records. Otherwise only `employee`'s. */
	manage: boolean;
	employee: Employee | null;
}

export interface SalaryChangeInput {
	newSalary: number;
	effectiveDate: string;
	reason: string;
	notes?: string;
}

export interface Attendance {
	id: ID;
	employeeId: ID;
	employeeNo: string;
	employee: string;
	date: string;
	/** "09:00" */
	checkIn: string | null;
	checkOut: string | null;
	hours: number | null;
	status: AttendanceStatus;
	notes: string | null;
	/** HR (entered), Self (checked in), Auto (Absent: no check-in) or Leave (approved leave). */
	source: 'HR' | 'Self' | 'Auto' | 'Leave';
}

/** Working hours for self check-in: Late after start + grace; Absent for working days with no check-in. */
export interface AttendanceSettings {
	/** "09:00" */
	workStart: string;
	graceMinutes: number;
	/** ISO weekdays: 1 = Monday … 7 = Sunday. */
	workDays: number[];
	selfCheckIn: boolean;
	autoAbsent: boolean;
}

/** The signed-in employee's Check In / Check Out card. */
export interface MyAttendanceToday {
	date: string;
	/** Company time, "09:04". */
	now: string;
	/** Null when the account isn't any employee's Login Account. */
	employee: Employee | null;
	attendance: Attendance | null;
	onLeave: string | null;
	workDay: boolean;
	/** Checking in after this is Late. */
	lateAfter: string;
	settings: AttendanceSettings;
}

export interface AttendanceSheetRow {
	employeeId: ID;
	employeeNo: string;
	employee: string;
	attendance: Attendance | null;
	/** The approved leave type covering the day. */
	onLeave: string | null;
}

/** The monthly register (muster roll): one row per employee, one column per day. */
export interface AttendanceRegister {
	month: string;
	today: string;
	days: { date: string; workDay: boolean }[];
	rows: AttendanceRegisterRow[];
}

export interface AttendanceRegisterRow {
	employeeId: ID;
	employeeNo: string;
	employee: string;
	/** Lines up with the register's days; null = nothing recorded. */
	days: (Attendance | null)[];
	present: number;
	late: number;
	absent: number;
	onLeave: number;
}

export interface AttendanceMark {
	employeeId: ID;
	status: AttendanceStatus;
	checkIn?: string | null;
	checkOut?: string | null;
	notes?: string | null;
}

export interface LeaveType {
	id: ID;
	name: string;
	isPaid: boolean;
	/** Null = no yearly limit. */
	daysPerYear: number | null;
}

export interface LeaveRequest {
	id: ID;
	employeeId: ID;
	employeeNo: string;
	employee: string;
	leaveTypeId: ID;
	leaveType: string;
	isPaid: boolean;
	startDate: string;
	endDate: string;
	days: number;
	reason: string | null;
	status: ApprovalStatus;
	decidedBy: string | null;
	decidedAt: string | null;
	createdAt: string;
}

export interface LeaveBalance {
	leaveTypeId: ID;
	leaveType: string;
	isPaid: boolean;
	allowance: number | null;
	used: number;
	pending: number;
	remaining: number | null;
}

export interface PayrollRecord {
	id: ID;
	employeeId: ID;
	employeeNo: string;
	employee: string;
	/** "2026-12" */
	month: string;
	basic: number;
	allowance: number;
	overtime: number;
	bonus: number;
	/** Unpaid leave and absent days, deducted at basic / days in the month. */
	unpaidDays: number;
	deduction: number;
	netPay: number;
	paymentDate: string | null;
	paymentMethod: PaymentMethod | null;
	status: PayrollStatus;
	notes: string | null;
}

export interface PayrollSummary {
	month: string;
	employees: number;
	total: number;
	paid: number;
	pending: number;
	paidCount: number;
	pendingCount: number;
}

/* ---------- Settings ---------- */
export type PermissionAction = 'create' | 'read' | 'update' | 'delete' | 'approve';

export interface Role {
	id: ID;
	name: string;
	description: string;
	users: number;
	/** The built-in Admin role: full access, can't be edited. */
	isSystem: boolean;
}

export interface ModulePermission {
	module: string;
	actions: Record<PermissionAction, boolean>;
}

export interface Branch {
	id: ID;
	name: string;
	address: string;
	phone: string;
}

/** The selected company (Company Management). Each switcher entry is a separate company. */
export interface Company {
	id: ID;
	name: string;
	slug: string;
	email: string;
	phone: string;
	address: string;
	currency: string;
	timezone: string;
	hasBranches: boolean;
	branches: Branch[];
	/** People who belong to it (read-only). */
	members: number;
}

export interface AppUser {
	id: ID;
	name: string;
	email: string;
	phones: string[];
	/** Role in the selected company. */
	role: string;
	roleId: ID | null;
	/** Every company the person belongs to. */
	companies: string[];
	avatar: string | null;
	status: Status;
	/** ISO datetime, null if they never signed in. */
	lastActive: string | null;
	isSuperuser: boolean;
}

/** Settings → User Management → user detail. Access comes from the role's permission matrix. */
export interface AppUserDetail extends AppUser {
	/** What the role allows in the selected company. */
	permissions: ModulePermission[];
}

/** After "Add User" or "Reset password": the password is shown once (there is no email service yet). */
export interface UserWithPassword {
	user: AppUserDetail;
	/** Null when an existing account joined this company (they keep their password). */
	temporaryPassword: string | null;
	existingAccount: boolean;
	/** The sign-in email went out. */
	emailed: boolean;
	/** Why it didn't (share the password another way). */
	emailProblem: string | null;
}

export interface UserUpdate {
	name?: string;
	phones?: string[];
	/** Role in the selected company. */
	roleId?: ID;
	/** Account-wide: super admins only. */
	status?: 'Active' | 'Inactive' | 'Pending';
}

export interface SecuritySettings {
	twoFactor: boolean;
	loginAlerts: boolean;
	sessionTimeout: string;
	passwordExpiry: string;
}

/** What a file is attached to: a CRM contact (a lead and its pipeline card) or a project card. */
export type FileEntity = 'contact' | 'task';

export interface StoredFile {
	id: ID;
	name: string;
	contentType: string;
	size: number;
	uploadedAt: string | null;
	uploadedBy: UserSummary | null;
	downloadUrl: string;
}

/** `PUT uploadUrl` with exactly `headers`, then complete the upload. */
export interface UploadTicket {
	file: StoredFile;
	uploadUrl: string;
	headers: Record<string, string>;
	expiresIn: number;
}

/** Pipeline chart totals (GET /crm/deals/stats), over the board's filters. */
export interface DealStats {
	measure: string;
	groupBy: string[];
	groups: { key: string; label: string }[];
	/** One per value of the second grouping; a single unlabelled series without one. */
	series: { key: string; label: string; values: number[] }[];
	deals: number;
}

/** A user's saved search ("Favorites"); `query` is the page's URL query string. */
export interface SavedFilter {
	id: ID;
	page: string;
	name: string;
	query: string;
}

/** GET /crm/leads/facets: the values the Leads table's column filters offer. */
export interface FacetValue {
	value: string;
	label: string;
	count: number;
}

export interface LeadFacets {
	status: FacetValue[];
	salesperson: FacetValue[];
	campaign: FacetValue[];
	followUp: FacetValue[];
	platform: FacetValue[];
}
