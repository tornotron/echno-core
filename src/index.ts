// Core lib — foundational utilities used by every module.
// api-services is a barrel that re-exports from api-client; export from api-services only
// to avoid duplicate-export errors for ApiResponse, ApiError, etc.
export * from './lib/api/api-services';
export * from './lib/rbac/permissions';
export * from './lib/utils/error-helpers';
export * from './lib/utils/date-helpers';
export * from './lib/utils/parse-id';
export * from './lib/utils/page';
// `api-utils` declares its own `ApiResponse` discriminated union which collides with
// the wrapper interface from api-client. Namespace-export to keep both available:
// `ApiResponse` at the top level is the api-client wrapper (used by services);
// consumers needing the discriminated union access it as `apiUtils.ApiResponse`.
export * as apiUtils from './lib/utils/api-utils';
export { logger } from './lib/logger';

// Query primitives — TanStack Query helpers (Phase 0 hotfix additions).
export * from './lib/query/retry';
export * from './lib/query/options';
export * from './lib/query/cache-merge';

// NOTE: lib/rbac/role-utils.ts is intentionally NOT exported. It depends on
// `OrgRole` from the employee module's types, which has not yet migrated.
// Add the export when the employee module lands.

// Module Exports

// Attachment
export * from './types/attachment';
export * from './services/attachment-service';
export * from './hooks/attachment';

// User
export * from './types/user';
export * from './services/user-service';
export * from './hooks/user';

// Employee
export * from './types/employee';
export * from './services/employee-service';
export * from './hooks/employee';

// Project
export * from './types/project';
export * from './services/project-service';
export * from './hooks/project';

// Task
export * from './types/task';
export * from './services/task-service';
export * from './hooks/task';

// Work Category
export * from './types/work-category';
export * from './services/work-category-service';
export * from './hooks/work-category';

// Search
export * from './services/search-service';
export * from './hooks/search';

// Issue
export * from './types/issue';
export * from './services/issue-service';
export * from './hooks/issue';

// Organization
export * from './types/organization';
export * from './services/organization-service';
export * from './hooks/organization';

// Invitation

// Storage Locations
export * from './types/storage-locations';
export * from './services/storage-locations-service';
export * from './hooks/storage-locations';

// Labour
export * from './types/labour';
export * from './services/labour-service';
export * from './hooks/labour';

// Vendor
export * from './types/vendor';
export * from './services/vendor-service';
export * from './hooks/vendor';

// Materials
export * from './types/materials';
export * from './services/materials-service';
export * from './hooks/materials';

// Material Consumption
export * from './types/material-consumption';
export * from './services/material-consumption-service';
export * from './hooks/material-consumption';

// Purchase Orders
export * from './types/purchase-orders';
export * from './services/purchase-orders-service';
export * from './hooks/purchase-orders';

// Purchase Order Items
export * from './types/purchase-order-items';
export * from './services/purchase-order-items-service';
export * from './hooks/purchase-order-items';

// Indent
export * from './types/indents';
export * from './services/indents-service';
export * from './hooks/indents';

// Indent Items
export * from './types/indent-items';
export * from './services/indent-items-service';
export * from './hooks/indent-items';

// Inventory Transactions
export * from './types/inventory-transactions';
export * from './services/inventory-transactions-service';
export * from './hooks/inventory-transactions';

// GRN
export * from './types/grn';
export * from './services/grn-service';
export * from './hooks/grn';

// Status trails — the one shape every document with a lifecycle reports its
// history in, shared by projects, purchase orders and site transfers.
export * from './types/history';

// Site Transfers
export * from './types/site-transfers';
export * from './services/site-transfers-service';
export * from './hooks/site-transfers';

// Document reversals: request / approve / reject for site transfers, purchase orders and GRNs
export * from './types/document-reversals';
export * from './services/document-reversals-service';
export * from './hooks/document-reversals';

// Payment reversals: request / approve (once or twice) / reject / cancel for
// customer receipts, construction payment vouchers and contractor bill payments
export * from './types/payment-reversals';
export * from './services/payment-reversals-service';
export * from './hooks/payment-reversals';

// Client remarks: a client or owner's comment on a task, inspection or bill,
// routed to the person responsible and resolved with a note
export * from './types/client-remarks';
export * from './services/client-remarks-service';
export * from './hooks/client-remarks';


// Shift Timings
export * from './types/shift-timing';
export * from './services/shift-timing-service';
export * from './hooks/shift-timing';

// Role Management
export * from './hooks/role-management';

// Attendance
export * from './types/attendance';
export * from './services/attendance-service';
export * from './hooks/attendance';

// Attendance Regularization
export * from './services/attendance-regularization-service';
export * from './hooks/attendance-regularization';

// Movement
export * from './services/movement-service';
export * from './hooks/movement';

// Attendance Settings
export * from './services/attendance-settings-service';
export * from './hooks/attendance-settings';
// Leave
export * from './types/leave';
export * from './services/leave-service';
export * from './services/earned-leave-service';
export * from './hooks/leave';

// Finance
export * from './types/finance';
export * from './services/finance-account-service';
export * from './services/finance-bank-account-service';
export * from './services/finance-customer-service';
export * from './services/finance-invoice-service';
export * from './services/finance-payment-service';
export * from './services/finance-construction-invoice-service';
export * from './services/finance-construction-payment-service';
export * from './services/finance-expense-service';
export * from './services/finance-receipt-service';
export * from './services/finance-journal-service';
export * from './services/finance-reports-service';
export * from './services/finance-posting-account-service';
export * from './services/finance-cost-category-service';
export * from './services/finance-project-budget-service';
export * from './services/finance-settings-service';
export * from './hooks/finance';

