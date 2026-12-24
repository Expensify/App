import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {PaymentMethod} from '@components/KYCWall/types';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {useSearchSelectionActions} from '@components/Search/SearchContext';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {isBillReimbursementPending} from '@libs/BillUtils';
import getHoldMenuAmounts from '@libs/HoldMenuUtils';
import {
    getSelectedReportTransactionCountUpTo,
    getTotalAmountForIOUReportPreviewButton,
    isEveryReportTransactionSelected,
    SUBMIT_POLICY_BLOCKING_SELECTION_COUNT,
} from '@libs/MoneyRequestReportUtils';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {KYCFlowEvent, TriggerKYCFlow} from '@libs/PaymentUtils';
import {isSubmitPolicy} from '@libs/PolicyUtils';
import {getReportPrimaryAction} from '@libs/ReportPrimaryActionUtils';
import {getSecondaryReportActions} from '@libs/ReportSecondaryActionUtils';
import {canIOUBePaid as canIOUBePaidAction, hasUpdatedTotal, shouldShowMarkAsDone} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {createMoveExpenseReportNVPSelector} from '@src/selectors/Report';
import type * as OnyxTypes from '@src/types/onyx';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';

import type {ActionHandledType} from './useHoldMenuSubmit';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useHoldMenuModal from './useHoldMenuModal';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLifecycleActions from './useLifecycleActions';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useOutstandingReportsByPolicyID from './useOutstandingReportsByPolicyID';
import {usePersonalDetail} from './usePersonalDetails';
import usePolicyApprovalRules from './usePolicyApprovalRules';
import useReportIsArchived from './useReportIsArchived';
import useSelectionModePayment from './useSelectionModePayment';
import useStrictPolicyRules from './useStrictPolicyRules';

type UseSelectionModeReportActionsParams = {
    report: OnyxEntry<OnyxTypes.Report>;
    chatReport: OnyxEntry<OnyxTypes.Report>;
    policy: OnyxEntry<OnyxTypes.Policy>;
    reportActions: OnyxTypes.ReportAction[];
    reportNameValuePairs: OnyxEntry<OnyxTypes.ReportNameValuePairs>;
    reportMetadata: OnyxEntry<OnyxTypes.ReportMetadata>;
    transactions: OnyxTypes.Transaction[];
    selectedTransactionIDs: string[];
};

