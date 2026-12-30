/**
 * @module client-remarks/enums
 *
 * Enumerated values shared by the client-remarks domain.
 */

/**
 * The kinds of item a client or owner can leave a remark on. A closed set:
 * the server resolves the item within the caller's organization and refuses
 * any other value.
 */
export enum ClientRemarkItemType {
  /** A project task. Its id is a number, sent as a string. */
  task = 'TASK',
  /** A quality or safety inspection. Its id is a UUID. */
  inspection = 'INSPECTION',
  /** A contractor bill in Work Progress billing. Its id is a UUID. */
  bill = 'BILL',
}

/** Human-readable noun for each {@link ClientRemarkItemType}. */
export const clientRemarkItemTypeLabels: Record<ClientRemarkItemType, string> = {
  [ClientRemarkItemType.task]: 'Task',
  [ClientRemarkItemType.inspection]: 'Inspection',
  [ClientRemarkItemType.bill]: 'Bill',
};

/** Where a client remark stands. */
export enum ClientRemarkStatus {
  /** Waiting to be addressed. While open, the organization may hold staff changes to the item. */
  open = 'OPEN',
  /** Addressed, with a note saying how. */
  resolved = 'RESOLVED',
}

/** Human-readable label for each {@link ClientRemarkStatus}. */
export const clientRemarkStatusLabels: Record<ClientRemarkStatus, string> = {
  [ClientRemarkStatus.open]: 'Open',
  [ClientRemarkStatus.resolved]: 'Resolved',
};
