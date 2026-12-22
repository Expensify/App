import {getTodoReportsForSearchKey} from '@libs/TodosUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ApprovalRulesByPolicyIDDerivedValue, Policy, Report, ReportMetadata, Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {useState} from 'react';
// We need direct access to useOnyx from react-native-onyx to avoid reading search snapshots instead of live report data
// eslint-disable-next-line no-restricted-imports
import {useOnyx} from 'react-native-onyx';

// While idle, every write to a collection selects the same `undefined`, so Onyx skips the re-render.
const idleReportsSelector = (): OnyxCollection<Report> => undefined;
const idleTransactionsSelector = (): OnyxCollection<Transaction> => undefined;
const idleTransactionIDsByReportIDSelector = (): OnyxCollection<readonly string[]> => undefined;
const idlePoliciesSelector = (): OnyxCollection<Policy> => undefined;
const idleReportMetadataSelector = (): OnyxCollection<ReportMetadata> => undefined;
const idleApprovalRulesSelector = (): ApprovalRulesByPolicyIDDerivedValue | undefined => undefined;

/**
 * Lightweight check for whether the current user has at least one expense report awaiting their approval.
 *
 * Unlike `useTodoCounts`, this only subscribes to the Onyx collections the approve predicate actually reads
 * (reports, transactions, policies, report metadata) and computes just the approve bucket, so it does not
 * recompute on the frequent report-action / NVP writes the full to-do classification listens to.
 *
 * Pass `shouldWatchForApprovals: false` (e.g. an unfocused screen) to freeze the result: while off it skips the
 * classification and returns the last computed value, so it stops recomputing on background Onyx writes. Writes to the
 * collections still re-render the consumer.
 *
 * Also pass `shouldStayIdleWhileNotWatching: true` for an always mounted consumer that does not need the flag while not
 * watching. It then never classifies and writes to the collections stop re-rendering it, until it watches again.
 */
function useHasReportAwaitingApproval(shouldWatchForApprovals = true, shouldStayIdleWhileNotWatching = false): boolean {
    const isIdle = shouldStayIdleWhileNotWatching && !shouldWatchForApprovals;

    // Switching a selector on and off is safe: `useOnyx` re-selects from the current snapshot in the same render.
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: isIdle ? idleReportsSelector : undefined,
    });
    const [allTransactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION, {selector: isIdle ? idleTransactionsSelector : undefined});
    const [transactionIDsByReportID] = useOnyx(ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_REPORT_ID, {selector: isIdle ? idleTransactionIDsByReportIDSelector : undefined});
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: isIdle ? idlePoliciesSelector : undefined,
    });
    const [allReportMetadata] = useOnyx(ONYXKEYS.COLLECTION.REPORT_METADATA, {
        selector: isIdle ? idleReportMetadataSelector : undefined,
    });
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [approvalRulesByPolicyID] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID, {
        selector: isIdle ? idleApprovalRulesSelector : undefined,
    });

    // Holds the last computed result so a frozen (inactive) consumer can keep returning it without recomputing.
    const [frozen, setFrozen] = useState<boolean | null>(null);

    if (isIdle) {
        return frozen ?? false;
    }

    // While frozen, reuse the last captured result and skip the classification below.
    if (!shouldWatchForApprovals && frozen !== null) {
        return frozen;
    }

    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const {reports} = getTodoReportsForSearchKey(CONST.SEARCH.SEARCH_KEYS.APPROVE, {
        allReports,
        allTransactions,
        transactionIDsByReportID,
        allPolicies,
        allReportMetadata,
        allReportNameValuePairs: undefined,
        allReportActions: undefined,
        personalDetailsList: undefined,
        bankAccountList: undefined,
        currentUserAccountID,
        login: '',
        areTransactionsLoaded: true,
        approvalRulesByPolicyID,
    });
    const hasReportAwaitingApproval = reports.length > 0;

    // Capture the latest result so it can be returned verbatim once the consumer freezes. Only re-store on an actual
    // change so the setState-during-render can't loop.
    if (frozen !== hasReportAwaitingApproval) {
        setFrozen(hasReportAwaitingApproval);
    }

    return hasReportAwaitingApproval;
}

export default useHasReportAwaitingApproval;
