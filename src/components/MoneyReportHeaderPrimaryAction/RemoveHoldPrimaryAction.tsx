import Button from '@components/Button';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getAllExpensesToHoldIfApplicable} from '@libs/ReportPrimaryActionUtils';
import {getLinkedIOUTransaction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {loginSelector} from '@src/selectors/PersonalDetails';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React from 'react';

import type {SimpleActionProps} from './types';

import useTransactionThreadData from './useTransactionThreadData';

function RemoveHoldPrimaryAction({reportID, chatReportID, isDisabled}: SimpleActionProps) {
    const {translate} = useLocalize();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();

    const {login: currentUserLogin, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {moneyRequestReport, isOffline, reportActions, transactionThreadReportID, requestParentReportAction} = useTransactionThreadData(reportID, chatReportID);
    const {moneyRequestReportActions} = useMoneyReportTransactionThread();
    const parentReportAction = useParentReportAction(moneyRequestReport);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [reportOwnerLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);

    const {transactions: reportTransactionsMap} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);
    const transactions = Object.values(reportTransactionsMap);

    return (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.REMOVE_HOLD}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            isDisabled={isDisabled}
            onPress={() => {
                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                const IOUActions = getAllExpensesToHoldIfApplicable(moneyRequestReport, reportActions, transactions, policy, currentUserAccountID, rules, reportOwnerLogin);

                if (IOUActions.length) {
                    for (const action of IOUActions) {
                        const linkedTransaction = getLinkedIOUTransaction(action, transactions);
                        const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${linkedTransaction?.transactionID}`];
                        changeMoneyRequestHoldStatus({
                            reportAction: action,
                            iouTransaction: linkedTransaction,
                            iouTransactionReport: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${linkedTransaction?.reportID}`],
                            iouTransactionReportActions: moneyRequestReportActions,
                            reportActionChildReport: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${action?.childReportID}`],
                            policy,
                            isOffline,
                            currentUserLogin: currentUserLogin ?? '',
                            currentUserAccountID,
                            transactionViolations,
                            isTrackIntentUser,
                            delegateAccountID,
                            rules,
                        });
                    }
                    return;
                }

                const moneyRequestAction = transactionThreadReportID ? requestParentReportAction : parentReportAction;
                if (!moneyRequestAction) {
                    return;
                }

                const linkedTransaction = getLinkedIOUTransaction(moneyRequestAction, transactions);
                const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${linkedTransaction?.transactionID}`];
                changeMoneyRequestHoldStatus({
                    reportAction: moneyRequestAction,
                    iouTransaction: linkedTransaction,
                    iouTransactionReport: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${linkedTransaction?.reportID}`],
                    iouTransactionReportActions: moneyRequestReportActions,
                    reportActionChildReport: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${moneyRequestAction?.childReportID}`],
                    policy,
                    isOffline,
                    currentUserLogin: currentUserLogin ?? '',
                    currentUserAccountID,
                    transactionViolations,
                    isTrackIntentUser,
                    delegateAccountID,
                    rules,
                });
            }}
        >
            <Button.Text>{translate('iou.unhold')}</Button.Text>
        </Button>
    );
}

export default RemoveHoldPrimaryAction;
