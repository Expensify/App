/**
 * Declares the reverse lookups Onyx maintains over its collections (see `ONYXKEYS.INDEXES`). Onyx updates only the
 * groups a write touches, so readers get "report to its transactions" or "workspace member to their chat" without
 * scanning a whole collection. This file imports no app library, so anything can import it without an import cycle.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {IndexConfigs} from 'react-native-onyx';

/** Builds the group key of the workspace chat a member owns on a workspace. */
function getPolicyExpenseChatGroupKey(policyID: string, ownerAccountID: number): string {
    return `${policyID}_${ownerAccountID}`;
}

function getFilingReportID(transaction: Transaction | null | undefined): string | undefined {
    // A reject the server refused leaves a stale local copy behind. It stays on the original report so the user can
    // see the error and dismiss it.
    return transaction?.rejectFailedFromReportID ?? transaction?.reportID;
}

const ONYX_INDEXES = {
    [ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_REPORT_ID]: {
        sourceCollection: ONYXKEYS.COLLECTION.TRANSACTION,
        getGroupKey: (transaction) => transaction.reportID,
    },
    [ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_FILING_REPORT_ID]: {
        sourceCollection: ONYXKEYS.COLLECTION.TRANSACTION,
        getGroupKey: getFilingReportID,
    },
    [ONYXKEYS.INDEXES.POLICY_EXPENSE_CHAT_IDS_BY_POLICY_ID_AND_OWNER]: {
        sourceCollection: ONYXKEYS.COLLECTION.REPORT,
        getGroupKey: (report) => {
            const isThread = !!report.parentReportID && !!report.parentReportActionID;
            if (report.chatType !== CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT || isThread || !report.policyID || !report.ownerAccountID) {
                return undefined;
            }
            return getPolicyExpenseChatGroupKey(report.policyID, report.ownerAccountID);
        },
    },
    [ONYXKEYS.INDEXES.REPORT_IDS_BY_POLICY_ID]: {
        sourceCollection: ONYXKEYS.COLLECTION.REPORT,
        getGroupKey: (report) => report.policyID,
    },
    [ONYXKEYS.INDEXES.REPORT_IDS_BY_CHAT_REPORT_ID]: {
        sourceCollection: ONYXKEYS.COLLECTION.REPORT,
        getGroupKey: (report) => report.chatReportID,
    },
    [ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_ORIGINAL_TRANSACTION_ID]: {
        sourceCollection: ONYXKEYS.COLLECTION.TRANSACTION,
        getGroupKey: (transaction) => transaction.comment?.originalTransactionID,
    },
} satisfies IndexConfigs;

export default ONYX_INDEXES;
export {getFilingReportID, getPolicyExpenseChatGroupKey};
