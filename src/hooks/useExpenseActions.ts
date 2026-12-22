import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {SecondaryActionEntry} from '@components/MoneyReportHeaderActions/types';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';
import {useSearchQueryContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';

import {duplicateReport as duplicateReportAction, duplicateExpenseTransaction as duplicateTransactionAction} from '@libs/actions/IOU/Duplicate';
import {setupMergeTransactionDataAndNavigate} from '@libs/actions/MergeTransaction';
import {deleteAppReport} from '@libs/actions/Report';
import initSplitExpense from '@libs/actions/SplitExpenses';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getExistingTransactionID} from '@libs/IOUUtils';
import Log from '@libs/Log';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {getDistanceExpenseTypeForPolicy} from '@libs/PolicyDistanceRatesUtils';
import {canCreateReportOnPolicy, isPolicyAdmin} from '@libs/PolicyUtils';
import {getIOUActionForTransactionID} from '@libs/ReportActionsUtils';
import {
    canDuplicateExpenseIntoSourceReport,
    canEditFieldOfMoneyRequest,
    canReassignAsApprover,
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    generateReportID,
    isDM,
    isExpenseReport,
    isSelfDM,
    navigateOnDeleteExpense,
} from '@libs/ReportUtils';
import showConfirmModalAfterMoreMenuDismiss from '@libs/showConfirmModalAfterMoreMenuDismiss';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {
    getChildTransactions,
    getDeleteConfirmationPrompt,
    getDeleteExpenseTitle,
    getDescription,
    getOriginalTransactionWithSplitInfo,
    hasCustomUnitOutOfPolicyViolation as hasCustomUnitOutOfPolicyViolationTransactionUtils,
    isActiveChildTransaction,
    isDistanceRequest,
    isPerDiemRequest,
    isTransactionPendingDelete,
} from '@libs/TransactionUtils';

import {getNavigationUrlOnMoneyRequestDelete} from '@userActions/IOU/DeleteMoneyRequest';
import {getMoneyRequestParticipantsFromReport, startMoneyRequest} from '@userActions/IOU/MoneyRequest';
import {getAddExpenseDropdownOptions} from '@userActions/IOU/StartExpenseFlows';
import {setDeleteTransactionNavigateBackUrl} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {validTransactionDraftsSelector} from '@selectors/TransactionDraft';
import {useRef} from 'react';
import Onyx from 'react-native-onyx';

import {useMentionedAccountIDToNameMap} from './useAccountIDToNameMap';
import useBlockDistanceRequest from './useBlockDistanceRequest';
import useConfirmModal from './useConfirmModal';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from './useDefaultExpensePolicy';
import useDelegateAccountID from './useDelegateAccountID';
import useDeleteTransactions from './useDeleteTransactions';
import useDuplicateTransactionsAndViolations from './useDuplicateTransactionsAndViolations';
import useGetIOUReportFromReportAction from './useGetIOUReportFromReportAction';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useMoneyRequestPolicyTagsForReport from './useMoneyRequestPolicyTagsForReport';
import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';
import useOutstandingReportsByPolicyID from './useOutstandingReportsByPolicyID';
import useParentReportAction from './useParentReportAction';
import {getPolicyTagsSelector} from './useParticipantsPolicyTags';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import {usePersonalDetailsByIDs} from './usePersonalDetails';
import usePersonalPolicy from './usePersonalPolicy';
import usePolicyExpenseChat from './usePolicyExpenseChat';
import useReportIsArchived from './useReportIsArchived';
import useReportTransactions from './useReportTransactions';
import useRestrictedActionPolicyID from './useRestrictedActionPolicyID';
import useSplitEffectivePolicy from './useSplitEffectivePolicy';
import useStrictPolicyRules from './useStrictPolicyRules';
import useTheme from './useTheme';
import useThrottledButtonState from './useThrottledButtonState';
import useTransactionsAndViolationsForReport from './useTransactionsAndViolationsForReport';
import useTransactionViolations from './useTransactionViolations';

type UseExpenseActionsParams = {
    reportID: string | undefined;
    isReportInSearch?: boolean;
    backTo?: Route;
    onDuplicateReset?: () => void;
};

