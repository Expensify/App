import useActivePolicy from '@hooks/useActivePolicy';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDeleteTransactions from '@hooks/useDeleteTransactions';
import useDuplicateTransactionsAndViolations from '@hooks/useDuplicateTransactionsAndViolations';
import useGetIOUReportFromReportAction from '@hooks/useGetIOUReportFromReportAction';
import useHasMultipleSplitChildren from '@hooks/useHasMultipleSplitChildren';
import useHoldRejectEducationalModal from '@hooks/useHoldRejectEducationalModal';
import type {RejectModalAction} from '@hooks/useHoldRejectEducationalModal';
import useHoldSubmitterEducationalModal from '@hooks/useHoldSubmitterEducationalModal';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestPolicyTagsForReport from '@hooks/useMoneyRequestPolicyTagsForReport';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOutstandingReportsByPolicyID from '@hooks/useOutstandingReportsByPolicyID';
import useParticipantsPolicyTags from '@hooks/useParticipantsPolicyTags';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetail, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRestrictedActionPolicyID from '@hooks/useRestrictedActionPolicyID';
import useRestrictedPolicyCreationModal from '@hooks/useRestrictedPolicyCreationModal';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useSplitEffectivePolicy from '@hooks/useSplitEffectivePolicy';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useThrottledButtonState from '@hooks/useThrottledButtonState';
import useTransactionViolations from '@hooks/useTransactionViolations';
import useWorkspaceCreationParams from '@hooks/useWorkspaceCreationParams';

import {navigateAwayFromDeletedLastExpenseReport} from '@libs/actions/IOU/DeleteMoneyRequest';
import {duplicateExpenseTransaction as duplicateTransactionAction} from '@libs/actions/IOU/Duplicate';
import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {deleteTrackExpense} from '@libs/actions/IOU/TrackExpense';
import {setupMergeTransactionDataAndNavigate} from '@libs/actions/MergeTransaction';
import {generateDefaultWorkspaceName} from '@libs/actions/Policy/Policy';
import initSplitExpense from '@libs/actions/SplitExpenses';
import {setNameValuePair} from '@libs/actions/User';
import type {WriteReadyBarrier} from '@libs/API';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getExistingTransactionID} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getTopmostFullScreenRoute from '@libs/Navigation/helpers/getTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@libs/Navigation/types';
import {sortAndSectionPopoverMenuItems, TRANSACTION_MORE_MENU_SECTIONS} from '@libs/PopoverMenuSections';
import {getOriginalMessage, getTrackExpenseActionableWhisper, isMoneyRequestAction, isTrackExpenseAction} from '@libs/ReportActionsUtils';
import {getTransactionThreadPrimaryAction} from '@libs/ReportPrimaryActionUtils';
import {getSecondaryTransactionThreadActions} from '@libs/ReportSecondaryActionUtils';
import {
    canDuplicateExpenseIntoSourceReport,
    generateReportID,
    isCurrentUserSubmitter,
    isDM,
    isExpenseReport,
    isOpenReport,
    isSelfDM,
    navigateToDetailsPage,
    rejectMoneyRequestReason,
} from '@libs/ReportUtils';
import getShouldPopoverUseScrollView from '@libs/shouldPopoverUseScrollView';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {
    getOriginalTransactionWithSplitInfo,
    hasCustomUnitOutOfPolicyViolation as hasCustomUnitOutOfPolicyViolationTransactionUtils,
    isDistanceRequest,
    isPending,
    isPerDiemRequest,
} from '@libs/TransactionUtils';

