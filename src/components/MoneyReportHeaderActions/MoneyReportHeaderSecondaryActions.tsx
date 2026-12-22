import Button from '@components/Button';
import type {ButtonWithDropdownMenuRef} from '@components/ButtonWithDropdownMenu/types';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {KYCWallContext} from '@components/KYCWall/KYCWallContext';
import MoneyReportHeaderKYCDropdown from '@components/MoneyReportHeaderKYCDropdown';
import {useMoneyReportHeaderModals} from '@components/MoneyReportHeaderModalsContext';
import NavigationDeferredMount from '@components/NavigationDeferredMount';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import {ReportSubmitToPopoverAnchor} from '@components/ReportSubmitToPopoverAnchor';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';
import type {PaymentActionParams} from '@components/SettlementButton/types';

import useActiveAdminPolicies from '@hooks/useActiveAdminPolicies';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useExpenseActions from '@hooks/useExpenseActions';
import useExportActions from '@hooks/useExportActions';
import useHoldRejectActions from '@hooks/useHoldRejectActions';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLifecycleActions from '@hooks/useLifecycleActions';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOutstandingReportsByPolicyID from '@hooks/useOutstandingReportsByPolicyID';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useParticipantsInvoiceReport from '@hooks/useParticipantsInvoiceReport';
import usePayChatReportActions from '@hooks/usePayChatReportActions';
import usePaymentOptions from '@hooks/usePaymentOptions';
import usePayViaABA from '@hooks/usePayViaABA';
import usePayWithWiseQuote from '@hooks/usePayWithWiseQuote';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import usePolicyApprovalRules from '@hooks/usePolicyApprovalRules';
import useReportBankPaySkippedModal from '@hooks/useReportBankPaySkippedModal';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchShouldCalculateTotals from '@hooks/useSearchShouldCalculateTotals';
import useShareActions from '@hooks/useShareActions';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useStrictPolicyRules from '@hooks/useStrictPolicyRules';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';
import useVerifyAccountAndResume from '@hooks/useVerifyAccountAndResume';

import {generateDefaultWorkspaceName} from '@libs/actions/Policy/Policy';
import {search} from '@libs/actions/Search';
import deferModalPresentationAfterPopoverDismiss from '@libs/deferModalPresentationAfterPopoverDismiss';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getPlatform from '@libs/getPlatform';
import {getTotalAmountForIOUReportPreviewButton} from '@libs/MoneyRequestReportUtils';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getIsOffline} from '@libs/NetworkState';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import type {KYCFlowEvent, TriggerKYCFlow, WorkspacePolicyPaymentOption} from '@libs/PaymentUtils';
import {selectPaymentType} from '@libs/PaymentUtils';
import {sortPoliciesByName} from '@libs/PolicyUtils';
import {REPORT_MORE_MENU_SECTIONS, sortAndSectionPopoverMenuItems} from '@libs/PopoverMenuSections';
import {getFilteredReportActionsForReportView, hasRequestFromCurrentAccount} from '@libs/ReportActionsUtils';
import {getSecondaryReportActions} from '@libs/ReportSecondaryActionUtils';
import {
    canApproveIOU,
    canIOUBePaid as canIOUBePaidAction,
    hasHeldExpensesFromTransactions as hasHeldExpensesReportUtils,
    hasViolations as hasViolationsReportUtils,
    isAllowedToApproveExpenseReport,
    isInvoiceReport as isInvoiceReportUtil,
    isIOUReport as isIOUReportUtil,
    isExpenseReport as isExpenseReportUtil,
    isSelfDM as isSelfDMReportUtil,
    navigateToDetailsPage,
} from '@libs/ReportUtils';
import {isPending} from '@libs/TransactionUtils';

import {payInvoice} from '@userActions/IOU/PayMoneyRequest';
import {openPaymentMethods} from '@userActions/PaymentMethods';
import {setSingleExpenseReportView} from '@userActions/ReportLayout';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import {loginSelector} from '@src/selectors/PersonalDetails';
import {createMoveExpenseReportNVPSelector} from '@src/selectors/Report';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import type {ValueOf} from 'type-fest';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import truncate from 'lodash/truncate';
import React, {useContext, useEffect} from 'react';
import {View} from 'react-native';

