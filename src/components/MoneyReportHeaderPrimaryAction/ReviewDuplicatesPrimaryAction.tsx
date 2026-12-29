import Button from '@components/Button';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getIOUActionForReportID} from '@libs/ReportActionsUtils';
import {getOrCreateTransactionThreadReportID} from '@libs/TransactionThreadNavigationUtils';
import {isDuplicate} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {loginSelector} from '@src/selectors/PersonalDetails';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import React from 'react';

import type {SimpleActionProps} from './types';

import useTransactionThreadData from './useTransactionThreadData';

function ReviewDuplicatesPrimaryAction({reportID, chatReportID, isDisabled}: SimpleActionProps) {
    const {translate} = useLocalize();
    const {accountID, email} = useCurrentUserPersonalDetails();

    const {moneyRequestReport, transactionThreadReportID} = useTransactionThreadData(reportID, chatReportID);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [ownerLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);

    const {transactions: reportTransactionsMap} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);
    const transactions = Object.values(reportTransactionsMap);

    const duplicateTransaction = transactions.find((reportTransaction) =>
        isDuplicate(
            reportTransaction,
            email ?? '',
            accountID,
            moneyRequestReport,
            ownerLogin,
            policy,
            allTransactionViolations?.[ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS + reportTransaction.transactionID],
        ),
    );
    const duplicateIOUAction = getIOUActionForReportID(moneyRequestReport?.reportID, duplicateTransaction?.transactionID);
    const duplicateThreadReportID = duplicateIOUAction?.childReportID;
    const duplicateActorAccountID = duplicateIOUAction?.actorAccountID;
    // A thread that was never opened can be in Onyx without its parent link, and duplicate review resolves the
    // expense through that link, so such a thread still needs the optimistic parent fields merged in.
    const [duplicateThreadReportExists] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(duplicateThreadReportID)}`, {
        selector: (report) => !!report?.reportID && !!report?.parentReportID,
    });
    const [personalDetails] = usePersonalDetailsByIDs([accountID, moneyRequestReport?.ownerAccountID, moneyRequestReport?.managerID, duplicateActorAccountID]);

    return (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.REVIEW_DUPLICATES}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            isDisabled={isDisabled}
            onPress={() => {
                const threadID =
                    transactionThreadReportID ??
                    (duplicateTransaction
                        ? getOrCreateTransactionThreadReportID(
                              {
                                  threadReportID: duplicateThreadReportID,
                                  threadReportExists: !!duplicateThreadReportExists,
                                  iouReport: moneyRequestReport,
                                  iouReportAction: duplicateIOUAction,
                                  transaction: duplicateTransaction,
                              },
                              {
                                  introSelected,
                                  conciergeChat,
                                  isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                                  hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                                  currentUserEmail: email,
                                  currentUserAccountID: accountID,
                                  personalDetails,
                                  fullPolicySnapshotLastModifiedByPolicyID:
                                      moneyRequestReport?.policyID && fullPolicySnapshotLastModified ? {[moneyRequestReport.policyID]: fullPolicySnapshotLastModified} : undefined,
                              },
                          )
                        : undefined);
                if (threadID) {
                    // Navigate on the microtask queue so the optimistic transaction thread is committed to Onyx before we navigate.
                    Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TRANSACTION_DUPLICATE_REVIEW.getRoute(threadID))));
                }
            }}
        >
            <Button.Text>{translate('iou.reviewDuplicates')}</Button.Text>
        </Button>
    );
}

export default ReviewDuplicatesPrimaryAction;