type UseExpenseActionsReturn = {
    actions: Partial<Record<ValueOf<typeof CONST.REPORT.SECONDARY_ACTIONS>, SecondaryActionEntry>>;
    addExpenseDropdownOptions: Array<DropdownOption<string>>;
    handleOptionsMenuHide: () => void;
    isDuplicateReportActive: boolean;
    wasDuplicateReportTriggeredRef: React.RefObject<boolean>;
};

function useExpenseActions({reportID, isReportInSearch = false, backTo, onDuplicateReset}: UseExpenseActionsParams): UseExpenseActionsReturn {
    const theme = useTheme();
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {login: currentUserLogin, accountID, email} = currentUserPersonalDetails;
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();
    const {currentSearchHash} = useSearchQueryContext();
    const {removeTransaction} = useSearchSelectionActions();

    // Report data
    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const parentReportAction = useParentReportAction(moneyRequestReport);
    const [moneyRequestReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);

    const {iouTransactionID, requestParentReportAction, transactionThreadReportID, transactionThreadReport, reportActions, isSingleExpenseTableView} = useMoneyReportTransactionThread();

    const {transactions: reportTransactions} = useTransactionsAndViolationsForReport(moneyRequestReport?.reportID);

    const transactions: OnyxTypes.Transaction[] = [];
    const nonPendingDeleteTransactions: OnyxTypes.Transaction[] = [];
    for (const transaction of Object.values(reportTransactions)) {
        transactions.push(transaction);
        if (!isTransactionPendingDelete(transaction)) {
            nonPendingDeleteTransactions.push(transaction);
        }
    }

    const currentTransaction = transactions.at(0);
    const splitEffectivePolicy = useSplitEffectivePolicy(moneyRequestReport, undefined, currentTransaction);
    const personalPolicy = usePersonalPolicy();
    const restrictedActionPolicyID = useRestrictedActionPolicyID(policy);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(iouTransactionID)}`);
    // Only the users mentioned in the descriptions that can be duplicated are looked up, keyed by accountID.
    const accountIDToName = useMentionedAccountIDToNameMap([transaction, ...nonPendingDeleteTransactions].map(getDescription).join(' '));
    const [originalTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transaction?.comment?.originalTransactionID)}`);
    const {iouReport, chatReport: chatIOUReport, isChatIOUReportArchived} = useGetIOUReportFromReportAction(requestParentReportAction);
    const iouReportTransactions = useReportTransactions(iouReport?.reportID);
    const [chatIOUReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(iouReport?.chatReportID)}`);

    // Global collections
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [transactionDrafts] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {selector: validTransactionDraftsSelector});
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const draftTransactionIDs = Object.keys(transactionDrafts ?? {});
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`);
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const duplicateOnyxKeys = [
        ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
        ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
        ONYXKEYS.RECENTLY_USED_CURRENCIES,
        ONYXKEYS.NVP_RECENT_WAYPOINTS,
        `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
        ONYXKEYS.NVP_INTRO_SELECTED,
        ONYXKEYS.NVP_ONBOARDING,
        ONYXKEYS.COLLECTION.POLICY_TAGS,
    ] as const;
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    // Billing keys
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [lastDistanceExpenseType] = useOnyx(ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE);

    // Archive checks
    const isArchivedReport = useReportIsArchived(moneyRequestReport?.reportID);
    const isChatReportArchived = useReportIsArchived(chatReport?.reportID);
    const isParentReportArchived = useReportIsArchived(moneyRequestReport?.parentReportID);

    // Default expense policy / chat
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const activePolicyExpenseChat = usePolicyExpenseChat(accountID, defaultExpensePolicy?.id);

    // Duplicate expense target: the viewed report when it can accept the copy, otherwise the default workspace chat
    const canDuplicateIntoSourceReport = canDuplicateExpenseIntoSourceReport({
        sourceReport: moneyRequestReport,
        chatReport,
        policy,
        currentUserLogin: currentUserLogin ?? '',
        isSourceReportArchived: isArchivedReport,
        isChatReportArchived,
        isASAPSubmitBetaEnabled,
        rules,
    });
    const duplicateTargetPolicy = canDuplicateIntoSourceReport ? policy : defaultExpensePolicy;
    const [duplicateTargetPolicyDraft] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(duplicateTargetPolicy?.id)}`);
    // The copy also needs the report's chat as its parent, so without it the copy falls back to the default workspace
    const canDuplicateReportIntoSourcePolicy = !!chatReport && canCreateReportOnPolicy(policy, currentUserLogin);
    const targetPolicyForDuplicate = canDuplicateReportIntoSourcePolicy ? policy : defaultExpensePolicy;
    const [targetPolicyDraftForDuplicate] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(targetPolicyForDuplicate?.id)}`);
    const duplicateTargetReport = canDuplicateIntoSourceReport ? moneyRequestReport : activePolicyExpenseChat;

    // Duplicate detection
    const {duplicateTransactions, duplicateTransactionViolations} = useDuplicateTransactionsAndViolations(transactions.map((t) => t.transactionID));

    // Delete hook — pass chatReport (as in MoneyReportHeader) not moneyRequestReport
    const {deleteTransactions, shouldOpenSplitExpenseEditFlowOnDelete} = useDeleteTransactions({
        report: chatReport,
        reportActions,
        policy,
    });

    // Confirm modal
    const {showConfirmModal} = useConfirmModal();

    // Split indicator
    const {isExpenseSplit} = getOriginalTransactionWithSplitInfo(transaction, originalTransaction);
    const isOnSearch = useIsOnSearch();
    const originalTransactionID = transaction?.comment?.originalTransactionID;
    const hasMultipleSplits = useOnyxState((state) => {
        if (!originalTransactionID) {
            return false;
        }
        // On Search the splits have to come from the transactions of the Search snapshot, which the index is not built from
        if (isOnSearch) {
            return getChildTransactions(state[ONYXKEYS.COLLECTION.TRANSACTION], originalTransactionID).length > 1;
        }
        const childTransactionIDs = state[`${ONYXKEYS.INDEXES.TRANSACTION_IDS_BY_ORIGINAL_TRANSACTION_ID}${originalTransactionID}`] ?? [];
        return (
            childTransactionIDs.filter((childTransactionID) => isActiveChildTransaction(state[`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID}`], originalTransactionID)).length > 1
        );
    });
    const hasSplitIndicator = isExpenseSplit && hasMultipleSplits;
    const isDeletingOwnExpense = requestParentReportAction?.actorAccountID === accountID;
    const shouldShowEditSplitOnDeleteAction = isDeletingOwnExpense && !!transaction?.transactionID && shouldOpenSplitExpenseEditFlowOnDelete([transaction.transactionID]);

    // Duplicate report throttle
    const [isDuplicateReportActive, temporarilyDisableDuplicateReportAction] = useThrottledButtonState();
    const wasDuplicateReportTriggeredRef = useRef(false);

    const handleOptionsMenuHide = () => {
        wasDuplicateReportTriggeredRef.current = false;
    };

    // The dropdown ref is owned by the caller (orchestrator) — we close the menu by calling into it.
    // We expose an effect trigger instead: when isDuplicateReportActive flips back to true and the flag
    // is set, the caller should call dropdownMenuRef.current?.setIsMenuVisible(false).
    // To keep this self-contained we return the ref so the caller can react to it.

    const singleTransaction = nonPendingDeleteTransactions.length === 1 ? nonPendingDeleteTransactions.at(0) : undefined;
    const canMoveSingleExpense =
        !!singleTransaction &&
        canEditFieldOfMoneyRequest({
            reportAction: getIOUActionForTransactionID(reportActions, singleTransaction.transactionID),
            fieldToEdit: CONST.EDIT_REQUEST_FIELD.REPORT,
            isChatReportArchived,
            outstandingReportsByPolicyID,
            reportNameValuePairs,
            transaction: singleTransaction,
            rules,
        }) &&
        canUserPerformWriteActionReportUtils(moneyRequestReport, isChatReportArchived);

    // Duplicate expense: unsupported / shouldClose flags
    const transactionViolations = useTransactionViolations(transaction?.transactionID);
    const hasCustomUnitOutOfPolicyViolation = hasCustomUnitOutOfPolicyViolationTransactionUtils(transactionViolations);
    const isPerDiemRequestOnNonDefaultWorkspace = isPerDiemRequest(transaction) && duplicateTargetPolicy?.id !== policy?.id;
    const isDistanceExpenseUnsupportedForDuplicating = !!(
        isDistanceRequest(transaction) &&
        (isArchivedReport || isChatReportArchived || (activePolicyExpenseChat && (isDM(chatReport) || isSelfDM(chatReport))))
    );
    const shouldDuplicateCloseModalOnSelect =
        isDistanceExpenseUnsupportedForDuplicating ||
        isPerDiemRequestOnNonDefaultWorkspace ||
        hasCustomUnitOutOfPolicyViolation ||
        canDuplicateIntoSourceReport ||
        activePolicyExpenseChat?.iouReportID === moneyRequestReport?.reportID;

    const handleDuplicateReset = () => {
        if (shouldDuplicateCloseModalOnSelect) {
            return;
        }
        onDuplicateReset?.();
    };
    const [isDuplicateActive, temporarilyDisableDuplicateAction] = useThrottledButtonState(handleDuplicateReset);

    const policyTagList = useMoneyRequestPolicyTagsForReport({report: duplicateTargetReport, currentUserAccountID: accountID});
    const participants = getMoneyRequestParticipantsFromReport(duplicateTargetReport, accountID);
    const [personalDetails] = usePersonalDetailsByIDs([
        participants.at(0)?.accountID,
        getMoneyRequestParticipantsFromReport(chatReport, accountID).at(0)?.accountID,
        getMoneyRequestParticipantsFromReport(activePolicyExpenseChat, accountID).at(0)?.accountID,
    ]);

    const duplicateExpenseTransaction = async (transactionList: OnyxTypes.Transaction[]) => {
        if (!transactionList.length) {
            return;
        }
        const [allPolicyCategories, quickAction, policyRecentlyUsedCurrencies, recentWaypoints, conciergeChat, introSelected, onboarding, allPolicyTags] =
            await Onyx.multiGet(duplicateOnyxKeys);
        const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
        const isSelfTourViewed = hasSeenTourSelector(onboarding);
        const targetPolicyTags = duplicateTargetPolicy ? (allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${duplicateTargetPolicy.id}`] ?? {}) : {};
        const participantsPolicyTags = getPolicyTagsSelector(participants)(allPolicyTags);
        const optimisticChatReportID = generateReportID();
        const optimisticIOUReportID = generateReportID();
        const activePolicyCategories = allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${duplicateTargetPolicy?.id}`] ?? {};

        for (const item of transactionList) {
            const existingTransactionID = getExistingTransactionID(item.linkedTrackedExpenseReportAction);
            const existingTransactionDraft = existingTransactionID ? transactionDrafts?.[existingTransactionID] : undefined;

            duplicateTransactionAction({
                isVendorMatchingBetaEnabled,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
                getCurrencyDecimals,
                transaction: item,
                optimisticChatReportID,
                optimisticIOUReportID,
                isASAPSubmitBetaEnabled,
                introSelected,
                quickAction,
                policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                isSelfTourViewed,
                customUnitPolicyID: policy?.id,
                targetPolicy: duplicateTargetPolicy ?? undefined,
                targetPolicyCategories: activePolicyCategories,
                targetReport: duplicateTargetReport,
                existingTransactionDraft,
                optimisticTransactionDraft: transactionDrafts?.[CONST.IOU.OPTIMISTIC_TRANSACTION_ID],
                personalDetails,
                recentWaypoints,
                targetPolicyTags,
                currentUser: {accountID: currentUserPersonalDetails?.accountID, email: currentUserPersonalDetails?.email ?? ''},
                currentUserPersonalDetails,
                currentUserLocalCurrency: currentUserPersonalDetails?.localCurrencyCode ?? CONST.CURRENCY.USD,
                isTrackIntentUser,
                delegateAccountID,
                policyTagList,
                formatPhoneNumber,
                participantsPolicyTags,
                conciergeChat,
                rules,
                accountIDToName,
                policyDraft: duplicateTargetPolicyDraft,
            });
        }
    };

    const distanceExpenseType = getDistanceExpenseTypeForPolicy(policy, lastDistanceExpenseType);
    const blockDistanceRequestIfNeeded = useBlockDistanceRequest({
        policyID: policy?.id,
        isDistanceRequest: true,
    });
    const addExpenseDropdownOptions = getAddExpenseDropdownOptions({
        translate,
        icons: useMemoizedLazyExpensifyIcons(['Plus', 'ReceiptPlus', 'Location', 'Feed', 'ArrowRight']),
        sentryLabels: {
            createExpense: CONST.SENTRY_LABEL.MORE_MENU.ADD_EXPENSE_MENU.CREATE_EXPENSE,
            trackDistance: CONST.SENTRY_LABEL.MORE_MENU.ADD_EXPENSE_MENU.TRACK_DISTANCE,
            addExistingExpense: CONST.SENTRY_LABEL.MORE_MENU.ADD_EXPENSE_MENU.ADD_EXISTING_EXPENSE,
        },
        iouReportID: moneyRequestReport?.reportID,
        policy,
        userBillingGracePeriodEnds,
        draftTransactionIDs,
        amountOwed,
        ownerBillingGracePeriodEnd,
        lastDistanceExpenseType: distanceExpenseType,
        currentUserAccountID: accountID,
        blockDistanceRequestIfNeeded,
    });

    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'Plus',
        'ArrowSplit',
        'ArrowCollapse',
        'ExpenseCopy',
        'ReportCopy',
        'Checkmark',
        'DocumentMerge',
        'Workflows',
        'Trashcan',
        'Buildings',
        'ReceiptPlus',
        'Location',
        'Feed',
        'ArrowRight',
    ]);

    const actions: Partial<Record<ValueOf<typeof CONST.REPORT.SECONDARY_ACTIONS>, SecondaryActionEntry>> = {
        [CONST.REPORT.SECONDARY_ACTIONS.SPLIT]: {
            text: hasSplitIndicator ? translate('iou.editSplits') : translate('iou.split'),
            icon: expensifyIcons.ArrowSplit,
            value: CONST.REPORT.SECONDARY_ACTIONS.SPLIT,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.SPLIT,
            onSelected: () => {
                if (transactions.length !== 1) {
                    return;
                }
                initSplitExpense(
                    currentTransaction,
                    moneyRequestReport,
                    splitEffectivePolicy,
                    selfDMReportID,
                    restrictedActionPolicyID,
                    personalPolicy?.outputCurrency,
                    getCurrencyDecimals,
                    getCurrencySymbol,
                );
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.MERGE]: {
            text: translate('common.merge'),
            icon: expensifyIcons.ArrowCollapse,
            value: CONST.REPORT.SECONDARY_ACTIONS.MERGE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.MERGE,
            onSelected: () => {
                if (!currentTransaction) {
                    return;
                }
                setupMergeTransactionDataAndNavigate(currentTransaction.transactionID, [currentTransaction], localeCompare, translate, getCurrencyDecimals);
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE]: {
            text: isDuplicateActive ? translate('common.duplicateExpense') : translate('common.duplicated'),
            icon: isDuplicateActive ? expensifyIcons.ExpenseCopy : expensifyIcons.Checkmark,
            iconFill: isDuplicateActive ? undefined : theme.icon,
            value: CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_EXPENSE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.DUPLICATE_EXPENSE,
            onSelected: () => {
                if (duplicateTargetPolicy && shouldRestrictUserBillableActions(duplicateTargetPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                    onDuplicateReset?.();
                    Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(duplicateTargetPolicy.id));
                    return;
                }

                if (hasCustomUnitOutOfPolicyViolation) {
                    showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                        title: translate('common.duplicateExpense'),
                        prompt: translate('iou.correctRateError'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                    return;
                }

                if (isDistanceExpenseUnsupportedForDuplicating) {
                    showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                        title: translate('common.duplicateExpense'),
                        prompt: translate('iou.cannotDuplicateDistanceExpense'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                    return;
                }

                if (isPerDiemRequestOnNonDefaultWorkspace) {
                    showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                        title: translate('common.duplicateExpense'),
                        prompt: translate('iou.duplicateNonDefaultWorkspacePerDiemError'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                    return;
                }

                if (!isDuplicateActive || !transaction) {
                    return;
                }

                temporarilyDisableDuplicateAction();
                duplicateExpenseTransaction([transaction]);
            },
            shouldCloseModalOnSelect: shouldDuplicateCloseModalOnSelect,
        },
        [CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]: {
            text: isDuplicateReportActive ? translate('common.duplicateReport') : translate('common.duplicated'),
            icon: isDuplicateReportActive ? expensifyIcons.ReportCopy : expensifyIcons.Checkmark,
            iconFill: isDuplicateReportActive ? undefined : theme.icon,
            value: CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.DUPLICATE_REPORT,
            // The copy goes to the report's own workspace when it can still receive reports, so a default workspace is only needed otherwise
            shouldShow: canDuplicateReportIntoSourcePolicy || !!defaultExpensePolicy,
            shouldCloseModalOnSelect: false,
            onSelected: async () => {
                if (!isDuplicateReportActive) {
                    return;
                }

                if (targetPolicyForDuplicate && shouldRestrictUserBillableActions(targetPolicyForDuplicate, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                    onDuplicateReset?.();
                    Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(targetPolicyForDuplicate.id));
                    return;
                }

                temporarilyDisableDuplicateReportAction();
                wasDuplicateReportTriggeredRef.current = true;

                const [allPolicyCategories, quickAction, policyRecentlyUsedCurrencies, recentWaypoints, conciergeChat, introSelected, onboarding, allPolicyTags] =
                    await Onyx.multiGet(duplicateOnyxKeys);
                const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
                const targetChatForDuplicate = canDuplicateReportIntoSourcePolicy ? chatReport : activePolicyExpenseChat;
                const activePolicyCategories = allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicyForDuplicate?.id}`] ?? {};
                const reportDuplicateParticipants = getMoneyRequestParticipantsFromReport(targetChatForDuplicate, currentUserPersonalDetails?.accountID);
                const reportDuplicateParticipantsPolicyTags = getPolicyTagsSelector(reportDuplicateParticipants)(allPolicyTags);

                duplicateReportAction({
                    isVendorMatchingBetaEnabled,
                    personalDetailsByLogins: getPersonalDetailsByLogin(),
                    sourceReport: moneyRequestReport,
                    sourceReportTransactions: nonPendingDeleteTransactions,
                    sourceReportName: moneyRequestReport?.reportName ?? '',
                    targetPolicy: targetPolicyForDuplicate ?? undefined,
                    targetPolicyCategories: activePolicyCategories,
                    targetPolicyTags: allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${targetPolicyForDuplicate?.id}`] ?? {},
                    parentChatReport: targetChatForDuplicate,
                    ownerPersonalDetails: currentUserPersonalDetails,
                    isASAPSubmitBetaEnabled,
                    personalDetails,
                    quickAction,
                    policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                    isSelfTourViewed: hasSeenTourSelector(onboarding),
                    transactionViolations: allTransactionViolations,
                    translate,
                    recentWaypoints: recentWaypoints ?? [],
                    currentUserAccountID: currentUserPersonalDetails?.accountID,
                    currentUserLogin: currentUserPersonalDetails?.email ?? '',
                    isTrackIntentUser,
                    delegateAccountID,
                    formatPhoneNumber,
                    getCurrencyDecimals,
                    participantsPolicyTags: reportDuplicateParticipantsPolicyTags,
                    conciergeChat,
                    rules,
                    accountIDToName,
                    policyDraft: targetPolicyDraftForDuplicate,
                    optimisticTransactionDraft: transactionDrafts?.[CONST.IOU.OPTIMISTIC_TRANSACTION_ID],
                });
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE]: {
            text: translate('iou.changeWorkspace'),
            icon: expensifyIcons.Buildings,
            value: CONST.REPORT.SECONDARY_ACTIONS.CHANGE_WORKSPACE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.CHANGE_WORKSPACE,
            shouldShow: transactions.length === 0 || nonPendingDeleteTransactions.length > 0,
            onSelected: () => {
                if (!moneyRequestReport) {
                    return;
                }
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_CHANGE_WORKSPACE.path));
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.MOVE_EXPENSE]: {
            text: translate('iou.moveExpenses'),
            icon: expensifyIcons.DocumentMerge,
            value: CONST.REPORT.SECONDARY_ACTIONS.MOVE_EXPENSE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.MOVE_EXPENSE,
            shouldShow: canMoveSingleExpense,
            onSelected: () => {
                if (!moneyRequestReport || nonPendingDeleteTransactions.length !== 1) {
                    return;
                }
                const transactionToMove = nonPendingDeleteTransactions.at(0);
                if (!transactionToMove?.transactionID) {
                    return;
                }
                Navigation.navigate(
                    createDynamicRoute(
                        DYNAMIC_ROUTES.MONEY_REQUEST_EDIT_REPORT.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SUBMIT, moneyRequestReport.reportID, true, transactionToMove.transactionID),
                    ),
                );
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.CHANGE_APPROVER]: {
            text: translate('iou.changeApprover.title'),
            icon: expensifyIcons.Workflows,
            value: CONST.REPORT.SECONDARY_ACTIONS.CHANGE_APPROVER,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.CHANGE_APPROVER,
            onSelected: () => {
                if (!moneyRequestReport) {
                    Log.warn('Change approver secondary action triggered without moneyRequestReport data.');
                    return;
                }
                const canMemberReassignApprover =
                    !isPolicyAdmin(policy) &&
                    canReassignAsApprover({
                        report: moneyRequestReport,
                        currentUserAccountID: accountID,
                        areStrictPolicyRulesEnabled,
                    });
                if (canMemberReassignApprover) {
                    Navigation.navigate(ROUTES.REPORT_CHANGE_APPROVER_REASSIGN_APPROVER.getRoute(moneyRequestReport.reportID));
                    return;
                }
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_CHANGE_APPROVER.path));
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.DELETE]: {
            text: shouldShowEditSplitOnDeleteAction ? translate('iou.editSplits') : translate('common.delete'),
            icon: shouldShowEditSplitOnDeleteAction ? expensifyIcons.ArrowSplit : expensifyIcons.Trashcan,
            value: CONST.REPORT.SECONDARY_ACTIONS.DELETE,
            sentryLabel: shouldShowEditSplitOnDeleteAction ? CONST.SENTRY_LABEL.MORE_MENU.SPLIT : CONST.SENTRY_LABEL.MORE_MENU.DELETE,
            onSelected: async () => {
                const transactionCount = Object.keys(transactions).length;

                if (transactionCount === 1 && isDeletingOwnExpense && shouldShowEditSplitOnDeleteAction && transaction?.transactionID) {
                    deleteTransactions([transaction.transactionID], duplicateTransactions, duplicateTransactionViolations, currentSearchHash, false);
                    return;
                }

                // A single-expense table on an expense report is a report view, so Delete removes the report and its expense becomes
                // unreported, as it does for a multi-expense report. An IOU report can't be deleted as a whole, so it keeps deleting the expense.
                const shouldDeleteReport = isSingleExpenseTableView && isExpenseReport(moneyRequestReport);
                if (transactionCount === 1 && isDeletingOwnExpense && !shouldDeleteReport) {
                    const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                        title: getDeleteExpenseTitle(translate, transaction),
                        prompt: getDeleteConfirmationPrompt(translate, transaction),
                        confirmText: translate('common.delete'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    });

                    if (result.action !== ModalActions.CONFIRM) {
                        return;
                    }
                    if (transactionThreadReportID) {
                        if (!requestParentReportAction || !transaction?.transactionID) {
                            throw new Error('Missing data!');
                        }
                        if (shouldOpenSplitExpenseEditFlowOnDelete([transaction.transactionID])) {
                            deleteTransactions([transaction.transactionID], duplicateTransactions, duplicateTransactionViolations, currentSearchHash, false);
                            return;
                        }
                        const goBackRoute = getNavigationUrlOnMoneyRequestDelete({
                            transactionID: transaction.transactionID,
                            reportAction: requestParentReportAction,
                            transactionThreadReport,
                            iouReport,
                            iouReportTransactions,
                            chatReport: chatIOUReport,
                            isChatReportArchived: isChatIOUReportArchived,
                            getCurrencyDecimals,
                            currentUserAccountID: accountID,
                            isSingleTransactionView: false,
                            chatReportActions: chatIOUReportActions,
                        });
                        const deleteNavigateBackUrl = goBackRoute ?? backTo ?? Navigation.getActiveRoute();
                        setDeleteTransactionNavigateBackUrl(deleteNavigateBackUrl);
                        // The wide RHP close animation was changed, and because of that the expense was deleted right after
                        // the animation finished, which caused flickering in the expenses list. We want the user to see
                        // the expense in the list for a little bit longer, so we wait for the animation to finish and then
                        // add an additional delay before removing it.
                        // See https://github.com/Expensify/App/issues/92036
                        const afterTransition = () => {
                            setTimeout(() => {
                                const deleteResult = deleteTransactions(
                                    [transaction.transactionID],
                                    duplicateTransactions,
                                    duplicateTransactionViolations,
                                    isReportInSearch ? currentSearchHash : undefined,
                                    false,
                                );

                                if (deleteResult.action === 'redirected') {
                                    return;
                                }

                                removeTransaction(transaction.transactionID, {isDeleted: true});
                            }, CONST.EXPENSE_REPORT_DELETE_DELAY_MS);
                        };
                        if (goBackRoute) {
                            navigateOnDeleteExpense(goBackRoute, afterTransition);
                        } else {
                            afterTransition();
                        }
                    }
                    return;
                }

                const result = await showConfirmModalAfterMoreMenuDismiss(showConfirmModal, {
                    title: translate('iou.deleteReport', {count: 1}),
                    prompt: moneyRequestReport?.type === CONST.REPORT.TYPE.EXPENSE ? translate('iou.deleteExpenseReportConfirmation') : translate('iou.deleteReportConfirmation', {count: 1}),
                    confirmText: translate('common.delete'),
                    cancelText: translate('common.cancel'),
                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                });
                if (result.action !== ModalActions.CONFIRM) {
                    return;
                }
                const bankAccountList = await Onyx.get(ONYXKEYS.BANK_ACCOUNT_LIST);
                const backToRoute = backTo ?? (chatReport?.reportID ? ROUTES.REPORT_WITH_ID.getRoute(chatReport.reportID) : undefined);
                const deleteNavigateBackUrl = backToRoute ?? Navigation.getActiveRoute();
                setDeleteTransactionNavigateBackUrl(deleteNavigateBackUrl);

                // The wide RHP close animation was changed, and because of that the report was deleted right after
                // the animation finished, which caused flickering in the reports list. We want the user to see
                // the report in the list for a little bit longer, so we wait for the animation to finish and then
                // add an additional delay before removing it.
                // See https://github.com/Expensify/App/issues/92036
                Navigation.setNavigationActionToMicrotaskQueue(() => {
                    Navigation.goBack(backToRoute, {
                        afterTransition: () => {
                            setTimeout(() => {
                                deleteAppReport({
                                    report: moneyRequestReport,
                                    reportActions: moneyRequestReportActions,
                                    parentReportAction,
                                    selfDMReport,
                                    currentUserEmailParam: email ?? '',
                                    currentUserAccountIDParam: accountID,
                                    reportTransactions,
                                    allTransactionViolations,
                                    bankAccountList,
                                    delegateAccountID,
                                    hash: currentSearchHash,
                                    isChatReportArchived: isParentReportArchived,
                                });
                            }, CONST.EXPENSE_REPORT_DELETE_DELAY_MS);
                        },
                    });
                });
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.ADD_EXPENSE]: {
            text: translate('iou.addExpense'),
            backButtonText: translate('iou.addExpense'),
            icon: expensifyIcons.Plus,
            rightIcon: expensifyIcons.ArrowRight,
            value: CONST.REPORT.SECONDARY_ACTIONS.ADD_EXPENSE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.ADD_EXPENSE,
            subMenuItems: addExpenseDropdownOptions,
            onSelected: () => {
                if (!moneyRequestReport?.reportID) {
                    return;
                }
                if (policy && shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                    Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
                    return;
                }
                startMoneyRequest(CONST.IOU.TYPE.SUBMIT, moneyRequestReport?.reportID, draftTransactionIDs);
            },
        },
    };

    return {
        actions,
        addExpenseDropdownOptions,
        handleOptionsMenuHide,
        isDuplicateReportActive,
        wasDuplicateReportTriggeredRef,
    };
}

export default useExpenseActions;