type MoneyReportHeaderSecondaryActionsProps = {
    reportID: string | undefined;
    primaryAction: ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | '';
    isReportInSearch?: boolean;
    backTo?: Route;
    dropdownMenuRef?: React.RefObject<ButtonWithDropdownMenuRef | null>;
    /** Disables the "More" dropdown, e.g. while expenses are selected */
    isDisabled?: boolean;
};

const MORE_MENU_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

function MoneyReportHeaderSecondaryActionsInner({reportID, primaryAction, isReportInSearch, backTo, dropdownMenuRef, isDisabled}: MoneyReportHeaderSecondaryActionsProps) {
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();
    const {isPaidAnimationRunning, isApprovedAnimationRunning, startAnimation, startApprovedAnimation, startSubmittingAnimation} = usePaymentAnimationsContext();
    const {openHoldMenu, openPDFDownload, openHoldEducational, openRejectModal} = useMoneyReportHeaderModals();
    const {payReportsViaABA} = usePayViaABA();

    const {translate, localeCompare} = useLocalize();
    const isInSidePanel = useIsInSidePanel();
    const kycWallRef = useContext(KYCWallContext);

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const [submitterLogin] = usePersonalDetail(moneyRequestReport?.ownerAccountID, loginSelector);
    const [managerLogin] = usePersonalDetail(moneyRequestReport?.managerID, loginSelector);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [reportMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${moneyRequestReport?.reportID}`);
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const [moveExpenseReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {
        selector: createMoveExpenseReportNVPSelector(outstandingReportsByPolicyID, moneyRequestReport?.reportID),
    });
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [isSelfTourViewed = false] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {
        selector: hasSeenTourSelector,
    });
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    // Sends an unvalidated user to the verify-account (security code) screen and resumes the stored payment once they validate.
    const {isUserValidated, verifyAccountAndResume} = useVerifyAccountAndResume((retry?: () => void) => retry?.());
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const policyApprovalRules = usePolicyApprovalRules(moneyRequestReport?.policyID);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [invoiceReceiverPolicy] = useOnyx(
        `${ONYXKEYS.COLLECTION.POLICY}${chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined}`,
        {},
    );

    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {login: currentUserLogin, accountID, email, displayName} = currentUserPersonalDetails;
    const delegateAccountID = useDelegateAccountID();

    const {isOffline} = useNetwork();
    const activePolicy = usePolicy(activePolicyID);
    const chatReportPolicy = usePolicy(chatReport?.policyID);
    const lastWorkspaceNumber = useLastWorkspaceNumber();

    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();

    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const {isBetaEnabled} = usePermissions();
    const {payWithWiseQuote} = usePayWithWiseQuote();
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {singleExpenseReportView, isSingleExpenseTableViewEnabled, shouldUseSingleExpenseTableView} = useSingleExpenseReportView();

    const {transactions: reportTransactions, violations} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);
    // While offline, keep pending-delete transactions so a queued-for-delete expense still counts as a real transaction until the delete syncs.
    const nonPendingDeleteTransactions = Object.values(reportTransactions).filter((t) => isOffline || t.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const moneyReportTransactions = Object.values(reportTransactions);
    const singleTransaction = nonPendingDeleteTransactions.length === 1 ? nonPendingDeleteTransactions.at(0) : undefined;
    const [originalTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(singleTransaction?.comment?.originalTransactionID)}`);
    const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);

    const {reportActions: unfilteredReportActions} = usePaginatedReportActions(moneyRequestReport?.reportID);
    const reportActions = getFilteredReportActionsForReportView(unfilteredReportActions);

    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);

    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {currentSearchQueryJSON, currentSearchKey} = useSearchQueryContext();
    const shouldReturnTripRooms = useShouldReturnTripRooms(currentSearchQueryJSON?.type);
    const {currentSearchResults} = useSearchResultsContext();
    const shouldCalculateTotals = useSearchShouldCalculateTotals(currentSearchKey, true);

    const isInvoiceReport = isInvoiceReportUtil(moneyRequestReport);
    const isAnyTransactionOnHold = hasHeldExpensesReportUtils(moneyReportTransactions);
    const existingB2BInvoiceReport = useParticipantsInvoiceReport(activePolicyID, CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, chatReport?.policyID);
    const getChatReportActions = usePayChatReportActions(chatReport, existingB2BInvoiceReport);

    const refreshSearch = () => {
        // Read at payment time, since the Wise quote can be confirmed after the network state changes
        if (!currentSearchQueryJSON || getIsOffline()) {
            return;
        }
        search({
            searchKey: currentSearchKey,
            shouldCalculateTotals,
            offset: 0,
            queryJSON: currentSearchQueryJSON,
            isLoading: !!currentSearchResults?.search?.isLoading,
            shouldReturnTripRooms,
        });
    };

    const confirmPayment = ({paymentType: type, payAsBusiness, methodID, paymentMethod}: PaymentActionParams) => {
        if (!type || !chatReport) {
            return;
        }
        if (isDelegateAccessRestricted) {
            showDelegateNoAccessModal();
        } else if (isAnyTransactionOnHold) {
            const holdMenuParams = {
                requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                paymentType: type,
                paymentMethod,
                methodID: type === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
                onConfirm: () => startAnimation(),
            };
            // Verify before opening the hold menu for Pay via ABA,since it isn't verified before reaching here like other payment methods
            if (paymentMethod === CONST.PAYMENT_METHODS.ABA && !isUserValidated) {
                verifyAccountAndResume(() => openHoldMenu(holdMenuParams));
                return;
            }
            if (getPlatform() === CONST.PLATFORM.IOS) {
                // TransitionTracker.runAfterTransitions delays modal until current interaction completes, preventing visual glitches on iOS
                TransitionTracker.runAfterTransitions({
                    callback: () => {
                        openHoldMenu(holdMenuParams);
                    },
                    waitForUpcomingTransition: true,
                });
            } else {
                openHoldMenu(holdMenuParams);
            }
        } else if (isInvoiceReport) {
            startAnimation();
            payInvoice({
                bankAccountList,
                isASAPSubmitBetaEnabled,
                getCurrencyDecimals,
                paymentMethodType: type,
                chatReport,
                invoiceReport: moneyRequestReport,
                invoiceReportTransactions: moneyReportTransactions,
                introSelected,
                currentUserAccountIDParam: accountID,
                currentUserEmailParam: email ?? '',
                currentUserLocalCurrency: currentUserPersonalDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
                payAsBusiness,
                existingB2BInvoiceReport,
                methodID,
                paymentMethod,
                activePolicy,
                conciergeChat,
                isSelfTourViewed,
                defaultWorkspaceName: generateDefaultWorkspaceName(email ?? '', displayName, lastWorkspaceNumber, translate),
                chatReportActions: getChatReportActions(payAsBusiness),
                delegateAccountID,
                isTrackIntentUser,
                rules,
                isChatIOUReportArchived: isChatReportArchived,
            });
        } else if (paymentMethod === CONST.PAYMENT_METHODS.ABA) {
            if (moneyRequestReport?.reportID) {
                payReportsViaABA([moneyRequestReport], policy, {onPaid: startAnimation});
            }
        } else {
            payWithWiseQuote({
                bankAccountList,
                getCurrencyDecimals,
                isASAPSubmitBetaEnabled,
                paymentType: type,
                chatReport,
                iouReport: moneyRequestReport,
                iouReportTransactions: moneyReportTransactions,
                introSelected,
                currentUserAccountID: accountID,
                currentUserLogin: currentUserLogin ?? '',
                activePolicy,
                policy,
                chatReportPolicy,
                isSelfTourViewed,
                userBillingGracePeriodEnds,
                amountOwed,
                ownerBillingGracePeriodEnd,
                methodID: type === CONST.IOU.PAYMENT_TYPE.VBBA ? methodID : undefined,
                isWiseReimbursementsBetaEnabled: isBetaEnabled(CONST.BETAS.WISE_REIMBURSEMENTS),
                onPaid: () => {
                    startAnimation();
                },
                onPaymentSent: refreshSearch,
                chatReportActions: getChatReportActions(false),
                delegateAccountID,
                isTrackIntentUser,
                conciergeChat,
                rules,
                isChatIOUReportArchived: isChatReportArchived,
            });
        }
    };

    // Payment button derivations
    const canIOUBePaid = canIOUBePaidAction(
        moneyRequestReport,
        chatReport,
        policy,
        bankAccountList,
        currentUserLogin ?? '',
        accountID,
        undefined,
        false,
        isChatReportArchived,
        invoiceReceiverPolicy,
    );
    const onlyShowPayElsewhere =
        !canIOUBePaid &&
        canIOUBePaidAction(moneyRequestReport, chatReport, policy, bankAccountList, currentUserLogin ?? '', accountID, undefined, true, isChatReportArchived, invoiceReceiverPolicy);
    const shouldShowPayButton = isPaidAnimationRunning || canIOUBePaid || onlyShowPayElsewhere;
    const {isBankPayBlocked, showReportBankPaySkippedModal} = useReportBankPaySkippedModal({bankAccountList, report: moneyRequestReport, policy, onlyShowPayElsewhere});
    const hasOnlyPendingTransactions = moneyReportTransactions.length > 0 && moneyReportTransactions.every((t) => isPending(t));
    const shouldShowApproveButton =
        (canApproveIOU(moneyRequestReport, policy, reportMetadata, currentUserPersonalDetails.accountID, moneyReportTransactions) && !hasOnlyPendingTransactions) ||
        isApprovedAnimationRunning;
    const isApproveDisabled = shouldShowApproveButton && !isAllowedToApproveExpenseReport(moneyRequestReport);

    const totalAmount = getTotalAmountForIOUReportPreviewButton(moneyRequestReport, policy, CONST.REPORT.PRIMARY_ACTIONS.PAY, nonPendingDeleteTransactions, convertToDisplayString);

    const paymentButtonOptions = usePaymentOptions({
        currency: moneyRequestReport?.currency,
        iouReport: moneyRequestReport,
        chatReportID: chatReport?.reportID,
        formattedAmount: totalAmount,
        policyID: moneyRequestReport?.policyID,
        onPress: (params: PaymentActionParams) => {
            // Pay via ABA is a bank payment sent as paid elsewhere, and its menu item comes straight here instead of through onPaymentSelect
            if (isBankPayBlocked && params.paymentMethod === CONST.PAYMENT_METHODS.ABA) {
                showReportBankPaySkippedModal({isABAPayment: true});
                return;
            }
            confirmPayment(params);
        },
        shouldHidePaymentOptions: !shouldShowPayButton,
        shouldShowApproveButton,
        shouldDisableApproveButton: isApproveDisabled,
        onlyShowPayElsewhere: onlyShowPayElsewhere && !isBankPayBlocked,
    });

    const activeAdminPolicies = useActiveAdminPolicies();

    const hasPersonalPaymentOption = paymentButtonOptions.some((opt) => opt.value === CONST.IOU.PAYMENT_TYPE.EXPENSIFY);
    const canUseBusinessBankAccount = !!moneyRequestReport?.reportID && !hasRequestFromCurrentAccount(moneyRequestReport, accountID ?? CONST.DEFAULT_NUMBER_ID);
    const workspacePolicyOptions =
        isIOUReportUtil(moneyRequestReport) && hasPersonalPaymentOption && activeAdminPolicies.length && canUseBusinessBankAccount
            ? sortPoliciesByName(activeAdminPolicies, localeCompare)
            : [];

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Info', 'Cash', 'ArrowRight', 'Building', 'Columns', 'Table', 'Receipt']);

    // Build PAY action sub-items. Workspace-policy entries carry the policy as data and have no onSelected;
    // MoneyReportHeaderKYCDropdown picks them up via onSubItemSelected where triggerKYCFlow is in scope.
    const paymentSubMenuItems: PopoverMenuItem[] = [];
    if (!workspacePolicyOptions.length) {
        paymentSubMenuItems.push(...Object.values(paymentButtonOptions));
    } else {
        for (const opt of Object.values(paymentButtonOptions)) {
            paymentSubMenuItems.push(opt);
            if (opt.value === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
                for (const wp of workspacePolicyOptions) {
                    const workspacePolicyItem: WorkspacePolicyPaymentOption = {
                        text: translate(
                            'iou.payWithPolicy',
                            truncate(wp.name, {
                                length: CONST.ADDITIONAL_ALLOWED_CHARACTERS,
                            }),
                            '',
                        ),
                        icon: expensifyIcons.Building,
                        sentryLabel: CONST.SENTRY_LABEL.PAY_MENU.OPTION.PAY_WITH_WORKSPACE,
                        workspacePolicy: wp,
                    };
                    paymentSubMenuItems.push(workspacePolicyItem);
                }
            }
        }
    }

    // Domain hooks
    const {actions: lifecycleActionEntries, confirmApproval} = useLifecycleActions({
        reportID,
        startApprovedAnimation,
        startAnimation,
        startSubmittingAnimation,
        onHoldMenuOpen: (requestType, onConfirm, paymentType) => {
            openHoldMenu({
                requestType,
                onConfirm: onConfirm ?? (() => startApprovedAnimation()),
                paymentType,
            });
        },
    });

    const {
        actions: expenseActions,
        handleOptionsMenuHide,
        isDuplicateReportActive,
        wasDuplicateReportTriggeredRef,
    } = useExpenseActions({
        reportID,
        isReportInSearch,
        backTo,
        onDuplicateReset: () => dropdownMenuRef?.current?.setIsMenuVisible(false),
    });

    useEffect(() => {
        if (!isDuplicateReportActive || !wasDuplicateReportTriggeredRef.current) {
            return;
        }
        wasDuplicateReportTriggeredRef.current = false;
        dropdownMenuRef?.current?.setIsMenuVisible(false);
    }, [isDuplicateReportActive, wasDuplicateReportTriggeredRef, dropdownMenuRef]);

    const holdRejectActions = useHoldRejectActions({
        reportID,
        onHoldEducationalOpen: openHoldEducational,
        onRejectModalOpen: openRejectModal,
    });

    const {exportActionEntries} = useExportActions({
        reportID,
        policy,
        onPDFModalOpen: () => {
            openPDFDownload();
        },
    });

    const shareActions = useShareActions({reportID, policy});

    // Compute list of applicable secondary action keys
    const secondaryActions = moneyRequestReport
        ? getSecondaryReportActions({
              areStrictPolicyRulesEnabled,
              isSingleExpenseTableViewEnabled,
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
              policies,
              outstandingReportsByPolicyID,
              isChatReportArchived,
              isOffline,
              rules,
              policyApprovalRules,
              cardList,
          })
        : [];

    // Report-level field preferences belong to a single expense; Self-DM reports need a workspace policy to provide those fields.
    if (moneyRequestReport && nonPendingDeleteTransactions.length === 1 && (isExpenseReportUtil(moneyRequestReport) || (isSelfDMReportUtil(moneyRequestReport) && !!policy?.id))) {
        const viewDetailsIndex = secondaryActions.indexOf(CONST.REPORT.SECONDARY_ACTIONS.VIEW_DETAILS);
        if (viewDetailsIndex >= 0) {
            // The menu sorter preserves source order within a section, so insert this before View details to match the menu design.
            secondaryActions.splice(viewDetailsIndex, 0, CONST.REPORT.SECONDARY_ACTIONS.CUSTOMIZE_FIELDS);
        }
    }

    // Merge all action implementations
    const secondaryActionsImplementation: Record<string, (typeof lifecycleActionEntries)[string]> = {
        [CONST.REPORT.SECONDARY_ACTIONS.CUSTOMIZE_FIELDS]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.CUSTOMIZE_FIELDS,
            text: translate('iou.customizeFields'),
            icon: expensifyIcons.Columns,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.CUSTOMIZE_FIELDS,
            onSelected: () => {
                if (!moneyRequestReport?.reportID) {
                    return;
                }

                Navigation.navigate(ROUTES.REPORT_SETTINGS_COLUMNS.getRoute(moneyRequestReport.reportID, true));
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.TOGGLE_SINGLE_EXPENSE_VIEW]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.TOGGLE_SINGLE_EXPENSE_VIEW,
            text: translate(shouldUseSingleExpenseTableView ? 'reportLayout.switchToExpenseView' : 'reportLayout.switchToTableView'),
            icon: shouldUseSingleExpenseTableView ? expensifyIcons.Receipt : expensifyIcons.Table,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.TOGGLE_SINGLE_EXPENSE_VIEW,
            onSelected: () => {
                setSingleExpenseReportView(
                    shouldUseSingleExpenseTableView ? CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE : CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE,
                    singleExpenseReportView,
                );
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.VIEW_DETAILS]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.VIEW_DETAILS,
            text: translate('iou.viewDetails'),
            icon: expensifyIcons.Info,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.VIEW_DETAILS,
            onSelected: () => {
                navigateToDetailsPage(moneyRequestReport, isInSidePanel);
            },
        },
        ...exportActionEntries,
        ...shareActions,
        ...lifecycleActionEntries,
        ...expenseActions,
        ...holdRejectActions,
        [CONST.REPORT.SECONDARY_ACTIONS.PAY]: {
            text: translate('iou.settlePayment', totalAmount),
            icon: expensifyIcons.Cash,
            rightIcon: expensifyIcons.ArrowRight,
            value: CONST.REPORT.SECONDARY_ACTIONS.PAY,
            backButtonText: translate('iou.settlePayment', totalAmount),
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.PAY,
            subMenuItems: paymentSubMenuItems,
        },
    };

    const applicableSecondaryActions = sortAndSectionPopoverMenuItems(
        secondaryActions.map((action) => secondaryActionsImplementation[action]).filter((action) => action?.shouldShow !== false && action?.value !== primaryAction),
        REPORT_MORE_MENU_SECTIONS,
    );

    const hasViolations = hasViolationsReportUtils(moneyRequestReport?.reportID, allTransactionViolations, accountID, email ?? '');

    const handleOptionsMenuShow = () => {
        if (!secondaryActions.includes(CONST.REPORT.SECONDARY_ACTIONS.PAY)) {
            return;
        }
        openPaymentMethods();
    };

    const onPaymentSelect = (event: KYCFlowEvent, iouPaymentType: PaymentMethodType, triggerKYCFlow: TriggerKYCFlow) => {
        if (isBankPayBlocked && iouPaymentType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
            // The More menu is still closing here, and iOS can't present a modal until it's gone
            deferModalPresentationAfterPopoverDismiss(() => {
                showReportBankPaySkippedModal();
            });
            return;
        }
        const runPaymentSelection = () =>
            selectPaymentType({
                personalDetailsByLogins: getPersonalDetailsByLogin(),
                getCurrencyDecimals,
                event,
                iouPaymentType,
                triggerKYCFlow,
                expenseReportPolicy: policy,
                policy,
                onPress: confirmPayment,
                currentAccountID: accountID,
                currentEmail: email ?? '',
                hasViolations,
                isASAPSubmitBetaEnabled,
                confirmApproval: () => confirmApproval(),
                iouReport: moneyRequestReport,
                iouReportTransactions: moneyReportTransactions,
                rules,
                userBillingGracePeriodEnds,
                amountOwed,
                ownerBillingGracePeriodEnd,
                isTrackIntentUser,
                ownerLogin: submitterLogin,
                delegateAccountID,
                allTransactionViolations,
                isChatReportArchived,
            });

        if (!isUserValidated && iouPaymentType !== CONST.IOU.PAYMENT_TYPE.ELSEWHERE) {
            // Store the payment selection so it resumes after the user validates, instead of being dropped.
            verifyAccountAndResume(runPaymentSelection);
            return;
        }

        runPaymentSelection();
    };

    if (!applicableSecondaryActions.length) {
        return null;
    }

    return (
        <MoneyReportHeaderKYCDropdown
            chatReportID={chatReport?.reportID}
            iouReport={moneyRequestReport}
            onPaymentSelect={onPaymentSelect}
            onSuccessfulKYC={(type) => confirmPayment({paymentType: type})}
            primaryAction={primaryAction}
            applicableSecondaryActions={applicableSecondaryActions}
            dropdownMenuRef={dropdownMenuRef}
            isDisabled={isDisabled}
            onOptionsMenuShow={handleOptionsMenuShow}
            onOptionsMenuHide={handleOptionsMenuHide}
            ref={kycWallRef}
            shouldPutHeaderTextAfterBackButton
        />
    );
}

