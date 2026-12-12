import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import type * as OnyxCommon from './OnyxCommon';

/** The pending member of report */
type PendingChatMember = {
    /** Account ID of the pending member */
    accountID: string;

    /** Action to be applied to the pending member of report */
    pendingAction: OnyxCommon.PendingAction;

    errors?: OnyxCommon.Errors;
};

/** Per-report business state. Loading flags, pagination cursors, and last-visit timestamps
 *  are tracked in dedicated Onyx keys (RAM_ONLY_REPORT_LOADING_STATE, REPORT_PAGINATION_STATE,
 *  REPORT_LAST_VISIT_TIMES) and are NOT part of this type. */
type ReportMetadata = {
    isOptimisticReport?: boolean;
    pendingChatMembers?: PendingChatMember[];

    /** Whether the report has violations or errors */
    errors?: OnyxCommon.Errors;

    /** Pending expense action for DEW policies (e.g., SUBMIT or APPROVE in progress) */
    pendingExpenseAction?: ValueOf<typeof CONST.EXPENSE_PENDING_ACTION>;

    /** Local request outcomes keyed by action ID, so late responses cannot complete newer feedback. */
    actionFeedback?: Record<string, {isSettled: boolean; isSuccessful: boolean}>;

    /** Highlight flags for transactions just added to this report, keyed `${transactionID}:${flaggedAt}`. */
    pendingNewTransactionIDs?: Record<string, true | null>;
};

export default ReportMetadata;

export type {PendingChatMember};
