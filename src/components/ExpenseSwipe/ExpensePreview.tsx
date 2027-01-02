// The expense a swipe brings in, drawn from data already in Onyx. It opens no report and creates no thread, because the
// swipe can still be cancelled. The arrows' own handler does that once the swipe lands.
import MoneyReportView from '@components/ReportActionItem/MoneyReportView';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';

import useCarouselTransactionIDs from '@hooks/useCarouselTransactionIDs';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';

import {isOneTransactionReport} from '@libs/ReportUtils';
import type {TransactionThreadNavigationDescriptor} from '@libs/TransactionThreadNavigationUtils';
import {getMerchant} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

import type {SiblingExpense} from './types';

type ExpensePreviewProps = {
    expense: SiblingExpense;
};

function ExpensePreview({expense}: ExpensePreviewProps) {
    const {transactionID, threadReportID} = expense;
    const {snapshot} = useCarouselTransactionIDs();
    // Home "Recently added" opens expenses that may not be in Onyx yet, and only its descriptors hold their data.
    const descriptorSelector = (descriptors: OnyxEntry<Record<string, TransactionThreadNavigationDescriptor>>) => descriptors?.[transactionID];
    const [descriptor] = useOnyx(ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS, {selector: descriptorSelector});
    const reportID = expense.reportID ?? descriptor?.reportID;
    const reportActionID = expense.reportActionID ?? descriptor?.reportAction?.reportActionID;

    const [liveTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    const [liveReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [threadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`);
    const transaction = liveTransaction ?? snapshot?.data?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] ?? descriptor?.transaction;
    const report = liveReport ?? snapshot?.data?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] ?? descriptor?.report;
    const policy = usePolicy(report?.policyID);

    return (
        <>
            {/* A report with one expense opens as that expense, with the report's own fields above it. */}
            {isOneTransactionReport(report) && (
                <MoneyReportView
                    report={report}
                    policy={policy}
                    isCombinedReport
                    shouldShowTotal={false}
                    shouldHideThreadDividerLine={false}
                    shouldShowAnimatedBackground={false}
                />
            )}
            <MoneyRequestView
                // A thread that is missing or not loaded gets a placeholder, because the view shows a skeleton without one.
                transactionThreadReport={threadReport ?? {reportID: CONST.FAKE_REPORT_ID, parentReportID: reportID, parentReportActionID: reportActionID}}
                parentReportID={reportID}
                expensePolicy={policy}
                // The view reads only the modified merchant of a transaction it is given, and that is empty until someone edits it.
                updatedTransaction={transaction && {...transaction, modifiedMerchant: getMerchant(transaction)}}
            />
        </>
    );
}

export default ExpensePreview;