function useSelectionModeReportActions({
    report,
    chatReport,
    policy,
    reportActions,
    reportNameValuePairs,
    reportMetadata,
    transactions,
    selectedTransactionIDs,
}: UseSelectionModeReportActionsParams) {
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {convertToDisplayString} = useCurrencyListActions();
    const {accountID: currentUserAccountID, login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {clearSelectedTransactions} = useSearchSelectionActions();

    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const [moveExpenseReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
        selector: createMoveExpenseReportNVPSelector(outstandingReportsByPolicyID, report?.reportID),
    });
    const [submitterLogin] = usePersonalDetail(report?.ownerAccountID, loginSelector);
    const [managerLogin] = usePersonalDetail(report?.managerID, loginSelector);
    const [invoiceReceiverPolicy] = useOnyx(
        `${ONYXKEYS.COLLECTION.POLICY}${chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined}`,
    );
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const policyApprovalRules = usePolicyApprovalRules(report?.policyID);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);

    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Send', 'ThumbsUp', 'Cash', 'ArrowRight'] as const);

    const {showHoldMenu} = useHoldMenuModal();

    // Payment flow
    const nonPendingDeleteTransactions = transactions.filter((t): t is OnyxTypes.Transaction => !!t && (isOffline || t.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE));

    const getCanIOUBePaid = (onlyShowPayElsewhere = false) =>
        canIOUBePaidAction(
            report,
            chatReport,
            policy,
            bankAccountList,
            currentUserLogin ?? '',
            currentUserAccountID,
            transactions,
            onlyShowPayElsewhere,
            isChatReportArchived,
            invoiceReceiverPolicy,
        );
    const canIOUBePaid = getCanIOUBePaid();
    const onlyShowPayElsewhere = !canIOUBePaid && getCanIOUBePaid(true);
    const shouldShowPayButton = canIOUBePaid || onlyShowPayElsewhere;
    const canAllowSettlement = hasUpdatedTotal(report, policy);

    const totalAmount = getTotalAmountForIOUReportPreviewButton(report, policy, CONST.REPORT.PRIMARY_ACTIONS.PAY, nonPendingDeleteTransactions, convertToDisplayString);

    const openHoldMenu = (requestType: ActionHandledType, paymentType?: PaymentMethodType, methodID?: number, onConfirm?: () => void, paymentMethod?: PaymentMethod) => {
        // Wait one frame so the current touch animation finishes before the modal opens
        requestAnimationFrame(() => {
            showHoldMenu({
                reportID: report?.reportID,
                chatReportID: chatReport?.reportID,
                requestType,
                paymentType,
                paymentMethod,
                methodID: paymentType === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
                ...getHoldMenuAmounts(report, shouldShowPayButton, transactions, convertToDisplayString),
                onConfirm: () => {
                    onConfirm?.();
                    clearSelectedTransactions(true);
                    turnOffMobileSelectionMode();
                },
            });
        });
    };

    // Submit/approve via shared useLifecycleActions (no animations on mobile, skipAnimation=true)
    const {
        actions: lifecycleActions,
        confirmApproval: lifecycleConfirmApproval,
        handleSubmitReport: lifecycleHandleSubmitReport,
        handleUnapproveReport,
        shouldBlockSubmit,
        isBlockSubmitDueToPreventSelfApproval,
        approveSubMenuItems,
        approveSubMenuHeaderText,
        shouldShowApproveSubMenu,
    } = useLifecycleActions({
        reportID: report?.reportID,
        startApprovedAnimation: () => {},
        startAnimation: () => {},
        startSubmittingAnimation: () => {},
        onHoldMenuOpen: (requestType, onConfirm, paymentType) => openHoldMenu(requestType, paymentType, undefined, onConfirm),
        onCleanup: turnOffMobileSelectionMode,
    });

    const confirmApproval = () => {
        lifecycleConfirmApproval(true);
    };

    // Primary/secondary action detection
    const currentUserEmail = currentUserLogin ?? '';

    const primaryAction = getReportPrimaryAction({
        currentUserLogin: currentUserEmail,
        currentUserAccountID,
        report,
        chatReport,
        reportTransactions: transactions,
        violations: allTransactionViolations,
        bankAccountList,
        policy,
        reportNameValuePairs,
        reportActions,
        reportMetadata,
        isChatReportArchived,
        invoiceReceiverPolicy,
        ownerLogin: submitterLogin,
        rules,
        isOffline,
    });

    const secondaryActions = (() => {
        if (!report) {
            return [];
        }
        return getSecondaryReportActions({
            areStrictPolicyRulesEnabled,
            currentUserLogin: currentUserEmail,
            currentUserAccountID,
            submitterLogin,
            managerLogin,
            report,
            chatReport,
            reportTransactions: transactions,
            originalTransaction: undefined,
            violations: allTransactionViolations,
            bankAccountList,
            policy,
            moveExpenseReportNameValuePairs,
            reportActions,
            reportMetadata,
            policies,
            outstandingReportsByPolicyID,
            // Only the move expense action reads the managers' personal details, and selection mode only uses the submit, approve, pay and unapprove actions
            outstandingReportManagersPersonalDetails: undefined,
            isChatReportArchived,
            isOffline,
            rules,
            policyApprovalRules,
            cardList,
        });
    })();

    const hasSubmitAction = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT || secondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT);
    const hasApproveAction = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.APPROVE || secondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE);
    const hasPayAction = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.PAY || secondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.PAY);
    const hasUnapproveAction = secondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE);

    const allExpensesSelected = isEveryReportTransactionSelected(transactions, selectedTransactionIDs);

    const selectedCountOnSubmitPolicy = isSubmitPolicy(policy) ? getSelectedReportTransactionCountUpTo(transactions, selectedTransactionIDs, SUBMIT_POLICY_BLOCKING_SELECTION_COUNT) : 0;
    const hasSelectedTransactionsOnSubmitPolicy = selectedCountOnSubmitPolicy > 0;
    const isBlockSubmitDueToSelectedTransactionsOnSubmitPolicy = selectedCountOnSubmitPolicy >= SUBMIT_POLICY_BLOCKING_SELECTION_COUNT;
    const effectiveShouldBlockSubmit = shouldBlockSubmit || isBlockSubmitDueToSelectedTransactionsOnSubmitPolicy;

    // Shared payment hook
    const {
        confirmPayment,
        runPaymentAction,
        invokePaymentSelect,
        selectionModeKYCSuccess,
        paymentSubMenuItems,
        handleWorkspaceSelected,
        hasPayInSelectionMode,
        isAnyTransactionOnHold,
        isInvoiceReport,
        kycWallRef,
    } = useSelectionModePayment({
        reportID: report?.reportID,
        transactions,
        formattedAmount: totalAmount,
        shouldHidePaymentOptions: !shouldShowPayButton,
        onlyShowPayElsewhere,
        hasPayAction,
        allExpensesSelected,
        onHoldMenuOpen: ({requestType, paymentType, paymentMethod, methodID}) => openHoldMenu(requestType, paymentType, methodID, undefined, paymentMethod),
        onPaymentComplete: () => {
            clearSelectedTransactions(true);
            turnOffMobileSelectionMode();
        },
        confirmApproval,
    });

    // Defer payment select until the popover dismiss animation completes. Blocking modals are shown
    // synchronously inside the callback (popover already closed) to avoid double-defer on Android.
    const onSelectionModePaymentSelect = (event: KYCFlowEvent, iouPaymentType: PaymentMethodType, triggerKYCFlow: TriggerKYCFlow) => {
        TransitionTracker.runAfterTransitions({
            callback: () => {
                runPaymentAction(iouPaymentType, false, () => invokePaymentSelect(event, iouPaymentType, triggerKYCFlow));
            },
            waitForUpcomingTransition: true,
        });
    };

    // Build report-level action menu
    const selectionModeReportLevelActions = (() => {
        const actions: Array<DropdownOption<string> & Pick<PopoverMenuItem, 'rightIcon'>> = [];
        let index = 0;
        if (hasSubmitAction && !effectiveShouldBlockSubmit) {
            actions[index++] = {
                text: shouldShowMarkAsDone({policy, report, isTrackIntentUser, rules}) ? translate('common.markAsDone') : translate('common.submit'),
                icon: expensifyIcons.Send,
                value: CONST.REPORT.PRIMARY_ACTIONS.SUBMIT,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTION_TOOLBAR_MENU.SUBMIT,
                shouldPassMenuHidden: true,
                onSelected: (menuHidden) => lifecycleHandleSubmitReport(true, menuHidden),
            };
        }
        if (hasApproveAction && !isBlockSubmitDueToPreventSelfApproval) {
            actions[index++] = {
                text: translate('iou.approve'),
                icon: expensifyIcons.ThumbsUp,
                value: CONST.REPORT.PRIMARY_ACTIONS.APPROVE,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTION_TOOLBAR_MENU.APPROVE,
                rightIcon: shouldShowApproveSubMenu ? expensifyIcons.ArrowRight : undefined,
                backButtonText: shouldShowApproveSubMenu ? translate('iou.approve') : undefined,
                subMenuItems: shouldShowApproveSubMenu ? approveSubMenuItems : undefined,
                subMenuHeaderText: shouldShowApproveSubMenu ? approveSubMenuHeaderText : undefined,
                shouldPassMenuHidden: true,
                // Only reached when there is no submenu; otherwise PopoverMenu opens the submenu instead.
                onSelected: (menuHidden) => lifecycleConfirmApproval(true, menuHidden),
            };
        }
        if (hasPayAction && !(isOffline && !canAllowSettlement)) {
            actions[index++] = {
                text: translate('iou.settlePayment', totalAmount),
                icon: expensifyIcons.Cash,
                value: CONST.REPORT.PRIMARY_ACTIONS.PAY,
                sentryLabel: CONST.SENTRY_LABEL.REPORT.SELECTION_TOOLBAR_MENU.PAY,
                rightIcon: expensifyIcons.ArrowRight,
                backButtonText: translate('iou.settlePayment', totalAmount),
                subMenuItems: paymentSubMenuItems,
                onSelected: () => {},
                // Prevent PopoverMenu from opening an empty submenu or starting another payment while a bill reimbursement change is in flight.
                ...(isBillReimbursementPending(report) ? {disabled: true, subMenuItems: undefined} : {}),
            };
        }
        if (hasUnapproveAction) {
            actions[index++] = {
                ...lifecycleActions[CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE],
                shouldPassMenuHidden: true,
                onSelected: (menuHidden) => handleUnapproveReport(true, menuHidden),
            };
        }
        return actions;
    })();

    return {
        selectionModeReportLevelActions,
        allExpensesSelected,
        shouldBlockSubmit: effectiveShouldBlockSubmit,
        isBlockSubmitDueToPreventSelfApproval,
        confirmPayment,
        confirmApproval,

        // Pay-related
        hasPayAction,
        hasPayInSelectionMode,
        hasSubmitAction,
        hasSelectedTransactionsOnSubmitPolicy,
        hasApproveAction,
        totalAmount,
        canAllowSettlement,
        isAnyTransactionOnHold,
        isInvoiceReport,

        // KYC dropdown integration
        onSelectionModePaymentSelect,
        selectionModeKYCSuccess,
        handleWorkspaceSelected,

        // Data for external use
        primaryAction,
        kycWallRef,
    };
}

export default useSelectionModeReportActions;
