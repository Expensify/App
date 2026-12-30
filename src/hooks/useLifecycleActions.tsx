import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {getApprovalDropdownOptions} from '@components/ExpenseHeaderApprovalButton';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {SecondaryActionEntry} from '@components/MoneyReportHeaderActions/types';
import {useOpenReportSubmitToPopover} from '@components/ReportSubmitToPopoverAnchor';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import Text from '@components/Text';

import {isBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getSelectedReportTransactionCountUpTo, SUBMIT_POLICY_BLOCKING_SELECTION_COUNT} from '@libs/MoneyRequestReportUtils';
import {getValidConnectedIntegration, isSubmitPolicy} from '@libs/PolicyUtils';
import {getFilteredReportActionsForReportView} from '@libs/ReportActionsUtils';
import {
    canIOUBePaid,
    getIntegrationNameFromExportMessage as getIntegrationNameFromExportMessageUtils,
    hasHeldExpensesFromTransactions as hasHeldExpensesReportUtils,
    hasOnlyHeldExpenses as hasOnlyHeldExpensesReportUtils,
    hasViolations as hasViolationsReportUtils,
    isExported as isExportedUtils,
    isReportWaitingOnBankAccount,
    shouldBlockSubmitDueToDeletedWorkspace,
    shouldBlockSubmitDueToPreventSelfApproval,
    shouldBlockSubmitDueToStrictPolicyRules,
    shouldShowMarkAsDone,
} from '@libs/ReportUtils';
import refreshSearchAfterReportAction from '@libs/SearchRefreshUtils';
import showConfirmModalAfterMoreMenuDismiss from '@libs/showConfirmModalAfterMoreMenuDismiss';
import {getSubmitBlockReason} from '@libs/TransactionUtils';
import showSubmitBlockModal from '@libs/TransactionUtils/showSubmitBlockModal';

