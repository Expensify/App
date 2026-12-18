/**
 * Reads what one violation fixer card shows: the expense, its report and policy, and the fixes its violations call
 * for. Every read is a single member key, so writes to other expenses don't re-render the card.
 */
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getTagLists} from '@libs/PolicyUtils';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {isMarkAsCashActionForTransaction} from '@libs/ReportPrimaryActionUtils';
import {canHoldUnholdReportAction} from '@libs/ReportUtils';

import {getSubmitterReviewableViolations} from '@pages/home/ForYouSection/useReviewFlaggedExpenses';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxEntry} from 'react-native-onyx';

import type {ViolationFix} from './getViolationFixes';

import getViolationFixes from './getViolationFixes';
import useEnsureViolationFixerThread from './useEnsureViolationFixerThread';

type ViolationFixerCardData = {
    transaction: OnyxEntry<Transaction>;
    expenseReport: OnyxEntry<Report>;
    transactionThreadReport: OnyxEntry<Report>;

    /** The thread's ID, which can be known before the thread report itself has loaded */
    transactionThreadReportID: string | undefined;

    policy: OnyxEntry<Policy>;

    fixes: ViolationFix[];

    /** Gives the expense's thread ID, creating the thread optimistically when the expense has none yet */
    ensureThread: () => string | undefined;
};

function useViolationFixerCardData(transactionID: string, reportID: string): ViolationFixerCardData {
    const [session] = useOnyx(ONYXKEYS.SESSION, {
        selector: (value) => ({accountID: value?.accountID, email: value?.email}),
    });
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    const [violations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
    const [expenseReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [iouAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        selector: (reportActions) => getIOUActionForTransactionID(Object.values(reportActions ?? {}), transactionID),
    });
    // The thread is the child report of the expense's IOU action. The transaction only records it when it came from a search snapshot.
    const transactionThreadReportID = iouAction?.childReportID ?? transaction?.transactionThreadReportID;
    const [transactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`);
    // The hold action on the thread records who placed the hold, which decides who may remove it.
    const holdReportActionID = transaction?.comment?.hold;
    const [holdReportAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {
        selector: (reportActions) => (holdReportActionID ? reportActions?.[holdReportActionID] : undefined),
    });
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(expenseReport?.policyID)}`);
    const [tagListNames = getEmptyArray<string>()] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(expenseReport?.policyID)}`, {
        selector: (policyTags) => getTagLists(policyTags).map(({name}) => name),
    });

    const ensureThread = useEnsureViolationFixerThread({transaction, expenseReport, transactionThreadReport, transactionThreadReportID});

    const currentUserEmail = session?.email ?? '';
    const currentUserAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const reviewableViolations = getSubmitterReviewableViolations(transaction, violations, expenseReport, policy, session);
    // The rules, logins and report actions only decide whether the expense can be held, so they are left out.
    const {canUnholdRequest} = canHoldUnholdReportAction(expenseReport, iouAction, holdReportAction, transaction, policy, currentUserAccountID, undefined, undefined, undefined, []);
    const canMarkAsCash = !!expenseReport && isMarkAsCashActionForTransaction(currentUserEmail, currentUserAccountID, expenseReport, violations ?? [], policy);

    return {
        transaction,
        expenseReport,
        transactionThreadReport,
        transactionThreadReportID,
        policy,
        fixes: getViolationFixes(reviewableViolations, tagListNames, {canRemoveHold: canUnholdRequest, canMarkAsCash}),
        ensureThread,
    };
}

export default useViolationFixerCardData;
export type {ViolationFixerCardData};