function MoneyReportHeaderSecondaryActionsPlaceholder({primaryAction, isDisabled}: {primaryAction: ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | ''; isDisabled?: boolean}) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {isMediumScreenWidth} = useResponsiveLayout();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow']);
    // Same as the real button below, so the placeholder doesn't change width on swap
    const shouldTakeRemainingWidth = (shouldDisplayButtonsInSeparateLine || isMediumScreenWidth) && !primaryAction;
    const wrapperStyle = shouldTakeRemainingWidth ? [styles.w100, styles.mnw0] : undefined;
    // Match the inner styles the real ButtonWithDropdownMenu applies when isSplitButton=false so text placement stays put on swap.
    const innerStyles = [StyleUtils.getDropDownButtonHeight(CONST.DROPDOWN_BUTTON_SIZE.MEDIUM), styles.dropDownButtonCartIconView];
    return (
        <View style={wrapperStyle}>
            <Button
                sentryLabel={CONST.SENTRY_LABEL.MORE_MENU.MORE_BUTTON}
                size={CONST.BUTTON_SIZE.MEDIUM}
                innerStyles={innerStyles}
                style={shouldTakeRemainingWidth ? styles.w100 : undefined}
                isDisabled={isDisabled}
                onPress={() => {}}
            >
                <Button.Text>{translate('common.more')}</Button.Text>
                <Button.Icon src={icons.DownArrow} />
            </Button>
        </View>
    );
}

