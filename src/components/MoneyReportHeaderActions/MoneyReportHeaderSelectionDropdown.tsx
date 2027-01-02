import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import MoneyReportHeaderKYCDropdown from '@components/MoneyReportHeaderKYCDropdown';
import {useMoneyReportHeaderModals} from '@components/MoneyReportHeaderModalsContext';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import BulkDuplicateHandler from '@components/Search/BulkDuplicateHandler';
import {useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useExportActions from '@hooks/useExportActions';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLifecycleActions from '@hooks/useLifecycleActions';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOutstandingReportsByPolicyID from '@hooks/useOutstandingReportsByPolicyID';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicyApprovalRules from '@hooks/usePolicyApprovalRules';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportIsWaitingOnBankAccount from '@hooks/useReportIsWaitingOnBankAccount';
import useSelectedTransactionsActions from '@hooks/useSelectedTransactionsActions';
import useSelectionModePayment from '@hooks/useSelectionModePayment';
import useStrictPolicyRules from '@hooks/useStrictPolicyRules';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';
import useTransactionThreadReport from '@hooks/useTransactionThreadReport';

import {isBillReimbursementPending} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getTotalAmountForIOUReportPreviewButton, isEveryReportTransactionSelected} from '@libs/MoneyRequestReportUtils';
import {getSecondaryReportActions} from '@libs/ReportSecondaryActionUtils';
import {canIOUBePaid as canIOUBePaidAction, hasUpdatedTotal, shouldShowMarkAsDone} from '@libs/ReportUtils';
import shouldPopoverUseScrollView from '@libs/shouldPopoverUseScrollView';
import {getDeleteConfirmationPrompt, getDeleteExpenseTitle, isPending, isTransactionPendingDelete} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import {loginSelector} from '@src/selectors/PersonalDetails';
import {createMoveExpenseReportNVPSelector} from '@src/selectors/Report';

