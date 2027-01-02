# Changelog

All notable changes to `@tornotron/echno-core` will be documented in this file.

From `v1.0.0` the package follows [semantic versioning](https://semver.org/). See
[docs/API-STABILITY.md](docs/API-STABILITY.md) for what counts as the public API.

## [v15.19.0] - 2027-01-02

- Project attendance figures for a day, counted on the server over every record that matches the
  list's filters rather than the loaded page (echno-backend#1273):
  `attendanceService.getStats({ projectId, date, approvalStatus, requiresApproval, search })`
  against `GET /attendance/web/stats`. Returns the total, a count per status, present (present or
  overtime), pending approval, the average work hours and the attendance rate; the last two are
  `null` for a day with no records.
- Hook `useAttendanceStats`, keyed under `attendanceKeys.figures()`, outside the `project` and
  `employee` list namespaces so the list updaters never touch it. Checking in, recording a clock
  event, approving, marking absent, deleting a day, and requesting or deciding a regularization
  refetch the figures.
- Type `AttendanceStats` with its parser, and `AttendanceStatsParams` with
  `attendanceStatsParamsToQuery`. A missing count fails the read instead of showing a zero.

## [v15.18.0] - 2026-12-31

- Figures for four more list screens, counted on the server over every record the caller can see
  rather than a loaded page (echno-backend#1130):
  - `indentsService.getStats({ projectId, mine })` against `GET /indents/web/stats`: total, count
    per status, open (pending, ordered or delayed) and overdue.
  - `purchaseOrdersService.getStats({ projectId, vendorId, mine })` against
    `GET /purchase-orders/web/stats`: total, count per status, open, overdue deliveries and the
    ordered value, cancelled and reversed orders excluded.
  - `labourService.getStats({ projectId })` against `GET /labour/web/stats`: total, count per
    status and per employment type, active and on leave.
  - `vendorService.getStats()` against `GET /vendors/web/stats`: total, count per status and per
    type, active, the purchase value and the amount outstanding. A money figure is `null` when the
    caller may read none of its records, which is not the same as zero.
- Hooks `useIndentStats`, `usePurchaseOrderStats`, `useLabourStats` and `useVendorStats`, keyed
  under each domain's `figures` key. Creating, editing or deleting an indent, labour record or vendor
  refetches that domain's figures. Creating a purchase order, editing it or changing its status
  (cancellation included, through `useUpdatePOStatus`) refetches the purchase order and vendor
  figures, as do changes to its lines, a goods receipt against it and a document reversal.
  Converting an indent line refetches the indent figures.
- The list-cache updaters for indents, purchase orders, labour and vendors skip the `figures` entry,
  so a cached figures object is never treated as a list.
- Types `IndentStats`, `PurchaseOrderStats`, `LabourStats` and `VendorStats` with their parsers. A
  missing figure fails the read instead of showing a zero.

## [v15.17.0] - 2026-12-31

- Earned Leave accrual by days worked, and encashment (echno-backend#1265), against
  `/earned-leave/web`. `earnedLeaveService` reads and saves the organization's rules
  (`getSettings`, `updateSettings`), lists an employee's accrual months (`getAccruals`), runs the
  accrual on demand (`runAccrual`), and handles encashment requests (`requestEncashment`,
  `getEmployeeEncashments`, `getEncashmentQueue`, `getEncashment`, `approveEncashment`,
  `rejectEncashment`, `cancelEncashment`). Encashment ids are UUID strings. Approval takes the
  days off the Earned Leave balance; the payment itself happens outside Echno.
- Hooks `useEarnedLeaveSettings`, `useUpdateEarnedLeaveSettings`, `useEarnedLeaveAccruals`,
  `useRunEarnedLeaveAccrual`, `useEmployeeEncashments`, `useEncashmentQueue`, `useEncashment`,
  `useRequestEncashment`, `useApproveEncashment`, `useRejectEncashment` and
  `useCancelEncashment`, keyed by `earnedLeaveKeys` under the leave namespace. Requests,
  decisions and cancellations refetch the encashment lists and the leave balances; saving the
  settings refetches the settings and the balances; a run refetches the accrual months and the
  balances.
- Types `EarnedLeaveSettings`, `UpdateEarnedLeaveSettingsRequest`, `EarnedLeaveAccrual`,
  `EarnedLeaveAccrualRun`, `LeaveEncashment`, `CreateLeaveEncashmentRequest`,
  `LeaveEncashmentDecision` and the `EncashmentStatus` enum, with their parsers, serializers and
  `getEncashmentStatusLabel`. `getEncashmentEligibility(settings, available, hasPending,
  drawable)` says whether a request may be made, why not, and the most days it may ask for, for
  a form to show before it asks.
- `TransactionType.ENCASHMENT`, the ledger row an approved encashment writes.

## [v15.16.0] - 2026-12-31

- Leave proof documents. `leaveService.getRequestDocuments`, `uploadRequestDocuments` and
  `deleteRequestDocument` list, attach and remove the supporting documents on a leave request
  (`/leave-requests/web/request-id/{id}/attachments`, echno-backend#1250). A request whose
  policy needs proof is saved as a draft, has its document attached, then is submitted.
- `requiresSupportingDocument(policy, calendarDays)` answers whether a leave under a policy
  needs that document, with the backend's rule: `requiresAttachment`, and either no
  `attachmentRequiredAfterDays` or a leave longer than it.
- `LeaveRequest` has optional `attachmentRequired` and `attachmentCount`, read when the
  backend sends them.

## [v15.15.0] - 2026-12-30

- Document numbering settings (echno-backend#1260): `organizationService.getDocumentNumbering`
  and `setDocumentNumbering` against `GET/PUT /organization/web/{id}/document-numbering` (org
  admin only), the hooks `useDocumentNumbering` and `useSetDocumentNumbering`, the key
  `organizationKeys.documentNumbering`, and the types in `organization-document-numbering`
  (`DocumentNumbering`, `DocumentNumberingUpdateRequest`, `parseDocumentNumbering`,
  `documentNumberingUpdateToJson`). The same module carries the backend's rules for a settings
  screen to preview with: `DOCUMENT_NUMBER_PREFIX_PATTERN` and the 2 to 5 length bounds,
  `documentNumberPrefixError`, `formatDocumentNumber` (the standard `SCH-PO-0042/03/2027` shape
  and the 16-character GST `SCH/0123/2027` / `SCH/C0123/2027` shape, two-digit year past that),
  `DOCUMENT_NUMBER_PREVIEW_FAMILIES` and `GST_INVOICE_NUMBER_MAX_LENGTH`.
- GST documents-issued summary for GSTR-1 Table 13 (echno-backend#1264):
  `financeReportsService.documentsIssued(fromDate, toDate)` against
  `GET /finance/reports/web/documents-issued`, the hook `useDocumentsIssued`, the keys
  `financeKeys.documentsIssued` and `financeKeys.documentsIssuedAll` (invalidated by
  `useCreateDraftInvoice` and `useSubmitConstructionInvoice`, which number an invoice), and the types `DocumentsIssuedReport`, `DocumentsIssuedRow`,
  `DocumentsIssuedSeries` with their parsers. One row per series and number shape, with the
  first and last number, the total, cancelled and draft counts, and the net issued.
  `excludedLinkedCount` on a customer invoice row counts the AR invoices raised from an approved
  construction invoice, which are its receivable record and are left out of the counts.

## [v15.14.0] - 2026-12-30

- Client remarks (echno-backend `/client-remarks/web`): a client or owner leaves a remark on a
  task, inspection or bill they can see, it goes to the person responsible for the item, and
  while it is open the organization may hold staff changes to the item until it is resolved
  with a note. `clientRemarksService` (`create`, `resolve`, `getById`, `listForItem`,
  `listForProject`, `getSetting`, `setSetting`), the hooks `useItemClientRemarks`,
  `useOpenItemClientRemarks`, `useProjectClientRemarks`, `useClientRemark`,
  `useClientRemarksSetting`, `useCreateClientRemark`, `useResolveClientRemark` and
  `useSetClientRemarksSetting`, the key factory `clientRemarkKeys`, and the types in
  `client-remarks/types` (`ClientRemark`, `ClientRemarkItemType`, `ClientRemarkStatus`, the
  create and resolve payloads, the list filters, `ClientRemarksSetting` and
  `CLIENT_REMARK_TEXT_MAX`).
- `readClientRemarkHold` reads the 409 the server answers a held write with (`code:
  "CLIENT_REMARK_OPEN"`, title `Client Remark Open`) into the message, remark id and item, so
  a screen can name the remark.
## [v15.13.0] - 2026-12-30

- Payment reversals (echno-backend#1257): `paymentReversalsService` (`request`, `list`,
  `getById`, `approve`, `secondApprove`, `reject`, `cancel`) against
  `/finance/payment-reversals/web`, the hooks `usePaymentReversals`, `usePaymentReversal`,
  `useRequestPaymentReversal`, `useApprovePaymentReversal`, `useSecondApprovePaymentReversal`,
  `useRejectPaymentReversal` and `useCancelPaymentReversal`, the key factory
  `paymentReversalKeys`, and the types in `payment-reversals/types` (`PaymentReversal`,
  `PaymentReversalStatus`, `ReversiblePaymentType`, the request and rejection payloads, the
  list filters, labels, badge colours and `isPaymentReversible`). A project manager raises a
  request on a posted payment and a finance manager approves it; a payment touching more than
  one bill needs a second approval from a different person. An executed reversal invalidates
  the finance and contract billing caches.
- `Payment` has an optional `status` (`CustomerPaymentStatus.POSTED` or `REVERSED`). It is
  unset on a payment from a backend that predates the field.
- `ConstructionPaymentVoucherStatus` has `REVERSED`, for a voucher undone by an approved
  payment reversal.
- `PaymentReversal` has an optional `billId`: the contractor bill a `CONTRACT_BILL_PAYMENT`
  pays, so a screen can link the request to its bill. Unset for the other kinds.
- Customer payments can be listed (echno-backend `GET /finance/payments/web`):
  `financePaymentService.list` with `PaymentListParams` (invoice, customer, status and an
  inclusive date range), `PagedPayment`, `PAYMENT_PAGE_SIZE`, the hook `useFinancePayments`
  and the key `financeKeys.paymentsList`. Rows come newest payment date first and carry their
  allocations with invoice numbers. `useRecordPayment` now also invalidates the payment lists.

## [v15.12.0] - 2026-12-30

- Bulk invitation import history (echno-backend#865): `memberInvitationsService.listBulkImports`
  reads one page of `GET /invitations/web/bulk/imports`, newest first, and the hook
  `useBulkMemberInvitationImports` serves it under `memberInvitationsKeys.bulkImports`, so a bulk
  send refreshes it. New types `BulkMemberInvitationImport`, `BulkMemberInvitationImportStatus`
  (`COMPLETED`, `PARTIAL`, `UNKNOWN`) and `BulkMemberInvitationImportListParams`, and the parser
  `parseBulkMemberInvitationImport`.
- `BulkMemberInvitationRequest` takes an optional `fileName`, which the backend keeps in the
  import history. `bulkMemberInvitationRequestToJson` trims it, leaves out a blank one, and keeps
  the last `BULK_MEMBER_INVITATION_MAX_FILE_NAME` (255) characters of a longer one.

## [v15.11.0] - 2026-12-30

- Bulk invitations from an Excel or CSV list (echno-backend#865):
  `memberInvitationsService.downloadBulkTemplate`, `previewBulk` and `inviteBulk`, the hooks
  `usePreviewBulkMemberInvitations` and `useInviteBulkMemberInvitations` (which invalidates the
  invitation lists), and the types, parsers and helpers in `member-invitations/types`
  (`BulkMemberInvitationPreview`, `BulkMemberInvitationResult`, `readyBulkMemberInvitationRows`,
  `bulkMemberInvitationRequestToJson`, and the row cap, file cap and template columns).

## [v15.10.0] - 2026-12-30

- `parseAttendanceProfile` reads `defaultShiftId` from the backend's `defaultShiftTiming`
  object. It read a field the backend never sends, so the saved default shift was always empty
  (echno-web#673).
- `TaskStats` has an optional `completed` count: status completed, or progress at 100% or more
  (echno-web#672).
- `projectService.getByOrganization` and `useProjectsByOrganization` called
  `GET /project/web/organization/{id}`, which the backend does not serve. They now return the
  same list as `projectService.getAll` (the caller's tenant; the id is ignored) and are
  deprecated in favour of `getAll` and `useProjects`.
- The vendor, material consumption and purchase order item lists read the shared page
  envelope (echno-backend#918), and follow every page so a caller still gets the whole
  list. A bare array from an older backend still reads as the whole list:
  - `vendorService.search`, `getContacts`, `getTaxIdentifiers` and `getBankAccounts`.
  - `materialConsumptionService.getByMaterial`, `getByType`, `getByTask` and
    `getByDateRange`.
  - `purchaseOrderItemsService.getByPurchaseOrder` and `getByMaterial`. Earlier versions
    read these two as empty once the backend answers with the envelope.

## [v15.9.0] - 2026-12-27

- The project, finance and issue lists read the shared page envelope (echno-backend#918), and
  follow every page so a caller still gets the whole list. A bare array from an older backend
  still reads as the whole list:
  - `financeAccountService.list` and `getTree`, `financeBankAccountService.list`,
    `financeCostCategoryService.list`, `financePostingAccountService.list` and
    `financeProjectBudgetService.getBudget`.
  - `spatialService.getTree` and `riskService.list`.
  - `projectService.getProjectsByEmployee` and `getEmployeesByProject`.
  - `issueService.getByProjectId` and `getByTaskId`, `issueCommentService.getAll` and
    `getByIssueId`. `issueCommentService.getAll` used to return only the first ten comments.

## [v15.8.0] - 2026-12-27

- `leaveService.checkConflicts` reads the date array the backend returns
  (tornotron/echno-web#657). It read an object the endpoint never sent, so it always reported no
  conflict. `ConflictCheckResponse` gains `conflictingDates` (`YYYY-MM-DD` strings).
  `conflictingRequests` is deprecated and always empty.

## [v15.7.0] - 2026-12-27

- The inspection, leave calendar and billing lists read the shared page envelope (echno-backend#918),
  and follow every page so a caller still gets the whole list. A bare array from an older backend
  still reads as the whole list:
  - `tradeService.list` and `catalogue`, `elementTypeService.list` and `catalogue`.
  - `observationService.getEvidence`.
  - `leaveService.getOrganizationCalendar`, `getDepartmentCalendar`, `getEmployeeCalendar` and
    `getTeamCalendar`.
  - `billingService.listPublicPlans`, `getSubscriptionHistory` and `listBillingEvents`.

## [v15.6.0] - 2026-12-27

- The contract billing and stock ledger lists read the shared page envelope (echno-backend#918),
  and follow every page so a caller still gets the whole list. A bare array from an older backend
  still reads as the whole list:
  - `contractBillingService.listBoqItems`, `listDeductionRules`, `listRequirements`, `getEvents`,
    `getDocuments` and `listActivity`.
  - `inventoryTransactionsService.getByMaterial`, `getByType`, `getByDateRange`,
    `getByStorageLocation` and `getByStorageLocationAndMaterial`.
- `inventoryTransactionsService.getAllPaginated` returns the rows of the page it asked for. It read
  the envelope as an array and returned nothing.

## [v15.5.0] - 2026-12-27

- More figures counted on the server (echno-backend#1130):
  - `taskService.getStats` and `useTaskStats` (`GET /tasks/web/stats`): total, counts by status,
    active and overdue.
  - `grnService.getStats` and `useGrnStats` (`GET /grns/web/stats`): total, reversed, over-receipts
    and invoice amount, with the previous period when `from` and `to` are both given.
  - `projectService.getActivity` and `useProjectActivity` (`GET /project/web/stats/activity`):
    projects started and completed by month, or by week of a month.
  - `ProjectStats` adds `teams`, `withEndDate`, `endingLater` and `taskCompletion`; `IssueStats` adds
    `openByPriority`. All optional, absent against an older backend.
  - The inspection, NCR and task figures take `mine`.
  - The project summaries take `status`.
- Types and parsers: `TaskStats`, `GrnStats`, `ProjectActivity`, `parseTaskStats`, `parseGrnStats`,
  `parseProjectActivity`.

## [v15.4.0] - 2026-12-27

- New figures reads for the headline cards (echno-backend#1130). The backend counts every matching
  row in the database under the caller's project reach, so a screen no longer counts the rows it
  happened to load:
  - `inspectionService.getStats` and `useInspectionStats` (`GET /inspections/web/stats`): total,
    counts by status, category and result, open, overdue, the pass rate, defects and average
    compliance, with the previous period when `from` and `to` are both given.
  - `ncrService.getStats` and `useNcrStats` (`GET /ncrs/web/stats`): total, open, awaiting action,
    overdue, counts by status and severity, and the average days to close. `NcrStatsParams` adds
    `category`, `from` and `to` to the register's filters.
  - `projectService.getStats` and `useProjectStats` (`GET /project/web/stats`): total, counts by
    status, active, completed, cities, workforce and average progress.
  - `IssueStats` carries `open` and `blocked`, and `issueService.getStats` / `useIssueStats` take
    `mine`. Against an older backend the two counts are worked out from `byStatus`.
- Types and lenient parsers: `InspectionStats`, `NcrStats`, `ProjectStats`, `parseInspectionStats`,
  `parseNcrStats`, `parseProjectStats`. Keys: `inspectionKeys.stats`, `ncrKeys.stats`,
  `projectKeys.stats`, each under the list prefix the writes already invalidate.
## [v15.3.0] - 2026-12-26

- New `memberInvitationsService.assignableRoles`, `useMemberInvitationAssignableRoles`,
  `memberInvitationsKeys.assignableRoles`, `MemberInvitationAssignableRole` and
  `parseMemberInvitationAssignableRole`, for `GET /invitations/web/assignable-roles`: the roles the
  caller may give in an invitation, by the rule the backend checks the invitation with. It needs only
  the `invite` permission, so an HR Admin without `access:read` gets the roles to offer. The read
  follows every page.
- `useUpdateUserOrganization` resets the queries that belong to one organization when a switch
  succeeds: the current user's access and the rest of `accessKeys.all`, and `memberInvitationsKeys.all`.
  Queries on screen refetch for the new organization, and `can` fails closed until they have. Access
  reads still in flight are cancelled when the switch starts. A client that keeps its cache across a
  switch no longer answers from the organization it left.

## [v15.2.0] - 2026-12-26

- `getAll` for materials, tasks, employees, projects, issues, vendors, GRNs, purchase orders, site
  transfers, storage locations, material consumptions and inventory transactions reads every page
  of the paged endpoint. The unpaged one stops at 500 rows.

## [v15.1.1] - 2026-12-26

- `useCurrentUserAccess` holds nothing after a failed refetch: `access` is
  `undefined` and `can` and `canOnProject` answer false until a read succeeds.
  The earlier answer used to stay in force.
- `holdsPermission` and `holdsPermissionOnProject` count a grant at `ALL` for a
  narrower scope asked for.

## [v15.1.0] - 2026-12-26

- `getAll` on construction invoices, construction payments, checklist templates, inspections and
  NCRs reads every page. These endpoints are paged, and one unsized request returned the first 20
  rows, so lists, totals and reports built on it stopped there. `inspectionService.getSummaries`
  and `getAnnotations` do the same when the caller names no page or size. A caller that names
  one still gets that page alone.
- `getAllPaginated` for GRNs, purchase orders, site transfers, indents and material consumptions
  reads the page envelope. It expected a bare array, so GRNs raised an error and the others
  returned no rows.
- New `indentsService.getAllSummaries`, `useAllIndentSummaries` and `indentsKeys.allSummaries`.

## [v15.0.1] - 2026-12-26

- `useUpdateUserOrganization` cancels only an in-flight read of the profile. It cancelled every
  query under `userKeys.all`, which includes the employee records, and a cancelled first read of
  those stayed pending with nothing to fetch it again, so `useEmployeeRoles` reported no roles for
  the rest of the page.
- `useCurrentUserEmployee` is loading while the profile is, as well as the employee records. It
  reported "no record, not loading" while the profile that picks the record was on the way.

## [v15.0.0] - 2026-12-26

Breaking: two return types change.

- `leaveService.adjustBalance` resolves to the `LeaveTransaction` the backend returns from
  `POST /leave-balances/web/adjust`. It used to parse that reply as a `LeaveBalance`, which
  always failed on the missing policy id, so an adjustment the server had applied was reported as
  a failure and a retry applied it twice. `useAdjustBalance` now keys its cache refresh from the
  request: it refetches the employee's balances, summaries and transaction ledger.
- `Receipt.amount` is optional. `ReceiptDto.amount` is nullable, and one such row made the whole
  receipt list fail to parse.
- A plan with no monthly or annual price parses again and reads that price as `0`, the amount the
  backend charges for it. The seeded plans carry no price, so 14.2.1 broke the plan catalog.
- `LeaveTransaction.reason` is read from the `description` the backend sends.

## [v14.3.0] - 2026-12-26

- `LeaveBalance` carries `annualQuota`, the days the policy grants for a year, read from the
  policy embedded in each balance. A client no longer has to join it on from the policy list.

## [v14.2.2] - 2026-12-26

- A new leave request refetches the request lists. It was appended to every cached list, including
  other employees' and status filtered ones.
- Recalculating or adjusting a balance refreshes balances and summaries cached for a year.
- Creating, issuing, cancelling and paying an invoice refresh the invoice lists.
- Creating or duplicating a leave policy refetches the policy lists, so an unloaded list is no
  longer filled with one item and a copy made for another organization is not shown in this one.
- Approving or rejecting a leave request refreshes the employee, organization and approver lists.

## [v14.2.1] - 2026-12-26

- Money the backend always sends is no longer read as `0` when it is missing, blank or not a
  number: the parse fails instead. This covers payments and their allocations, receipts,
  construction payments, the trial balance, profit and loss and balance sheet reports, invoices,
  construction invoices, budget allocations, journal lines, contract billing figures, plan prices,
  the checkout amount, stock values, activity costs and company turnover. Fields the backend can
  send as `null` stay optional.

## [v14.2.0] - 2026-12-26

- `UpdateLeavePolicyRequest` accepts `null` for `description`, `accrualRatePerMonth`,
  `minDaysPerRequest`, `maxDaysPerRequest`, `advanceNoticeDays`, `attachmentRequiredAfterDays`,
  `supportingDocumentNote` and `minServiceMonths`, which clears the value on the server.

## [v14.1.1] - 2026-12-26

- `parseExpense` refuses a missing, blank or non-numeric `amount` instead of reading it as `0`.

## [v14.1.0] - 2026-12-26

- One page reader for every paged list (tornotron/echno-core#162, tornotron/echno-backend#918):
  `readPageMeta` reads the paging fields of a page envelope and `parsePage` parses the rows as
  well, with the types `PageMeta`, `PageOf` and `PageFallback`. The index is read from `page`,
  then from the deprecated `number`, so the same code reads the backend's new shared envelope and
  an older backend's Spring `Page`. `hasMore` comes from `totalPages`.
- The paged reads of employees, issues, tasks, projects, indents, receipts, expenses, invoices,
  attendance, materials and low-stock materials, material movement history, site transfer status
  history, document reversals, observations, inspections, NCRs, inspection events, ingestion
  packages, toolbox talks, contract billing and progress inspections now go through it. Each page
  they return also carries `hasMore` (optional on the types, so a page built by hand still
  compiles). A page that arrives without totals now reports the rows in hand as its total
  instead of 0. No other field changes.
  - `etc/public-api.md` and `etc/request-contract.md` updated.

## [v14.0.0] - 2026-12-26

### Breaking

- `LeavePolicy.carryForwardLimit` is now optional. The parser used to turn a null limit, which means
  no cap, into `0`, which means nothing carries forward. An absent value now means no cap.

### Changed

- `UpdateLeavePolicyRequest.carryForwardLimit` and `carryForwardExpiryMonths` accept `null`, which
  clears the value on the server.

## [v13.7.0] - 2026-12-26

- `inspectorId` on `InspectionListParams`: the inspection list and summary reads can be narrowed to
  one inspector on the server (tornotron/echno-backend#1181).
- `actorName` on `InspectionEvent`: the name of the person behind a `USER` event
  (tornotron/echno-backend#1183). Additive.

## [v13.6.0] - 2026-12-26

- The services call the backend's hyphenated paths (tornotron/echno-backend#916, #161):
  `attachment/web/entity-id/{id}/entity-type/{type}` (list, upload, `presign`, `register`),
  `attachment/web/attachment-id/{id}` and its `sharing`, `employee/web/employee-id/{id}/manager`,
  `employee/web/employee-id/{id}/manager-id/{id}`, `employee/web/manager-id/{id}/subordinates`,
  `issues/comments/web/issue-id/{id}`, `issues/web/task-id/{id}`,
  `leave-requests/web/employee-id/{id}/submit` and `withdraw`, and `tasks/web/project-id/{id}`.
  No exported name or type changes. The backend keeps the old camelCase paths as deprecated
  aliases, so an older core keeps working until it is upgraded.
  - `etc/request-contract.md` and `etc/backend-request-fields.json` refreshed.

## [v13.4.0] - 2026-12-26

- Schedule identifiers on a WBS activity: `scheduleId`, `workPackage` and `doneBy` on `WbsActivity`,
  `CreateWbsActivityRequest` and `UpdateWbsActivityRequest` (an empty string clears one on update).
  Additive.
- Excel WBS import: `wbsService.previewImport` and `wbsService.importSheet` (multipart, field
  `file`), the hooks `usePreviewWbsImport` and `useImportWbs`, and the types `WbsImportPreview`,
  `WbsImportRow` and `WbsImportAction` with their parsers. A preview writes nothing; an import is
  refused whole while any row has an error, and re-importing the same sheet changes nothing.
- `CreateTaskRequest` documents that the backend now requires both task dates, end on or after
  start (tornotron/echno-backend#1177). The type is unchanged.
  - `etc/public-api.md`, `etc/request-contract.md` and `etc/backend-request-fields.json` updated.

## [v13.1.0] - 2026-12-26

- `Employee.accessRoles` (`EmployeeAccessRole[]`): every role the employee holds, starting roles and
  roles the organization made, across it or on one project, with the role's name and the project's.
  Read from the backend's new `accessRoles` field on the employee read. Additive.
- `Employee.orgRoles` is deprecated: it holds only the old organization roles, so custom roles and
  starting roles with no old counterpart are missing from it. It is still parsed.

## [v13.0.0] - 2026-12-25

- Breaking: removed `roleManagementService`, `useAssignRole` and `useUnassignRole`. They called
  `/keycloakGroup/web/assignRole` and `/unassignRole`, which the backend no longer publishes
  (tornotron/echno-backend#1174). Roles are given through the access API (`accessService.setUserRoles`,
  `useSetAccessUserRoles`). `useRoleManagement` stays.
- `useSetAccessUserRoles` also refreshes the employee list, so the roles the employee page shows
  follow a change made on the Roles and Permissions screen.
  - `etc/public-api.md`, `etc/request-contract.md` and `etc/backend-request-fields.json` updated.

## [v12.3.0] - 2026-12-25

- `OrgRole.QA_ENGINEER` (label "QA/QC Engineer"), the backend's `qa-engineer` org role. Additive.
  - `parseEmployee` used to drop it, so a QA engineer's `orgRoles` came back without it and every
    gate written for the role read false. It is an inspector role (`INSPECTOR_ROLES`,
    `isInspector`) and, as on the backend, not an admin or manager role.

## [v12.2.0] - 2026-12-25

- Required photos on inspection check points. Additive.
  - The backend now refuses a submission while a passed or failed check point marked
    `photosRequired` carries no photo, with a 422 titled `Photos Missing` that lists the check
    points under `missingPhotoItems`. `readRequiredPhotosMissing(error)`,
    `REQUIRED_PHOTOS_MISSING_TITLE`, `RequiredPhotosMissing` and `MissingPhotoCheckItem` read it.
  - `checkItemNeedsPhoto(item)` and `isMissingRequiredPhoto(item)` apply the same rule on the
    client, so a screen can hold its submit button back before the server refuses.

## [v12.1.0] - 2026-12-25

- Inspections for the mobile apps (tornotron/echno-backend#1155, #1154, #1156). Additive.
  - `Inspection` gains `version`, `projectName` and `inspectorName`; `UpdateInspectionRequest`
    gains an optional `version`. A save carrying a version that is no longer current is refused
    with 409; `readInspectionChanged(error)` and `INSPECTION_CHANGED_TITLE` read that refusal.
  - `inspectionService.recordCheckItem(id, itemId, req)` with `RecordCheckItemRequest` and
    `recordCheckItemToJson`: `PATCH /inspections/web/{id}/check-items/{itemId}` records one check
    point and leaves the rest as stored.
  - `inspectionService.getSummaries(params)`, `InspectionSummary`, `parseInspectionSummary`:
    `GET /inspections/web/summary`, one page of list rows without check items or defects.
  - `InspectionListParams` gains `search`, `from` and `to`; `NcrListParams` gains `search`.
  - `Ncr` gains `siteEngineerName`, `raisedByName`, `verifiedByName` and `closedByName`.
  - Inspection photos: `presignPhotos`, `addCheckItemPhotos`, `removeCheckItemPhoto`,
    `addDefectPhotos`, `removeDefectPhoto` and `InspectionPhotosRequest`. Check points and
    defects gain `photoUrls`, a display URL per entry of `photos`, empty when the backend sends none.
  - `etc/public-api.md`, `etc/request-contract.md` and `etc/backend-request-fields.json` updated.

## [v12.0.0] - 2026-12-25

- Breaking: removed the calls to the invite-code and join endpoints the backend no longer publishes
  (#186). Invitations by link (`member-invitations`) replace them.
  - Removed `invitationService`, `invitationKeys`, `useInvitationsByOrganization`,
    `useValidateInviteCode`, `useGenerateInviteCode`, `useValidateInviteCodeMutation`, the
    `invitation` subpaths and their types (`Invitation`, `InvitationStatus`, the invite-code
    request and response shapes).
  - Removed `employeeService.joinOrganization`, `useJoinOrganization` and
    `JoinOrganizationRequest`.
  - `etc/public-api.md` and `etc/request-contract.md` updated.

## [v11.16.0] - 2026-12-24

- Files shared with a project's client or owner (tornotron/echno-backend#1144, part 2 of #1105). Additive.
  - `Attachment` gains `sharedWithClient`, false when the backend leaves it out. A client or owner
    is only ever sent shared files.
  - `attachmentService.setSharedWithClient(id, sharedWithClient)` and `useSetAttachmentSharing`:
    `PATCH /attachment/web/attachmentId/{id}/sharing`, returning the updated file, which the hook
    puts back into the cached attachment lists.
  - `etc/public-api.md` updated. `etc/backend-request-fields.json` refreshed from backend
    `development` after #1146. The request-contract report now lists three calls to the old
    invitation-code and join endpoints the backend has since removed
    (`invitation-service.ts`, `employee-service.ts`); they are tracked in #186.

## [v11.15.0] - 2026-11-09

- Document ingestion review-screen gaps (tornotron/echno-backend#1048, backend #1058). Additive.
  - `listPackages` and `useIngestPackages` take `PackageListParams`, which adds `projectId` to the
    page parameters, so a project's Documents tab asks the backend for its own packages.
  - `getPageImage(documentId, page)` and `usePageImage`: a short-lived link to the file reader's
    image of a page (`GET /documents/{id}/pages/{page}/image`), null on the backend's 404 and
    thrown when the module is off, as `getTitleBlockImage` is. Query key `pageImage`.
  - `IngestSettings` gains `aiProvider`, `aiModel` and `aiProviderPrivacyUrl`, from the backend's
    endpoint configuration.
  - `Candidate` gains `conflictRecordValue` and `conflictAppliedValue`: for a change refused because
    its record was edited by hand, the value on the record and the value last applied, beside
    `applyError`.
  - `etc/public-api.md` updated for the new exports. `etc/backend-request-fields.json` refreshed
    from backend `development` after #1058. No new
    request-contract findings.

## [v11.14.0] - 2026-11-09

- `etc/backend-request-fields.json` and `etc/request-contract.md` refreshed from backend `development`
  after #1046 (document ingestion step 14) merged. The revision, revision-diff and conflict calls of
  `document-ingestion-service.ts` are now endpoints in the document, which clears their three
  findings (11 to 8). No code change.
- Document ingestion client, part three (tornotron/echno-backend#957, build plan step 22): the
  registers accepted values land in, for backend #1043 (contract terms and obligations), #1050
  (drawings), #1053 (quality requirements) and #1054 (qualification and the company profile).
  Additive. The new types sit in `document-ingestion-registers`, exported beside the rest.
  - Contract: `listContractTerms`, `getContractTermCoverage` (every value found per term, with the
    general-conditions one marked `overridden`, and the pages searched for each term not found),
    `listObligations`, `raiseContractTermRisk` and `raiseObligationRisk`. `RaiseRiskRequest` is
    optional and sends only the choices given; raising twice answers with the same risk and
    `created` false. Types `ContractTermEntry`, `ContractTermCoverage`, `TermCoverage`,
    `FoundTermValue`, `ContractReadPart`, `ObligationEntry`, `RaisedRisk`, and `ContractTermKey`
    with `CONTRACT_TERM_KEYS` for the 19 terms.
  - Drawings: `listDrawings` (`DrawingListParams` with `currentOnly`), `listDrawingRevisions` and
    `getTitleBlockImage`, which resolves to null on the backend's 404 (no crop for that page).
    Types `DrawingEntry`, `DrawingRevisionNote`, `DrawingStatus`, `DrawingSourceFormat`.
  - Quality: `listQualityRequirements` (per package), `listProjectQualityRequirements` (the
    project's ITP) and `copyQualityRequirementsToTemplate`, which sends `tradeId` only when one is
    chosen. Types `QualityRequirementEntry`, `CopyToTemplateRequest`, `CopyToTemplateResult`,
    `CopyRowOutcome`, `TemplateCopy`.
  - Qualification: `listQualificationRequirements`, `setQualificationStatus` (a null status
    clears it) and `getComplianceMatrix`, with `ComplianceMatrix`, `ComplianceMatrixRow`,
    `MatrixStatus` (`MATCH`, `GAP`, `UNKNOWN`; an unknown status reads as `UNKNOWN`),
    `MatrixBasis` and `QualificationRequirementKey`.
  - Company profile: `getCompanyProfile`, `saveCompanyProfile` (the whole profile; a list left
    out is saved empty, and evidence is kept), and evidence in three steps as for documents:
    `presignCompanyEvidence`, `registerCompanyEvidence`, then `getCompanyEvidenceDownloadUrl`
    and `deleteCompanyEvidence`. Types `CompanyProfile`, `CompanyProfileRequest`, `TurnoverYear`,
    `SimilarProject`, `EquipmentItem`, `PersonnelEntry`, `CompanyEvidence`, `EvidenceSection`.
  - Payload readers, non-strict and never throwing: `contractTermOf`, `obligationOf`,
    `drawingOf`, `qualityRequirementOf` (a single standard reads as a list of one) and
    `qualificationRequirementOf`, which takes the type from the natural key before its `|`.
    `INGEST_FLAG` gains `OVERRIDDEN_BY_SCC`, `NOT_READ`, `NUMBER_FROM_FILE_NAME`, `NO_REVISION`,
    `FREQUENCY_NOT_STATED` and `ACCEPTANCE_NOT_STATED`; `INGEST_TARGET` gains the five registers
    and `PROJECT_RISK`.
  - Hooks: `useContractTerms`, `useContractTermCoverage`, `useObligations`, `useDrawings`,
    `useDrawingRevisions`, `useTitleBlockImage` (held for a minute, as its link is signed),
    `useQualityRequirements`, `useProjectQualityRequirements`, `useQualificationRequirements`,
    `useComplianceMatrix`, `useCompanyProfile`, and the mutations `useRaiseContractTermRisk` and
    `useRaiseObligationRisk` (which also refresh the risk register),
    `useCopyQualityRequirementsToTemplate` (which also refreshes checklist templates),
    `useSetQualificationStatus`, `useSaveCompanyProfile`, `usePresignCompanyEvidence`,
    `useRegisterCompanyEvidence` and `useDeleteCompanyEvidence`.
  - `etc/backend-request-fields.json` refreshed from backend `development` with steps 17 to 21
    merged. The seven new write calls are all checked, with no finding.

## [v11.13.0] - 2026-11-09

Document ingestion client, part two (tornotron/echno-backend#957, build plan step 15): document
classes, extract jobs, the AI reading ledger and budgets, settings, the tender profile, revisions and
change candidates, and typed readers for the new candidate kinds. Covers backend #1035 and #1038,
and #1041 for revisions and conflicts. Additive.

- Classification: `listClassifications`, `classifyDocument` (`ClassificationRequest` with optional
  `ClassRange` page ranges), `confirmAllClassifications` and `confirmAllClassificationsFully`, which
  calls again while documents remain. Types `DocumentClassification`, `IngestSegment`, `UnreadPage`,
  `ConfirmAllResult`, `DocClass` with `DOC_CLASSES`, `ClassMethod`, `SegmentStatus`.
- Extract jobs: `listExtractJobs` and `retryFailedChunks`, with `ExtractJob` and `ExtractJobStatus`.
  `useExtractJobs` polls while any job is queued, running, waiting on the AI service or paused on
  the budget (`isExtractJobActive`).
- Ledger and budget: `listLlmCalls` (organization-wide, filtered by package or file),
  `listPackageLlmCalls`, `getLlmSpend` and `setPackageLlmBudget`, with `LlmCall`, `LlmCallOutcome`,
  `LlmCallListParams`, `LlmSpend` and `LlmBudgetRequest`. A null limit goes back to the default.
- Settings: `getSettings`, `setMonthlyLlmBudget` and `setLlmReading`, with `IngestSettings` and
  `IngestSettingChange`. A missing switch reads as on, as the backend treats a missing settings row.
- Tender profile: `getTenderProfile` with `TenderProfile`. It resolves to null on the backend's 404,
  which means no project field has been applied yet; `MODULE_DISABLED` still throws.
- Revisions and changes: `setRevision` (`RevisionRequest`), `diffRevision` (`RevisionDiff`) and
  `resolveConflict` (`ConflictChoice`: `APPLY_CHANGE` or `KEEP_RECORD`).
- Payload readers, each a non-strict zod schema that never throws: `projectFieldOf`
  (`ProjectFieldPayload`, keys in `PROJECT_FIELD_KEYS`, with `isProjectFieldOnProject`),
  `milestoneOf` (`MilestonePayload`) and `changeOf` (`ChangePayload`, numbers as decimal strings,
  with `overrideRecord`). `hasFlag`, `INGEST_FLAG` for the new flag codes and `INGEST_TARGET` for
  every target type.
- Hooks: `useIngestClassifications`, `useExtractJobs`, `useLlmCalls`, `usePackageLlmCalls`,
  `useLlmSpend`, `useIngestSettings`, `useTenderProfile`, and the mutations
  `useClassifyIngestDocument`, `useConfirmAllClassifications`, `useRetryExtractJob`,
  `useSetPackageLlmBudget`, `useSetMonthlyLlmBudget`, `useSetLlmReading`, `useSetIngestRevision`,
  `useDiffIngestRevision` and `useResolveChangeConflict`, each refreshing the whole domain.
- `etc/backend-request-fields.json` refreshed from backend `development`, so the step 12 writes are
  checked. The three revision and conflict calls are recorded in `etc/request-contract.md` as
  endpoints not in that document until #1041 merges; checked against the #1041 branch's document
  they line up with no finding.

## [v11.12.0] - 2026-11-08

The Roles & Permissions screen's access client (tornotron/echno-backend#914, build plan step 29;
backend #1025 for the reads, #1026 for the writes). Roles and Users only, no groups. The endpoints
are on backend `auth-workos`, so until it reaches `development` each call answers as an unrouted
path. Additive: every new field reads as absent, empty or false from a backend that does not send
it, and the old fields are kept, derived from the new ones.

- Catalog: `AccessArea.actionDetails` (`AccessAction`: `action`, `enforced`), `enforcedActions` and
  `scopeAware`, matching the backend's catalog, whose actions now carry the enforced flag.
  `offeredScopes(catalog, area)` gives every scope on a scope-aware area and only `ALL` elsewhere,
  so the screen offers only what the server accepts. A bare action name reads as not enforced.
- Roles: `AccessRole.carriedOver`, `organizationWideOnly` and `assignments` (`AccessAssignment`:
  `employeeId`, `projectId`); `memberIds` is now derived from the assignments.
  `accessService.getRole`, `accessKeys.role` and `useAccessRole` read one role for its panel.
- People: `AccessUser.roles` (`AccessUserRole`: `roleId`, `projectId`) and grants as
  `AccessUserGrant` with their `projectId`; `roleIds` is now derived from the roles.
  `accessService.getUser`, `accessKeys.user` and `useAccessUser` read one person.
- Writes: `createRole` (resolves to `AccessRoleCreated`, parsed by `parseAccessRoleCreated`),
  `updateRole`, `setRoleGrants`, `setRoleGrantableRoles`, `deleteRole` and `setUserRoles`, with
  `AccessRoleRequest`, `AccessGrantRequest` and `AccessUserRoleRequest`. Hooks:
  `useCreateAccessRole`, `useUpdateAccessRole`, `useSetAccessRoleGrants`,
  `useSetAccessRoleGrantableRoles`, `useDeleteAccessRole` and `useSetAccessUserRoles`. The writes
  answer with no body, so each hook invalidates what it changed: the roles always, the people too
  for a person's roles or a deleted role, and the caller's own access for a role's grants (the
  baseline is a role the caller holds).
- Current user: `CurrentUserAccess.projectGrants` (project id to permission to scopes),
  `holdsPermissionOnProject` and `canOnProject` on `useCurrentUserAccess`. `can` still answers for
  grants held across the organization only.
- `AccessGrant.locked` is deprecated: the backend has no locked grants, so it reads as false.
- Docs and tests name the reading action `read`, as the backend does.
- `etc/request-contract.md` records the five new body-carrying writes as endpoints not in the
  `development` document (findings 3 to 8). Checked against the `feat/914-access-write-endpoints`
  document, all five are checked and clean.

## [v11.11.0] - 2026-11-08

Issues: the task is optional, and an issue belongs to a project or a domain (#172; ClickUp
14zdkkvzx60, backend #1014). The domain is a work category, the same list tasks are classified
under. Additive for readers; one behaviour change on create, below. Follows 11.10.0.

- `createIssueToJson` now sends `projectId`, which it used to leave out on purpose, and the new
  `CreateIssueRequest.categoryId`. `projectId` is no longer deprecated. A caller that sets a
  project other than its task's gets a 400 from the backend.
- `UpdateIssueRequest` gains `taskId`, `projectId` and `categoryId`, each `number | null` (null
  clears the link; the backend refuses a change that leaves neither a project nor a domain).
- `Issue` gains `projectId`, `projectName`, `categoryId` and `categoryName`. A backend without the
  fields leaves them undefined.
- `etc/backend-request-fields.json`: the issue create and update operations gain the new fields,
  as the backend document on #1014's branch declares them. Edited in place rather than refreshed
  whole, because the committed index already carries endpoints from backend work not yet on
  `development`, and a full refresh from that branch would drop them.

## [v11.10.0] - 2026-11-08

Leave policies: the multi-level approval toggle is retired (#171; ClickUp 14zdkkvzx68, backend
#1013). Every leave request now goes to the employee's immediate manager alone, who decides it or
transfers it to a manager above them, and the backend no longer declares the field.

- `CreateLeavePolicyRequest.multiLevelApprovalEnabled` and
  `UpdateLeavePolicyRequest.multiLevelApprovalEnabled` are deprecated and no longer sent. The
  fields stay so existing callers compile; setting them has no effect.
- `leaveService.delegateApproval` and `LeaveApprovalAction.delegateToId` document the transfer
  rule: the target must be a manager above the current approver in their reporting line, and the
  backend answers 400 for anyone else.

## [v11.9.0] - 2026-11-08

Who authorizes a contractor bill payment (#169; backend echno-backend #1010, design note
`docs/specs/2026-11-08-billing-in-inspection-and-payments.md` section 7). The second signature moves
from the system admin to the employee each project names as its payment authorizer, and whoever raised
a payment can no longer authorize it. Additive: every new field reads as absent or false from a backend
that does not send it, so the page offers no signature the server would refuse.

- `BillPayments`: `projectId`, `authorizerEmployeeId`, `authorizerName`, `authorizerActive` and
  `readerIsAuthorizer`. The authorizer is the one who authorizes, rejects, records and checks
  payments; no role does.
- `BillPayment`: `readerMayAuthorize`, `authorizeBlock` (`BillPaymentAuthorizeBlock`: `NO_AUTHORIZER`,
  `NOT_THE_AUTHORIZER`, `OWN_REQUEST`, `RAISED_BY_THE_AUTHORIZER`, for saying why the button is absent)
  and `authorizedAs` (`BillPaymentAuthority.PROJECT_AUTHORIZER`). `selfAuthorized` is now true only on
  payments from before the rule.
- The project's authorizer: `ProjectPaymentAuthorizer`, `PaymentAuthorizerChange`,
  `SetPaymentAuthorizerRequest` and `parseProjectPaymentAuthorizer`;
  `contractBillingService.getPaymentAuthorizer`, `setPaymentAuthorizer` and `clearPaymentAuthorizer`;
  `contractBillingKeys.paymentAuthorizer`, `usePaymentAuthorizer`, `useSetPaymentAuthorizer` and
  `useClearPaymentAuthorizer`. Naming or clearing invalidates all of billing, since every bill page
  on the project shows who signs.

## [v11.8.0] - 2026-11-08

Document ingestion, first part: tender packages, their files, BOQ sheets read from Excel, review of
the candidate values, apply to a sub-contract's BOQ, and provenance (tornotron/echno-backend#957,
build plan steps 3, 4 and 7; design note `docs/specs/2026-11-08-document-ingestion-design.md`).
Additive: nothing existing changes shape. The module is off for every organization until an operator
opens it, and its endpoints answer 403 `MODULE_DISABLED` until then; `isModuleDisabled` recognises that.

- Packages: `documentIngestionService.listPackages`, `getPackage`, `createPackage`, `archivePackage` and
  `setBoqTarget`, with `useIngestPackages`, `useIngestPackage`, `useCreateIngestPackage`,
  `useArchiveIngestPackage` and `useSetBoqTarget`.
- Files: `listDocuments`, `getDocument`, `presignDocument`, `registerDocument`, `reparseDocument` and
  `getDownloadUrl`, with `useIngestDocuments` (polls while a file is being read), `useIngestDocument`,
  `usePresignIngestDocument`, `useRegisterIngestDocument` and `useReparseIngestDocument`.
- BOQ sheets: `detectBoqSheets`, `listBoqSheets` and `extractBoqSheet`, with `useBoqSheets`,
  `useDetectBoqSheets` and `useExtractBoqSheet`; types `BoqSheet`, `BoqMappingRequest`, `BoqField`,
  `BoqSheetSummary`, `BoqWarning` and `BoqPreviewRow`.
- Review and apply: `listCandidates` (by kind, status and sheet), `decide`, `apply`, `applyAll` and
  `provenance`, with `useIngestCandidates`, `useDecideCandidates`, `useApplyCandidates` and
  `useProvenance`; `boqItemOf` and `sourceOf` read a BOQ candidate. A BOQ candidate's numbers stay
  decimal strings.
- `useDocumentIngestionStatus` never retries, since its 403 is an answer.

## [v11.7.0] - 2026-11-08

Computer vision on observations (#166; backend design note `docs/specs/2026-10-26-cv-phase4-design.md`,
work package 5). Additive: nothing existing changes shape, and an observation from a backend that
sends no regions reads as having none. 11.5.0 is claimed by an open pull request, so this release
takes the next minor.

- Regions: `Observation.regions` (`ObservationRegion[]`, active in draw order) with `RegionShape`,
  `RegionOrigin`, `RegionBox`, `RegionPoint`, `parseObservationRegion` and `isRegionActive`. A
  region that cannot be drawn is dropped with a warning instead of failing the observation.
  `CreateObservationRequest.regions` (`ObservationRegionRequest[]`) for an inspector's own boxes and
  polygons.
- Rejection reason: `Observation.rejectReason` and `ReviewObservationRequest.rejectReason`
  (`RejectReason`, sent on `REJECT` only).
- Region edits on `MODIFY`: `ObservationReviewChanges.regions` takes an ordered list of
  `RegionEditOp` (`RegionEditKind.REPLACE`, `REMOVE`, `ADD`). An empty list is no change.
- Bulk review: `observationService.reviewBatch` and `useReviewObservationBatch`, with
  `ReviewBatchRequest`, `ReviewBatchResult`, `ReviewBatchItemResult`, `ReviewBatchItemStatus` and
  `isReviewBatchItemSettled`. The item statuses are upper case on the wire (the backend enum has no
  `@JsonValue`), and an unreadable one reads as `REFUSED`.
- Observation list filters: `modelName`, `modelVersion`, `categories` (sent as a repeated
  `category`), `minConfidence`, `maxConfidence`, `hasRegions`, `attachmentId` and
  `sortByConfidence`. `observationService.getById` and `useObservation` take
  `{ includeRetiredRegions }`, cached under `observationKeys.detailWithRetiredRegions`.
- Vision module: `visionService` (`listModels`, `getModelVersion`, `getSettings`, `updateSettings`,
  `queueRun`), `visionKeys`, `useVisionModels`, `useVisionModelVersion`, `useVisionSettings`,
  `useUpdateVisionSettings` and `useQueueVisionRun`, with `CvModel`, `CvModelVersion`,
  `CvModelClass`, `CvModelTask`, `CvModelFamily`, `CvModelVersionStatus`, `activeCvModelVersion`,
  `VisionSettings`, `UpdateVisionSettingsRequest`, `QueueVisionRunRequest` and
  `QueueVisionRunResult`. The query hooks take `{ enabled }`, so a page can hold them back until
  the module is in the enabled list.
- `api.get` and the other client methods accept an array query value and repeat the key once per
  item (`QueryParamValue`).
- The settings and runs endpoints are checked against backend work package 6
  (tornotron/echno-backend#1005); the index is refreshed here from backend `development`.

## [v11.6.0] - 2026-11-08

Invitations by link, and reading the access matrix (tornotron/echno-backend#914, step 22 of the
WorkOS build plan). Additive: nothing existing changes, and the invite-code exports
(`invitationService`, `Invitation`, `useInvitationsByOrganization`, `useResendInvitation` and the
rest of `invitation/*`) stay until web has moved off them.

- `types/member-invitations`, `services/member-invitations-service`, `hooks/member-invitations`
  (`/invitations/web`): `MemberInvitation` with `MemberInvitationStage` (`PENDING`, `ACCEPTED`,
  `ACCEPTED_BY_ANOTHER_ADDRESS`, `EXPIRED`, `REVOKED`; a stage the client does not know reads as
  `UNKNOWN`), `MemberInvitationRole` (a role id, with a project or across the organization) and
  `MemberInvitationEmployee`; `CreateMemberInvitationRequest`, `createMemberInvitationToJson`,
  `parseMemberInvitation` and `isMemberInvitationOpen` (pending or expired, so resend and revoke
  apply). `memberInvitationsService.list`, `get`, `create`, `resend` and `revoke`;
  `useMemberInvitations`, `useMemberInvitation`, `useCreateMemberInvitation`,
  `useResendMemberInvitation` and `useRevokeMemberInvitation`, under `memberInvitationsKeys`
  (root `['member-invitations']`, apart from the invite-code `['invitations']`). Resending an
  expired invitation renews its link and expiry.
- `types/access`, `services/access-service`, `hooks/access`: `CurrentUserAccess`, `AccessScope`,
  `parseCurrentUserAccess`, `holdsPermission` and `useCurrentUserAccess()` (with `can(area, action,
scope?)`, false while loading); `AccessCatalog`, `AccessArea`, `AccessGrant`, `AccessRole` and
  `AccessUser` with their parsers, `useAccessCatalog`, `useAccessRoles` and `useAccessUsers`, under
  `accessKeys`. Reads only, with no departments or groups.

The invitation endpoints are on the backend's `auth-workos` branch and the access reads are not
built yet, so neither answers on a backend built from `development`. The request contract is still
checked against `development`, where the three invitation writes are recorded as endpoints not in
the document; checked against `auth-workos` they pass.

## [v11.4.0] - 2026-11-08

Billing grouped by project, and paying an approved bill (#164; backend design note
`docs/specs/2026-11-08-billing-in-inspection-and-payments.md`). Additive: nothing existing changes
shape, and every new figure on an existing type defaults when the backend has not sent it yet.

- Projects: `useBillingProjects`, `useBillingProject` and `contractBillingService.listProjects` /
  `getProject`, with `ProjectBillingSummary` and `ProjectBillingState`.
- Recent activity: `useBillingActivity` and `listActivity`, with `BillActivity`.
- Payments: `useBillPayments`, `useRaiseBillPayment`, `useAuthorizeBillPayment`, `useRejectBillPayment`,
  `useRecordBillPayment`, `useSyncBillPayment` and the matching service functions, with `BillPayments`,
  `BillPayment`, `BillPaymentStatus`, `BillPaymentProvider` and `isBillPaymentInFlight`. An unknown
  payment status reads as `PROCESSING`, so the client offers nothing that would start another payment.
- `Bill` and `BillSummary` gain `amountPaid`, `amountDue` and `paymentState`; `ContractBillingSummary`
  gains `paidToDate` and `amountDue`; `BillingOverview` gains `projectsInBilling`, `pendingActions`,
  `paidToDate`, `amountDue` and `paymentsInFlight`. `BillEventType` gains the `PAYMENT_*` events.
- `CreateBillRequest.draftFromInspections`: start a running account bill's claimed quantities from the
  inspected progress of each BOQ item's linked activity.

## [v11.3.2] - 2026-10-27

Field-level validation messages showed only their first character (#156).

- `ApiError.errors`: the backend sends one string per field (`Map<String, String>` in
  `GlobalExceptionHandler`, and the 409 duplicate response from tornotron/echno-backend#903),
  while the type and every consumer read a list, so `errors.email[0]` was `"A"`.
  `ApiError` now normalises the map whatever it was given: a string becomes a one-item
  list, a list keeps its string items, other values are dropped, and a map with no
  messages left is `undefined`. The constructor also accepts a string per field.
  `getErrorMessage` no longer throws on a string-valued field.

## [v11.3.1] - 2026-10-26

Fixes a save reported as failed after it was stored (#154, ClickUp 14zdkkvwtpd).

- `employeeService.update` and `purchaseOrdersService.updateStatus`: the backend answers
  these PATCHes with an `ApiResponse` acknowledgement, which the services parsed as the
  entity and turned into a 422 ("Failed to process employee data") after the write had
  succeeded. Both now read the record back with `getById` and return it. Signatures and
  hooks are unchanged.

## [v11.3.0] - 2026-10-04

Running account and milestone billing (tornotron/echno-backend
`docs/specs/2026-10-04-ra-milestone-billing.md`), in the Work Progress module.

- `types/contract-billing`, `services/contract-billing-service`, `hooks/contract-billing`: the
  billing home page figures and contracts, one contract's billing (BOQ, deduction rules,
  milestones with their requirements, bills), and running account and milestone bills
  (`Bill`) through Draft, Submitted, Verified, Certified and Approved, with Returned and
  Cancelled. Hooks cover the BOQ, rules and requirements, opening a bill, the claim, the joint
  measurement, manual adjustments, each workflow step (`useBillStep`), return for correction,
  notes and supporting documents under a document type; the PDF is
  `contractBillingService.downloadPdf`. Every billing mutation invalidates the
  `contract-billing` prefix.
- `Attachment.documentType`: the kind of document a file is, where the server sends one.

Additive only.

## [v11.2.0] - 2026-10-04

Work sub-categories and the risk register on the server (ClickUp 86d4609f9 and 86d4609hd,
tornotron/echno-backend#888).

- `types/work-category`: `WorkSubcategory` and `parseWorkSubcategory`.
  `workCategoryService.getSubcategories(categoryId)` reads
  `GET /category/web/{id}/subcategories`, and `useWorkSubcategories(categoryId)` caches it under
  `workCategoryKeys.subcategories(id)`, which deleting the category clears.
- `types/task`: `Task.subCategory`, and `subCategory` on `CreateTaskRequest` and
  `UpdateTaskRequest` (`null` or an empty string clears it on an update). Free text: one of the
  category's sub-categories or one typed in by hand.
- `types/risk`, `services/risk-service`, `hooks/risk`: a project's risk register
  (`/project/{projectId}/risks/web`). `Risk` carries the server's R-number, scores and
  `version`; `RiskRequest` is the body of a create, an update or an import line.
  `useRisks`, `useRisk`, `useCreateRisk`, `useUpdateRisk` (pass `version` to be refused with a
  409 on a stale edit), `useDeleteRisk`, and `useImportRisks`, which skips a line whose
  `importRef` the project already holds. Vocabulary lists (`RISK_PROBABILITIES` and the rest),
  `riskScore` and `formatRiskNumber` come with it.

Additive only.

## [v11.1.0] - 2026-09-28

The project schedule and Work Progress inspections, step 1 of work progress inspection
(tornotron/echno-backend `docs/specs/2026-09-28-work-progress-inspection.md`).

- `types/wbs`, `services/wbs-service`, `hooks/wbs`: a project's WBS elements as schedule
  activities (`WbsActivity`: planned, actual and forecast dates, milestone flag, responsible
  employee or sub-contractor by name, `delayDays` against the planned finish) and the dependency
  links between them (`WbsDependency`, finish-to-start by default, with lag). `useWbsSchedule`
  reads both in one call; create, update and delete an activity, and add or remove a link.
  Nothing is rescheduled by the backend: a delay shows as a forecast finish.
- `types/work-progress`, `services/work-progress-service`, `hooks/work-progress`: progress
  inspections (`MODULE_WORK_PROGRESS`). `useRecordProgressInspection` records whether an
  activity was done, partly done or not done on a date, with actual dates, a forecast finish and
  the reason for a delay; the backend applies it to the activity at once. Evidence goes through
  presign and register on the record. Recording invalidates the schedule as well.

Additive only.

## [v11.0.0] - 2026-09-28

Asset lines on site transfers (ClickUp 86d45vjd0, tornotron/echno-backend#884).

- `types/site-transfers`: `SiteTransferLineType` (`MATERIAL`, `ASSET`) and its labels.
  `SiteTransferItem` gains `lineType`, `assetId`, `assetCode` and `assetName`. A payload with no
  `lineType` reads as a material line.
- `types/site-transfers`: `CreateSiteTransferItemRequest` is now a union of
  `CreateMaterialTransferLineRequest` and `CreateAssetTransferLineRequest`, with
  `isAssetTransferLineRequest` to narrow it. An asset line names `assetId` and always goes out with
  `sentQuantity: 1`; a material line goes out exactly as before.
- `types/site-transfers`: `SiteTransferAssetOption` and `parseSiteTransferAssetOption`.
- `services/site-transfers-service`: `getSendableAssets(projectId, storageLocationId?)`, the assets a
  transfer from one store can carry.
- `hooks/site-transfers`: `useSendableAssets`, and `siteTransferKeys.sendableAssets`. Creating,
  receiving and cancelling a transfer invalidate it.

Breaking: `SiteTransferItem.materialId` is `number | null` and `materialName` is `string | null`,
both `null` on an asset line. Code that reads them must handle an asset line, or narrow on
`lineType` first. Code that reads `materialId` off a `CreateSiteTransferItemRequest` must narrow on
`lineType`.

## [v10.0.0] - 2026-09-27

Storage location capacity is free text (#148).

- `types/storage-locations`: `StorageLocation.capacity`, `CreateStorageLocationRequest.capacity`
  and `UpdateStorageLocationRequest.capacity` change from `number` to `string`. The backend
  stores capacity as free text with its unit (for example `"5000 sq ft"`), and parsing it as a
  number rejected every location that had one, so the list came back empty and the detail page
  reported the location as missing. `parseStorageLocation` keeps a numeric value from an older
  payload as its text and reads a blank one as no capacity.

Breaking: the field's type changes. Code that summed, compared or formatted `capacity` as a
number must treat it as display text.

## [v9.0.0] - 2026-09-25

The receipt's customer is the finance customer's UUID (tornotron/echno-backend#864).

- `types/finance`: `Receipt.customerId` and `CreateReceiptRequest.customerId` change from
  `number` to `string`, the UUID of a customer from `/finance/web/customers`. The
  backend keyed this by a number that no finance customer could have, so no existing value named
  one. `parseReceipt` reads a numeric value from an older backend as no customer.

Breaking: the field's type changes. Code that set or read a numeric `customerId` on a receipt
must pass the customer's UUID instead.

## [v8.24.0] - 2026-09-25

Regularization calendar (tornotron/echno-backend#870, ClickUp 86d45k05b).

- `types/attendance`: `RegularizationCalendarDay`, `RegularizationCalendarState` and
  `parseRegularizationCalendarDay`; `RegularizationByDateRequest` and
  `regularizationByDateToJson`, which sends the attendance date as the local calendar date.
- `services/attendance-regularization-service`: `requestByDate` for a day that may have no
  attendance record, and `getCalendar` for one month of an employee's days.
- `hooks/attendance-regularization`: `useRegularizationCalendar`,
  `useRequestRegularizationByDate`, and the `calendar` / `calendars` keys. Deciding a request
  now also refreshes the calendars.

## [v8.23.0] - 2026-09-20

Leave module set 2: the client half of the weekend and holiday deduction rule (backend #838,
tornotron/echno-backend#850, ClickUp 86d45jxmn).

- `types/leave`: `CalculateDays` takes `leavePolicyId`, so the day count before submit is the
  policy's own charge. `CalculateDaysResponse` adds `calendarDays`, `nonWorkingDaysExcluded`
  and `deductionRule` (defaulted to the total, zero and `CHARGE_ALL_DAYS` for an older backend).
  `LeaveRequest.deductionRule` names the treatment the charged days were produced under, absent
  on requests charged before the rule existed. `readTreatment` reads a treatment name off a
  payload.
- `services/leave-service`: `calculateDays` sends the policy and parses the new fields.

Additive.

## [v8.22.0] - 2026-09-20

Checklist gating on inspection submission: the client half of echno-backend#849 (ClickUp
14zdkkvrghk). An inspection is not completed while a check point is unanswered; a check
point that could not be carried out is marked not done with a remark, and the submission
then goes through with that remark on the record.

- `types/inspection`: `CheckItemStatus.NOT_DONE` (`not-done`), `isCheckItemAnswered` and
  `checklistProgress` (total, answered, pending, notDone), so a screen tallies a checklist
  the way the backend gate judges it.
- `types/inspection`: `UnansweredCheckItem`, `ChecklistIncomplete`,
  `CHECKLIST_INCOMPLETE_TITLE` and `readChecklistIncomplete(error)`, which reads the 422
  body a refused submission answers with (position, stored id when known, category, check
  point) out of the thrown `ApiError`; undefined for any other failure.
- `lib/api`: `ApiError.body` keeps the parsed problem body of a failed response, undefined
  when the response was not JSON.

Additive.

## [v8.21.0] - 2026-09-20

Leave module set 1: the client half of the policy configuration rules and the holiday calendar
(backend #838, ClickUp 86d45jxmn).

- `types/leave`: `AccrualMethod` (`MONTHLY`, `IN_FULL_ON_QUALIFYING`), `WeekendHolidayTreatment`
  (`SANDWICH`, `EXCLUDE_NON_WORKING_DAYS`, `CHARGE_ALL_DAYS`) and `LeaveApproverRole`
  (`REPORTING_MANAGER`, `HR_ADMIN`, `SYSTEM_ADMIN`) with their display labels. `LeavePolicy` gains
  `supportingDocumentNote`, `accrualMethod`, `weekendHolidayTreatment` and `approverRole`, each
  read to the backend default when absent or unknown. `CreateLeavePolicyRequest` and
  `UpdateLeavePolicyRequest` carry the four plus `multiLevelApprovalEnabled`.
- `types/holidays`, `services/holidays-service`, `hooks/holidays`: the organisation's holiday
  calendar (`Holiday`, one per date; `listForYear`, `get`, `create`, `update`, `remove`) and
  working week (`WorkingWeek`, `DayOfWeek`, `DAYS_OF_WEEK`; `getWorkingWeek`,
  `updateWorkingWeek`). Keys under `holidaysKeys` (`['holidays']`); every mutation invalidates
  the prefix.

Additive; nothing existing changes shape.

## [v8.20.0] - 2026-09-20

NCR traceability: the client half of backend #846 (ClickUp 14zdkkvrfek). An NCR hangs off
an inspection and an inspection belongs to a project, and both now say so.

- `types/inspection`: `Ncr` gains `inspectionNumber`, `inspectionTitle`, `projectId` and
  `projectName`; `InspectionDefect` gains `inspectionId`, `inspectionNumber`,
  `inspectionTitle`, `projectId` and `projectName`. All optional, filled by the backend
  through the inspection, never from a client value.
- `services/ncr-service`: `NcrListParams.projectId`, matching every report whose
  inspection belongs to that project.

Additive.

## [v8.19.0] - 2026-09-20

Document reversals: the client half of echno-backend#835 (ClickUp 86d49nm6d). Site transfers,
purchase orders and goods received notes are reversed with approval, never deleted: the person
who raised the document asks, an administrator or project manager approves or rejects with a
reason, and on approval the server writes one correcting ledger entry per balance row so every
affected store returns to what it held before. The document stays, marked reversed and linked to
the request both ways.

- `types/document-reversals`: `DocumentReversal` with a non-strict `parseDocumentReversal`,
  `DocumentReversalEligibility` with `parseDocumentReversalEligibility`,
  `CreateDocumentReversalRequest` and `RejectDocumentReversalRequest` with their serializers,
  and the `ReversibleDocumentType` and `DocumentReversalStatus` enums with labels and badge
  colours.
- `services/document-reversals-service` against `/document-reversals/web`: `request`,
  `getAllPaginated(pageNo, pageSize, status?)` returning `PagedDocumentReversals`, `getById`,
  `getByDocument`, `getEligibility`, `approve`, `reject`, `cancel`.
- `hooks/document-reversals`: `documentReversalKeys`, `useDocumentReversalsPaginated`,
  `useDocumentReversal`, `useDocumentReversalsByDocument`, `useDocumentReversalEligibility`,
  `useRequestDocumentReversal`, `useApproveDocumentReversal`, `useRejectDocumentReversal`,
  `useCancelDocumentReversal`. A decision invalidates the reversal, site-transfer,
  purchase-order, GRN, material and ledger caches.
- `SiteTransferStatus.reversed` and `PurchaseOrderStatus.reversed`, with labels and badge
  colours; `InventoryTransactionType.reversal`.
- `SiteTransfer`, `PurchaseOrder` and `GoodsReceivedNote` gain an optional `reversalId`, the
  approved request that undid them, parsed non-strictly.

Additive. The status endpoints refuse `REVERSED` from a payload; only the reversal service
writes it.

## [v8.18.0] - 2026-09-20

Mark for Team audit fields: the client half of echno-backend#839 (ClickUp 86d45jzpa). A
supervisor marking attendance for a subordinate is no longer asked for the subordinate's
selfie, and their own position is measured against the site's geofence when the entry is
created, with a 422 naming the distance when they are outside it. What the server accepted
is stored beside the punch.

- `types/attendance`: `ClockEvent` gains `recordedByName`, `recordedByLatitude`,
  `recordedByLongitude`, `recordedByDistanceMeters` and `recordedAt` (UTC). The recorder
  position and distance are set only on a punch marked for somebody else; `recordedByName`
  follows `recordedById` on every punch. All optional, parsed non-strictly by both
  `parseClockEvent` and the attendance service's own parser, and never defaulted.
- `clockEventToJson` round-trips `recordedAt` as a naive local date-time like `verifiedAt`.

Additive. The check-in and clock-event requests already carry `location`; on a request made
for somebody else the backend now reads it as the supervisor's position, so a client marking
for the team has to send it.

## [v8.17.0] - 2026-09-20

Project and indent summaries: the client half of backend #836, which added the counts the
list screens render to the summary projections. `GET /project/web/summary` and
`GET /indents/web/summary` have been on the backend since #615; the grid and the list could
not move because the projections lacked those counts, and the two list-cache predicates
would have crashed on a page-shaped cache entry.

- `types/project`: `ProjectSummary`, `ProjectSummaryPage`, `parseProjectSummary`
  (non-strict). Every scalar of `Project` plus `memberCount` and `taskCount`; no
  `members`, `tasks` or `attachments`.
- `types/indents`: `IndentSummary`, `IndentSummaryPage`, `parseIndentSummary` (non-strict).
  The indent without its lines, with `itemCount` and `convertedItemCount` in their place;
  `createdBy` keeps the `{ id, name }` shape of `Indent`.
- `types/organization`: `OrganizationSummary` gains the optional `employeeCount`,
  `projectCount` and `logoUrl` the summary list now returns.
- `services`: `projectService.getSummaries({ pageNo, pageSize, search })` and
  `indentsService.getSummaries(pageNo, pageSize)`, both returning the page envelope.
- `hooks/project`: `projectKeys.summaries()`, `projectKeys.summary(params)`,
  `useProjectSummaries(params)`. `hooks/indents`: `indentsKeys.summaries()`,
  `indentsKeys.summary(pageNo, pageSize)`, `useIndentSummaries(pageNo, pageSize)`.
- The `isProjectListCache` and `isIndentListCache` predicates exclude `summary`, and every
  mutation that changes a row or a count (project create, update, delete, add and remove
  employee; indent create, update, delete; every indent-item mutation) invalidates the
  summary prefix.

Additive; `useProjects`, `useIndentsPaginated` and `useOrganizations` are unchanged.

## [v8.16.0] - 2026-09-20

Organization summary: the client half of `GET /organization/web/summary` (backend #615,
ClickUp 86d466j5v). The full `OrganizationDto` carries every project of the organization,
each with its team, tasks and attachments, so the organization picker was pulling the whole
tenant per organization to render a name. The summary is the scalar half only.

- `types/organization`: `OrganizationSummary` and `parseOrganizationSummary` (non-strict).
  Every field is also on `Organization` with the same type, so a full `Organization` is
  assignable to an `OrganizationSummary`; the summary has no `employees`, `projects`,
  `attachments` or derived `logo`.
- `services/organization-service`: `getAllSummaries()`.
- `hooks/organization`: `organizationKeys.summaries()` (`['organizations', 'summary']`,
  under the root so every `organizationKeys.all` invalidation reaches it) and
  `useOrganizationSummaries()`. `useCreateOrganization` invalidates the summary list;
  `useDeleteOrganization` filters the deleted id out of it.

Additive; `useOrganizations` and `getAll` are unchanged for the screens that count members
or projects or render the logo attachment.

## [v8.15.0] - 2026-09-20

Toolbox Talks: the client half of the reference module the contributor guide is built
around (`MODULE_TOOLBOX_TALKS`, backend #832, ClickUp 14zdkkvrjf4). The domain was
generated with `bun run scaffold:domain toolbox-talks` and grown one commit per tutorial
chapter, so the history reads as the guide does.

- `types/toolbox-talks`: `ToolboxTalk`, `ToolboxTalkAttendee`, `ToolboxTalkStatus`
  (`DRAFT`/`RECORDED`), `CreateToolboxTalkRequest`, `UpdateToolboxTalkRequest`,
  `ToolboxTalkAttendeesRequest`, `ToolboxTalkListParams`, `ToolboxTalkPage`; the parsers
  `parseToolboxTalk`, `parseToolboxTalkAttendee` and `parseToolboxTalkPage` (non-strict; an
  unknown status reads as a draft, a malformed attendee row is dropped).
- `services/toolbox-talks-service`: every operation of the `/toolbox-talks/web` twin: `list`
  (project, date range, status, paging), `get`, `create`, `update`, `addAttendees`,
  `removeAttendee`, `record`, `getPhotos`, `presignPhotos`, `registerPhotos` (the
  presigned-upload path keyed on the talk), `downloadPdf` and `pdfPath`.
- `hooks/toolbox-talks`: `toolboxTalksKeys` (list, detail, photos), `useToolboxTalks`,
  `useToolboxTalk`, `useToolboxTalkPhotos`, and the mutations `useCreateToolboxTalk`,
  `useUpdateToolboxTalk`, `useAddToolboxTalkAttendees`, `useRemoveToolboxTalkAttendee`,
  `useRecordToolboxTalk`, `useRegisterToolboxTalkPhotos`, each invalidating the domain prefix.
- `etc/backend-request-fields.json` refreshed from the backend snapshot that carries the new
  endpoints; the request contract check covers the module's write calls.

Additive; nothing existing changes.

## [v8.14.0] - 2026-09-19

Employee: a newly created employee must have a reporting manager (ClickUp 14zdkkvrf25,
backend #823). The one exception is the first employee of an organization with no active
employee yet, which the request shapes express as an explicit `managerId: null`.

- `types/invitation`: `GenerateInviteCodeRequest.managerId` is now required (`number | null`);
  `generateInviteCodeToJson` sends it when set and omits it for `null`. The invite is where the
  manager is chosen, and the backend refuses a code minted without one for any organization that
  already has an active employee.
- `types/employee`: new `JoinOrganizationRequest` (`managerId: number | null`, optional
  `status`) for the administrative join.
- `services/employee-service`: `joinOrganization` accepts a `JoinOrganizationRequest` as its
  third argument; the bare `EmployeeStatus` form is kept and maps to `managerId: null`, so it now
  only succeeds for the first employee of an organization.

Existing callers that build a `GenerateInviteCodeRequest` literal must add `managerId`; the
compiler points at each one.

## [v8.13.0] - 2026-09-14

Organization: the per-organization dataset-consent flag (backend #792), the written consent
that gates the export of inspection evidence into the construction image dataset.

- `types/organization`: `DatasetConsent`, `DatasetConsentUpdateRequest`, `parseDatasetConsent`
  (absent flag reads as false, the backend default), `datasetConsentUpdateToJson`.
- `services/organization-service`: `getDatasetConsent`, `setDatasetConsent`
  (`GET`/`PUT /organization/web/{id}/dataset-consent`, system-admin only).
- `hooks/organization`: `organizationKeys.datasetConsent`, `useDatasetConsent` (with an
  `enabled` gate so non-admin screens skip the request) and `useSetDatasetConsent`, which
  writes the stored flag into the cache on success.
- `types/inspection/observation`: `CreateObservationRequest.spatialNodeId` accepts `null`
  (explicit no-node, as the backend declares it); the `spatialNodeId` contract is documented on
  both request shapes: `undefined` omits the field, and a review can move but not clear the node.

## [v8.12.0] - 2026-09-14

- `types/inspection/observation`: evidence refs require a safe integer attachment id.

## [v8.11.0] - 2026-09-13

Billing: the plan catalog, the organization's subscription and feature access, and the
Razorpay checkout / mandate contract (Payments Phase 2, spec
`echno-backend/docs/specs/2026-08-26-payment-integration-razorpay.md` section 9.1).

- `types/billing`: `Plan`, `PlanFeature`, `Feature`, `Subscription` (status enum incl.
  `PAST_DUE`, provider fields defaulting to `NONE` when the backend does not send them),
  `FeatureAccessResult`, `BillingProviderInfo`, `CheckoutSession`, `Mandate`,
  `BillingEventSummary`, the request shapes, non-strict parsers, and the AFA-cap helpers
  (`planCycleAmountPaise`, `exceedsAfaCap`, `DEFAULT_AFA_CAP_PAISE`, `PRE_DEBIT_NOTICE_HOURS`).
- `services/billing-service`: plans, current subscription and history, feature access,
  create / change-plan / cancel, provider info, checkout session, verify, mandate, events.
  The provider, checkout, mandate and events paths are the Phase 2 backend surface and are
  listed as such in `etc/request-contract.md` until the backend publishes them.
- `hooks/billing`: `billingKeys`, `usePublicPlans`, `usePlan`, `useCurrentSubscription`,
  `useSubscriptionHistory`, `useFeatureAccess`, `useBillingProvider` (resolves to
  `BILLING_NOT_CONFIGURED` on any failure, so checkout is enabled only on a positive answer),
  `useMandate`, `useBillingEvents`, `useEntitlements`, and the mutations
  `useCreateCheckoutSession`, `useVerifyCheckout`, `useCreateSubscription`, `useChangePlan`,
  `useCancelSubscription`, each invalidating the billing namespace and the enabled-module set
  through `invalidateEntitlements`.

## [v8.10.1] - 2026-09-13

- `types/bim`: an unrecognised version or job status now parses to `UNKNOWN` instead of
  `UPLOADED` / `QUEUED`, so a new backend state is never treated as in progress or polled
  without end. `parseBimBoundingBox` rejects null and empty coordinates instead of reading
  them as zero.
- `hooks/bim`: `useMergeBimElement` also invalidates the replacement element.

## [v8.10.0] - 2026-09-13

BIM: models, versions, import jobs, elements and tiles of the `MODULE_BIM` module.

echno-backend's `modules/bim` (design note `echno-roadmap/bim/bim-ingestion-viewer-element-identity.md`)
serves one surface at `/api/v1/bim` with permissions `bim.view` and `bim.manage`. An IFC is
uploaded through a presigned PUT (attachment owner `BIM_MODEL`, 1 GB cap), imported by the
worker into per-storey glTF tiles and an element table, and its spatial containment proposed
into the QA/QC site structure. An element keeps its IFC GlobalId across versions and bridges to
the ELEMENT-level spatial node it became through `spatialNodeId`.

- `types/bim`: `BimModel`, `BimModelVersion` (`BimVersionStatus`), `BimImportJob`
  (`BimImportJobStatus`, `isBimJobActive`), `BimElement` with `BimBoundingBox` and
  `BimElementPage`, `BimTileManifest` with one presigned url per storey plus coarse and
  unassigned, `BimHierarchyProposal` down to `ProposedBimElement` with
  `BimHierarchyConfirmResult`, `BimSourceUpload`, the request types and their `*ToJson`
  serializers, `BIM_SOURCE_MAX_BYTES`. Parsers are non-strict.
- `services/bim-service`: `bimService` covering every route of the surface, plus
  `findElementByGlobalId`, which pages a storey (or the model) because the backend has no
  by-GlobalId route.
- `hooks/bim`: `bimKeys`; `useBimModels`, `useBimModel`, `useBimModelVersion`,
  `useBimImportJobs`, `useBimImportJob` (polls every 3 s while QUEUED or RUNNING, stops at DONE
  or FAILED; `bimJobRefetchInterval` is exported for tests), `useBimElements`, `useBimElement`,
  `useBimElementByGlobalId`, `useBimTiles` (stale a minute before the urls expire),
  `useBimHierarchyProposal`; mutations `useCreateBimModel`, `usePresignBimSource`,
  `useRegisterBimSource`, `useEnqueueBimImport`, `useRegenerateBimHierarchyProposal`,
  `useConfirmBimHierarchy` (also invalidates the project's spatial tree), `useMergeBimElement`.
- `etc/backend-request-fields.json` refreshed from the backend document that carries the
  BIM routes.

## [v8.9.0] - 2026-09-13

Observation: a finding from any source with a persistent id ahead of the human decision.

echno-backend#778, #780 and #781 (spec `docs/specs/2026-09-12-qaqc-observation.md`) added the
`Observation` entity to the inspections module. A person, the compliance model, a drone, a robot
or a fixed camera records the same row; the source is metadata. Machine findings land pending and
a reviewer accepts, modifies or rejects them, linking the record they become (a check item
result, a defect, an inspection). Human observations are created accepted; failed check items,
defects and NCRs raised through the existing forms now carry an implicit one.

- `types/inspection/observation`: `Observation`, `ObservationSource`, `ObservationReviewStatus`,
  `ObservationOutcomeKind`, `ObservationDecision` with labels and parsers, `parseObservation`,
  `observationAttachmentIds`, `isObservationPending`; `CreateObservationRequest` /
  `createObservationToJson`; `ReviewObservationRequest` with `ObservationReviewChanges` and the
  `ObservationOutcomeRequest` union, `reviewObservationToJson` and `hasObservationChanges`.
  The serializer refuses a rejection without a note and a modification without a change before
  the round trip, matching the backend's 400s.
- `InspectionDefect.observationId` and `Ncr.observationId`, the reverse links.
- `inspectionDefectRequestToJson` is now exported (the review outcome reuses it).
- `observationService`: `list` (paged, filtered by project, review status, source, inspection,
  spatial subtree, dates), `getById`, `create`, `review`, `getEvidence`, `presignEvidence`,
  `registerEvidence`. The machine intake endpoint is not wrapped; it is for service accounts.
- `hooks/inspection`: `useObservations`, `useObservation`, `useObservationEvidence`,
  `useCreateObservation`, `useReviewObservation`, with `observationKeys`. Mutations invalidate
  the observations, the event log, the inspection touched and the NCR lists where the outcome
  made a defect.

## [v8.8.0] - 2026-09-12

The inspection ontology as data: trades and element types as organization catalogues.

echno-backend#769, #777 and #779 (spec `docs/specs/2026-09-12-qaqc-ontology-as-data.md`)
replaced the fixed `InspectionTrade` enum with a seeded, organization-extensible trade catalogue,
added an element type catalogue on the same pattern, and gave checklist templates an
applicability filter. The sixteen shipped trades carry the same wire strings they always did;
five new ones (`tiling`, `painting`, `ceilings`, `doors-windows`, `fire-systems`) ship with
starter checklists, and an organization defines its own without a release.

- `InspectionTrade` is now a `string` slug type, with the sixteen legacy codes kept as named
  constants on the `InspectionTrade` object (`InspectionTrade.REINFORCEMENT` still works) and as
  the `LegacyInspectionTrade` union. `parseInspectionTrade` accepts any well-formed slug.
  `inspectionTradeLabels` and `inspectionTradeOrder` are typed over the legacy union;
  `inspectionTradeLabel(code, name?)` labels any slug; `isLegacyInspectionTrade` narrows.
- `types/inspection/trade`: `OrgTrade`, `TradeCatalogueEntry`, `OrgElementType`,
  `ElementTypeCatalogueEntry`, their parsers, `CreateTradeRequest` / `UpdateTradeRequest` /
  `CreateElementTypeRequest` / `UpdateElementTypeRequest` and serializers, `groupCatalogueRows`,
  `catalogueGroupLabel`, `templateApplies`.
- `Inspection` and `ChecklistTemplate` gain optional `tradeId`, `tradeName`, `tradeGroup`;
  `ChecklistTemplate` also `applicableElementTypes` and `applicableProjectTypes`. The create and
  update requests accept `tradeId` beside `trade`; `ChecklistTemplateRequest.trade` is optional
  (either it or `tradeId`) and carries the applicability lists. `InspectionListParams.tradeId`.
- `tradeService` and `elementTypeService`: `list(includeInactive)`, `catalogue()`, `create`,
  `update`. `checklistTemplateService.getApplicable({ elementType, projectType })`.
- `hooks/inspection`: `useOrgTrades`, `useTradeCatalogue`, `useCreateTrade`, `useUpdateTrade`,
  `useOrgElementTypes`, `useElementTypeCatalogue`, `useCreateElementType`,
  `useUpdateElementType`, `useApplicableChecklistTemplates`, with `tradeKeys`, `elementTypeKeys`
  and `checklistTemplateKeys`.

Breaking in type only: `InspectionTrade` is no longer an enum, so an exhaustive `switch` over it
needs a default branch, `Record<InspectionTrade, string>` is now `Record<string, string>`, and
`ChecklistTemplate.trade` may be unset on a live row (the column is nullable since the catalogue;
`tradeId` always resolves). Backend contract record and public API snapshot regenerated.

## [v8.7.0] - 2026-09-12

Reinspection attempts and the inspection event log.

echno-backend#771, #774 and #776 (spec `docs/specs/2026-09-12-qaqc-reinspection-audit-log.md`)
gave the NCR lifecycle two records it lacked. A `Reinspection` row ties an NCR or a resolved
defect to the new inspection that re-checks it and stores the outcome, numbered per NCR so the
count of rows is the number of times the work went back. An append-only `InspectionEvent` log
records who changed what and when, with the changed fields as a before and an after, across
inspections, check items, defects, NCRs and reinspections.

- `types/inspection`: `Reinspection`, `ReinspectionOutcome` (`pending | passed | failed` on the
  wire), `ScheduleReinspectionRequest`, `ReinspectionOutcomeRequest` and their serializers;
  `passedReinspections` and `hasPendingReinspection`. `InspectionEvent` with its subject and
  actor types (upper case on the wire, so string unions rather than enums), `inspectionEventChanges`,
  `inspectionEventEmployeeId` and `inspectionEventTypeLabel`.
- `VerifyNcrRequest` extends `NcrRemarksRequest` with an optional `reinspectionId`;
  `ncrService.verify` takes it and `verifyNcrToJson` sends it. The backend answers 400 when the
  attempt is another NCR's or has not passed.
- `reinspectionService`: `getByNcr`, `getById`, `scheduleForNcr`, `scheduleForDefect`,
  `recordOutcome`. `inspectionEventService`: `getByInspection`, `getByNcr`, `query`, each
  returning a `PagedInspectionEvents` envelope.
- `hooks/inspection` (new subpath `@tornotron/echno-core/inspection/hooks`):
  `useReinspectionsByNcr`, `useReinspection`, `useScheduleReinspectionForNcr`,
  `useScheduleReinspectionForDefect`, `useRecordReinspectionOutcome`, `useInspectionEvents`,
  `useNcrEvents`, `useInspectionEventQuery`, with `reinspectionKeys` and `inspectionEventKeys`.
  The mutations also invalidate the `['ncrs']` and `['inspections']` detail and list shapes
  the console keys by, exported here as `ncrKeys` and `inspectionKeys`.

Additive. The spec's `NcrDto.reinspections` summary did not land on the backend, so `Ncr` has no
such field; read the attempts with `useReinspectionsByNcr`.

## [v8.6.0] - 2026-09-12

A project's site structure, and the spatial reference on inspection entities.

echno-backend#768, #773 and #775 added the `Building > Floor > Zone > Element` tree under
`/project/{projectId}/spatial` and gave inspections, defects and check items a nullable
`spatialNodeId` with a `spatialPath` breadcrumb (spec
`docs/specs/2026-09-12-qaqc-spatial-hierarchy.md`). This carries the contract across:

- `types/spatial`: `SpatialLevel`, `SpatialNode`, `SpatialTreeNode`, `SpatialPathSegment`,
  the create/update/move/import request types, their serializers and non-strict parsers,
  plus `formatSpatialPath` and `childSpatialLevel` for pickers and breadcrumbs.
- `spatialService`: tree, node, create, update, move, archive, restore and bulk import.
- `hooks/spatial`: `useSpatialTree`, `useSpatialNode` and one mutation hook per write, each
  invalidating the project's spatial prefix.
- `Inspection`, `InspectionDefect` and `InspectionCheckItem` gain optional `spatialNodeId`
  and a `spatialPath` array (empty when unset); the matching requests accept `spatialNodeId`.
  `InspectionListParams.spatialNodeId` filters a list to a node's subtree.

Additive: the free-text `location` fields stay as the fallback and nothing existing changed.

## [v8.5.0] - 2026-09-12

The module registry descriptor.

`types/module`, `moduleService` and `hooks/module` for `GET /modules/web` and
`/modules/web/enabled` (echno-backend#747): the descriptor a pluggable frontend module
publishes, parsed non-strictly, with a malformed list reported as a failed parse rather
than as zero modules.

## [v8.4.0] - 2026-09-08

The storekeeper role can be named.

echno-backend#650 added `store-keeper` to the backend's `OrgRole`, and echno-backend#727 gave it
94 grants across the stores workflow. This carries the member across so the console can label it
and its permission helpers answer for it, rather than falling back to the raw wire string.

Additive: no existing member changed, and nothing that reads `OrgRole` needs updating.

## [v8.3.0] - 2026-09-07

The project attendance listing can ask for the days that were held.

echno-backend#712 added two optional query parameters to
`GET /attendance/web/project/{projectId}`: `requiresApproval`, the
`requiresGeofenceApproval` flag, and `approvalStatus`, which is the only way to ask for the days
that have already been decided. `attendanceListParamsToQuery` emitted `date`, `status`, `search`,
`page` and `size`, so neither could be sent from here and no client could offer the filter.

`requiresApproval` is the one that earns its place. A check-in creates every record `PENDING` and
nothing moves it until somebody decides, so `approvalStatus=PENDING` matches nearly the whole
table: on the backend's seeded integration-test day it returns 8 rows of 9, where `requiresApproval`
returns 2. They stay two independent parameters rather than one four-valued enum so that "held, and
already approved" remains askable, and a caller that collapses them into a single control gives
that up.

Neither is the approval queue. `GET /attendance/web/pending-approvals` (v8.2.0) is the caller's own
queue, self-excluding and capped. This pair is one site on one date, paged, and shows every held day
whoever is expected to decide it.

`requiresApproval` is compared against `undefined` rather than tested for truth, because `false` is
a filter in its own right: it asks for the ordinary days, and a truthiness test would drop it and
return the unfiltered list under a filter the user had set.

### Added

- **`AttendanceListParams.requiresApproval`** (`boolean`) and
  **`AttendanceListParams.approvalStatus`** (`'pending' | 'approved' | 'rejected'`), both emitted by
  `attendanceListParamsToQuery` only when set, so an existing caller sends exactly the request it
  sent before. `approvalStatus` is mapped to the backend's SCREAMING_SNAKE_CASE enum on the way out.
- **`AttendanceApprovalStatus`**, the approval-state union named at last. `Attendance.approvalStatus`
  had it written inline; it is now the same exported type the new filter takes.

## [v8.2.1] - 2026-09-07

The invite code parses again.

`ProjectInviteCodeDto.code` is an `int` on the backend, so Jackson writes a JSON number, and
`docs/openapi.json` records it as `"type": "integer", "format": "int32"`. The wire schema here
asked for `z.string().nullish()`, which accepts a string, `null` or `undefined` and nothing else.
So `parseInvitation` threw on every real payload, `safeParseInvitation` turned the throw into
`ApiError('Failed to process invitation data. Please try again.', 422)`, and both
`invitationService.generateCode()` and `invitationService.getByOrganization()` failed for reasons
that had nothing to do with the request. The defensive `String(raw.code)` further down was written
for exactly this case and was unreachable, because the schema ran first. `validateCode()` was
unaffected: it builds its `Invitation` by hand from the organization the backend returns.

The unit test passed throughout because it fed `code: 'ABC123'`, a shape the backend does not send.

The schema now accepts a string or a number and leaves the domain type a `string`, which is what
both clients already use and where the backend contract is heading: echno-backend#699 has the
five-digit integer under discussion for widening to an opaque string, and this parses that too
without a further change. A union rather than `z.coerce.string()`, because coercion would also
accept an object and stringify it to `'[object Object]'`, which is the silently fabricated value
the validation boundary exists to prevent.

### Fixed

- **`Invitation.inviteCode`** parses the numeric `code` the backend sends today. The old schema
  accepted a string and rejected a number, which is the one shape the backend actually produces, so
  every payload failed. A string still parses, which is what the widened code will be.

## [v8.2.0] - 2026-09-06

An attendance approver can find what is waiting on them.

A day marked from outside a project's geofence has been routed to a named person since
echno-backend#681, and the decision has worked since. Finding the record has not: the two listings
are a project on one required date and one employee over a range, so an approver with people on
several sites had to guess a site and a day, and a day held last week was invisible to anyone not
already looking for it. echno-backend#692 adds the queue and its count; this makes them reachable.
Additive.

Neither method takes an approver. A queue is the caller's own and the server resolves it from the
session, which is the correction echno-backend#683 made to the leave pair for the same reason: an
id on the query string under a role-only guard let an administrator read a colleague's queue while
the line managers a chain is actually built from could read none of their own.

The count is a second request rather than the length of the first. The listing is capped server
side, so past the cap its length stops being the count, and a badge read off it would understate a
queue exactly when it is worth reading.

### Added

- **`attendanceService.getPendingApprovals()`**, the attendance days awaiting the signed-in
  caller's decision, newest day first. `GET /attendance/web/pending-approvals`.

- **`attendanceService.getPendingApprovalsCount()`**, the same set counted by the server, for a
  badge. `GET /attendance/web/pending-approvals/count`.

- **`useAttendancePendingApprovals()` and `useAttendancePendingApprovalsCount()`**, the query
  hooks over the two, keyed by **`attendanceKeys.pendingApprovals()`** and
  **`attendanceKeys.pendingApprovalsCount()`**. Neither takes an argument and neither is ever
  disabled: there is no id to wait for. The count's key sits under the queue's, so invalidating
  the queue refreshes the number beside it.

### Changed

- **`useApproveAttendance` invalidates the approval queue** when a decision lands. The record has
  left the queue and the badge has to drop; whether it left is the server's answer, so the caches
  are invalidated rather than patched.

## [v8.1.0] - 2026-09-06

The three people on a payment voucher become something the server can be asked about.

`GET /finance/construction-payments/web` grew `employeeId`, `verifiedBy` and `raisedBy` in
echno-backend#655, which closed echno-backend#638. This makes them reachable. Additive: a caller
that names none of them sends the same request it sent before.

The listing is the one echno-backend#638 was filed about. It returns a Spring `Page` whose default
is twenty rows, and `getAll` unwraps the envelope, so the array it returns is one page and its
length says nothing about how many vouchers exist. Anything narrowed or counted over that array
answers a different question from the one it appears to, and a short result reads as a complete
answer. `echno-web`'s payments screen does exactly that today for its `verifier` filter, which is
why the parameter matters more than a convenience: it moves the question to the side that can
answer it.

### Added

- **`ConstructionPaymentListParams.employeeId`**, the employee a voucher was paid to. An
  **employee** id, set from the creation payload beside `vendorId`, `subContractId` and
  `labourId` and selected by `payeeType`.

- **`ConstructionPaymentListParams.verifiedBy` and `.raisedBy`**, the accounts that verified and
  raised a voucher. **User** ids, stamped from the session, the same ids the response returns
  beside `verifiedByName` and `raisedByName`.

  The two kinds are not interchangeable and nothing on the wire will say so. On a fresh database
  the user and employee sequences run in lockstep, so a caller that crosses them gets the right
  rows under the right name by coincidence, until enough rows exist on one side to push the
  sequences apart. Each field says which kind it takes, and the tests send three distinct values
  so a transposition is caught rather than returning a plausible list of somebody else's vouchers.

### Changed

- **`getAll` documents that it returns one page rather than the register**, and points a caller at
  the parameters instead of at filtering the result. The behaviour is unchanged; what it returned
  was already one page.

## [v8.0.0] - 2026-09-06

An approval queue is the caller's own. Sixth entry in the shape closed by
echno-backend#589, #599, #607, #631 and #635, filed as echno-backend#683.
`GET /leave-requests/web/approver`, `GET /leave-requests/web/pending-approvals`, its count, and
`GET /leave-approvals/web/can-approve` each took the employee to answer about as a query
parameter, under a guard that only asked whether the caller held the system-admin or hr-admin
role. The guard checked a role, the query read a number the caller sent, and nothing tied the two
together. An administrator read any colleague's queue by asking for it, and the line managers an
approval chain is actually built from could not read their own at all.

The backend now reads the approver from the session, so there is nothing left for a client to
send. Breaking because four published service methods lose a parameter.

### Changed

- **`leaveService.getApproverRequests()`, `leaveService.getPendingApprovals()` and
  `leaveService.getPendingApprovalsCount()` take no arguments.** Each dropped its `approverId`,
  and none of the three sends a query object at all now. A queue and its count are the signed-in
  caller's own, so naming an approver was either redundant or a way to read somebody else's.

- **`leaveService.canApprove(requestId)` takes only the request.** The `employeeId` second
  argument is gone and no longer rides on the query string. This is the check a client makes
  before drawing an approve button, so it answers about whoever is signed in. Asking about
  another employee is a question no client has needed, and it let one employee probe another's
  place in an approval chain.

- **`useApproverRequests`, `usePendingApprovals`, `usePendingApprovalsCount` and `useCanApprove`
  keep their arguments and stop sending them.** The id is now the cache key and the enable gate,
  nothing more, so two employees on one device do not share an entry and the query does not fire
  before the employee resolves. Hook callers get no compile error, which is the part to check by
  hand: a screen that passed a colleague's id to read that colleague's queue now silently reads
  the signed-in caller's. Passing anything but the signed-in employee's own id is meaningless
  after this release.

  The same applies to `useCanApprove`. The backend is the authority on who may approve, not the
  client's reading of a job title, because an approval chain is built from the employee's
  management line and a supervisor with no administrative role can hold the decision.

### Added

- **Tests that pin the outgoing request** for all four calls. A green `tsc` does not catch a
  regression here: a query object assembled key by key, or a parameter reintroduced with a
  default, compiles cleanly while still putting the id on the wire. Every one of them fails
  against v7.0.0.

## [v7.0.0] - 2026-09-06

An issue's priority reaches a column, and comes back. This closes echno-core#57: the request
contract has **no findings left**, from 66 when the check first ran.

`priority` was a free-form `string` on both issue request interfaces for as long as the backend
had nowhere to put it. echno-backend#677 gave `Issue` a nullable `priority` column with a closed
set of values, a `case` on the partial-update switch, and the field on both response DTOs, so the
type is closed here too and the read side carries it back.

Breaking because narrowing an optional field's type is a break: a caller passing `'medium'` as a
bare string now has to pass `IssuePriority.medium`. Nothing in `echno-web` sends the field yet,
which is its own gap and is filed separately.

### Added

- **`IssuePriority`** (`low`, `medium`, `high`, `critical`), with `getIssuePriorityLabel`,
  `getIssuePriorityColor` and `issuePriorityFromString`. The values match the backend's wire
  representation, the same arrangement as `IssueStatus` and `IssueType`.

- **`Issue.priority`**, parsed from the response. Optional, because the column is nullable with no
  default: an issue raised before the column existed, or raised without one, has none, and reading
  that as a priority would put a value on screen nobody chose. An unrecognised value is refused
  rather than passed through.

  The read side is what decides whether a settable field is a feature or a write-only one.
  Material `category`, `status` and `trend` were deleted rather than built precisely because no
  response DTO could carry them back.

### Changed

- **`CreateIssueRequest.priority` and `UpdateIssueRequest.priority` are `IssuePriority`** rather
  than `string`. The update field also accepts `null`, which clears the priority. That asymmetry
  is the backend's: the column is nullable, so an explicit null is applied there, while `type` and
  `status` refuse one with a 400.

### Fixed

- **The request-contract pass answers from a body's declared type only while nothing writes to
  it.** The parameter-type fallback added in v6.0.0 is the right answer only while the object
  leaves the service unchanged. A service that set a key on the parameter before posting it would
  put a name on the wire the interface does not carry, and the pass would have reported that call
  as checked. No service does that today, so the coverage account does not move.

## [v6.0.0] - 2026-09-06

The last three findings on echno-core#57, and the end of the register. Two of them were calls
addressing paths no controller publishes, which is what makes this a major: removing a published
method is a compile break even when the method could never have worked. The third is a key that
was being sent twice and read once.

The check itself also learned to read eleven call sites it used to give up on, taking the
uncheckable list from seventeen to six. None of the eleven was sending a wrong name.

### Removed

- **`employeeService.create` and `useCreateEmployee`**, along with `CreateEmployeeRequest` and
  `createEmployeeToJson`.

  The method posted to `/employee/web`, where `EmployeeControllerWeb` has its plain
  `@PostMapping` commented out, so the path routes to nothing. The hook never called it: it threw
  and told the caller to use `useJoinOrganization`. So nothing changes behaviourally, and
  `joinOrganization` remains the employee create this package can reach.

  A direct create does exist on the non-web prefix. It is not a drop-in replacement: it names the
  organization by `organizationName` rather than deriving the tenant from the token, and it is
  gated on Keycloak authorities rather than the org-role expressions the rest of the console uses.
  The serializer's field names had never been compared with it either, and four of them
  (`qualification`, `organizationId`, `skills`, `experience`) are not fields of
  `EmployeeCreationDto` at all. Whether a web create should exist is echno-backend#675.

- **`issueCommentService.update` and `useUpdateIssueComment`**, along with
  `UpdateIssueCommentRequest` and `updateIssueCommentToJson`.

  The method patched `/issues/comments/web/{id}`, which was never written. Neither issue-comment
  controller publishes a PATCH or a PUT and `IssueCommentService` has no update method, so a
  comment can be posted and deleted and nothing else. Both were already marked `@internal` with a
  note that they 404. Whether a comment should be editable, and who may edit one, is
  echno-backend#676.

Both were checked against the controllers' own mapping annotations rather than by calling them. A
path Spring does not route answers 401 behind Spring Security exactly as a real path does for an
unauthenticated caller, so a status code cannot tell a missing endpoint from a present one.

### Changed

- **A leave request no longer names its employee in the body.**
  `LeaveRequestCreationDto` has no `employeeId` field;
  `LeaveRequestControllerWeb.createRequest` takes it as a `@RequestParam`, and its
  `@PreAuthorize` reads the same parameter. The value was going out twice and being read once.

  `employeeId` stays on `CreateLeaveRequestRequest` and is still required, because
  `leaveService.createRequest` reads it to build the query string. Nothing about a caller changes.

### Fixed

- **The request-contract pass reads eleven call sites it used to report as unreadable**, taking
  checked calls from 90 to 101 and the unreadable list from 17 to 6. It now follows a serializer
  that delegates to another one (the finance expense, receipt and journal modules share a body
  between create and update), reads the interface a body parameter is declared with when the call
  posts that parameter straight through (labour and two leave calls), unions the branches of a
  conditionally built body, renders a path helper such as `budgetBase(projectId)`, and ignores a
  `return` belonging to a callback rather than to the serializer.

  The six that remain are not a syntax gap. Two are a `FormData` the caller assembles, two post an
  array with no top-level field names, and two put their payload in a URL-encoded query parameter
  rather than in a body. `etc/request-contract.md` now says so, so the next reader does not
  rediscover it.

## [v5.3.0] - 2026-09-06

The materials totals, computed where the rows are. A console adding up the material list it holds
adds up at most 500 rows, because that is what `GET /materials/web` serves, so past the cap its
"Total Stock Value" was the value of 500 materials and its unit count was the units those 500
happened to be held in. Both failed short and neither said so. `echno-backend` now totals all of it
in the database; this is the client method for asking. Additive: one new service method, two new
types, one new hook, one new cache key.

### Added

- **`materialsService.getStockSummary(params)`** — `GET /materials/web/summary`, optionally scoped
  with `projectId`. Returns the value of the stock on hand, how many materials the figures cover,
  how many distinct units they are held in, and how many holdings the value could not price. Every
  figure is summed over the same scope: the organization, or one project.

  A payload missing any of them is refused with a 422 rather than reduced to the fields that did
  arrive. Every figure here is a total, and a total that reads zero because its field was absent is
  the failure the endpoint exists to remove. A 404 likewise surfaces as an error: it means no such
  project in this tenant, not a summary of zeroes.

- **`MaterialStockSummary`** and **`StockSummaryParams`** — the parsed summary and its scope
  options. `totalStockValue` coerces through the same `money` schema as every other decimal in the
  package. `unvaluedHoldingCount` is the caveat that travels with the value: non-zero means that
  many holdings carried no unit cost, so they sit in the total at the zero they hold and the total
  understates by whatever they are worth. It qualifies the figure; it does not withhold it.

- **`useMaterialStockSummary(params)`** — the hook, and **`materialsKeys.stockSummary(params)`**,
  its cache key. The scope is in the key, so a project's totals and the organization's never share
  an entry.

## [v5.2.0] - 2026-09-01

Site transfers become the two-step document echno-backend#660 made them. Creating a cross-project
transfer posts only the outbound leg, and the receiving project's stock does not move until
somebody there records what turned up. This package had no way to say any of that.

### Added

- **`siteTransfersService.receive(id, dto)` and `cancel(id, dto)`**, with `useReceiveSiteTransfer`
  and `useCancelSiteTransfer`. Neither payload carries an actor: who confirmed a delivery comes
  from the session, so a receipt is the caller's own statement.

  `allowOverReceipt` is omitted from the body unless the caller names it, rather than sent as
  `false`. An explicit false is somebody who read the figures and declined; a first attempt has
  been shown nothing.

- **`receivedQuantity` and `inTransitQuantity` on `SiteTransferItem`**, both read-only.
  `receivedQuantity` is `number | null` and the parser keeps the null rather than folding it to
  zero, because "nobody has confirmed this line" and "the lorry came empty" are different
  statements and only the absent field separates them.

- **`CANCELLED` on `SiteTransferStatus`.** The parser falls back to `PENDING` on an unrecognised
  status, so without the member a cancelled transfer read as one still in transit and a screen
  would go on offering to cancel it.

- **`getStatusHistory` and `useSiteTransferStatusHistory`**, over a new shared `types/history`
  module. `StatusTransitionSource` carries `SYSTEM` and `BASELINE` alongside the two a person
  makes, and `isPersonsChange` is what lets a screen tell them apart: a migration that corrected a
  status is not somebody's act, and rendering it as one attributes it to a colleague.

### Fixed

- **`isSiteTransferListCache` is an allowlist.** It matched everything under the namespace bar
  `detail`, and every caller maps over what it matches. The status trail is a page object, so it
  would have been handed to `.map` on the success path of a receipt.

## [v5.1.0] - 2026-09-01

The catalogue's own size, which nothing could ask for. `GET /materials/web` stops at 500 rows and
says so only in an `X-Result-Capped` response header; the console's API proxy rebuilds every
response and forwards `Content-Type` alone, so that header never reaches a browser. The only other
reader of the paginated endpoint, `getAllPaginated`, flattens the page envelope away. Between them
a screen showing "Total Materials" had no number to show but the length of an array. Additive: one
new service method, two new types, one new hook, one new cache predicate.

### Added

- **`materialsService.getPage(params)`** — `GET /materials/web/all` with the Spring page envelope
  kept. Same endpoint as `getAllPaginated`, and the difference is the whole point:
  `totalElements` is how many materials the catalogue holds, which no arithmetic over the returned
  rows can produce. A caller wanting only the number asks for `pageSize: 1`.

  A response without a page envelope is refused with a 422 rather than counted from its rows.
  Falling back to `content.length` would answer "how many materials are there" with the size of one
  page, which is the defect this reader exists to remove, and it would go unnoticed until the
  catalogue outgrew the page.

- **`PagedMaterials`** and **`MaterialsPageParams`** — the parsed envelope and its paging options.

- **`useMaterialsPage(params)`** — the query hook, keyed under `['materials', 'page', params]`.
  The same number also says whether a material list already on hand is complete, which is what any
  figure derived from those rows and presented as an organization-wide total depends on.

- **`isMaterialPageCache`** — internal predicate. The new cache holds an envelope, not an array, so
  the mutations invalidate it rather than patching it: adjusting `totalElements` by hand would be a
  client-side count of the catalogue by a longer route.

### Changed

- **`isMaterialListCache` now excludes the `page` key.** It matches by what a key is _not_, so a
  new shape under the `materials` namespace is matched by default, and the updaters it feeds call
  `.map` and `.filter` on whatever they match. Left alone, the first edit to any material would
  have thrown inside `onSuccess` against a `PagedMaterials`.

- **Creating, updating or deleting a material invalidates the page caches.** A create or delete
  moves the catalogue size; an update changes rows the envelope carries and that the existing patch
  cannot reach through it.

## [v5.0.0] - 2026-09-01

Fifteen findings off echno-core#57, taking the recorded count from **20 to 5**. Thirteen are keys
this package put on the wire that the endpoint receiving it has no field for, and two are call
sites addressing a real endpoint at a path no controller publishes.

Breaking in one place only, and only because a route cannot be corrected without it:
`leaveService.withdrawRequest` and `useWithdrawLeaveRequest` now take the employee id as well as
the request id. Everything else is a deprecation, so a caller passing one of the thirteen keys
still compiles and now sends a body the endpoint can read.

### Removed

- **`leaveService.withdrawRequest(requestId)` is now `withdrawRequest(requestId, employeeId)`**,
  and **`useWithdrawLeaveRequest` takes `{ requestId, employeeId }`** rather than a bare number.

  The old call posted to `/leave-requests/web/withdraw`, which no controller publishes, so every
  withdrawal 404'd. The mapping is `POST /leave-requests/web/employeeId/{employeeId}/withdraw`
  with `requestId` as a query parameter, and the employee id has to be in the path because
  `@PreAuthorize("@orgSecurity.isSelfOrHasAnyOrgRole(#employeeId, …)")` reads it from there. There
  is no way to send it without taking it. Checked against the controller's own mapping rather than
  by calling it: a path Spring does not route answers 401 behind Spring Security exactly as a real
  one does.

  The hook's balance invalidation is scoped to that employee now that the id is available, instead
  of emptying every employee's balances under the `leave/balances` namespace.

### Fixed

- **`employeeService.joinOrganization` reaches its endpoint.** It posted to
  `/employee/web/joinOrganization/{userId}/{organizationId}`, which is the shape the bare
  `/employee` controller publishes; `EmployeeControllerWeb` names both segments,
  `/joinOrganization/userId/{userId}/organizationId/{orgId}`. The method's own doc comment called
  this "the only employee-create code path the backend actually supports today", so it was worth
  getting right. It also now sends `{ status }`, which `EmployeeJoinOrgDto` marks required, with an
  optional third argument defaulting to `EmployeeStatus.active`. Adding the argument is not
  breaking.

### Deprecated

Thirteen request properties stay on their interfaces, optional and deprecated, and are no longer
serialized. Spring leaves `FAIL_ON_UNKNOWN_PROPERTIES` off, so each of them came back 200 with the
value discarded; nothing that worked stops working.

- **Organization `isActive`, on create and update.** The flag is being removed rather than wired
  up. `Organization.isActive` has two writers, both an unconditional `true`, and no reader anywhere
  in the backend; the column is nullable with no default, so every seeded row is `NULL` and any
  check would have to read `NULL` as active, leaving the flag meaningful only in a `false` case
  nothing can produce. Enforcing it would put a self-service lockout on the tenant behind
  `system-admin` and `hr-admin`, both roles inside the organization being locked out. Tenant
  suspension, when it is wanted, is the subscription record, which already carries the eight states
  a boolean cannot express.

- **Employee `gender`, `address`, `qualification`, `skills` and `experience`.** Real columns, on
  `User` rather than on `Employee`, and `PATCH /user/web/{id}` accepts all five under those exact
  names. The repair is to send them to the endpoint that already has them, which is a change in
  echno-web.

- **Employee `organizationId`.** Unlike the five above this one has no other home. An employee's
  organization is fixed at creation and the tenant filter derives it from the caller's token, so a
  backend reading this off the body would be honouring a tenant the caller named for themselves.

- **Material `openingStock`, `storageLocationId`, `projectId` and `unitCost`.** Present on creation
  and absent from `MaterialUpdateDto`, and the asymmetry is deliberate: the four position the single
  `OPENING_BALANCE` inventory transaction a material is created with, rather than being editable
  catalogue attributes. Correcting an opening balance is a stock adjustment, with its own endpoint
  and its own audit trail. The contract tool's hint that `unitCost` means `unit` is wrong; `unit` is
  the unit of measure, is a different field, and is still sent.

- **Task `projectId`.** Named in `TaskService`'s own `default` branch, with no screen behind it:
  nothing in echno-web moves a task between projects.

### Still open on #57

Five findings, none of them fixable here alone. Issue `priority` on create and update stays,
because the issue form has a real priority control and the decision is for the backend to grow the
column. Leave `employeeId` on create stays, because the query argument reads it. `POST
/employee/web` and `PATCH /issues/comments/web/{id}` are genuinely absent — the first has its
`@PostMapping` commented out in `EmployeeControllerWeb`, the second was never written, that
controller publishing only `POST` and `DELETE` — and each is a decision about whether the endpoint
should exist rather than a path this package can correct.

## [v4.3.0] - 2026-09-01

The client half of echno-backend#652, which built the low-stock query the product never had. The
console has always had a "Low Stock Alert", and it was a filter over whatever material list the
browser happened to hold. Additive: one new service method, one new type, one new hook. Nothing is
removed and no signature moves.

### Added

- **`materialsService.getLowStock(params)`** — `GET /materials/web/low-stock`, the materials at or
  below the reorder level in force, most depleted first as a fraction of that level.

  It returns the page envelope rather than a flat array, and that is the point of it.
  `totalElements` is how many materials are low across the whole scope, so a card that wants only
  the number can ask for `pageSize: 1` and read it without fetching a row. The number cannot be
  arrived at in the browser: `GET /materials/web` is capped at 500 rows and marks the cut only in
  an `X-Result-Capped` header, it carries organization-wide aggregate stock and nothing per
  location, and it cannot see a per-location threshold override at all.

  Three scopes, matching `GET /materials/web/{id}/stock`, because the answer differs at each. With
  neither id, stock is totalled across the organization and every catalogue material is a
  candidate, including one holding nothing anywhere. With `projectId`, stock is totalled over that
  project's locations and only materials the project holds are candidates. With both ids, stock is
  read at that one location, and there a `MaterialLocationThreshold` override replaces the
  material's global level. A material reading healthy on the organization total while sitting at
  one unit on five separate sites is the case the narrower scopes exist to surface.

  A response without a page envelope is refused with a 422 rather than counted. The length of a
  page is not the size of the set behind it, and an alert count that reports one as the other
  fails short, which is the direction nobody checks.

- **`LowStockMaterial`** and **`parseLowStockMaterial`** — a low-stock row: the material, the
  `currentStock` and `reorderLevel` that were actually compared at the scope asked about, the
  `shortfall` between them, and the `moq` a purchase would have to be raised for. `currentStock`,
  `reorderLevel` and `shortfall` are required rather than optional: a row that reached this list
  did so because the backend compared them, and one that arrives without them fails the parse
  instead of defaulting to zero. `moq` stays optional, because a material can be low without
  anybody having recorded a minimum order quantity for it.

- **`useLowStockMaterials(params)`** — the query hook, keyed by scope and paging under
  `['materials', 'low-stock', params]`. Two consumers passing the same params share one request
  and therefore one answer, which is how a count and a badge on the same screen stop being able to
  disagree.

### Changed

- **The material mutations no longer rewrite a cache they cannot understand.** The predicate
  behind `useUpdateMaterial` and `useDeleteMaterial` matched everything under the `materials`
  namespace bar three keys, and the updaters it feeds call `.map` and `.filter` on whatever it
  matches. The low-stock cache holds a page envelope, so it is excluded, and create, update,
  delete and both threshold mutations now invalidate it instead. Which materials are low is
  decided on the server, against stock the browser does not hold, so a local patch could only
  guess.

## [v4.2.0] - 2026-09-01

The client half of echno-backend#659, which made a goods receipt reconcile against the purchase
order it cites. Additive: one optional field on the create payload and one on the read type.
Nothing is removed and no signature moves. The behaviour change is on the server, not here: a
receipt that used to be accepted can now be refused, and this release is what lets a client answer
that refusal.

### Added

- **`CreateGrnRequest.allowOverReceipt`** — acknowledges in advance that the receipt may take a
  material past the quantity its order asked for.

  Left unset, the backend refuses such a line with a 400 that names the order, the quantity
  ordered, the quantity already received against it and the quantity now offered. Set to `true`,
  the excess is recorded and the created note comes back marked; `false` is the same refusal, sent
  explicitly. The field is omitted from the body when `undefined`, so nothing changes on the wire
  for a caller that never sets it.

  It is not a validation switch to leave on. A supplier who delivers 105 bags against an order for
  100 has left 105 bags on the site whether the system likes it or not, and a receipt that cannot
  be filed puts them outside the stock ledger; the flag is how that delivery is admitted, by
  somebody who read the figures and meant it. A screen that sets it by default has thrown away the
  check on a mistyped digit that the refusal exists to catch.

- **`GoodsReceivedNote.overReceiptAcknowledged`** — whether somebody deliberately let this receipt
  exceed its order.

  `false` on a note filed within its order, on one that cites no order, and on every note filed
  before the backend carried the field, so a screen can read it without a presence check. Worth a
  badge: it is the only thing on the document that says a person decided to accept a delivery
  bigger than the one that was ordered.

### Changed

- **`PurchaseOrderItem.receivedQuantity` now means something.** No signature moves and the parser
  is untouched, but the backend wrote this `0` at creation and never again, so a client that
  showed "outstanding" from it was showing the ordered quantity under another name. Receipts now
  advance it, and `PurchaseOrderStatus.PARTIALLY_RECEIVED` and `FULLY_RECEIVED` are reachable
  without anybody setting them by hand.

  A receipt line for a material that is not on the order reconciles nothing and is not an error, so
  an outstanding figure derived from these fields has to allow for a receipt it cannot explain.

## [v4.1.0] - 2026-09-01

The client half of echno-backend#636, which froze a verified payment voucher and had to build a
route back out of the freeze in the same change. Additive: one new service method and one new
optional field on the read type. Nothing is removed and no signature moves.

### Added

- **`financeConstructionPaymentService.cancel(id, reason)`** — `POST /finance/construction-payments/web/{id}/cancel`,
  body `{ reason }`, returns the updated voucher.

  This is now the only route to `CANCELLED`. It used to be a status you set through `update`, and
  echno-backend#636 refuses that outright, so a client without this method cannot cancel a voucher
  at all. The same change froze a verified voucher against editing, which makes cancel-and-re-raise
  the only way to correct one, so the method is what reopens a document that would otherwise be
  stuck.

  The reason is required and non-blank, max 1000 characters; a blank one is refused. A voided
  voucher that does not say what was wrong with it explains nothing, and on a verified voucher it
  is the only record of why somebody's check was set aside.

  Cancelling is one-way, a second cancellation is refused, and the verification stamp deliberately
  stays where it is. A cancelled voucher therefore still names its verifier, and a screen should
  read that as "checked, then voided" rather than as a contradiction. There is still no unverify.

- **`ConstructionPayment.cancellationReason`** — why the voucher was voided, unset on one that has
  not been cancelled.

  Set by the cancel action and read-only. Left `undefined` rather than defaulted to an empty
  string, so a screen can decide on the field itself whether the line is worth drawing.

### Changed

- **`update` now documents the two states it is refused in**, because both are visible to the
  caller before the request goes out and neither is worth discovering through a 400: the voucher is
  verified, or `status` is `CANCELLED`. A screen is better off not offering the edit than letting
  somebody fill a form in and lose it.

  No signature moves and nothing is removed here. `UpdateConstructionPaymentRequest.status` still
  accepts the whole enum, because `CANCELLED` is a real status to read back and a screen still has
  to render it; it is only setting it through this call that the backend refuses.

## [v4.0.0] - 2026-09-01

The client half of the five backend changes that took "who did this" off the wire, and the first
release to remove rather than deprecate. Breaking: one function signature narrows and two request
fields come out. Nothing in `echno-web` sets either field, and the one call site that passes the
removed argument is updated alongside this, so the upgrade is a version bump and one edit.

### Removed

- **`verifiedBy` and `verifiedAt` are gone from `CreateConstructionPaymentRequest` and
  `UpdateConstructionPaymentRequest`.**

  `v3.6.0` stopped sending the pair and left both declared and deprecated so no caller broke on
  that upgrade. This is the major the note there promised. A caller that still sets one now fails
  to compile instead of filling in a field the server reads off nothing.

  **Both stay on the read type**, where they are what the backend stamped.

  Worth knowing for anyone reviewing the diff: the public-API snapshot does not move for this. It
  records exported symbol names, not their members, so a removed interface field passes `api:check`
  in silence. `etc/public-api.md` being unchanged is not evidence that nothing broke here.

### Changed

- **`movementService.verifyMovement(id, verifiedBy)` becomes `verifyMovement(id)`**, and
  `useVerifyMovement`'s mutation argument narrows from `{ id, verifiedBy }` to `{ id }`.

  echno-backend#635 removed the `verifiedBy` request parameter from both verify handlers and now
  resolves the verifier from the session. The old flow was the live one: `echno-web` sent
  `currentEmployee?.name ?? currentEmployee?.employeeId ?? ''`, so the verifier recorded against an
  attendance movement was whatever the client put there, into a free-text column nothing checked.

  The backend ignores the parameter rather than rejecting it, so the old client kept working; it
  just stopped influencing the stamp, which was the point. Removing the argument is what stops a
  future reader concluding the client still chooses.

  Two consequences for callers. A screen no longer needs a resolved employee before it can offer
  the action, so any guard that waited for one can go. And verification can now be **refused**,
  which it never could before: 400 when the movement is already verified, when the caller is the
  employee the movement belongs to, and when the session resolves to no user of the organization.
  A fixed error string is wrong for all three; render the `ApiError` message.

### Added

- **`financeConstructionPaymentService.verify(id)`** — `POST /finance/construction-payments/web/{id}/verify`,
  no body, returns the updated voucher.

  echno-backend#631 built this action to replace the two removed fields, and until now no client
  could reach it: the fields were dropped in `v3.6.0` and nothing took their place, so a published
  package had no way to verify a payment at all. Refused, with the reason in the message, on a
  cancelled voucher, one already verified, and a caller who raised it (segregation of duties).

  Named `verify` rather than `verifyConstructionPayment` to sit with `create`, `update` and
  `getById` on the same service object, which do not repeat the entity either.

- **`MovementRecord.verifiedById`** — the verifier's employee id, unset where the verifier has no
  employee record in the organization. That is why `verifiedBy` stays the field to render and this
  is the field to link on.

  Added to both parsers. This DTO has two: the zod schema in `types/attendance/movement.ts` and the
  hand-built `parseMovement` in `movement-service.ts`, and only the second runs on a response. A
  field added to the schema alone compiles cleanly and is dead on every real payload.

- **`ConstructionPayment.raisedBy` and `raisedByName`** — who raised the voucher, the counterpart to
  the verifier and the field the backend's segregation-of-duties refusal compares against.

- **`ConstructionPayment.verifiedByName`** — the verifier's display name. It was on the DTO before
  today and the schema never declared it, so a plain `z.object` stripped it: this is why the payment
  detail screen renders the verifier as `User #7`. Found while adding `raisedByName`, which
  echno-core#74 described as being "on the same fallbacks as `verifiedByName`".

  All three fall back to the account's email where it has no name, and to `User #<id>` where the
  account is gone.

## [v3.6.0] - 2026-08-31

Follows echno-backend#631 off this client. Additive: no export renamed or removed, nothing made
required.

### Changed

- `createConstructionPaymentToJson` and `updateConstructionPaymentToJson` stop sending
  **`verifiedBy` and `verifiedAt`**.

  Verification is an action rather than an attribute. echno-backend#631 removed both fields from
  `CreateConstructionPaymentRequest` and `UpdateConstructionPaymentRequest` and replaced them with
  `POST /construction-payments/web/{id}/verify`, which stamps the verifier from the session. The
  reason is the one that took the six identity fields out in `v3.0.0`: a payload with a slot for
  "who checked this" lets anyone able to edit a voucher record that a named colleague checked a
  payment, at a time of their choosing, and the audit trail then says so silently.

  The timestamp goes with the id because the pair only ever moves together, so a settable
  `verifiedAt` is a settable verification.

  **Both stay on the read type**, where they are what the backend stamped, and the payment detail
  screen renders `verifiedBy` as a link. They stay on the two request interfaces too, deprecated,
  so no caller breaks; they come out in a later major once nothing passes one.

  Four request-contract findings clear. They appeared only after the backend deployed, which is the
  ratchet doing its job: the record is checked against the backend's current `development`, so the
  removal surfaced here within the hour rather than as a silently dropped key.

## [v3.5.0] - 2026-08-31

Eight request-contract findings that were held back as decisions rather than repairs, plus the
three NCR people filters the register needs before "raised by" can become a link. Additive: no
export renamed or removed, nothing made required.

### Added

- `NcrListParams` takes `raisedById`, `verifiedById` and `closedById` beside the `siteEngineerId`
  it already had, and `ncrService.getAll` forwards each one. `GET /ncrs/web` grew them in
  echno-backend#626; they AND with each other and with every filter already there, on the same
  specification, server-side.

  **All three are employee ids, not user ids.** The backend writes the columns from
  `NcrService.currentEmployeeId()`, which resolves the session user through
  `findByUserIdAndOrganizationId`, so they take the same value `siteEngineerId` does. The
  distinction is easy to get wrong and hard to notice: on a fresh database the user and employee
  sequences run in lockstep, so a caller passing a user id gets the right rows by coincidence until
  the two diverge, and then quietly names somebody else.

  This is what unblocks echno-web#35 for NCRs. Narrowing the fetched page in the browser was not an
  option there, because the register is paged: it would hide every match outside the page while
  still reading as a complete answer.

### Changed

- `createMaterialToJson` and `updateMaterialToJson` stop sending **`category`, `status` and
  `trend`**. Nothing in the backend names any of the three at any layer: not on `Material`, not on
  `MaterialCreationDto` or `MaterialUpdateDto`, not on `MaterialDto`. There is also no input on the
  material form that could set one, so the request never carried a value; the keys were read off no
  field and dropped, and the response could not have carried them back.

  Growing three columns instead would have meant building a feature nobody had asked for, to serve
  a form with no way to fill it in. The read side is a separate matter and is untouched here: the
  materials dashboard renders a category column that is always a dash, a category filter whose
  option list is always empty, and a sparkline drawn from an empty array. That is dead UI in
  echno-web, not a request-contract finding.

- `createTaskToJson` and `updateTaskToJson` stop sending **`priority`**. Same argument, one step
  further along: no column, no DTO field, and no control anywhere in the client. `TaskService`
  names it above its `default` branch as a key this package sends that the endpoint has no field
  for.

  **Issue `priority` is deliberately still sent**, and the contrast is the reason both are pinned
  in one test file. The two read identically on the findings list and collapse in opposite
  directions: the issue form has a real priority control that defaults to `medium`, colour-codes
  the value and branches on `critical`, so dropping the request field would freeze a half-built
  feature as permanently decorative. That one waits on the backend growing the column.

All five properties stay on their request interfaces, deprecated, so no caller breaks on the
upgrade. They come out in a later major once nothing passes one.

### Fixed

- The `v3.3.0` and `v3.4.0` entries below were in the wrong order, `v3.3.0` having been written on
  top of a `v3.4.0` that landed first. Newest-first again.

## [v3.4.0] - 2026-08-31

Error notifications stop misreading the backend's error body. Three things were wrong at once, and
they compounded: a 403 was titled as a login problem, the sentence explaining the refusal was used
as the title rather than the body, and the body showed the request URI.

A 403 was titled "Authentication Required". `isAuthError` covers 401 and 403 together, which is
right for the retry policy in `retry.ts` (neither is worth retrying) and wrong for anything that
speaks to a user: a 403 means the caller is signed in and the account lacks the permission, so
"authenticate" sends them to a login screen that will change nothing. This matters more than it
used to, because a run of refusals moved onto stored records and session-derived actors, and every
one of them answers 403 to a signed-in caller who needs a role rather than a session.

`details` was being read as the human explanation. It is not one. Every handled failure comes back
from the backend's `GlobalExceptionHandler` as an RFC 7807 problem whose legacy keys are filled in
deliberately: `message` mirrors `detail` and carries the sentence, and `details` carries the
request description, the literal string `uri=/api/v1/leave-requests/9/approve`. Because
`getErrorMessage` preferred `details`, that URI was the description under every toast; because
`getErrorTitle` fell through to `error.message` whenever `details` was set, and it was always set,
the sentence became the title. The pair was inverted on every handled failure, not only on 403.

The subscription endpoints made the same key worse. They answer 402 with `details` as an object
holding the quota breakdown, so a plan-limit refusal put an object where a string was declared.

### Changed

- `getErrorTitle` distinguishes 401 from 403, and prefers the title the server sent.

  A 401 keeps "Authentication Required". Otherwise the problem's own `title` is used when the body
  carried one, which gives "Access Denied", "Validation Failed", "Duplicate Resource" and the rest,
  each paired with the server's sentence as the description. A 403 with no body reads "Not
  Permitted". Timeouts, network failures and body-less gateway errors keep their generic titles,
  since there is nothing to read.

- `getErrorMessage` returns `message`, the sentence written for the caller, and no longer prefers
  `details`. On a refused `@PreAuthorize` that sentence names the organization role or authority
  that was missing, which is the one thing the user needs.

### Added

- `ApiError.title`, the problem class from the response body, `undefined` when the body carried
  none. `ApiErrorData.title` alongside it.

### Fixed

- A non-string `details` no longer reaches `ApiError.details`, which is declared as a string. The
  402 quota object is dropped rather than passed through.

### Migrating

Nothing to change at a call site: `getErrorTitle` and `getErrorMessage` keep their signatures, and
the caller's `defaultTitle` still applies wherever the server said nothing. What changes is the
text users see, so a test that pinned the old strings needs updating. A 403 that asserted
"Authentication Required" should assert the server's title, and anything that asserted a
`uri=...` description was asserting the bug.

`isAuthError` is unchanged and still covers both statuses. It is the right test for "do not retry"
and the wrong one for "what do we tell the user", and its doc comment now says so.

## [v3.3.0] - 2026-08-31

A storage location can be deactivated again, and two form fields that wrote to nothing now reach
real columns. Additive: no export renamed or removed, nothing made required.

Seven request-contract findings clear, and only one of them needed a change here. Project
`description` and material `ltc` were already being sent correctly; they were findings because the
backend had no such column, and echno-backend#627 added both. The storage-location flag is the one
that needed the client to move.

### Changed

- `createStorageLocationToJson` and `updateStorageLocationToJson` now put the active flag on the
  wire as **`isActive`** rather than `active`.

  **No storage location could be deactivated through the update endpoint**, and the cause was a
  Lombok naming split in the backend rather than anything here. `StorageLocationCreationDto`
  declared a primitive `boolean isActive`, which Lombok gives `isActive()`/`setActive()` accessors
  and Jackson therefore published as `active`. `StorageLocationUpdateDto` declared a wrapper
  `Boolean isActive`, whose accessors are `getIsActive()`/`setIsActive()`, published as `isActive`.
  One field, two names. This client sent `active` to both, so create worked and update bound to
  nothing, dropped the value, and answered 200.

  Both DTOs settled on `isActive` in echno-backend#627, each keeping a `@JsonAlias("active")` so a
  published core still sending the old spelling keeps working. This release is the middle step of
  that sequence; the aliases come out once no published core sends `active`.

  **The TypeScript property is still called `active`.** The response DTO continues to serialise the
  flag as `active`, so `StorageLocation.active` is the read name, and renaming only the request
  property would make callers rename a field while round-tripping one shape into the other. Only
  the wire key differs, the same way `issueType` maps to `type`.

### Fixed upstream, no client change needed

- Project `description` (4 findings) and material `ltc` (2 findings) are real columns now. Both were
  already in the payloads, so nothing here moved; they simply stop being dropped.

  `description` is a prominent labelled textarea on the project create and edit forms that wrote to
  a concept existing at no layer: type one, get a 200, reopen the project, find the box blank.
  `ltc` drove a client-side recompute of `minStock`, `reorderLevel` and `maxStock`, so the derived
  numbers persisted while the input that produced them was lost, and reopening the form recomputed
  from a blank field.

### Ordering, which matters here

The wire rename must not reach a backend that has not deployed echno-backend#627. Until it does,
the old creation DTO binds only `active`, so a payload naming `isActive` would leave its primitive
at `false` and create the location **inactive**. That deploy went out before this release.

## [v3.2.0] - 2026-08-31

Nineteen request-contract findings in one sweep, all of them the same shape: a key this package put
on the wire that the endpoint receiving it has no field for. Spring leaves
`FAIL_ON_UNKNOWN_PROPERTIES` off, so each one came back 200 with the value discarded, which is why
none of them ever arrived as a bug report. Additive: nothing was renamed or removed, and nothing
became required.

Every one of them is fixed on the client rather than on the backend, and three of them are worth
saying out loud, because the reading the tooling suggests is the wrong one.

A project's `organizationId` must **not** be honoured. `ProjectService` takes the organization from
the tenant on the request context, which comes from the caller's token. A server that read it off
the body instead would let a caller file a project into an organization they are not in, or move
one out of their own, so this is the one key where "the backend should gain the field" is actively
the wrong answer.

A storage location's `projectName` is **not** a misspelt `projectId`. The id is already sent
alongside and the association works. The name is a read-side flattening, put on the response so a
list does not need a second call, and the client was echoing it back on write.

An issue's `projectId` on create is dead on the wire but alive in the browser. The backend walks
`taskId` to the task's project; `useCreateIssue` reads `projectId` to append the new issue to the
right project's cached list. It leaves the payload and stays on the interface.

### Changed

- The multipart create and update paths on projects, tasks and issues no longer add
  `attachments: []` to the JSON half of the body when there is nothing to upload.

  Three doc comments said this told the backend that no files were uploaded, or separated "no
  upload" from "untouched". None of it was true, and the comments are corrected. Files reach these
  endpoints as their own multipart part and the controllers read them from a `@RequestParam`, so
  the JSON key is not something the backend looks at. On create there is no `attachments` property
  on `ProjectCreationDto`, `TaskCreationDto` or `IssueCreationDto` for it to bind to; on update the
  partial handler switches over the keys it was given and names `attachments` in the branch it
  deliberately drops. The two cases the key was meant to separate were always the same request.

- `createProjectToJson` and `updateProjectToJson` no longer emit `organizationId` or `employees`.
- `createIssueToJson` no longer emits `projectId`.
- `updateIndentToJson` no longer emits `items`.
- `createStorageLocationToJson` and `updateStorageLocationToJson` no longer emit `projectName`.
- `createOrganizationToJson` no longer emits `creatorId`.

### Deprecated

- `organizationId` and `memberIds` on `CreateProjectRequest` and `UpdateProjectRequest`.

  `memberIds` travelled as `employees`, which neither project DTO declares. Membership already has
  its own working pair of routes, `POST` and `DELETE /project/web/{projectId}/employees/{employeeId}`,
  reached through `projectService.addEmployee` and `projectService.removeEmployee`, which is what
  the product uses and what this package's own docs point at.

- `items` on `UpdateIndentRequest`. Its doc comment promised that the server took the array as the
  new full set of line items. That PATCH binds `IndentUpdateDto`, which has no line-item
  collection, so the promise was never kept. Line items genuinely are editable, one at a time,
  through `indentItemsService` against `/indents/web/{indentId}/items/{itemId}`.

- `projectName` on `CreateStorageLocationRequest` and `UpdateStorageLocationRequest`.

- `creatorId` on `CreateOrganizationRequest`, now optional. The server takes the owner from the
  subject claim of the caller's access token. Honouring a body value would let a caller name
  somebody else as the owner of an organization they just created.

- `projectId` on `CreateIssueRequest`, now optional. It is not part of the request body, but a
  caller that has it should keep passing it: the create mutation needs it to patch the right
  project's cached issue list.

### Migrating

Nothing has to change to keep working. Every deprecated property is still accepted and still
typechecks, and the two that were required are now optional, so a caller can stop supplying them at
its own pace. A form that only ever existed to collect one of these values can come out: a project
form's organization picker, a storage-location form's project-name field, an organization form's
creator id.

One reversed test is worth knowing about if you have a copy of it.
`session-derived-attribution.test.ts` asserted that issue create still sent `projectId`, on the
grounds that it was a field the caller was free to set. It never was one. That line now asserts the
key is absent, with a comment saying why the reversal is not a regression.

Findings on the contract record fall from 54 to 35. The 19 that go are the whole of this sweep; the
35 that stay are decisions that are not this package's alone to make, or need work on the backend
first, and they are triaged on #57.

## [v3.1.0] - 2026-08-31

The four document reference numbers stop being sent. An indent, purchase order, site transfer and
GRN are all numbered by the server, and always were: `DocumentNumberAllocator` hands out each one
atomically per organisation, document type and year, and every create service calls it
unconditionally before it saves anything. Each creation DTO's schema already said the number "is
allocated by the server ... it is not part of this payload". The allocator exists because these
numbers used to be invented in the browser from whatever page of the list happened to be loaded,
so two people on the same screen would propose the same one.

The client had not been told. All four serializers sent a key no request DTO declares, so it was
read off no field and dropped, and the record came back carrying the allocator's answer.

Two of the four are worse than inert on the web side, because they reach the wire from required,
user-editable inputs: someone could type `PO-LEGACY-0042`, be told the order was saved, and find it
filed under a different number.

### Changed

- `createIndentToJson`, `createPurchaseOrderToJson`, `createSiteTransferToJson` and
  `createGrnToJson` no longer emit `indentNumber`, `poNumber`, `transferNumber` or `grnNumber`.
  Read the allocated number off the created entity in the response.

  One asymmetry decides where a genuine correction goes: `IndentUpdateDto` does declare
  `indentNumber`, so an indent's number can be amended afterwards through `indentsService.update`.
  No update DTO on the other three does, so the allocated number stands.

### Deprecated

- `indentNumber` on `CreateIndentRequest`, `poNumber` on `CreatePurchaseOrderRequest`,
  `transferNumber` on `CreateSiteTransferRequest` and `grnNumber` on `CreateGrnRequest`.

  **All four become optional, which is the point of the release rather than a side effect.** They
  were required, so no caller could stop passing them; a consumer that wanted to take the input off
  its form could not, because the type still demanded a string. Widening them is what unblocks that
  work. Deleting them outright would have been the tidier diff and the wrong order: it breaks the
  build of every caller on a published core before anyone has had the chance to remove the input
  that feeds them.

  They are removed in a later major once no caller passes one.

### For `echno-web`

Now unblocked, and owed: the purchase-order and indent number inputs come off the forms, the
site-transfer and GRN screens stop displaying a predicted number derived from the loaded list
(which is wrong under concurrency and is not what gets saved), `lib/utils/document-number-utils.ts`
goes, and so does the test that locks in the discarded `poNumber`. Tracked on echno-core#57.

## [v3.0.0] - 2026-08-31

**Breaking.** Four request payloads no longer carry the id of whoever is acting. The backend reads
all four from the signed-in session instead (echno-backend #598 / PR #607) and its OpenAPI document
no longer declares them, so anything still sending one is stating an authorship the server ignores.

Nothing is broken by the old behaviour: every value a client sent was the signed-in employee's own
id anyway, and Spring discards properties it does not recognise. What the fields made possible is
the reason they are gone. A payload with a field for "who did this" is a payload someone can put a
colleague's id into, and only the server can tell the difference. The server closed that door; the
client stops rattling it.

### Removed

- `creatorId` from `CreateIssueRequest` and the `createdById` key from `createIssueToJson`.
- `authorId` from `CreateIssueCommentRequest` and from `createIssueCommentToJson`.
- `creatorId` from `CreateTaskRequest` and `UpdateTaskRequest`, and from both task serializers.
  The update side is the sharper of the two: a task edit form has no creator field, so the value
  a caller put there was the editing session's own id, and every edit asked to record the editor
  as the task's creator. `TaskUpdateFieldsDto` has no such property and dropped it, so nothing was
  corrupted, but the request was stating an intent nobody meant.
- `approverId` from `LeaveApprovalAction` and from `approvalActionToJson`. An action with neither
  comments nor a delegate now serializes to an empty body, which is the right shape.

### Changed

- `useApproveLeaveRequest`, `useRejectLeaveRequest` and `useDelegateApproval` take the acting
  approver as its own mutation variable: `{ requestId, approverId, dto }`. It is not sent. The
  pending-approvals cache is keyed by approver, so the id is still needed to patch the right list
  when a decision lands, and reading it off the payload was the only reason the payload had it.

### Migrating

Drop the four fields from anything constructing these payloads, and pass `approverId` beside `dto`
rather than inside it on the three leave-decision mutations. A caller that has no employee record in
the current organization now gets a 403 from all four actions, where it could previously act by
naming a colleague, so a screen that reads every 403 as a permissions failure is worth a look.

- `etc/backend-request-fields.json` refreshed from the backend's committed OpenAPI document; the
  four fields are gone from the four schemas and nothing else moved.

## [v2.4.0] - 2026-08-31

A construction invoice's approval stamps carried only user ids, so the screens showing them had
nothing to render but the number. The backend now resolves each stamp to a name and the client
type carries it. Additive: no export was renamed or removed and no field became required.

### Added

- `submittedByName`, `approvedByName` and `paymentRecordedByName` on `ConstructionInvoice`,
  read by `parseConstructionInvoice` from the matching backend fields.

  Each name is set exactly when its id is, which keeps two different situations apart on screen:
  an invoice that was never approved has neither field, while one approved by an account that has
  since been deleted still carries the literal `User #<id>` in the name. An account with no name
  resolves to its email. A consumer can therefore render the name unconditionally wherever the id
  is present, and needs no fallback of its own.

  These stamps are **user** ids rather than employee ids, which is why the name has to come from
  the server: the employee lookup a screen would otherwise reach for is keyed by a different
  sequence, so it misses for most ids and names a different person whenever the two collide.

## [v2.3.0] - 2026-08-31

The accounts-receivable invoice module had no listing and dropped the field that links a receivable
to the construction invoice that raised it. Both gaps are closed. Additive on the public surface: no
export was renamed or removed and no field became required, so `echno-web` picks this up on its
`^2.2.0` range with a lockfile bump.

### Added

- `financeInvoiceService.list(params)` for `GET /finance/invoices/web`, with optional `customerId`,
  `status` and `openOnly` filters. It returns a `PagedInvoice` rather than unwrapping to an array,
  because a receivables table pages on `totalElements` and cannot recover it from a single page of
  rows. A filter the caller leaves unset is not sent, and `openOnly` only when it is true, since an
  absent parameter leaves that dimension unfiltered on the server.
- `PagedInvoice`, `InvoiceListParams` and `INVOICE_PAGE_SIZE` (20, matching the other finance
  listings rather than the server's default of 10).
- `financeKeys.invoicesList(params)` and the `useFinanceInvoices(params)` hook.
- `ConstructionInvoice.arInvoiceId`: the receivable a sales or service construction invoice
  materializes when it is approved. The backend has always sent it and this package parsed it away,
  so nothing downstream could join the two documents. It is what lets a receivables screen identify
  the rows `InvoiceService.cancel` refuses by name, rather than offering the action and letting the
  backend refuse.

### Fixed

- The module doc claiming "the spec exposes no invoice **list** endpoint ... A list endpoint is a
  pending backend request". It landed in tornotron/echno-backend#582 and the comment went on saying
  otherwise, which is why `echno-web` grew a screen-local client for the one call.

## [v2.2.0] - 2026-08-30

Both purchase-order update calls pointed at routes the backend does not serve, so editing a
purchase order's header, its remarks, or any line item had been a 404 since those routes were
written. Additive on the public surface: no export was renamed or removed and no field became
required, so `echno-web` picks this up without a code change.

### Fixed

- `purchaseOrdersService.update` posts to `PATCH /purchase-orders/web`, not
  `/purchase-orders/web/{id}`. The id-carrying route serves `GET` and nothing else; the PATCH is on
  the collection with the id in the body, which the payload has always carried and a comment above
  the call has always said. Somebody appended it to the URL as well and nothing caught it.
- `purchaseOrderItemsService.update` posts to `PATCH /purchase-order-items/web`, not
  `/purchase-order-items/{id}`. The id-less family has no PATCH at all. Correcting the path alone
  would have turned the 404 into a 400, because `PurchaseOrderItemUpdateDto` requires `id` and the
  serializer never sent it, so the two move together.

### Added

- `UpdatePurchaseOrderItemRequest.id`, optional on the type and filled in by
  `purchaseOrderItemsService.update` from its own argument, so no call site passes the id twice.
- `UpdatePurchaseOrderRequest.projectId` and `UpdatePurchaseOrderItemRequest.materialId` now reach
  a backend that applies them (tornotron/echno-backend#591). Both were already being sent by
  `echno-web`'s project select and material select, and both were dropped for want of a field on
  the update DTO. A line's material can only change while nothing has been received against it.

### Deprecated

- `UpdatePurchaseOrderRequest.totalAmount`, `UpdatePurchaseOrderItemRequest.totalPrice` and
  `UpdatePurchaseOrderItemRequest.purchaseOrderId` are no longer sent. The two totals are derived
  server-side and recomputed on every line change, so a value sent for either would be overwritten
  in the same request; a line cannot be moved between orders at all. They stay on the types for
  this major version so no caller breaks.

## [v2.1.0] - 2026-08-29

The inspection contract, which the backend had shipped and core did not carry. Purely additive:
no export was renamed or removed, so `echno-web` picks this up without a code change.

### Added

- Photo annotations for the `/inspections/web/{id}/annotations` endpoints: the
  `DefectAnnotationShape` enum (rectangle / ellipse / arrow), the `DefectPhotoAnnotation` type with
  `parseDefectPhotoAnnotation`, the `DefectPhotoAnnotationRequest` / `ReplaceAnnotationsRequest`
  payloads with `replaceAnnotationsToJson`, and `inspectionService.getAnnotations` /
  `replaceAnnotations`. A mark is keyed by the **photograph reference**, not by a defect id and not
  by a position in the defect list, because an inspection's defects are cleared and rebuilt on every
  save; `annotationsByPhoto` is the grouping the contract supports. The four coordinates are
  fractions of the image in `[0, 1]`, never pixels, and `isAnnotationWithinImage` catches the pixel
  mistake before the backend answers 400. `MAX_DEFECT_ANNOTATIONS` mirrors the server cap of 400.
- The non-conformance report, previously typed inside `echno-web`: the `Ncr` type (now including
  `verifiedById`, which the web copy was missing) with `parseNcr`, the `NcrType` and `NcrStatus`
  enums and their labels, the `CreateNcrRequest` / `AssignNcrRequest` / `NcrRemarksRequest` payloads
  with serializers, the `availableNcrActions` transition table mirroring the backend's, and
  `isNcrOverdue` / `ncrDaysOverdue`, which read the target date as a `LocalDate` rather than through
  `new Date`. `ncrService` covers the listing (with the `open=true` punch-list filter), the single
  fetch, create, and all six lifecycle transitions, one method each, because the backend has no
  settable status.
- Checklist templates, likewise previously web-side: `ChecklistTemplate`, `ChecklistTemplateItem`
  and `StarterChecklistTemplate` with their parsers, the `ChecklistTemplateRequest` payload with
  `checklistTemplateToJson`, and `checklistTemplateService` (`getAll`, `getById`, `create`,
  `update`, `getStarters`, `adoptStarter`). The check points are sorted by `lineOrder` on parse: the
  order is what the checklist means and the backend stores it as a column.
- `InspectionCategory` and `InspectionTrade` (16 trades) with labels, `inspectionTradeOrder`, their
  parsers, and `defaultInspectionCategoryFor`, which mirrors the backend's type-to-category fallback
  so a payload from before the column existed still buckets correctly.
- `category` and `trade` on `Inspection`, on `CreateInspectionRequest` / `UpdateInspectionRequest`
  and their serializers, and as filters on `InspectionListParams`, which `inspectionService.getAll`
  now forwards. The QA/QC views could previously filter on nothing but `InspectionType`.
- `acceptanceCriterion`, `tolerance`, `deviation` and `bimElementGuid` on `InspectionCheckItem`.
  `deviation` is computed server-side from the measurement and the expected value, so it is read but
  never sent; the other three are on the request as well.
- `DefectSeverity` and `DefectStatus` enums with labels and parsers. `InspectionDefect.severity` and
  `.status` stay typed as free strings for now: narrowing them would break every consumer comparing
  against a string literal, so it waits for a major release.
- A wire-value guard test that pins every inspection enum against the Java enum it mirrors and
  refuses any value that is not hyphenated lowercase. The failure it exists for is an enum written
  with the Java constant name (`QA_QC` for `qa-qc`), which typechecks and then 400s on every
  request.

## [v1.14.0] - 2026-08-27

### Added

- Material movement-history layer for the backend's
  `GET /inventory-transactions/web/material/{materialId}/history` endpoint: the
  `MaterialMovementHistoryEntry` type with the `StockDirection` enum (INCREASE / DECREASE / EITHER,
  mirroring the backend `StockEffect`), `parseMaterialMovementHistoryEntry` (coerces the stock
  figures, defaults a missing direction to `EITHER`, leaves an uncredited movement's
  `createdByName` undefined), and the `PagedMaterialMovementHistory` envelope. Each entry carries
  the location, project, movement type and direction, the running balance either side of the
  movement, the source reference and the name of whoever booked it.
- `inventoryTransactionsService.getMaterialMovementHistory(materialId, pageNo, pageSize)` and the
  `useMaterialMovementHistory` query hook, with the `materialHistory` key under
  `inventoryTransactionKeys`. The endpoint returns the movements ordered oldest first, so consumers
  no longer sort a material's timeline client-side.

## [v1.13.0] - 2026-08-25

### Added

- Receipt domain layer for the `/receipts/web` backend endpoints: the `Receipt` type with the
  `ReceiptType` (payment / advance / deposit / refund / other) and `ReceiptStatus` (draft / issued /
  cancelled) enums, `parseReceipt` (coerces the money amount and tax figures and the `receiptDate` /
  `createdAt` / `updatedAt` timestamps, narrows the enums with a sensible default), the
  `CreateReceiptRequest` / `UpdateReceiptRequest` payloads and their serializers, and the
  `PagedReceipt` envelope.
- `financeReceiptService` (`getAll`, `getPage`, `getById`, `create`, `update`, `remove`), the
  `useReceipts` / `useReceiptsPage` / `useReceipt` query hooks and the `useCreateReceipt` /
  `useUpdateReceipt` / `useDeleteReceipt` mutation hooks, with the `receipts` / `receiptsList` /
  `receiptsPage` / `receipt` query keys under `financeKeys`.

## [v1.12.0] - 2026-08-25

### Added

- Expense domain layer for the `/expenses/web` backend endpoints: the `Expense` type with the
  `ExpenseType` / `ExpenseCategory` / `ExpenseStatus` enums, `parseExpense` (coerces the money
  amount and the `expenseDate` / `createdAt` / `updatedAt` timestamps, narrows the enums with a
  sensible default), the `CreateExpenseRequest` / `UpdateExpenseRequest` payloads and their
  serializers, and the `PagedExpense` envelope.
- `financeExpenseService` (`getAll`, `getPage`, `getById`, `create`, `update`, `remove`), the
  `useExpenses` / `useExpensesPage` / `useExpense` query hooks and the `useCreateExpense` /
  `useUpdateExpense` / `useDeleteExpense` mutation hooks, with the `expenses` / `expensesList` /
  `expensesPage` / `expense` query keys under `financeKeys`.

## [v1.2.1] - 2026-08-17

### Added

- `EmployeeLookup.status` (and the backend `EmployeeLookupDto` field behind it), so pickers can
  filter to active employees and member-facing counts do not need the full, management-only read.

## [v1.2.0] - 2026-08-17

### Added

- `employeeService.getLookup` and the `useEmployeeLookup` hook, returning the minimal
  `EmployeeLookup` projection (id, employee id, name, designation) for pickers. It reads a
  member-accessible endpoint, so it can replace `useEmployees` (the full, now management-only
  read) anywhere only an id-and-name list is needed.

## [v1.1.0] - 2026-08-15

### Added

- Server-paginated read layer for the issue and employee tables, alongside the existing
  full-list methods (which back dropdowns, badges, and name resolution): `issueService.getPage` /
  `employeeService.getPage` returning `PagedIssue` / `PagedEmployee`, and the `useIssuesPage` /
  `useEmployeesPage` hooks (with `keepPreviousData`).
- Server-side filters on those hooks: `projectId` / `search` / `status` / `type` for issues,
  `search` / `status` / `department` for employees.
- `issueService.getStats` / `useIssueStats` and the `IssueStats` type for the issues dashboard
  cards, so the per-status counts stay accurate under server pagination.

### Changed

- Issue and employee create/update/delete mutations now invalidate the paginated and stats
  caches (`issueKeys.pages()` / `issueKeys.statsAll()` / `employeeKeys.pages()`), which are
  refetch-driven rather than optimistically patched.

## [v1.0.0] - 2026-08-14

First stable release. The public API is now the set of entry points in the `exports` map,
covered by semantic versioning and guarded by a snapshot check in CI.

### Added

- API stability policy in `docs/API-STABILITY.md` defining the public surface, the meaning of
  each version bump, and the deprecation lifecycle.
- Generated public-API snapshot `etc/public-api.md` and `scripts/api-snapshot.ts`, with
  `api:snapshot` (regenerate) and `api:check` (verify) scripts. CI runs `api:check` on every
  pull request so any change to the exported surface must be reviewed and committed.
- Root barrel exports for the `movement`, `indent-items`, and `purchase-order-items` modules
  and for the `material-consumption` types, so the root barrel matches the modules already
  reachable through the subpath exports.

### Changed

- Adopted semantic versioning. Package version bumped to `1.0.0`.

## [v0.29.0] - 2026-08-13

### Added

- Inspection domain types and parsers for work inspections, check items, and defects.
- Inspection service methods for inspection CRUD and check-item/defect operations.
- Public package exports for the inspection types and service.

### Changed

- Package version bumped to `0.29.0`.

## [v0.28.0] - 2026-08-12

### Added

- Construction-finance domain types and parsers for construction invoices and payments,
  including line items and the construction invoice/payment status enums.
- Construction invoice and payment services and their TanStack Query hooks and query-key
  factories.
- Public package exports for the construction-finance types, services, and hooks.

### Changed

- Package version bumped to `0.28.0`.

## [v0.27.1] - 2026-08-03

### Added

- Journal-entry domain types, parsers, and request serializers for manual postings and reversals.
- Finance journal service methods for listing, fetching, posting, and reversing journal entries.
- TanStack Query hooks and query-key factories for journal-entry queries and mutations.
- Public package exports for the finance journal APIs.

### Changed

- Journal-entry mutations now seed detail caches and invalidate journal-entry and report caches when ledger balances change.
- Package version bumped to `0.27.1`.

## [v0.27.0] - 2026-07-28

### Added

- Finance domain types for chart-of-accounts, account trees, company bank accounts, customers, invoices, payments, and financial reports.
- Finance services for account, bank-account, customer, invoice, payment, and report operations.
- TanStack Query hooks and query-key factories for finance queries and mutations.
- Public package exports for the finance types, services, and hooks.

### Changed

- API requests can now include additional request headers.
- Added `parseUuid` for validating and normalizing UUID values.
- Package version bumped to `0.27.0`.

## [v0.26.1] - 2026-07-15

### Changed

- Removed the unused `use-attendance-settings-page` hook and the corresponding attendance-settings barrel export.
- Package version bumped to `0.26.1`.

## [v0.26.0] - 2026-07-15

### Added

- Leave-management domain types for policies, balances, requests, approvals, calendar views, notifications, and related helper enums/parsers.
- Leave service methods for policy, balance, request, approval, calendar, and notification workflows.
- TanStack Query hooks for leave policy, balance, request, approval, calendar, and notification queries.
- Leave mutation hooks for policy CRUD, balance adjustments, request workflows, approval actions, and notification updates.
- Derived approver-dashboard hook for urgent and non-urgent pending approvals.
- Public module exports for the leave-management APIs.

### Changed

- Leave query and mutation caches now use dedicated key namespaces for policies, balances, requests, approvals, calendar views, and notifications.
- Leave mutations patch cached policy and request lists directly where possible and update approver pending counts without a refetch.
- Package version bumped to `0.26.0`.

## [v0.25.0] - 2026-07-15

### Added

- Attendance domain types for check-ins, clock events, summaries, reports, profiles, status, movements, regularizations, and work-duration calculations.
- Attendance service methods for core attendance reads and writes, including check-in, clock events, approvals, absences, deletes, and summary retrieval.
- Attendance-settings service methods for attendance profiles and resolved organization/project settings.
- Attendance-regularization service methods for request processing and queue access.
- Movement service methods for movement logging, retrieval, and verification.
- TanStack Query hooks for attendance, attendance settings, attendance regularization, and movement queries plus mutation workflows.
- Attendance settings page orchestration helpers for managing profile and shift dialogs.
- Public module exports for the attendance-related APIs.

### Changed

- Attendance mutations now patch detail and list caches in place where possible, while invalidating dependent summary caches that are recomputed server-side.
- Movement mutations now patch the parent attendance's embedded movement list directly instead of forcing a parent refetch.
- Regularization mutations preserve enriched cached context fields while syncing the parent attendance's embedded regularization state.
- Package version bumped to `0.25.0`.

## [v0.24.1] - 2026-07-15

### Added

- Invitation service methods for organization-scoped invite generation, validation, and listing.
- TanStack Query hooks for fetching invitations by organization and validating invite codes.
- Invitation create/request serializers for organization invite payloads.
- Rich invitation domain types, status helpers, and share-message builders for employee invite codes.
- Public module exports for the invitation APIs.

### Changed

- Invitation validation now normalizes backend responses into a typed invitation shape and treats invalid or expired codes as non-fatal validation results.
- Invitation mutations now invalidate the affected user, employee, and invitation caches after a successful validation.
- Invite-code generation now serializes optional employee details, status defaults, and date fields consistently for the backend.
- Package version bumped to `0.24.1`.

## [v0.24.0] - 2026-06-20

### Added

- Role-management service methods for assigning and unassigning organization roles via the Keycloak group endpoints.
- TanStack Query hooks for derived role-management reads and role assignment mutations.
- Public module exports for the role-management APIs.

### Changed

- Role assignments now patch the employee detail and list caches directly from request parameters instead of refetching.
- `useRoleManagement` now derives current and available roles from the shared employees cache without its own query namespace.
- Package version bumped to `0.24.0`.

## [v0.23.0] - 2026-06-20

### Added

- Shift timing domain types, create/update payloads, service methods, and query hooks for scheduling and attendance rules.
- Public module exports for the shift-timing APIs.

### Changed

- Shift timing serialization now normalizes `HH:MM` inputs to backend `LocalTime` strings and preserves server defaults for omitted thresholds.
- Package version bumped to `0.23.0`.

## [v0.22.0] - 2026-06-11

### Added

- WBS-element domain types for hierarchical work-breakdown structures, including create/update/move payloads and tree/leaf nodes.
- WBS-element service methods for project-scoped writes and reads: single/bulk create, hierarchical tree reads, flat list reads, leaf filtering, move (reparenting), and recalculation.
- TanStack Query hooks for WBS-element reads and mutation workflows, with integrated cross-namespace cache invalidation.
- Public module exports for the WBS-element APIs.

### Changed

- WBS-element mutations now automatically invalidate derived tree and leaf views while patching flat list and detail caches from full DTO responses.
- Package version bumped to `0.22.0`.

## [v0.21.0] - 2026-06-11

### Added

- Site-transfer domain types for transfers, line items, and create payloads.
- Site-transfer service methods for list/detail reads, paginated access, status filtering, and sending/receiving project filtering.
- TanStack Query hooks for site-transfer reads and mutation workflows (create, status transition).
- Public module exports for the site-transfers APIs.

### Changed

- Site-transfer mutations now invalidate material-stock and inventory-transaction caches to propagate stock movements and ledger writes.
- Package version bumped to `0.21.0`.

## [v0.20.0] - 2026-06-11

### Added

- GRN domain types for goods-received notes, line items, and create/update payloads.
- GRN service methods for list/detail reads, paginated access, vendor/date-range filtering, and CRUD operations.
- TanStack Query hooks for GRN reads and mutation workflows.
- Public module exports for the GRN APIs.

### Changed

- GRN create mutations now invalidate material-stock, purchase-order, and inventory-transaction caches to propagate stock increments and PO advancement.
- Package version bumped to `0.20.0`.

## [v0.19.0] - 2026-06-11

### Added

- Inventory-transaction domain types for ledger entries, transaction types, and stock-status summaries.
- Inventory-transaction service methods for read-only ledger access: list, detail, paginated, and filtered reads (by material, type, date-range, and storage-location).
- Material and Storage-Location stock methods to retrieve current inventory levels.
- TanStack Query hooks for inventory-transaction list/detail queries and stock-level tracking.
- Public module exports for the inventory-transactions APIs.

### Changed

- Renamed `MaterialStock` to `MaterialWithStock` in the materials module to avoid collision with inventory-transaction stock models and improve clarity.
- Updated materials service, hooks, and types to use the new `MaterialWithStock` interface.
- Package version bumped to `0.19.0`.

## [v0.18.0] - 2026-06-10

### Added

- Indent domain types for requisitions, statuses, and create/update payloads.
- Indent item domain types and serializers for line items on requisitions.
- Indent service methods for list/detail reads, paginated reads, create, update, and delete operations.
- Indent item service methods for direct line-item reads, create, update, delete, and conversion operations.
- TanStack Query hooks for indent and indent-item reads plus mutation workflows.
- Public module exports for the indent APIs.

### Changed

- Indent and indent-item mutations now patch parent-indent item arrays directly and invalidate dependent purchase-order caches where needed.
- Package version bumped to `0.18.0`.

## [v0.17.1] - 2026-06-10

### Added

- Per-domain `keys.ts` barrels for every hook module so query-key factories share a consistent import path.

### Changed

- Replaced the remaining `*-keys.ts` hook key files with `keys.ts` and updated imports across all hook modules.
- Removed the deprecated hook, service, and type root barrels to keep imports domain-local.
- Package version bumped to `0.17.1`.

## [v0.17.0] - 2026-06-10

### Added

- Local `keys.ts` barrel files for each hook module so query-key factories can be imported from a consistent module path.

### Changed

- Removed the top-level `hooks/index.ts`, `hooks/keys.ts`, `services/index.ts`, and `types/index.ts` barrels in favour of per-domain imports.
- Package version bumped to `0.17.0`.

## [v0.16.0] - 2026-06-10

### Added

- Purchase order domain types for purchase orders, line items, statuses, and create/update payloads.
- Purchase order service methods for list/detail reads, vendor/indent/status filters, CRUD operations, and status transitions.
- Purchase order item service methods for line-item reads and create/update/delete operations.
- TanStack Query hooks for purchase order and line-item query variants plus mutation workflows.
- Public module exports for the purchase order APIs.

### Changed

- Purchase order parsing now normalizes legacy `createdBy` shapes and embedded line items into a canonical domain object.
- Purchase order and line-item mutation hooks now keep embedded `items` arrays and vendor summary caches consistent across writes.
- Package version bumped to `0.16.0`.

## [v0.15.0] - 2026-06-10

### Added

- Barrel files for top-level type, service, hook, and query-key exports.
- Package entrypoint exports for the new barrel files.

### Changed

- Package exports now centralize module access through `types/index.ts`, `services/index.ts`, `hooks/index.ts`, and `hooks/keys.ts`.
- Package version bumped to `0.15.0`.

## [v0.14.0] - 2026-06-10

### Added

- Material-consumption domain types for consumption events, consumption types, and create payloads.
- Material-consumption service methods for list/detail reads, filtered queries, paginated reads, and create operations.
- TanStack Query hooks for material-consumption reads and create mutations.
- Public module exports for the material-consumption APIs.

### Changed

- Material-consumption parsing now normalizes append-only ledger responses into canonical domain objects with denormalized display fields.
- Material-consumption create mutations invalidate the full consumption namespace and the affected material stock cache so downstream views refetch correctly.
- Package version bumped to `0.14.0`.

## [v0.13.0] - 2026-06-10

### Added

- Materials domain types for inventory records, stock-aware reads, consumption events, enums, and create/update payloads.
- Materials service methods for list/detail reads, paginated reads, search, stock reads, CRUD operations, and material consumption handling.
- TanStack Query hooks for material list/detail/query variants and create/update/delete mutations.
- Public module exports for the materials APIs.

### Changed

- Materials parsing now normalizes stock-aware and consumption payloads into canonical domain objects with denormalized display fields.
- Materials mutation hooks now keep list, detail, and stock caches consistent across create, update, and delete flows.
- Package version bumped to `0.13.0`.

## [v0.12.1] - 2026-06-10

### Added

- Detailed vendor documentation for types, services, hooks, query keys, and request serializers.
- Public re-exports for the full vendor hook surface.

### Changed

- Vendor service, hook, and type comments were expanded to document nested sub-resource normalization, summary caching, and payment-terms handling.
- Package version bumped to `0.12.1`.

## [v0.12.0] - 2026-06-10

### Added

- Vendor domain types for vendor profiles, summaries, contacts, tax identifiers, bank accounts, payment terms, and create/update payloads.
- Vendor service methods for CRUD operations plus contact, tax identifier, bank account, payment term, search, paginated, and summary endpoints.
- TanStack Query hooks for vendor list/detail queries and vendor-related mutation workflows.
- Public module exports for the vendor APIs.

### Changed

- Vendor parsing now normalizes nested contact, tax identifier, bank account, and payment term shapes into a single canonical vendor model.
- Package version bumped to `0.12.0`.

## [v0.11.1] - 2026-06-10

### Added

- Detailed labour documentation for types, services, hooks, and query keys.
- Public re-exports for the full labour hook surface.

### Changed

- Labour service, hook, and type comments were expanded to document backend DTO differences, cache behavior, and optimistic delete rollback.
- Package version bumped to `0.11.1`.

## [v0.11.0] - 2026-06-10

### Added

- Labour domain types for labour records, create/update payloads, and employment-related enums.
- Labour service methods for list/detail reads, create, update, and delete operations.
- TanStack Query hooks for labour list/detail queries and create/update/delete mutations.
- Public module exports for the labour APIs.

### Changed

- Labour create/update flows now document the mixed DTO response shapes and the cache invalidation strategy used after writes.
- Labour delete mutations now preserve and restore cached list/detail state on error.
- Package version bumped to `0.11.0`.

## [v0.10.2] - 2026-06-09

### Added

- Relative `baseURL` support in the API client for browser-based apps.
- Centralized URL resolution logic for JSON, multipart, and form-data requests.

### Changed

- API client request builders now resolve relative `baseURL` values against `globalThis.location.origin` at request time.
- API client documentation now distinguishes browser-only relative URLs from absolute base URLs.
- Package version bumped to `0.10.2`.

## [v0.10.1] - 2026-06-09

### Added

- Detailed storage-location documentation for types, services, hooks, cache keys, and payload serializers.
- Public re-exports for the full storage-location hook surface.

### Changed

- Storage location comments were expanded to document flat DTO handling, list-cache coverage, and backend response shapes.
- Package version bumped to `0.10.1`.

## [v0.10.0] - 2026-06-09

### Added

- Storage location domain types for location metadata, create/update payloads, and location type labels.
- Storage location service methods for list/detail reads, create, update, and delete operations.
- TanStack Query hooks for storage location list/detail queries and create/update/delete mutations.
- Public module exports for the storage location APIs.

### Changed

- Storage location mutations now seed and update cache entries directly from full DTO responses, including every list cache under the namespace.
- Package version bumped to `0.10.0`.

## [v0.9.1] - 2026-06-09

### Added

- Detailed invitation documentation for types, services, hooks, and query keys.
- Public re-exports for the full invitation hook surface.

### Changed

- Invitation service and hook comments were expanded to clearly describe the current backend path mismatches and the required integration follow-up.
- Package version bumped to `0.9.1`.

## [v0.9.0] - 2026-06-09

### Added

- Invitation domain types for invite-code records, drafts, validation requests, and generate-code payloads.
- Invitation service methods for generating, listing, reading, and deleting invite codes.
- TanStack Query hooks for invitation reads and invite-code mutations.
- Public module exports for the invitation APIs.

### Changed

- Invitation query keys, service paths, and hook comments now document the current backend alignment caveats for the invitation flow.
- Package version bumped to `0.9.0`.

## [v0.8.1] - 2026-06-09

### Added

- Detailed organization documentation for types, services, query hooks, and cache keys.
- Public re-exports for the full organization hook surface.

### Changed

- Organization service, hook, and type comments were expanded to describe API shapes, multipart logo handling, and cache behavior.
- Package version bumped to `0.8.1`.

## [v0.8.0] - 2026-06-09

### Added

- Organization domain types for organization profiles, create/update payloads, and optional logo file uploads.
- Organization service methods for list/detail reads, create, update, and delete operations.
- TanStack Query hooks for organization list/detail queries and create/update/delete mutations.
- Public module exports for the organization APIs.

### Changed

- Organization parsing now preserves nested employees, projects, attachments, and derived logo data from backend responses.
- Organization mutations now preserve nested cache data where possible and invalidate related user and employee caches after writes.
- Package version bumped to `0.8.0`.

## [v0.7.1] - 2026-06-07

### Added

- Detailed issue documentation for types, services, hooks, and cache keys.
- Public re-exports for the full issue hook surface.

### Changed

- Issue service and hook comments were expanded to describe API shapes, cache behavior, and author resolution.
- Package version bumped to `0.7.1`.

## [v0.7.0] - 2026-06-07

### Added

- Issue domain types for issue metadata, status, type, comments, and file uploads.
- Issue comment domain types and serializers for issue discussion.
- Issue service functions for list/detail reads, project/task filtering, CRUD operations, and comment handling.
- TanStack Query hooks for issue reads, mutations, comments, comment mutations, and detail prefetching.
- Public module exports for the issue APIs.

### Changed

- Package version bumped to `0.7.0`.

## [v0.6.1] - 2026-06-07

### Added

- Detailed work-category documentation for types, services, hooks, and cache keys.
- Public re-exports for the full work-category hook surface.

### Changed

- Work-category service and hook comments were expanded to describe API shapes and cache behavior.
- Package version bumped to `0.6.1`.

## [v0.6.0] - 2026-06-06

### Added

- Work-category domain types for category metadata and create/update payloads.
- Work-category service functions for list/detail reads and CRUD operations.
- TanStack Query hooks for work-category reads, mutations, and cache keys.
- Public module exports for the work-category APIs.

### Changed

- Package version bumped to `0.6.0`.

## [v0.5.1] - 2026-06-06

### Added

- Expanded task module exports for the task query hooks and prefetch helper.
- Detailed documentation for task types, statuses, service methods, and hooks.

### Changed

- Task service and hook comments were normalized and expanded for the current task module surface.
- Package version bumped to `0.5.1`.

## [v0.5.0] - 2026-06-06

### Added

- Task domain types, services, and hooks for task management and project-scoped task queries.
- Task prefetch helper for warming detail caches on hover or focus.
- Public module exports for the task APIs.

### Changed

- Package version bumped to `0.5.0`.

## [v0.4.1] - 2026-06-06

### Added

- Hook exports for project list, detail, organization, employee, and project-member queries.
- Project prefetch helper for warming detail caches on hover or focus.

### Changed

- Project service and type handling now preserve richer nested project data across partial responses.
- Project and employee model definitions were expanded to support member, issue, task, and work-category relationships.
- Package version bumped to `0.4.1`.

## [v0.4.0] - 2026-06-06

### Added

- Project domain types for project metadata, statuses, file uploads, and create/update payloads.
- Issue, task, and work-category domain types used by the new project graph model.
- Project service functions for list/detail reads, organization filtering, employee membership, CRUD, and file-aware writes.
- TanStack Query hooks for project list/detail queries, prefetching, and mutation workflows.
- Public module exports for the new project APIs.

### Changed

- Package version bumped to `0.4.0`.

## [v0.3.3] - 2026-06-06

### Added

- `useEmployeeRoles()` for deriving the current employee's organisation-scope roles from the cached employee profile.
- Public export for the employee roles hook.

### Changed

- Package version bumped to `0.3.3`.
- Package license changed from `UNLICENSED` to `MIT`.

## [v0.3.2] - 2026-06-06

### Added

- GitHub Actions workflow for publishing releases to GitHub Packages.
- Package metadata for repository, homepage, issues, author, license, and published files.

### Changed

- Package version bumped to `0.3.2`.
- Publish flow now uses `prepublishOnly` to build before packaging.
- Publish configuration was added for the GitHub Packages registry.

## [v0.3.1] - 2026-06-06

### Added

- `userService.getUserEmployees()` for fetching the current user's employee memberships.
- `useUserEmployees()` for querying the current user's memberships across organizations.

### Changed

- User service parsing now handles employee membership responses with dedicated validation and error handling.
- Documentation and inline comments were refreshed across the user and attachment mutation hooks.
- Package version bumped to `0.3.1`.

## [v0.3.0] - 2026-06-06

### Added

- Employee domain types for profiles, statuses, departments, org roles, and create/update payloads.
- Employee service functions for reading, updating, deleting, and linking employees to organizations.
- TanStack Query hooks for employee queries, mutations, and manager-name lookup helpers.
- Organization query key factories for employee-related cache coordination.
- Public module exports for the employee APIs.

### Changed

- Package version bumped to `0.3.0`.
- Added `@types/react` to devDependencies to support the new hook typings.

## [v0.2.0] - 2026-06-05

### Added

- User domain types for profiles, roles, update payloads, and file-upload metadata.
- User service functions for reading and updating the current user profile.
- TanStack Query hooks for user queries and mutations.
- Public module exports for the new user APIs.

### Changed

- The TypeScript target was updated to `ES2023`.
- User-related attachment, service, and hook imports were normalized to relative paths.

## [v0.1.1] - 2026-06-05

### Fixed

- Updated attachment-related import paths to use relative imports.
- Removed the now-unneeded path alias entry from `tsconfig.json`.

## [v0.1.0] - 2026-06-05

### Added

- Initial changelog documenting the first published versions of `@tornotron/echno-core`.

## [v0.0.1] - 2026-06-05

### Added

- Attachment domain types and upload payload models.
- Attachment service functions for file handling operations.
- TanStack Query hooks for attachment queries and mutations.
- Public module exports for attachment types and services.
- Date parsing helpers and ID parsing utilities for payload normalization.

### Changed

- The package entrypoint now re-exports attachment-related APIs.

## [v0.0.0] - 2026-06-05

### Added

- Project setup for the shared `echno-core` package.
- TypeScript build and `prepare` workflow for publishing.
- Foundation utilities and module exports in `src/index.ts`.
- Error handling helpers with field-level validation support.
- Cache merge utilities and TanStack Query option profiles.
- API client and shared API service helpers.
- Structured logging with PII sanitization and environment-aware output.
- Client-side role-check utilities.
- Project README with overview, architecture, and usage guidance.

### Fixed

- `package.json` now includes a `prepare` script for TypeScript compilation.