function MoneyReportHeaderSecondaryActions({reportID, primaryAction, isReportInSearch, backTo, dropdownMenuRef, isDisabled}: MoneyReportHeaderSecondaryActionsProps) {
    const styles = useThemeStyles();
    const {isMediumScreenWidth} = useResponsiveLayout();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    // Without a primary action the button fills a line of its own, but not the header or status row it shares with other content
    const shouldTakeRemainingWidth = (shouldDisplayButtonsInSeparateLine || isMediumScreenWidth) && !primaryAction;

    return (
        <ReportSubmitToPopoverAnchor
            reportID={reportID}
            wrapperStyle={shouldTakeRemainingWidth ? styles.w100 : undefined}
            anchorAlignment={MORE_MENU_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT}
        >
            <NavigationDeferredMount
                placeholder={
                    <MoneyReportHeaderSecondaryActionsPlaceholder
                        primaryAction={primaryAction}
                        isDisabled={isDisabled}
                    />
                }
                // RHPReportScreen remounts this tree on setParams arrow-nav without firing a transition,
                // so we must not wait for one — see https://github.com/Expensify/App/issues/88931.
                waitForUpcomingTransition={false}
            >
                <MoneyReportHeaderSecondaryActionsInner
                    reportID={reportID}
                    primaryAction={primaryAction}
                    isReportInSearch={isReportInSearch}
                    backTo={backTo}
                    dropdownMenuRef={dropdownMenuRef}
                    isDisabled={isDisabled}
                />
            </NavigationDeferredMount>
        </ReportSubmitToPopoverAnchor>
    );
}

export default MoneyReportHeaderSecondaryActions;