// Inspection — the entity, the marks drawn over its defect photographs, the
// non-conformance reports raised from it, and the per-trade checklist templates
// its check points are created from. All four share the `types/inspection`
// barrel; the services are separate because each addresses its own controller.
export * from './types/inspection';
export * from './services/inspection-service';
export * from './services/ncr-service';
export * from './services/reinspection-service';
export * from './services/inspection-event-service';
export * from './services/observation-service';
export * from './hooks/inspection';
export * from './services/checklist-template-service';
export * from './services/trade-service';

// Module — the registry descriptor for pluggable frontend modules
// (spec `echno-backend/docs/specs/2026-08-26-modular-plugin-architecture.md`
// section 8). Backed by tornotron/echno-backend#747.
export * from './types/module';
export * from './services/module-service';
export * from './hooks/module';

// Billing — plan catalog, the organization's subscription (the entitlement
// projection), feature access, and the Razorpay checkout / mandate contract
// (spec `echno-backend/docs/specs/2026-08-26-payment-integration-razorpay.md`
// section 9). Backed by tornotron/echno-backend#799 and #800.
export * from './types/billing';
export * from './services/billing-service';
export * from './hooks/billing';

// Spatial — a project's site structure (Building > Floor > Zone > Element),
// the stable ids inspections, defects and check items point at (spec
// `echno-backend/docs/specs/2026-09-12-qaqc-spatial-hierarchy.md`).
// Backed by tornotron/echno-backend#768, #773 and #775.
export * from './types/spatial';
export * from './services/spatial-service';
export * from './hooks/spatial';

// ---------------------------------------------------------------------------
// BIM — models, versions, import jobs, elements and tiles of the BIM module
// (`MODULE_BIM`; design note echno-roadmap/bim/bim-ingestion-viewer-element-identity.md)
// ---------------------------------------------------------------------------
export * from './types/bim';
export * from './services/bim-service';
export * from './hooks/bim';

// Toolbox Talks (`MODULE_TOOLBOX_TALKS`). Generated by `bun run scaffold:domain`;
// describe the module and cite its spec here once it has one.
export * from './types/toolbox-talks';
export * from './services/toolbox-talks-service';
export * from './hooks/toolbox-talks';

// Holiday calendar and working week (backend #838): organization-wide
// holidays, one per date, and the days of the week the organization works.
// Both feed the leave deduction rule.
export * from './types/holidays';
export * from './services/holidays-service';
export * from './hooks/holidays';

// Project schedule (echno-backend docs/specs/2026-09-28-work-progress-inspection.md): WBS
// elements as schedule activities with planned, actual and forecast dates, milestones, the
// responsible party and dependency links. Nothing is rescheduled automatically.
export * from './types/wbs';
export * from './services/wbs-service';
export * from './hooks/wbs';

// Work Progress (`MODULE_WORK_PROGRESS`, same spec): progress inspections of schedule
// activities, applied to the activity when recorded, with evidence on the attachment store.
export * from './types/work-progress';
export * from './services/work-progress-service';
export * from './hooks/work-progress';

// Risk register: a project's risks kept on the server, with category, sub-category, scores
// before and after the response, and a one-time import of what a browser held before.
export * from './types/risk';
export * from './services/risk-service';
export * from './hooks/risk';

// Contract billing (`MODULE_WORK_PROGRESS`; echno-backend docs/specs/2026-10-04-ra-milestone-billing.md):
// running account and milestone bills on a sub-contract, from the claim through joint measurement
// and certification to final approval, with the contract BOQ, deduction rules and milestone
// requirements they rest on.
export * from './types/contract-billing';
export * from './services/contract-billing-service';
export * from './hooks/contract-billing';

// Member invitations: invitations by link to join the caller's organization, with the roles the
// person gets and the employee details the join form collects (tornotron/echno-backend#914).
export * from './types/member-invitations';
export * from './services/member-invitations-service';
export * from './hooks/member-invitations';
export * from './types/email-change-requests';
export * from './services/email-change-requests-service';
export * from './hooks/email-change-requests';

// Access: what the signed-in member may do in their current organization, and what the Roles &
// Permissions screen reads and writes, from the access matrix (tornotron/echno-backend#914). Roles
// and Users only, no groups.
export * from './types/access';
export * from './services/access-service';
export * from './hooks/access';

// Computer Vision (`MODULE_VISION`; echno-backend docs/specs/2026-10-26-cv-phase4-design.md):
// the platform-wide model registry, the organization's inference settings and on-demand runs.
// The regions a model draws and their review are inspection types, exported above.
export * from './types/vision';
export * from './services/vision-service';
export * from './hooks/vision';
// Document Ingestion (`MODULE_DOCUMENT_INGESTION`): tender files read into candidate values a
// person reviews, applied with provenance. Off until an operator opens it. Backend design note
// docs/specs/2026-11-08-document-ingestion-design.md (tornotron/echno-backend#957).
export * from './types/document-ingestion';
export * from './services/document-ingestion-service';
export * from './hooks/document-ingestion';
