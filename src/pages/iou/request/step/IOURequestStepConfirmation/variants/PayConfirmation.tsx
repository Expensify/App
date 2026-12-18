import ManualConfirmationList from '@components/MoneyRequestConfirmationList/variants/ManualConfirmationList';

import {resolveOptimisticChatReportID} from '@libs/IOUUtils';
import {submitWithDismissFirst} from '@libs/Navigation/helpers/submitWithDismissFirst';
import Navigation from '@libs/Navigation/Navigation';

import useSendMoneySubmission from '@pages/iou/request/step/confirmation/submission/useSendMoneySubmission';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
import React from 'react';
import Onyx from 'react-native-onyx';

import type {ConfirmationVariantProps} from './types';

type PayConfirmationProps = Omit<ConfirmationVariantProps, 'orchestratorProps'> & {
    /** Report revealed after sending money. */
    destinationReportID: string | undefined;

    /** Optimistic ID of a not-yet-created P2P chat the money is sent into. */
    optimisticP2PDestinationReportID: string | undefined;
};

/** Confirms sending money, through SendMoney. */
function PayConfirmation({submissionParams, listProps, destinationReportID, optimisticP2PDestinationReportID}: PayConfirmationProps) {
    const {transaction, report, participants, currentUserPersonalDetails, submitLock} = submissionParams;
    const {isConfirmed, setIsConfirmed} = submitLock;

    const {sendMoney} = useSendMoneySubmission({...submissionParams, setIsConfirmed});

    const handleSendMoney = async (paymentMethod: PaymentMethodType | undefined) => {
        if (isConfirmed) {
            return;
        }

        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces the REPORT_TRANSACTIONS_AND_VIOLATIONS derived value, which never read a Search snapshot
        const [quickAction, allTransactions, allTransactionViolations] = await Onyx.multiGet([
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
        ]);
        const reportTransactionsAndViolations = getReportTransactionsAndViolationsIndex(allTransactions, allTransactionViolations);
        const hasReportTransactions = !!report?.reportID && Object.values(reportTransactionsAndViolations?.[report.reportID]?.transactions ?? {}).some(Boolean);

        if (paymentMethod !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE && paymentMethod !== CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
            sendMoney(paymentMethod, {shouldHandleNavigation: true, shouldStartTracking: true, quickAction, hasReportTransactions});
            return;
        }

        const participant = participants.at(0);
        if (!participant) {
            sendMoney(paymentMethod, {shouldHandleNavigation: true, shouldStartTracking: true, quickAction, hasReportTransactions});
            return;
        }

        const resolvedReportIDs = optimisticP2PDestinationReportID
            ? {optimisticChatReportID: optimisticP2PDestinationReportID, chatReportID: optimisticP2PDestinationReportID}
            : resolveOptimisticChatReportID([participant.accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserPersonalDetails.accountID], report);
        const payDestinationReportID = optimisticP2PDestinationReportID ?? destinationReportID ?? resolvedReportIDs.chatReportID;

        // getTopmostReportId also returns a wide pre-mounted report that is still hidden, so it is trusted only without a wide pre-mount.
        if (!payDestinationReportID || (!Navigation.getPreMountedFullscreenRouteKey() && Navigation.getTopmostReportId() === payDestinationReportID)) {
            sendMoney(paymentMethod, {resolvedReportIDs, shouldHandleNavigation: true, shouldStartTracking: true, quickAction, hasReportTransactions});
            return;
        }

        setIsConfirmed(true);
        submitWithDismissFirst({
            executeWrite: (overrides) =>
                sendMoney(paymentMethod, {
                    shouldHandleNavigation: overrides.shouldHandleNavigation,
                    resolvedReportIDs,
                    shouldStartTracking: false,
                    quickAction,
                    hasReportTransactions,
                }),
            destinationReportID: payDestinationReportID,
            telemetryContext: {
                scenario: CONST.TELEMETRY.SUBMIT_EXPENSE_SCENARIO.SEND_MONEY,
                iouType: CONST.IOU.TYPE.PAY,
                requestType: CONST.IOU.TYPE.PAY,
                isFromGlobalCreate: !report?.reportID,
                hasReceipt: !!transaction?.receipt,
            },
        });
    };

    return (
        <ManualConfirmationList
            {...listProps}
            onSendMoney={handleSendMoney}
            isConfirming={false}
        />
    );
}

export default PayConfirmation;
