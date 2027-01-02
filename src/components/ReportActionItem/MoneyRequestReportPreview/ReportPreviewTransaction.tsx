import TransactionPreview from '@components/ReportActionItem/TransactionPreview';
import type {TransactionPreviewProps} from '@components/ReportActionItem/TransactionPreview/types';

import useOnyxState from '@hooks/useOnyxState';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import React from 'react';

type ReportPreviewTransactionProps = Omit<TransactionPreviewProps, 'action' | 'reportID' | 'transactionID'> & {
    /** The expense to show */
    transaction: Transaction;
};

/**
 * An expense of the report preview. It reads its own action, because the list only re-renders an expense when the expense changes.
 * The action is looked up in the expense's own report, which differs from the previewed report after a failed reject.
 */
function ReportPreviewTransaction({transaction, ...props}: ReportPreviewTransactionProps) {
    const {reportID, transactionID} = transaction;
    const action = useOnyxState(
        (state) => getIOUActionForTransactionID(Object.values(state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`] ?? {}), transactionID),
        {shouldUseLiveData: true},
    );

    return (
        <TransactionPreview
            {...props}
            action={action}
            reportID={reportID}
            transactionID={transactionID}
        />
    );
}

export default ReportPreviewTransaction;