import {getMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';
import {dismissRejectUseExplanation} from '@userActions/IOU/RejectMoneyRequest';
import {createDraftTransactionAndNavigateToParticipantSelector} from '@userActions/IOU/StartExpenseFlows';
import {setDeleteTransactionNavigateBackUrl} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {policyExpenseChatSelector} from '@src/selectors/Report';
import type {Transaction} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import {useRoute} from '@react-navigation/native';
import {shouldFailAllRequestsSelector} from '@selectors/Network';
import {hasSeenTourSelector, isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import {billingRestrictionPolicySelector, createFilteredPoliciesInfoSelector, createHasWorkspaceToSubmitToSelector} from '@selectors/Policy';
import {validTransactionDraftIDsSelector, validTransactionDraftsSelector} from '@selectors/TransactionDraft';
import React, {useRef} from 'react';
import Onyx from 'react-native-onyx';

import type {ButtonWithDropdownMenuRef, DropdownOption} from './ButtonWithDropdownMenu/types';

import ButtonWithDropdownMenu from './ButtonWithDropdownMenu';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from './DelegateNoAccessModalProvider';
import {ModalActions} from './Modal/Global/ModalContext';
import {useSearchQueryContext, useSearchSelectionActions} from './Search/SearchContext';
import {useWideRHPState} from './WideRHPContextProvider';

type MoneyRequestHeaderSecondaryActionsProps = {
    /** The report ID for the current transaction thread */
    reportID: string | undefined;

    /** Method to trigger when pressing close button of the header */
    onBackButtonPress: (prioritizeBackTo?: boolean, options?: {afterTransition?: () => void}) => void;
};

function MoneyRequestHeaderSecondaryActions({reportID, onBackButtonPress}: MoneyRequestHeaderSecondaryActionsProps) {
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isInNarrowPaneModal, isSmallScreenWidth} = useResponsiveLayout();
    const route = useRoute<
        | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
        | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>
        | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT>
    >();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, localeCompare, formatPhoneNumber} = useLocalize();
    const isInSidePanel = useIsInSidePanel();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {login: currentUserLogin, email: currentUserEmail, accountID, localCurrencyCode, displayName: currentUserDisplayName} = currentUserPersonalDetails;
    const delegateAccountID = useDelegateAccountID();
    const workspaceCreationParams = useWorkspaceCreationParams();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'ArrowCollapse',
        'ArrowSplit',
        'Building',
        'Checkmark',
        'DocumentMerge',
        'ExpenseCopy',
        'Info',
        'Send',
        'Stopwatch',
        'ThumbsDown',
        'Trashcan',
    ] as const);

    const {wideRHPRouteKeys} = useWideRHPState();
    const isNarrowButton = !useShouldDisplayButtonsInSeparateLine() || (wideRHPRouteKeys.length > 0 && !isSmallScreenWidth);
    const {isOffline} = useNetwork();

    // Per-key Onyx subscriptions
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [parentOwnerLogin] = usePersonalDetail(parentReport?.ownerAccountID, loginSelector);
    const [parentManagerLogin] = usePersonalDetail(parentReport?.managerID, loginSelector);
    const [grandParentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.parentReportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.parentReportID}`);
    const parentReportAction = report?.parentReportActionID ? parentReportActions?.[report.parentReportActionID] : undefined;
    const [transactionThreadReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(parentReportAction?.childReportID)}`);
    const transactionIDFromAction = isMoneyRequestAction(parentReportAction)
        ? (getOriginalMessage(parentReportAction)?.IOUTransactionID ?? CONST.DEFAULT_NUMBER_ID)
        : CONST.DEFAULT_NUMBER_ID;
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDFromAction}`);
    const [originalTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transaction?.comment?.originalTransactionID)}`);
    const transactionViolations = useTransactionViolations(transaction?.transactionID);
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`);

    // Collection Onyx subscriptions (isolated here to prevent parent header re-renders)
    const [allTransactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const rawTransactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`];
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);

    // NVP subscriptions
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const splitEffectivePolicy = useSplitEffectivePolicy(report, undefined, transaction);
    const personalPolicy = usePersonalPolicy();
    const restrictedActionPolicyID = useRestrictedActionPolicyID(policy);

    const activePolicy = useActivePolicy();
    const lastWorkspaceNumber = useLastWorkspaceNumber();
    const {isRestrictedToPreferredPolicy, preferredPolicyID} = usePreferredPolicy();
    const {isRestrictedPolicyCreation, showRestrictedPolicyCreationModal} = useRestrictedPolicyCreationModal();
    const filteredPoliciesInfoSelector = createFilteredPoliciesInfoSelector(currentUserEmail);
    const [filteredPoliciesInfo] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: filteredPoliciesInfoSelector});
    const [preferredPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(preferredPolicyID)}`, {selector: billingRestrictionPolicySelector});

    // Custom hooks
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const {shouldNavigateToUpgradePath} = usePolicyForMovingExpenses(isPerDiemRequest(transaction));
    const {deleteTransactions, shouldOpenSplitExpenseEditFlowOnDelete} = useDeleteTransactions({report: parentReport, reportActions: parentReportAction ? [parentReportAction] : [], policy});
    const {iouReport, chatReport: chatIOUReport, isChatIOUReportArchived} = useGetIOUReportFromReportAction(parentReportAction);
    const [iouPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${iouReport?.policyID}`);
    const iouReportTransactionsCollection = useReportTransactionsCollection(iouReport?.reportID);
    const iouReportTransactions = Object.values(iouReportTransactionsCollection);
    const isParentReportArchived = useReportIsArchived(report?.parentReportID);
    const isArchivedIOUReport = useReportIsArchived(iouReport?.reportID);
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const hasWorkspaceToSubmitToSelector = createHasWorkspaceToSubmitToSelector(currentUserLogin);
    const [hasWorkspaceToSubmitTo = false] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: hasWorkspaceToSubmitToSelector});
    const {showConfirmModal} = useConfirmModal();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {currentSearchHash} = useSearchQueryContext();
    const {removeTransaction} = useSearchSelectionActions();
    const {duplicateTransactions, duplicateTransactionViolations} = useDuplicateTransactionsAndViolations(transaction?.transactionID ? [transaction.transactionID] : []);
    const isReportInSearch = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT || route.name === SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT;
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();

    const dropdownMenuRef = useRef<ButtonWithDropdownMenuRef>(null);

    // Derived computations
    const hasPrimaryAction = !!(
        report &&
        parentReport &&
        transaction &&
        getTransactionThreadPrimaryAction(currentUserLogin ?? '', accountID, report, parentReport, parentOwnerLogin, transaction, transactionViolations, policy, false)
    );
    const [activePolicyExpenseChat] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: policyExpenseChatSelector(accountID, defaultExpensePolicy?.id)});

    // Duplicate expense target: the expense's report when it can accept the copy, otherwise the default workspace chat
    const canDuplicateIntoSourceReport = canDuplicateExpenseIntoSourceReport({
        sourceReport: iouReport,
        chatReport: chatIOUReport,
        policy: iouPolicy,
        currentUserLogin: currentUserLogin ?? '',
        isSourceReportArchived: isParentReportArchived,
        isChatReportArchived: isChatIOUReportArchived,
        isASAPSubmitBetaEnabled,
        rules,
    });
    const duplicateTargetPolicy = canDuplicateIntoSourceReport ? iouPolicy : defaultExpensePolicy;
    const duplicateTargetReport = canDuplicateIntoSourceReport ? iouReport : activePolicyExpenseChat;

    const isPerDiemRequestOnNonDefaultWorkspace = isPerDiemRequest(transaction) && duplicateTargetPolicy?.id !== policy?.id;
    const hasCustomUnitOutOfPolicyViolation = hasCustomUnitOutOfPolicyViolationTransactionUtils(transactionViolations);
    const isParentChatReportDM = isDM(chatIOUReport);
    const isDistanceExpenseUnsupportedForDuplicating = !!(
        isDistanceRequest(transaction) &&
        (isParentReportArchived || (activePolicyExpenseChat && (isSelfDM(parentReport) || isParentChatReportDM)))
    );
    const shouldDuplicateCloseModalOnSelect = isDistanceExpenseUnsupportedForDuplicating || hasCustomUnitOutOfPolicyViolation || isPerDiemRequestOnNonDefaultWorkspace;
    const {isExpenseSplit} = getOriginalTransactionWithSplitInfo(transaction, originalTransaction);
    const hasMultipleSplits = useHasMultipleSplitChildren(transaction?.comment?.originalTransactionID);
    const isReportOpen = isOpenReport(parentReport);
    const shouldShowSplitIndicator = isExpenseSplit && (hasMultipleSplits || isReportOpen);
    const shouldShowEditSplitOnDeleteAction = !!transaction?.transactionID && shouldOpenSplitExpenseEditFlowOnDelete([transaction.transactionID]);
    const isReportSubmitter = isCurrentUserSubmitter(chatIOUReport);

    const policyTagList = useMoneyRequestPolicyTagsForReport({report: duplicateTargetReport, currentUserAccountID: accountID});
    const participants = getMoneyRequestParticipantsFromReport(duplicateTargetReport, accountID);
    const participantsPolicyTags = useParticipantsPolicyTags(participants);
    const [personalDetails] = usePersonalDetailsByIDs([participants.at(0)?.accountID]);

    // Duplicate action throttle
    const handleDuplicateReset = () => {
        if (shouldDuplicateCloseModalOnSelect) {
            return;
        }
        dropdownMenuRef.current?.setIsMenuVisible(false);
    };
    const [isDuplicateActive, temporarilyDisableDuplicateAction] = useThrottledButtonState(handleDuplicateReset);

    const duplicateTransaction = async (transactions: Transaction[]) => {
        if (!transactions.length) {
            return;
        }

        const [
            quickAction,
            recentWaypoints,
            policyRecentlyUsedCurrencies,
            conciergeReportID,
            duplicateTargetPolicyCategories,
            duplicateTargetPolicyTags,
            duplicateTargetPolicyDraft,
            onboarding,
            transactionDraftsCollection,
            introSelected,
        ] = await Onyx.multiGet([
            ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            ONYXKEYS.NVP_RECENT_WAYPOINTS,
            ONYXKEYS.RECENTLY_USED_CURRENCIES,
            ONYXKEYS.CONCIERGE_REPORT_ID,
            `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${getNonEmptyStringOnyxID(duplicateTargetPolicy?.id)}`,
            `${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(duplicateTargetPolicy?.id)}`,
            `${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${getNonEmptyStringOnyxID(duplicateTargetPolicy?.id)}`,
            ONYXKEYS.NVP_ONBOARDING,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.NVP_INTRO_SELECTED,
        ]);
        const conciergeChat = await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
        const isSelfTourViewed = hasSeenTourSelector(onboarding);
        const transactionDrafts = validTransactionDraftsSelector(transactionDraftsCollection);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        const targetPolicyTags = duplicateTargetPolicyTags ?? {};

        const optimisticChatReportID = generateReportID();
        const optimisticIOUReportID = generateReportID();
        const activePolicyCategoriesMap = duplicateTargetPolicyCategories ?? {};

        for (const item of transactions) {
            const existingTransactionID = getExistingTransactionID(item.linkedTrackedExpenseReportAction);
            const existingTransactionDraft = existingTransactionID ? transactionDrafts[existingTransactionID] : undefined;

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
                targetPolicyCategories: activePolicyCategoriesMap,
                targetReport: duplicateTargetReport,
                existingTransactionDraft,
                optimisticTransactionDraft: transactionDrafts[CONST.IOU.OPTIMISTIC_TRANSACTION_ID],
                personalDetails,
                recentWaypoints,
                targetPolicyTags,
                currentUser: {accountID, email: currentUserLogin ?? ''},
                currentUserPersonalDetails,
                currentUserLocalCurrency: localCurrencyCode ?? CONST.CURRENCY.USD,
                isTrackIntentUser,
                delegateAccountID,
                policyTagList,
                formatPhoneNumber,
                participantsPolicyTags,
                conciergeChat,
                rules,
                policyDraft: duplicateTargetPolicyDraft,
            });
        }
    };

    const dismissModalAndUpdateUseHold = (isTrackIntentUser: boolean, shouldFailAllRequests: boolean) => {
        setNameValuePair(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, true, false, !shouldFailAllRequests);
        if (parentReportAction) {
            changeMoneyRequestHoldStatus({
                reportAction: parentReportAction,
                iouTransaction: transaction,
                iouTransactionReport: transactionReport,
                reportActionChildReport: report,
                policy,
                isOffline,
                currentUserLogin: currentUserLogin ?? '',
                currentUserAccountID: accountID,
                transactionViolations: rawTransactionViolations,
                isTrackIntentUser,
                delegateAccountID,
                rules,
            });
        }
    };

    const dismissRejectModalBasedOnAction = (rejectModalAction: RejectModalAction, isTrackIntentUser?: boolean) => {
        if (rejectModalAction === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD) {
            dismissRejectUseExplanation();
            if (parentReportAction) {
                changeMoneyRequestHoldStatus({
                    reportAction: parentReportAction,
                    iouTransaction: transaction,
                    iouTransactionReport: transactionReport,
                    reportActionChildReport: report,
                    policy,
                    isOffline,
                    currentUserLogin: currentUserLogin ?? '',
                    currentUserAccountID: accountID,
                    transactionViolations: rawTransactionViolations,
                    isTrackIntentUser,
                    delegateAccountID,
                    rules,
                });
            }
        } else {
            dismissRejectUseExplanation();
            if (parentReportAction) {
                rejectMoneyRequestReason(parentReportAction);
            }
        }
    };

    const {showHoldOrRejectEducationalModal} = useHoldRejectEducationalModal();
    const {showHoldSubmitterEducationalModal} = useHoldSubmitterEducationalModal();

    // Secondary actions
    const secondaryActions = (() => {
        if (!transaction || !parentReportAction || !parentReport) {
            return [];
        }
        return getSecondaryTransactionThreadActions({
            currentUserLogin: currentUserLogin ?? '',
            currentUserAccountID: accountID,
            parentReport,
            parentReportOwnerLogin: parentOwnerLogin,
            parentReportManagerLogin: parentManagerLogin,
            parentReportActions,
            reportTransaction: transaction,
            reportAction: parentReportAction,
            originalTransaction,
            policy,
            transactionThreadReport: report,
            outstandingReportsByPolicyID,
            reportNameValuePairs,
            isChatReportArchived: isChatIOUReportArchived,
            grandParentReport,
            hasWorkspaceToSubmitTo,
            isRestrictedToPreferredPolicy,
            rules,
            cardList,
        });
    })();

    // Shared params for converting a self-tracked expense through the participant selector, used by both
    // "Send to someone" (friend) and "Submit to my employer" (employer) menu actions. Mirrors the Inbox
    // track-expense whisper flow (see ChatActionableButtons' baseDraftTransactionParams).
    const getSendTrackedExpenseParams = async () => {
        const [introSelected, transactionDraftsCollection, userBillingGracePeriodEnds, amountOwed, ownerBillingGracePeriodEnd] = await Onyx.multiGet([
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
        ]);
        return {
            reportID: parentReport?.reportID,
            actionName: CONST.IOU.ACTION.SUBMIT,
            reportActionID: getTrackExpenseActionableWhisper(transaction?.transactionID, parentReport?.reportID, parentReportActions)?.reportActionID,
            reportActions: parentReportActions,
            introSelected,
            draftTransactionIDs: validTransactionDraftIDsSelector(transactionDraftsCollection),
            activePolicy,
            userBillingGracePeriodEnds,
            amountOwed,
            ownerBillingGracePeriodEnd,
            restrictedPreferredPolicy: isRestrictedToPreferredPolicy ? preferredPolicy : undefined,
            isRestrictedPolicyCreation,
            showRestrictedPolicyCreationModal,
            transaction,
            currentUserAccountID: accountID,
            currentUserEmail: currentUserEmail ?? '',
            currentUserLocalCurrency: localCurrencyCode ?? CONST.CURRENCY.USD,
            filteredPoliciesCount: filteredPoliciesInfo?.filteredPoliciesCount ?? 0,
            firstPolicy: filteredPoliciesInfo?.firstPolicy,
        };
    };

    const secondaryActionsImplementation: Partial<
        Record<ValueOf<typeof CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS>, DropdownOption<ValueOf<typeof CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS>>>
    > = {
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD]: {
            text: translate('iou.hold'),
            icon: expensifyIcons.Stopwatch,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.HOLD,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                if (!parentReportAction) {
                    throw new Error('Parent action does not exist');
                }

                // Read Onyx before the menu hides, because on web its hide callback runs inside an effect, where Onyx reads aren't allowed
                const [dismissedHoldUseExplanation, dismissedRejectUseExplanation, introSelected, network] = await Onyx.multiGet([
                    ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION,
                    ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION,
                    ONYXKEYS.NVP_INTRO_SELECTED,
                    ONYXKEYS.NETWORK,
                ]);
                const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
                const shouldFailAllRequests = shouldFailAllRequestsSelector(network);
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                const shouldShowHoldEducationalModal = isReportSubmitter || isParentChatReportDM;
                const isDismissed = shouldShowHoldEducationalModal ? dismissedHoldUseExplanation : dismissedRejectUseExplanation;
                if (isDismissed) {
                    changeMoneyRequestHoldStatus({
                        reportAction: parentReportAction,
                        iouTransaction: transaction,
                        iouTransactionReport: transactionReport,
                        reportActionChildReport: report,
                        policy,
                        isOffline,
                        currentUserLogin: currentUserLogin ?? '',
                        currentUserAccountID: accountID,
                        transactionViolations: rawTransactionViolations,
                        isTrackIntentUser,
                        delegateAccountID,
                        rules,
                    });
                } else if (shouldShowHoldEducationalModal) {
                    showHoldSubmitterEducationalModal({isDM: isParentChatReportDM}).finally(() => dismissModalAndUpdateUseHold(isTrackIntentUser, shouldFailAllRequests));
                } else {
                    showHoldOrRejectEducationalModal().finally(() => dismissRejectModalBasedOnAction(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD, isTrackIntentUser));
                }
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REMOVE_HOLD]: {
            text: translate('iou.unhold'),
            icon: expensifyIcons.Stopwatch,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REMOVE_HOLD,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.REMOVE_HOLD,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                if (!parentReportAction) {
                    throw new Error('Parent action does not exist');
                }

                const introSelected = await Onyx.get(ONYXKEYS.NVP_INTRO_SELECTED);
                const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                changeMoneyRequestHoldStatus({
                    reportAction: parentReportAction,
                    iouTransaction: transaction,
                    iouTransactionReport: transactionReport,
                    reportActionChildReport: report,
                    policy,
                    isOffline,
                    currentUserLogin: currentUserLogin ?? '',
                    currentUserAccountID: accountID,
                    transactionViolations: rawTransactionViolations,
                    isTrackIntentUser,
                    delegateAccountID,
                    rules,
                });
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT]: {
            text: shouldShowSplitIndicator ? translate('iou.editSplits') : translate('iou.split'),
            icon: expensifyIcons.ArrowSplit,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.SPLIT,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                const selfDMReportID = await Onyx.get(ONYXKEYS.SELF_DM_REPORT_ID);
                await menuHidden;

                initSplitExpense(transaction, report, splitEffectivePolicy, selfDMReportID, restrictedActionPolicyID, personalPolicy?.outputCurrency, getCurrencyDecimals, getCurrencySymbol);
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MERGE]: {
            text: translate('common.merge'),
            icon: expensifyIcons.ArrowCollapse,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MERGE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.MERGE,
            onSelected: () => {
                if (!transaction) {
                    return;
                }
                setupMergeTransactionDataAndNavigate(transaction.transactionID, [transaction], localeCompare, translate, getCurrencyDecimals, [], false, isReportInSearch);
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE]: {
            text: isDuplicateActive ? translate('common.duplicateExpense') : translate('common.duplicated'),
            icon: isDuplicateActive ? expensifyIcons.ExpenseCopy : expensifyIcons.Checkmark,
            iconFill: isDuplicateActive ? undefined : theme.icon,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.DUPLICATE_EXPENSE,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                const [ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed] = await Onyx.multiGet([
                    ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                    ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                    ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                ]);
                await menuHidden;

                if (duplicateTargetPolicy && shouldRestrictUserBillableActions(duplicateTargetPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                    dropdownMenuRef.current?.setIsMenuVisible(false);
                    Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(duplicateTargetPolicy.id));
                    return;
                }

                if (hasCustomUnitOutOfPolicyViolation) {
                    showConfirmModal({
                        title: translate('common.duplicateExpense'),
                        prompt: translate('iou.correctRateError'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                    return;
                }

                if (isDistanceExpenseUnsupportedForDuplicating) {
                    showConfirmModal({
                        title: translate('common.duplicateExpense'),
                        prompt: translate('iou.cannotDuplicateDistanceExpense'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                    return;
                }

                if (isPerDiemRequestOnNonDefaultWorkspace) {
                    showConfirmModal({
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
                duplicateTransaction([transaction]);
            },
            shouldCloseModalOnSelect: shouldDuplicateCloseModalOnSelect,
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.VIEW_DETAILS]: {
            value: CONST.REPORT.SECONDARY_ACTIONS.VIEW_DETAILS,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.VIEW_DETAILS,
            text: translate('iou.viewDetails'),
            icon: expensifyIcons.Info,
            onSelected: () => {
                navigateToDetailsPage(report, isInSidePanel);
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DELETE]: {
            text: shouldShowEditSplitOnDeleteAction ? translate('iou.editSplits') : translate('common.delete'),
            icon: shouldShowEditSplitOnDeleteAction ? expensifyIcons.ArrowSplit : expensifyIcons.Trashcan,
            value: CONST.REPORT.SECONDARY_ACTIONS.DELETE,
            sentryLabel: shouldShowEditSplitOnDeleteAction ? CONST.SENTRY_LABEL.MORE_MENU.SPLIT : CONST.SENTRY_LABEL.MORE_MENU.DELETE,
            onSelected: () => {
                if (shouldShowEditSplitOnDeleteAction && transaction?.transactionID) {
                    deleteTransactions([transaction.transactionID], duplicateTransactions, duplicateTransactionViolations, currentSearchHash);
                    return;
                }

                showConfirmModal({
                    title: translate('iou.deleteExpense', {count: 1}),
                    prompt: isPending(transaction) ? translate('iou.deleteConfirmationPendingBYOC') : translate('iou.deleteConfirmation', {count: 1}),
                    confirmText: translate('common.delete'),
                    cancelText: translate('common.cancel'),
                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    shouldEnableNewFocusManagement: true,
                }).then((result) => {
                    if (result.action !== ModalActions.CONFIRM) {
                        return;
                    }
                    if (!parentReportAction || !transaction) {
                        throw new Error('Data missing');
                    }
                    const backToRoute = route.params?.backTo ?? Navigation.getActiveRoute();
                    setDeleteTransactionNavigateBackUrl(backToRoute);

                    let afterDelete: (() => void) | undefined;
                    if (isTrackExpenseAction(parentReportAction) && !isExpenseSplit) {
                        deleteTrackExpense({
                            chatReportID: report?.parentReportID,
                            chatReport: parentReport,
                            chatReportActions: parentReportActions,
                            transactionThreadReport: report,
                            transactionThreadReportActions,
                            transactionID: transaction.transactionID,
                            reportAction: parentReportAction,
                            iouReport,
                            iouReportTransactions,
                            chatIOUReport,
                            transactions: duplicateTransactions,
                            violations: duplicateTransactionViolations,
                            isChatReportArchived: isParentReportArchived,
                            isChatIOUReportArchived,
                            isArchivedIOUReport,
                            allTransactionViolationsParam: allTransactionViolations,
                            currentUserAccountID: accountID,
                            currentUserEmail: currentUserLogin ?? '',
                            policy: iouPolicy,
                            getCurrencyDecimals,
                        });
                    } else {
                        if (shouldOpenSplitExpenseEditFlowOnDelete([transaction.transactionID])) {
                            deleteTransactions([transaction.transactionID], duplicateTransactions, duplicateTransactionViolations, currentSearchHash);
                            return;
                        }
                        const deleteExpense = (writeBarrier?: WriteReadyBarrier) =>
                            deleteTransactions(
                                [transaction.transactionID],
                                duplicateTransactions,
                                duplicateTransactionViolations,
                                isReportInSearch ? currentSearchHash : undefined,
                                undefined,
                                writeBarrier,
                            );

                        if (getTopmostFullScreenRoute()?.name === SCREENS.INSIGHTS) {
                            // Claims the read gate before navigating, so GetInsights waits for the delete. See https://github.com/Expensify/App/issues/108501
                            const {promise: deleteReleased, resolve: releaseDelete} = Promise.withResolvers<void>();
                            // The split edit flow returned above, so this delete never redirects
                            deleteExpense(() => deleteReleased);

                            afterDelete = () => {
                                releaseDelete();
                                removeTransaction(transaction.transactionID, {isDeleted: true});
                            };
                        } else {
                            afterDelete = () => {
                                if (deleteExpense().action === 'redirected') {
                                    return;
                                }

                                removeTransaction(transaction.transactionID, {isDeleted: true});
                            };
                        }
                    }
                    // Deleting the last expense also deletes its report, so going back to the screen under this expense
                    // would show the "Not here" page. The expense is deleted only after leaving, so the report is never shown deleted.
                    if (navigateAwayFromDeletedLastExpenseReport(iouReport, iouReportTransactions)) {
                        TransitionTracker.runAfterTransitions({callback: () => afterDelete?.(), waitForUpcomingTransition: true});
                        return;
                    }
                    if (isInNarrowPaneModal) {
                        // The super wide RHP close animation was changed, and because of that the report was deleted right after
                        // the animation finished, which caused flickering in the reports list. We want the user to see
                        // the expense in the list for a little bit longer, so we wait for the animation to finish and then
                        // add an additional delay before removing it.
                        // See https://github.com/Expensify/App/issues/92036
                        Navigation.navigateBackToLastSuperWideRHPScreen({afterTransition: () => setTimeout(() => afterDelete?.(), CONST.EXPENSE_REPORT_DELETE_DELAY_MS)});
                        return;
                    }

                    onBackButtonPress(false, {afterTransition: afterDelete});
                });
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT]: {
            text: translate('common.reject'),
            icon: expensifyIcons.ThumbsDown,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.REJECT,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                const dismissedRejectUseExplanation = await Onyx.get(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION);
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                if (dismissedRejectUseExplanation) {
                    if (parentReportAction) {
                        rejectMoneyRequestReason(parentReportAction);
                    }
                } else {
                    showHoldOrRejectEducationalModal().finally(() => dismissRejectModalBasedOnAction(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT));
                }
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MOVE_EXPENSE]: {
            text: translate('iou.moveExpenses'),
            icon: expensifyIcons.DocumentMerge,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.MOVE_EXPENSE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.MOVE_EXPENSE,
            onSelected: () => {
                if (!parentReport || !transaction?.transactionID) {
                    return;
                }
                const iouType = isExpenseReport(parentReport) ? CONST.IOU.TYPE.SUBMIT : CONST.IOU.TYPE.TRACK;
                if (shouldNavigateToUpgradePath && reportID) {
                    Navigation.navigate(
                        createDynamicRoute(
                            DYNAMIC_ROUTES.MONEY_REQUEST_UPGRADE.getRoute({
                                action: CONST.IOU.ACTION.EDIT,
                                iouType,
                                transactionID: transaction.transactionID,
                                reportID,
                                upgradePath: CONST.UPGRADE_PATHS.REPORTS,
                            }),
                        ),
                    );
                    return;
                }
                Navigation.navigate(
                    createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_EDIT_REPORT.getRoute(CONST.IOU.ACTION.EDIT, iouType, parentReport.reportID, true, transaction.transactionID)),
                );
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE]: {
            text: translate('iou.sendToSomeone'),
            icon: expensifyIcons.Send,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.SEND_TO_SOMEONE,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                const sendTrackedExpenseParams = await getSendTrackedExpenseParams();
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                createDraftTransactionAndNavigateToParticipantSelector(sendTrackedExpenseParams);
            },
        },
        [CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER]: {
            text: translate('iou.submitToEmployer'),
            icon: expensifyIcons.Building,
            value: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.SEND_TO_EMPLOYER,
            shouldPassMenuHidden: true,
            onSelected: async (menuHidden) => {
                const sendTrackedExpenseParams = await getSendTrackedExpenseParams();
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                createDraftTransactionAndNavigateToParticipantSelector({
                    ...sendTrackedExpenseParams,
                    submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER,
                    workspaceCreationParams,
                    defaultWorkspaceName: generateDefaultWorkspaceName(currentUserEmail ?? '', currentUserDisplayName, lastWorkspaceNumber, translate),
                });
            },
        },
    };

    const applicableSecondaryActions = sortAndSectionPopoverMenuItems(
        secondaryActions.map((action) => secondaryActionsImplementation[action]).filter((action): action is NonNullable<typeof action> => !!action),
        TRANSACTION_MORE_MENU_SECTIONS,
    );

    if (!applicableSecondaryActions.length) {
        return null;
    }

    const shouldPopoverUseScrollView = getShouldPopoverUseScrollView(applicableSecondaryActions);

    return (
        <ButtonWithDropdownMenu
            sentryLabel={CONST.SENTRY_LABEL.MORE_MENU.MORE_BUTTON}
            ref={dropdownMenuRef}
            onPress={() => {}}
            shouldAlwaysShowDropdownMenu
            customText={translate('common.more')}
            options={applicableSecondaryActions}
            shouldPopoverUseScrollView={shouldPopoverUseScrollView}
            isSplitButton={false}
            wrapperStyle={!isNarrowButton && !hasPrimaryAction ? [styles.flexGrow4] : undefined}
        />
    );
}

MoneyRequestHeaderSecondaryActions.displayName = 'MoneyRequestHeaderSecondaryActions';

export default MoneyRequestHeaderSecondaryActions;
