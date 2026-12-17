import AnimatedSubmitButton from '@components/AnimatedSubmitButton';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import {useMoneyReportHeaderModals} from '@components/MoneyReportHeaderModalsContext';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import {ReportSubmitToPopoverAnchor, useOpenReportSubmitToPopover} from '@components/ReportSubmitToPopoverAnchor';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useConfirmSubmitReportViolations from '@hooks/useConfirmSubmitReportViolations';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useSearchShouldCalculateTotals from '@hooks/useSearchShouldCalculateTotals';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useStrictPolicyRules from '@hooks/useStrictPolicyRules';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {search} from '@libs/actions/Search';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {markHomeTodoReviewActionUndone, pauseHomeTodoReview, resumeHomeTodoReview} from '@libs/HomeTodoReviewPause';
import {hasDynamicExternalWorkflow, isSubmitPolicy} from '@libs/PolicyUtils';
import {isSubmitViaPDFAction} from '@libs/ReportPrimaryActionUtils';
import {
    hasViolations as hasViolationsReportUtils,
    shouldBlockSubmitDueToDeletedWorkspace,
    shouldBlockSubmitDueToPreventSelfApproval,
    shouldBlockSubmitDueToStrictPolicyRules,
    shouldShowMarkAsDone,
} from '@libs/ReportUtils';
import {getSubmitBlockReason, showSubmitBlockModal} from '@libs/TransactionUtils';

import {retractReport, setPreferredReportSubmissionMethod, submitReport} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import {delegateEmailSelector} from '@selectors/Account';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {getArchiveReason} from '@selectors/Report';
import {isCardStatementReportSelector} from '@selectors/ReportNameValuePairs';
import React from 'react';
import Onyx from 'react-native-onyx';

const ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

type SubmitPrimaryActionProps = {
    reportID: string | undefined;
    /** Disables the Submit button, e.g. while expenses are selected */
    isDisabled?: boolean;
};

type SubmissionMethod = ValueOf<typeof CONST.REPORT.SUBMISSION_METHOD>;

function SubmitPrimaryAction({reportID, isDisabled}: SubmitPrimaryActionProps) {
    const {startSubmittingAnimation} = usePaymentAnimationsContext();

    return (
        <ReportSubmitToPopoverAnchor
            reportID={reportID}
            onSubmitSuccess={startSubmittingAnimation}
            anchorAlignment={ANCHOR_ALIGNMENT}
        >
            <SubmitPrimaryActionContent
                reportID={reportID}
                isDisabled={isDisabled}
            />
        </ReportSubmitToPopoverAnchor>
    );
}