import type {StyleProp, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import {useRoute} from '@react-navigation/native';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React from 'react';

const PAYMENT_ICONS = ['Send', 'ThumbsUp', 'Cash', 'ArrowRight'] as const;

type MoneyReportHeaderSelectionDropdownProps = {
    reportID: string | undefined;
    primaryAction: ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | '';
    isReportInSearch?: boolean;
    wrapperStyle?: StyleProp<ViewStyle>;
};

function MoneyReportHeaderSelectionDropdown({reportID, primaryAction, isReportInSearch, wrapperStyle}: MoneyReportHeaderSelectionDropdownProps) {
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();
    const route = useRoute();
    const {startPaidAnimation, startApprovedAnimation, startSubmittedAnimation} = usePaymentAnimationsContext();
    const {openHoldMenu: openHoldMenuAsync, openRejectModal} = useMoneyReportHeaderModals();
    const openHoldMenu = (params: Parameters<typeof openHoldMenuAsync>[0]) => {
        openHoldMenuAsync(params);
    };
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();

    const {selectedTransactionIDs} = useSearchSelectionContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [submitterLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);
    const [managerLogin] = usePersonalDetail(moneyRequestReport?.managerID, loginSelector);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const policyApprovalRules = usePolicyApprovalRules(moneyRequestReport?.policyID);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${getNonEmptyStringOnyxID(moneyRequestReport?.reportID)}`);
    const [dismissedRejectUseExplanation] = useOnyx(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION);
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const [moveExpenseReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
        selector: createMoveExpenseReportNVPSelector(outstandingReportsByPolicyID, moneyRequestReport?.reportID),
    });
    const [invoiceReceiverPolicy] = useOnyx(
        `${ONYXKEYS.COLLECTION.POLICY}${chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined}`,
    );
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});

    const {accountID, login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {convertToDisplayString} = useCurrencyListActions();

    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);
    const isWaitingOnBankAccount = useReportIsWaitingOnBankAccount(moneyRequestReport?.reportID);
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();

    const {showConfirmModal} = useConfirmModal();

    const expensifyIcons = useMemoizedLazyExpensifyIcons(PAYMENT_ICONS);

    const {beginExportWithTemplate, showOfflineModal, showDownloadErrorModal} = useExportActions({
        reportID,
        policy,
    });

    const {transactionThreadReportID, isSingleExpenseTableView, reportActions} = useTransactionThreadReport(reportID);
    const {transactions: reportTransactions, violations} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);

    const allTransactionValues = Object.values(reportTransactions);
    const transactions = allTransactionValues;
    const nonPendingDeleteTransactions = allTransactionValues.filter((t) => !isTransactionPendingDelete(t));
    const singleTransaction = nonPendingDeleteTransactions.length === 1 ? nonPendingDeleteTransactions.at(0) : undefined;
    const [originalTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(singleTransaction?.comment?.originalTransactionID)}`);

    // Submit/approve via shared lifecycle actions
    const {
        actions: lifecycleActions,
        confirmApproval,
        handleSubmitReport,
        handleUnapproveReport,
        shouldBlockSubmit,
        isBlockSubmitDueToPreventSelfApproval,
        approveSubMenuItems,
        approveSubMenuHeaderText,
        shouldShowApproveSubMenu,
    } = useLifecycleActions({
        reportID,
        startApprovedAnimation,
        startPaidAnimation,
        startSubmittedAnimation,
        onHoldMenuOpen: (requestType, onConfirm, paymentType) =>
            openHoldMenu({
                requestType,
                onConfirm: () => {
                    onConfirm?.();
                    clearSelectedTransactions(true);
                },
                paymentType,
            }),
    });

    const {
        options: originalSelectedTransactionsOptions,
        handleDeleteTransactions,
        handleDeleteTransactionsWithNavigation,
        isDuplicateOptionVisible,
        setDuplicateHandler,
        allTransactions: allTransactionsForDuplicate,
        allReports: allReportsForDuplicate,
    } = useSelectedTransactionsActions({
        report: moneyRequestReport,
        reportActions,
        allTransactionsLength: transactions.length,
        session,
        onExportFailed: showDownloadErrorModal,
        onExportOffline: showOfflineModal,
        policy,
        beginExportWithTemplate,
        isOnSearch: !!isReportInSearch,
    });

    const computedSecondaryActions = moneyRequestReport
        ? getSecondaryReportActions({
              areStrictPolicyRulesEnabled,
              currentUserLogin: currentUserLogin ?? '',
              currentUserAccountID: accountID,
              submitterLogin,
              managerLogin,
              report: moneyRequestReport,
              chatReport,
              reportTransactions: nonPendingDeleteTransactions,
              originalTransaction,
              violations,
              bankAccountList,
              policy,
              moveExpenseReportNameValuePairs,
              reportActions,
              reportMetadata,
              policies: allPolicies,
              outstandingReportsByPolicyID,
              isChatReportArchived,
              isOffline,
              rules,
              policyApprovalRules,
              cardList,
              isWaitingOnBankAccount,
          })
        : [];

    const hasSubmitAction = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.SUBMIT || computedSecondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.SUBMIT);
    const hasApproveAction = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.APPROVE || computedSecondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.APPROVE);
    const hasPayAction = primaryAction === CONST.REPORT.PRIMARY_ACTIONS.PAY || computedSecondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.PAY);
    const hasUnapproveAction = computedSecondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE);

    const canAllowSettlement = hasUpdatedTotal(moneyRequestReport, policy);
    const canIOUBePaid = canIOUBePaidAction(
        moneyRequestReport,
        chatReport,
        policy,
        bankAccountList,
        currentUserLogin ?? '',
        accountID,
        Object.values(reportTransactions),
        false,
        isChatReportArchived,
        isWaitingOnBankAccount,
        invoiceReceiverPolicy,
    );
    const onlyShowPayElsewhere =
        !canIOUBePaid &&
        canIOUBePaidAction(
            moneyRequestReport,
            chatReport,
            policy,
            bankAccountList,
            currentUserLogin ?? '',
            accountID,
            Object.values(reportTransactions),
            true,
            isChatReportArchived,
            isWaitingOnBankAccount,
            invoiceReceiverPolicy,
        );
    const isPayable = hasPayAction && canIOUBePaid;

    const totalAmount = getTotalAmountForIOUReportPreviewButton(moneyRequestReport, policy, CONST.REPORT.PRIMARY_ACTIONS.PAY, nonPendingDeleteTransactions, convertToDisplayString);
    const allExpensesSelected = isEveryReportTransactionSelected(nonPendingDeleteTransactions, selectedTransactionIDs);

    // Shared payment hook
    const {handleWorkspaceSelected, onSelectionModePaymentSelect, selectionModeKYCSuccess, paymentSubMenuItems, hasPayInSelectionMode, kycWallRef} = useSelectionModePayment({
        reportID,
        transactions,
        formattedAmount: totalAmount,
        shouldHidePaymentOptions: !isPayable,
        onlyShowPayElsewhere,
        hasPayAction,
        allExpensesSelected,
        onHoldMenuOpen: ({requestType, paymentType, paymentMethod, methodID}) => {
            openHoldMenu({
                requestType,
                paymentType,
                paymentMethod,
                methodID,
                onConfirm: () => clearSelectedTransactions(true),
            });
        },
        onPaymentComplete: () => {
            clearSelectedTransactions(true);
        },
        onPaid: () => {
            startPaidAnimation();
        },
        confirmApproval: () => confirmApproval(),
    });

    const showDeleteModal = () => {
        const singleSelectedTransaction = selectedTransactionIDs.length === 1 ? transactions.find((t) => t.transactionID === selectedTransactionIDs.at(0)) : undefined;
        const selectedTransactionIDSet = new Set(selectedTransactionIDs);
        const selectedTransactions = transactions.filter((t) => selectedTransactionIDSet.has(t.transactionID));
        const hasSomePending = selectedTransactionIDs.length > 1 && selectedTransactions.some((t) => isPending(t));
        const deletePrompt = getDeleteConfirmationPrompt(translate, singleSelectedTransaction, selectedTransactionIDs.length, hasSomePending);
        showConfirmModal({
            title: getDeleteExpenseTitle(translate, singleSelectedTransaction, selectedTransactionIDs.length),
            prompt: deletePrompt,
            confirmText: translate('common.delete'),
            cancelText: translate('common.cancel'),
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        }).then((result) => {
            if (result.action !== ModalActions.CONFIRM) {
                return;
            }
            const nonPendingCount = transactions.filter((t) => t.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).length;
            if (nonPendingCount === selectedTransactionIDs.length) {
                const backToRoute = ((route.params as {backTo?: Route} | undefined)?.backTo ?? (chatReport?.reportID ? ROUTES.REPORT_WITH_ID.getRoute(chatReport.reportID) : undefined)) as
                    | Route
                    | undefined;
                handleDeleteTransactionsWithNavigation(backToRoute);
            } else {
                handleDeleteTransactions();
            }
        });
    };

    const shouldShowMarkAsDoneCopy = shouldShowMarkAsDone({
        policy,
        report: moneyRequestReport,
        isTrackIntentUser,
        rules,
    });
    const submitButtonText = shouldShowMarkAsDoneCopy ? translate('common.markAsDone') : translate('common.submit');
    const approveButtonText = shouldShowMarkAsDoneCopy ? translate('common.markAsDone') : translate('iou.approve');

    const selectionModeReportLevelActions: Array<DropdownOption<string> & Pick<PopoverMenuItem, 'rightIcon'>> = [
        ...(hasSubmitAction && !shouldBlockSubmit
            ? [
                  {
                      text: submitButtonText,
                      icon: expensifyIcons.Send,
                      value: CONST.REPORT.PRIMARY_ACTIONS.SUBMIT,
                      sentryLabel: CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_SELECTION_MENU.SUBMIT,
                      shouldPassMenuHidden: true,
                      onSelected: (menuHidden?: Promise<void>) => handleSubmitReport(true, menuHidden),
                  },
              ]
            : []),
        ...(hasApproveAction && !isBlockSubmitDueToPreventSelfApproval
            ? [
                  {
                      text: approveButtonText,
                      icon: expensifyIcons.ThumbsUp,
                      value: CONST.REPORT.PRIMARY_ACTIONS.APPROVE,
                      sentryLabel: CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_SELECTION_MENU.APPROVE,
                      rightIcon: shouldShowApproveSubMenu ? expensifyIcons.ArrowRight : undefined,
                      backButtonText: shouldShowApproveSubMenu ? approveButtonText : undefined,
                      subMenuItems: shouldShowApproveSubMenu ? approveSubMenuItems : undefined,
                      subMenuHeaderText: shouldShowApproveSubMenu ? approveSubMenuHeaderText : undefined,
                      shouldPassMenuHidden: true,
                      // Only reached when there is no submenu; otherwise PopoverMenu opens the submenu instead.
                      onSelected: (menuHidden?: Promise<void>) => confirmApproval(true, menuHidden),
                  },
              ]
            : []),
        ...(hasPayAction && !(isOffline && !canAllowSettlement)
            ? [
                  {
                      text: translate('iou.settlePayment', totalAmount),
                      icon: expensifyIcons.Cash,
                      value: CONST.REPORT.PRIMARY_ACTIONS.PAY as string,
                      sentryLabel: CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_SELECTION_MENU.PAY,
                      rightIcon: expensifyIcons.ArrowRight,
                      backButtonText: translate('iou.settlePayment', totalAmount),
                      subMenuItems: paymentSubMenuItems,
                      // Prevent PopoverMenu from opening an empty submenu or starting another payment while a bill reimbursement change is in flight.
                      ...(isBillReimbursementPending(moneyRequestReport) ? {disabled: true, subMenuItems: undefined} : {}),
                  },
              ]
            : []),
        ...(hasUnapproveAction
            ? [
                  {
                      ...lifecycleActions[CONST.REPORT.SECONDARY_ACTIONS.UNAPPROVE],
                      shouldPassMenuHidden: true,
                      onSelected: (menuHidden?: Promise<void>) => handleUnapproveReport(true, menuHidden),
                  },
              ]
            : []),
    ];

    const mappedOptions = originalSelectedTransactionsOptions.map((option) => {
        if (option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE) {
            if (option.shouldSkipDeleteModal) {
                return option;
            }
            return {...option, onSelected: showDeleteModal};
        }
        if (option.value === CONST.REPORT.SECONDARY_ACTIONS.REJECT) {
            return {
                ...option,
                onSelected: () => {
                    if (isDelegateAccessRestricted) {
                        showDelegateNoAccessModal();
                        return;
                    }
                    if (dismissedRejectUseExplanation) {
                        option.onSelected?.();
                    } else {
                        openRejectModal(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT_BULK);
                    }
                },
            };
        }
        return option;
    });

    const selectedTransactionsOptions = allExpensesSelected && selectionModeReportLevelActions.length ? [...selectionModeReportLevelActions, ...mappedOptions] : mappedOptions;

    const popoverUseScrollView = shouldPopoverUseScrollView(selectedTransactionsOptions);

    if (!selectedTransactionsOptions.length || (transactionThreadReportID && !isSingleExpenseTableView)) {
        return null;
    }

    const bulkDuplicateHandler = isDuplicateOptionVisible ? (
        <BulkDuplicateHandler
            selectedTransactionsKeys={selectedTransactionIDs}
            allTransactions={allTransactionsForDuplicate}
            allReports={allReportsForDuplicate}
            searchData={undefined}
            onHandlerReady={setDuplicateHandler}
            onAfterDuplicate={() => clearSelectedTransactions(true)}
            sourceReport={moneyRequestReport}
            sourceChatReport={chatReport}
            sourcePolicy={policy}
        />
    ) : null;

    if (hasPayInSelectionMode) {
        return (
            <>
                {bulkDuplicateHandler}
                <MoneyReportHeaderKYCDropdown
                    chatReportID={chatReport?.reportID}
                    iouReport={moneyRequestReport}
                    onPaymentSelect={onSelectionModePaymentSelect}
                    onWorkspacePolicySelect={handleWorkspaceSelected}
                    onSuccessfulKYC={selectionModeKYCSuccess}
                    applicableSecondaryActions={selectedTransactionsOptions}
                    customText={translate('workspace.common.selected', {count: selectedTransactionIDs.length})}
                    shouldShowSuccessStyle
                    ref={kycWallRef}
                    shouldPutHeaderTextAfterBackButton
                />
            </>
        );
    }

    return (
        <>
            {bulkDuplicateHandler}
            <ButtonWithDropdownMenu
                sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_SELECTION_DROPDOWN}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={() => null}
                options={selectedTransactionsOptions}
                customText={translate('workspace.common.selected', {count: selectedTransactionIDs.length})}
                isSplitButton={false}
                shouldAlwaysShowDropdownMenu
                shouldPutHeaderTextAfterBackButton
                shouldPopoverUseScrollView={popoverUseScrollView}
                wrapperStyle={wrapperStyle}
            />
        </>
    );
}

export default MoneyReportHeaderSelectionDropdown;