import {cancelPayment, markReportPaymentReceived} from '@userActions/IOU/PayMoneyRequest';
import {approveMoneyRequest, reopenReport, retractReport, submitReport, unapproveExpenseReport} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type ReportActionAttempt from '@src/types/ReportActionAttempt';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {getArchiveReason} from '@selectors/Report';
import {isCardStatementReportSelector} from '@selectors/ReportNameValuePairs';
import React, {useEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

import type {ActionHandledType} from './useHoldMenuSubmit';

import useConfirmApproveReportViolations from './useConfirmApproveReportViolations';
import useConfirmModal from './useConfirmModal';
import useConfirmSubmitReportViolations from './useConfirmSubmitReportViolations';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import usePaginatedReportActions from './usePaginatedReportActions';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import {usePersonalDetail} from './usePersonalDetails';
import useReportIsArchived from './useReportIsArchived';
import useSearchShouldCalculateTotals from './useSearchShouldCalculateTotals';
import useShouldReturnTripRooms from './useShouldReturnTripRooms';
import useStrictPolicyRules from './useStrictPolicyRules';
import useThemeStyles from './useThemeStyles';
import useTransactionsAndViolationsForReport from './useTransactionsAndViolationsForReport';

type UseLifecycleActionsParams = {
    reportID: string | undefined;
    startApprovedAnimation: (attempt?: ReportActionAttempt) => void;
    startPaidAnimation: () => void;
    startSubmittedAnimation: (attempt?: ReportActionAttempt) => void;
    onHoldMenuOpen: (requestType: ActionHandledType, onConfirm?: () => void, paymentType?: PaymentMethodType) => void;
    onCleanup?: () => void;
};

type UseLifecycleActionsResult = {
    actions: Record<string, SecondaryActionEntry>;
    /** A menu that runs the action at the press passes menuHidden, which the action waits on after reading Onyx */
    confirmApproval: (skipAnimation?: boolean, menuHidden?: Promise<void>) => void;
    handleSubmitReport: (skipAnimation?: boolean, menuHidden?: Promise<void>) => Promise<void>;
    /** Unapproves the report after any export warning is confirmed, clearing the expense selection when it proceeds if shouldClearSelection is true */
    handleUnapproveReport: (shouldClearSelection?: boolean, menuHidden?: Promise<void>) => Promise<void>;
    shouldBlockSubmit: boolean;
    isBlockSubmitDueToPreventSelfApproval: boolean;
    /** Approve submenu options (partial/full) for selection-mode dropdowns when the report has held expenses; undefined otherwise */
    approveSubMenuItems: ReturnType<typeof getApprovalDropdownOptions> | undefined;
    /** Header text shown above the approve submenu */
    approveSubMenuHeaderText: string;
    /** Whether the approve action should render as a submenu (i.e. the report has held expenses) */
    shouldShowApproveSubMenu: boolean;
};

const approveAndSubmitOnyxKeys = [
    ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
    ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
    ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
] as const;

/** Only the name value pairs this hook reads, so the report's other name value pairs don't re-render it */
function lifecycleNameValuePairsSelector(reportNameValuePairs: OnyxEntry<ReportNameValuePairs>) {
    return {
        isCardStatementReport: isCardStatementReportSelector(reportNameValuePairs),
        isWaitingOnBankAccount: isReportWaitingOnBankAccount(reportNameValuePairs),
        waitingOnEmployeeBankAccount: reportNameValuePairs?.expensify_waitingOnEmployeeBankAccount,
    };
}

/**
 * Provides report lifecycle transition actions (submit, approve, unapprove, cancel payment, retract, reopen)
 * and their associated guards (delegate access, hold, pending RTER, strict policy rules).
 */
function useLifecycleActions({
    reportID,
    startApprovedAnimation,
    startPaidAnimation,
    startSubmittedAnimation,
    onHoldMenuOpen,
    onCleanup,
}: UseLifecycleActionsParams): UseLifecycleActionsResult {
    const openReportSubmitToPopover = useOpenReportSubmitToPopover();
    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: lifecycleNameValuePairsSelector,
    });
    const isCardStatementReport = !!reportNameValuePairs?.isCardStatementReport;
    const isWaitingOnBankAccount = !!reportNameValuePairs?.isWaitingOnBankAccount;
    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);
    const [chatReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const [submitterPersonalDetails] = usePersonalDetail(moneyRequestReport?.ownerAccountID);
    const submitterLogin = submitterPersonalDetails?.login;
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);

    // The "Received payment" handler awaits a confirmation modal (and the hold menu on top of it), so the collection captured when the
    // menu item was pressed can be out of date by the time the payment is actually recorded. Keep the latest collection in a ref so those
    // handlers read the violations as of the confirmation instead of the earlier render.
    const allTransactionViolationsRef = useRef(allTransactionViolations);
    useEffect(() => {
        allTransactionViolationsRef.current = allTransactionViolations;
    }, [allTransactionViolations]);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const delegateAccountID = useDelegateAccountID();
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {
        selector: isTrackIntentUserSelector,
    });

    const {convertToDisplayString} = useCurrencyListActions();

    const {reportActions: unfilteredReportActions} = usePaginatedReportActions(moneyRequestReport?.reportID);
    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);

    const {transactions: reportTransactions, violations} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);

    const transactions = Object.values(reportTransactions);

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {accountID, email} = currentUserPersonalDetails;

    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();
    const {isBetaEnabled} = usePermissions();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);

    const {isOffline} = useNetwork();
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const styles = useThemeStyles();
    const {showConfirmModal} = useConfirmModal();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();

    const {currentSearchQueryJSON, currentSearchKey} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const {currentSearchResults} = useSearchResultsContext();
    const {selectedTransactionIDs} = useSearchSelectionContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const shouldCalculateTotals = useSearchShouldCalculateTotals(currentSearchKey, true);

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Send', 'ThumbsUp', 'CircularArrowBackwards', 'Clear', 'MoneyBag', 'ArrowRight', 'DocumentCheck']);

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

    const isBlockSubmitDueToSelectedTransactionsOnSubmitPolicy =
        isSubmitPolicy(policy) &&
        getSelectedReportTransactionCountUpTo(transactions, selectedTransactionIDs, SUBMIT_POLICY_BLOCKING_SELECTION_COUNT) >= SUBMIT_POLICY_BLOCKING_SELECTION_COUNT;

    const isBlockSubmitDueToDeletedWorkspace = shouldBlockSubmitDueToDeletedWorkspace(isChatReportArchived, getArchiveReason(chatReportActions));

    const shouldBlockSubmit =
        isBlockSubmitDueToStrictPolicyRules || isBlockSubmitDueToPreventSelfApproval || isBlockSubmitDueToSelectedTransactionsOnSubmitPolicy || isBlockSubmitDueToDeletedWorkspace;

    const hasViolations = hasViolationsReportUtils(moneyRequestReport?.reportID, allTransactionViolations, accountID, email ?? '');

    const isExported = isExportedUtils(reportActions, moneyRequestReport);
    const integrationNameFromExportMessage = isExported ? getIntegrationNameFromExportMessageUtils(reportActions) : null;

    const connectedIntegration = getValidConnectedIntegration(policy);
    const connectedIntegrationName = connectedIntegration ? translate('workspace.accounting.connectionName', connectedIntegration) : '';

    const isAnyTransactionOnHold = hasHeldExpensesReportUtils(transactions);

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
        shouldDeferForPopoverDismiss: true,
    });

    const confirmApproveReportViolations = useConfirmApproveReportViolations({report: moneyRequestReport, policy, transactions, violationsCollection: violations});

    const approveExpenseReport = async (isFullApproval: boolean, skipAnimation = false, menuHidden?: Promise<void>) => {
        const [userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd] = await Onyx.multiGet(approveAndSubmitOnyxKeys);
        await menuHidden;
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        confirmApproveReportViolations(() => {
            approveMoneyRequest({
                personalDetailsByLogins: getPersonalDetailsByLogin(),
                getCurrencyDecimals,
                expenseReport: moneyRequestReport,
                expenseReportTransactions: transactions,
                currentUserAccountIDParam: accountID,
                currentUserEmailParam: email ?? '',
                hasViolations,
                isASAPSubmitBetaEnabled,
                full: isFullApproval,
                expenseReportPolicy: policy,
                userBillingGracePeriodEnds,
                ownerBillingGracePeriodEnd,
                ownerLogin: submitterLogin,
                amountOwed,
                onApproved: (attempt) => {
                    if (skipAnimation) {
                        return;
                    }
                    startApprovedAnimation(attempt);
                },
                delegateAccountID,
                isTrackIntentUser,
                rules,
                allTransactionViolations,
                isChatReportArchived,
            });
            if (skipAnimation) {
                clearSelectedTransactions(true);
                onCleanup?.();
            }
        }, isFullApproval);
    };

    const isIOUPayable = canIOUBePaid(
        moneyRequestReport,
        chatReport,
        policy,
        bankAccountList,
        currentUserPersonalDetails.login ?? '',
        accountID,
        transactions,
        false,
        isChatReportArchived,
        isWaitingOnBankAccount,
    );
    const onlyShowPayElsewhere =
        !isIOUPayable &&
        canIOUBePaid(
            moneyRequestReport,
            chatReport,
            policy,
            bankAccountList,
            currentUserPersonalDetails.login ?? '',
            accountID,
            transactions,
            true,
            isChatReportArchived,
            isWaitingOnBankAccount,
        );
    const shouldShowPayButton = isIOUPayable || onlyShowPayElsewhere;
    const hasOnlyHeldExpenses = hasOnlyHeldExpensesReportUtils(transactions);
    const shouldShowApprovalSecondaryActions = isAnyTransactionOnHold && !isDelegateAccessRestricted;
    const secondaryApprovalActions = shouldShowApprovalSecondaryActions
        ? getApprovalDropdownOptions({
              moneyRequestReport,
              hasOnlyHeldExpenses,
              onPartialApprove: (menuHidden) => approveExpenseReport(false, false, menuHidden),
              onFullApprove: (menuHidden) => approveExpenseReport(true, false, menuHidden),
              shouldPassMenuHidden: true,
              translate,
              shouldShowPayButton,
              illustrations: expensifyIcons,
              transactions,
              convertToDisplayString,
          })
        : undefined;
    const approvalOptionsHeaderText = hasOnlyHeldExpenses ? translate('iou.confirmApprovalAllHoldAmount') : translate('iou.confirmApprovalWithHeldAmount');

    // Approve submenu options for selection-mode dropdowns (bulk-select approve, selection toolbar). These skip the
    // approval button animation and clear the current selection after approving, mirroring the previous confirmApproval flow.
    const approveSubMenuItems = shouldShowApprovalSecondaryActions
        ? getApprovalDropdownOptions({
              moneyRequestReport,
              hasOnlyHeldExpenses,
              onPartialApprove: (menuHidden) => approveExpenseReport(false, true, menuHidden),
              onFullApprove: (menuHidden) => approveExpenseReport(true, true, menuHidden),
              shouldPassMenuHidden: true,
              translate,
              shouldShowPayButton,
              illustrations: expensifyIcons,
              transactions,
              convertToDisplayString,
          })
        : undefined;

    // Approve the full report. When there are held expenses the partial/full choice is surfaced up front via the
    // approve submenu instead, so this path always approves everything (used for the non-held case and as a safe fallback).
    const confirmApproval = (skipAnimation = false, menuHidden?: Promise<void>) => {
        approveExpenseReport(true, skipAnimation, menuHidden);
    };

    const submitExpenseReport = async (skipAnimation = false, menuHidden?: Promise<void>) => {
        if (!moneyRequestReport || shouldBlockSubmit) {
            return;
        }

        const [userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd] = await Onyx.multiGet(approveAndSubmitOnyxKeys);
        await menuHidden;

        const submitBlockReason = getSubmitBlockReason(transactions, isCardStatementReport);
        if (submitBlockReason) {
            showSubmitBlockModal(submitBlockReason, showConfirmModal, translate, shouldShowMarkAsDoneCopy, transactions);
            return;
        }

        if (isSubmitPolicy(policy)) {
            confirmSubmitReportViolations((shouldResolveAcknowledgedViolations) => {
                openReportSubmitToPopover({
                    shouldResolveAcknowledgedViolations,
                    onSubmitSuccess: (attempt) => {
                        if (skipAnimation) {
                            clearSelectedTransactions(true);
                            return;
                        }
                        startSubmittedAnimation(attempt);
                    },
                });
            });
            return;
        }

        confirmSubmitReportViolations((shouldResolveAcknowledgedViolations) => {
            submitReport({
                getCurrencyDecimals,
                expenseReport: moneyRequestReport,
                expenseReportTransactions: transactions,
                policy,
                currentUserAccountIDParam: accountID,
                currentUserEmailParam: email ?? '',
                hasViolations,
                isASAPSubmitBetaEnabled,
                userBillingGracePeriodEnds,
                amountOwed,
                shouldResolveAcknowledgedViolations,
                onSubmitted: (attempt) => {
                    if (skipAnimation) {
                        return;
                    }
                    startSubmittedAnimation(attempt);
                },
                ownerBillingGracePeriodEnd,
                delegateAccountID,
                submitterLogin,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
                isTrackIntentUser,
                rules,
            });
            refreshSearchAfterReportAction({
                currentSearchQueryJSON,
                currentSearchKey,
                shouldCalculateTotals,
                isOffline,
                isLoading: !!currentSearchResults?.search?.isLoading,
                shouldReturnTripRooms,
            });
            if (skipAnimation) {
                clearSelectedTransactions(true);
                onCleanup?.();
            }
        });
    };

    const handleUnapproveReport = async (shouldClearSelection = false, menuHidden?: Promise<void>) => {
        await menuHidden;
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
            return;
        }

        if (isExported) {
            const unapproveWarningText = (
                <Text>
                    <Text style={[styles.textStrong, styles.noWrap]}>{translate('iou.headsUp')}</Text>{' '}
                    <Text>{translate('iou.unapproveWithIntegrationWarning', connectedIntegrationName)}</Text>
                </Text>
            );

            const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                title: translate('iou.unapproveReport'),
                prompt: unapproveWarningText,
                confirmText: translate('iou.unapproveReport'),
                cancelText: translate('common.cancel'),
                buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            });

            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
        }

        unapproveExpenseReport({
            expenseReport: moneyRequestReport,
            policy,
            currentUserAccountIDParam: accountID,
            currentUserEmailParam: email ?? '',
            hasViolations,
            isASAPSubmitBetaEnabled,
            delegateAccountID,
            isTrackIntentUser,
            getCurrencyDecimals,
            rules,
        });

        if (shouldClearSelection) {
            clearSelectedTransactions(true);
            onCleanup?.();
        }
    };

    const actions: Record<string, SecondaryActionEntry> = {
        [CONST.REPORT.SECONDARY_ACTIONS.SUBMIT]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.SUBMIT,
            text: shouldShowMarkAsDoneCopy ? translate('common.markAsDone') : translate('common.submit'),
            icon: expensifyIcons.Send,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.SUBMIT,
            shouldPassMenuHidden: true,
            onSelected: (menuHidden) => submitExpenseReport(false, menuHidden),
        },
        [CONST.REPORT.SECONDARY_ACTIONS.APPROVE]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.APPROVE,
            text: translate('iou.approve'),
            rightIcon: shouldShowApprovalSecondaryActions ? expensifyIcons.ArrowRight : undefined,
            backButtonText: shouldShowApprovalSecondaryActions ? translate('iou.approve') : undefined,
            icon: expensifyIcons.ThumbsUp,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.APPROVE,
            subMenuItems: secondaryApprovalActions,
            shouldUpdateSelectedIndex: true,
            subMenuHeaderText: shouldShowApprovalSecondaryActions ? approvalOptionsHeaderText : undefined,
            shouldPassMenuHidden: true,
            // Only reached when there is no submenu; otherwise PopoverMenu opens the submenu instead.
            onSelected: (menuHidden) => confirmApproval(false, menuHidden),
        },
        [CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.RECEIVED_PAYMENT,
            text: translate('iou.receivedPayment'),
            icon: expensifyIcons.MoneyBag,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.RECEIVED_PAYMENT,
            onSelected: async () => {
                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                    title: translate('iou.confirmPaymentReceivedModalTitle'),
                    prompt: translate('iou.receivedPaymentConfirmation'),
                    confirmText: translate('iou.confirmReceivedPayment'),
                    cancelText: translate('common.cancel'),
                });

                if (result.action !== ModalActions.CONFIRM) {
                    return;
                }

                if (isAnyTransactionOnHold) {
                    onHoldMenuOpen(
                        CONST.IOU.REPORT_ACTION_TYPE.PAY,
                        () => {
                            startPaidAnimation();
                            markReportPaymentReceived({
                                chatReport,
                                iouReport: moneyRequestReport,
                                currentUserAccountID: accountID,
                                currentUserEmail: email ?? '',
                                chatReportActions,
                                isTrackIntentUser,
                                allTransactionViolations: allTransactionViolationsRef.current,
                                getCurrencyDecimals,
                                rules,
                                isChatReportArchived,
                            });
                        },
                        CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    );
                    return;
                }

                startPaidAnimation();
                markReportPaymentReceived({
                    chatReport,
                    iouReport: moneyRequestReport,
                    currentUserAccountID: accountID,
                    currentUserEmail: email ?? '',
                    chatReportActions,
                    isTrackIntentUser,
                    allTransactionViolations: allTransactionViolationsRef.current,
                    getCurrencyDecimals,
                    rules,
                    isChatReportArchived,
                });
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE,
            text: translate('iou.unapprove'),
            icon: expensifyIcons.CircularArrowBackwards,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.UNAPPROVE,
            shouldPassMenuHidden: true,
            onSelected: (menuHidden) => handleUnapproveReport(false, menuHidden),
        },
        [CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.CANCEL_PAYMENT,
            text: translate('iou.cancelPayment'),
            icon: expensifyIcons.Clear,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.CANCEL_PAYMENT,
            // Only bills clear this flag when a request fails, so an expense report whose payment failed would stay disabled.
            // Disable while a payment or cancellation is pending so another request cannot roll the bill back to an optimistic state.
            disabled: isBillReport(moneyRequestReport) && !!moneyRequestReport?.pendingFields?.reimbursed,
            onSelected: async () => {
                const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                    title: translate('iou.cancelPayment'),
                    prompt: translate('iou.cancelPaymentConfirmation'),
                    confirmText: translate('iou.cancelPayment'),
                    cancelText: translate('common.dismiss'),
                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                });

                if (result.action !== ModalActions.CONFIRM) {
                    return;
                }

                cancelPayment(
                    moneyRequestReport,
                    chatReport,
                    policy,
                    isASAPSubmitBetaEnabled,
                    accountID,
                    email ?? '',
                    hasViolations,
                    isTrackIntentUser,
                    rules,
                    reportNameValuePairs?.waitingOnEmployeeBankAccount,
                    getPersonalDetailsByLogin(),
                );
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.RETRACT]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.RETRACT,
            text: translate('iou.retract'),
            icon: expensifyIcons.CircularArrowBackwards,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.RETRACT,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                await menuHidden;
                if (isExported) {
                    const reopenExportedReportWarningText = (
                        <Text>
                            <Text style={[styles.textStrong, styles.noWrap]}>{translate('iou.headsUp')} </Text>
                            <Text>
                                {translate('iou.reopenExportedReportConfirmation', {
                                    connectionName: integrationNameFromExportMessage ?? '',
                                })}
                            </Text>
                        </Text>
                    );

                    const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                        title: translate('iou.reopenReport'),
                        prompt: reopenExportedReportWarningText,
                        confirmText: translate('iou.reopenReport'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });

                    if (result.action !== ModalActions.CONFIRM) {
                        return;
                    }
                }

                retractReport(moneyRequestReport, chatReport, policy, accountID, email ?? '', hasViolations, isASAPSubmitBetaEnabled, delegateAccountID, isTrackIntentUser, rules);
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.REOPEN]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.REOPEN,
            text: translate('iou.retract'),
            icon: expensifyIcons.CircularArrowBackwards,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.REOPEN,
            onSelected: async () => {
                if (isExported) {
                    const reopenExportedReportWarningText = (
                        <Text>
                            <Text style={[styles.textStrong, styles.noWrap]}>{translate('iou.headsUp')} </Text>
                            <Text>
                                {translate('iou.reopenExportedReportConfirmation', {
                                    connectionName: integrationNameFromExportMessage ?? '',
                                })}
                            </Text>
                        </Text>
                    );

                    const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                        title: translate('iou.reopenReport'),
                        prompt: reopenExportedReportWarningText,
                        confirmText: translate('iou.reopenReport'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });

                    if (result.action !== ModalActions.CONFIRM) {
                        return;
                    }
                }

                reopenReport(moneyRequestReport, policy, accountID, email ?? '', hasViolations, isASAPSubmitBetaEnabled, chatReport, isTrackIntentUser, rules);
            },
        },
    };

    return {
        actions,
        confirmApproval,
        handleSubmitReport: submitExpenseReport,
        handleUnapproveReport,
        shouldBlockSubmit,
        isBlockSubmitDueToPreventSelfApproval,
        approveSubMenuItems,
        approveSubMenuHeaderText: approvalOptionsHeaderText,
        shouldShowApproveSubMenu: shouldShowApprovalSecondaryActions,
    };
}

export default useLifecycleActions;