function SubmitPrimaryActionContent({reportID, isDisabled}: SubmitPrimaryActionProps) {
    const {isSubmittingAnimationRunning, stopAnimation, startSubmittingAnimation} = usePaymentAnimationsContext();
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const {accountID, email} = useCurrentUserPersonalDetails();
    const {isBetaEnabled} = usePermissions();
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();
    const openReportSubmitToPopover = useOpenReportSubmitToPopover();
    const {openPDFDownload, showOfflineModal} = useMoneyReportHeaderModals();

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const isChatReportArchived = useReportIsArchived(moneyRequestReport?.chatReportID);
    const [chatArchiveReason] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`, {selector: getArchiveReason});
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [submitterPersonalDetails] = usePersonalDetail(moneyRequestReport?.ownerAccountID);
    const submitterLogin = submitterPersonalDetails?.login;
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const delegateAccountID = useDelegateAccountID();
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [preferredSubmissionMethod] = useOnyx(`${ONYXKEYS.COLLECTION.NVP_PREFERRED_REPORT_SUBMISSION_METHOD}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [isCardStatementReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(moneyRequestReport?.reportID)}`, {
        selector: isCardStatementReportSelector,
    });

    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {transactions: reportTransactions, violations} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);
    const transactions = Object.values(reportTransactions);
    const hasViolations = hasViolationsReportUtils(moneyRequestReport?.reportID, allTransactionViolations, accountID, email ?? '');
    const isDEWSubmission = hasDynamicExternalWorkflow(policy);
    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({
        policy,
        report: moneyRequestReport,
        isTrackIntentUser,
        rules,
    });

    const confirmSubmitReportViolations = useConfirmSubmitReportViolations({
        reportID: moneyRequestReport?.reportID,
        report: moneyRequestReport,
        policy,
        shouldShowMarkAsDoneCopy,
    });

    const {showConfirmModal} = useConfirmModal();

    const isBlockSubmitDueToPreventSelfApproval = shouldBlockSubmitDueToPreventSelfApproval(moneyRequestReport, policy, rules, submitterPersonalDetails);
    const isBlockSubmitDueToStrictPolicyRules = shouldBlockSubmitDueToStrictPolicyRules(
        moneyRequestReport?.reportID,
        violations,
        areStrictPolicyRulesEnabled,
        accountID,
        email ?? '',
        transactions,
        moneyRequestReport,
        policy,
    );
    const isBlockSubmitDueToDeletedWorkspace = shouldBlockSubmitDueToDeletedWorkspace(isChatReportArchived, chatArchiveReason);
    const shouldBlockSubmit = isBlockSubmitDueToStrictPolicyRules || isBlockSubmitDueToPreventSelfApproval || isBlockSubmitDueToDeletedWorkspace;

    // Submit via PDF is offered for any draft report the current user submits on a Submit workspace. The PDF flow
    // submits the report to the submitter, which is what makes the backend generate it.
    const canSubmitViaPDF = !!moneyRequestReport && isSubmitViaPDFAction(moneyRequestReport, accountID, policy);

    const {currentSearchQueryJSON, currentSearchKey} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const {currentSearchResults} = useSearchResultsContext();
    const shouldCalculateTotals = useSearchShouldCalculateTotals(currentSearchKey, true);

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Send', 'Document']);

    const submitExpenseReport = async (shouldExportToPDF = false, shouldDeferForPopoverDismiss = false, menuHidden?: Promise<void>) => {
        if (!moneyRequestReport || shouldBlockSubmit) {
            return;
        }

        const [userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd, account] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.ACCOUNT,
        ]);
        await menuHidden;

        // The PDF is rendered server-side, so Submit via PDF can't work offline. Show the offline modal instead of
        // opening a PDF modal that would spin indefinitely (mirrors the Download PDF action's offline handling).
        if (shouldExportToPDF && isOffline) {
            showOfflineModal();
            return;
        }

        const submitBlockReason = getSubmitBlockReason(transactions, !!isCardStatementReport);
        if (submitBlockReason) {
            showSubmitBlockModal(submitBlockReason, showConfirmModal, translate, shouldShowMarkAsDoneCopy);
            return;
        }

        if (!shouldExportToPDF && isSubmitPolicy(policy) && reportID) {
            confirmSubmitReportViolations(
                (shouldResolveAcknowledgedViolations) => {
                    openReportSubmitToPopover({shouldResolveAcknowledgedViolations});
                },
                {shouldDeferForPopoverDismiss},
            );
            return;
        }

        const delegateEmail = delegateEmailSelector(account);
        confirmSubmitReportViolations(
            (shouldResolveAcknowledgedViolations) => {
                submitReport({
                    getCurrencyDecimals,
                    expenseReport: moneyRequestReport,
                    expenseReportTransactions: transactions,
                    policy,
                    rules,
                    currentUserAccountIDParam: accountID,
                    currentUserEmailParam: email ?? '',
                    hasViolations,
                    isASAPSubmitBetaEnabled,
                    userBillingGracePeriodEnds,
                    amountOwed,
                    shouldResolveAcknowledgedViolations,
                    // Open the PDF download modal only once submitReport commits to running (it fires onSubmitted after its
                    // billing-restriction guard), so a restricted account that bails out early doesn't leave the modal stuck.
                    onSubmitted: () => {
                        startSubmittingAnimation();
                        if (shouldExportToPDF) {
                            const submittedReportID = moneyRequestReport.reportID;
                            // A Home to-do review would otherwise move on before the user can cancel the PDF.
                            pauseHomeTodoReview(submittedReportID);
                            // If the user cancels while the PDF is still generating, discard the submission (retract it back
                            // to draft) so they can resubmit — matching the pre-submit-via-PDF behavior.
                            openPDFDownload().then((result) => {
                                if (result?.action !== ModalActions.CLOSE) {
                                    resumeHomeTodoReview(submittedReportID);
                                    return;
                                }

                                // Stop the "Submitted" animation in lockstep with the retract so the header goes straight
                                // back to the Submit button instead of finishing the animation on a report that is open again.
                                stopAnimation();
                                retractReport(
                                    moneyRequestReport,
                                    chatReport,
                                    policy,
                                    accountID,
                                    email ?? '',
                                    hasViolations,
                                    isASAPSubmitBetaEnabled,
                                    delegateEmail,
                                    isTrackIntentUser,
                                    rules,
                                );
                                markHomeTodoReviewActionUndone(submittedReportID);
                            });
                        }
                    },
                    ownerBillingGracePeriodEnd,
                    delegateEmail,
                    delegateAccountID,
                    shouldExportToPDF,
                    submitterLogin,
                    personalDetailsByLogins: getPersonalDetailsByLogin(),
                    // Submit via PDF submits the report to the submitter (self); the backend keys off this to generate the PDF.
                    managerEmail: shouldExportToPDF ? email : undefined,
                    isTrackIntentUser,
                });
                if (currentSearchQueryJSON && !isOffline) {
                    search({
                        searchKey: currentSearchKey,
                        shouldCalculateTotals,
                        offset: 0,
                        queryJSON: currentSearchQueryJSON,
                        isLoading: !!currentSearchResults?.search?.isLoading,
                        shouldReturnTripRooms,
                    });
                }
            },
            {shouldDeferForPopoverDismiss},
        );
    };

    // While the submit animation is running, fall through to AnimatedSubmitButton so it can play the animation and call
    // stopAnimation; the dropdown has no animation lifecycle and would otherwise leave the header stuck on Submit.
    if (canSubmitViaPDF && !isSubmittingAnimationRunning) {
        const submitOptions: Array<DropdownOption<SubmissionMethod>> = [
            {
                value: CONST.REPORT.SUBMISSION_METHOD.SUBMIT,
                text: translate('common.submit'),
                icon: expensifyIcons.Send,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_SUBMIT_MENU.SUBMIT,
                shouldPassMenuHidden: true,
                onSelected: (menuHidden?: Promise<void>) => {
                    setPreferredReportSubmissionMethod(moneyRequestReport?.policyID, CONST.REPORT.SUBMISSION_METHOD.SUBMIT);
                    return submitExpenseReport(false, true, menuHidden);
                },
            },
            {
                value: CONST.REPORT.SUBMISSION_METHOD.SUBMIT_VIA_PDF,
                text: translate('common.submitViaPDF'),
                icon: expensifyIcons.Document,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_SUBMIT_MENU.SUBMIT_VIA_PDF,
                shouldPassMenuHidden: true,
                onSelected: (menuHidden?: Promise<void>) => {
                    setPreferredReportSubmissionMethod(moneyRequestReport?.policyID, CONST.REPORT.SUBMISSION_METHOD.SUBMIT_VIA_PDF);
                    return submitExpenseReport(true, true, menuHidden);
                },
            },
        ];
        const defaultSelectedIndex = preferredSubmissionMethod === CONST.REPORT.SUBMISSION_METHOD.SUBMIT_VIA_PDF ? 1 : 0;

        return (
            <ButtonWithDropdownMenu<SubmissionMethod>
                sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.SUBMIT}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                shouldAlwaysShowDropdownMenu
                pressOnEnter
                isDisabled={shouldBlockSubmit || isDisabled}
                options={submitOptions}
                defaultSelectedIndex={defaultSelectedIndex}
                onPress={(event, value) => {
                    setPreferredReportSubmissionMethod(moneyRequestReport?.policyID, value);
                    submitExpenseReport(value === CONST.REPORT.SUBMISSION_METHOD.SUBMIT_VIA_PDF);
                }}
            />
        );
    }

    return (
        <AnimatedSubmitButton
            sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.SUBMIT}
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            text={shouldShowMarkAsDoneCopy ? translate('common.markAsDone') : translate('common.submit')}
            shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
            onPress={() => submitExpenseReport()}
            isSubmittingAnimationRunning={isSubmittingAnimationRunning}
            onAnimationFinish={stopAnimation}
            isDisabled={shouldBlockSubmit || isDisabled}
            isDEWSubmission={isDEWSubmission}
            reportID={reportID}
        />
    );
}

export default SubmitPrimaryAction;
