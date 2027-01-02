import {usePersonalDetails, useSession} from '@components/OnyxListItemProvider';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import type {ListItem} from '@components/SelectionList/types';

import useAlertModals from '@hooks/useAlertModals';
import useChangeTransactionsReportReports from '@hooks/useChangeTransactionsReportReports';
import useConditionalCreateEmptyReportConfirmation from '@hooks/useConditionalCreateEmptyReportConfirmation';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useHasPerDiemTransactions from '@hooks/useHasPerDiemTransactions';
import useHydrateReportsFromSnapshot from '@hooks/useHydrateReportsFromSnapshot';
import useLoadSearchCardData from '@hooks/useLoadSearchCardData';
import useMergeReportsSuggestion from '@hooks/useMergeReportsSuggestion';
import useNetwork from '@hooks/useNetwork';
import useNonPersonalAndWorkspaceCardList from '@hooks/useNonPersonalAndWorkspaceCardList';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePersonalAndWorkspaceCardList from '@hooks/usePersonalAndWorkspaceCardList';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useTransactionsByID from '@hooks/useTransactionsByID';

import {createNewReport} from '@libs/actions/Report';
import {autoReportTransactions, changeTransactionsReport} from '@libs/actions/Transaction';
import {canResolveTransactionCard} from '@libs/CardUtils';
import getAllMatchingQueryParams from '@libs/getAllMatchingQueryParams';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getSelectedTransactionOwnerAccountID from '@libs/getSelectedTransactionOwnerAccountID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import setNavigationActionToMicrotaskQueue from '@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue';
import Navigation from '@libs/Navigation/Navigation';
import {generateReportID, getPersonalDetailsForAccountID, hasViolations as hasViolationsReportUtils, isReportPendingDelete} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {
    isDistanceRequest as isDistanceRequestUtil,
    isManualDistanceRequest as isManualDistanceRequestUtil,
    isOdometerDistanceRequest as isOdometerDistanceRequestUtil,
    isUnreportedManagedCardTransaction,
} from '@libs/TransactionUtils';

import IOURequestEditReportCommon from '@pages/iou/request/step/IOURequestEditReportCommon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {PersonalDetails, Transaction} from '@src/types/onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useLayoutEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

type TransactionGroupListItem = ListItem & {
    /** reportID of the report */
    value: string;
};

const moveToReportOnyxKeys = [ONYXKEYS.COLLECTION.POLICY_CATEGORIES, ONYXKEYS.COLLECTION.POLICY_TAGS, ONYXKEYS.COLLECTION.RULE, ONYXKEYS.NVP_INTRO_SELECTED] as const;

function SearchTransactionsChangeReport() {
    const {selectedTransactions, areAllMatchingItemsSelected, excludedTransactions} = useSearchSelectionContext();
    const delegateAccountID = useDelegateAccountID();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchHash, currentSearchQueryJSON} = useSearchQueryContext();
    const selectedTransactionsKeys = Object.keys(selectedTransactions);
    const {isOffline} = useNetwork();
    const {showOfflineModal, showMoveReportUnavailableModal} = useAlertModals();

    const allMatchingQueryParams = getAllMatchingQueryParams(areAllMatchingItemsSelected, excludedTransactions, currentSearchQueryJSON);

    /**
     * Block offline all-matching moves because the backend reevaluates the query after reconnecting,
     * which can include newly matching expenses. Recheck here because the connection may have dropped after the RHP opened
     */
    const shouldBlockOfflineAllMatchingMove = () => isOffline && !!allMatchingQueryParams.jsonQuery;

    const {suggestMergeReports} = useMergeReportsSuggestion();
    const [liveTransactions] = useTransactionsByID(selectedTransactionsKeys);
    const liveTransactionsByID = new Map(liveTransactions.map((transaction) => [transaction.transactionID, transaction]));
    // Search expenses may not be hydrated into Onyx yet, so retain the selection snapshot as a fallback.
    const transactions = Object.values(selectedTransactions)
        .map((transactionItem) => transactionItem.transaction)
        .filter((transaction): transaction is Transaction => !!transaction)
        .map((transaction) => liveTransactionsByID.get(transaction.transactionID) ?? transaction);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const personalPolicy = usePersonalPolicy();
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const hasPerDiemTransactions = useHasPerDiemTransactions(selectedTransactionsKeys);
    const managedCardTransactionID = transactions.find((transaction) => isUnreportedManagedCardTransaction(transaction))?.transactionID;
    const hasUnreportedManagedCardTransactions = !!managedCardTransactionID;
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const nonPersonalAndWorkspaceCards = useNonPersonalAndWorkspaceCardList();
    // Asked for here too, so opening this screen retries a fetch that failed earlier.
    const {areCardsLoaded: isSearchCardListComplete} = useLoadSearchCardData();
    const reports = useChangeTransactionsReportReports(transactions, undefined);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const searchCardList = usePersonalAndWorkspaceCardList();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const session = useSession();
    const personalDetails = usePersonalDetails();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const hasViolations = hasViolationsReportUtils(undefined, transactionViolations, session?.accountID ?? CONST.DEFAULT_NUMBER_ID, session?.email ?? '');
    const firstTransactionKey = selectedTransactionsKeys.at(0);
    const firstTransactionReportID = firstTransactionKey ? selectedTransactions[firstTransactionKey]?.reportID : undefined;
    const selectedReportID =
        Object.values(selectedTransactions).every((transaction) => transaction.reportID === firstTransactionReportID) && firstTransactionReportID !== CONST.REPORT.UNREPORTED_REPORT_ID
            ? firstTransactionReportID
            : undefined;
    // Get the policyID from the selected transactions' report to pass to usePolicyForMovingExpenses
    // This ensures the "Create report" button shows the correct workspace instead of the user's default
    const selectedReportPolicyID = selectedReportID ? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReportID}`]?.policyID : undefined;
    const {policyForMovingExpensesID, shouldSelectPolicy, shouldNavigateToUpgradePath} = usePolicyForMovingExpenses(
        hasPerDiemTransactions,
        undefined,
        selectedReportPolicyID,
        hasUnreportedManagedCardTransactions,
    );
    const policyForMovingExpenses = policyForMovingExpensesID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyForMovingExpensesID}`] : undefined;
    const areAllTransactionsUnreported =
        selectedTransactionsKeys.length > 0 && selectedTransactionsKeys.every((transactionKey) => selectedTransactions[transactionKey]?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID);
    let targetOwnerAccountID;
    if (selectedTransactionsKeys.length === 0) {
        targetOwnerAccountID = undefined;
    } else {
        // Prefer owner metadata attached to each selection (handles unreported expenses)
        const ownerFromSelection = selectedTransactionsKeys.map((transactionKey) => selectedTransactions[transactionKey]?.ownerAccountID).find((ownerID) => typeof ownerID === 'number');
        if (ownerFromSelection !== undefined) {
            targetOwnerAccountID = ownerFromSelection;
        } else {
            // Then the cardholder of an unreported card expense, or the report owner, so another cardholder's expenses
            // are not moved onto the current user's reports
            targetOwnerAccountID = selectedTransactionsKeys
                .map((transactionKey) =>
                    getSelectedTransactionOwnerAccountID(transactionKey, selectedTransactions[transactionKey], {
                        cardList: searchCardList,
                        nonPersonalAndWorkspaceCards,
                        allReports,
                    }),
                )
                .find((ownerID) => typeof ownerID === 'number');
        }
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the owner's details can lack an accountID until they load, and createNewReport requires one
    const targetOwnerPersonalDetails = getPersonalDetailsForAccountID(targetOwnerAccountID, personalDetails) as PersonalDetails;
    // Kept separate from `targetOwnerAccountID`, which stops at the first owner it finds. Counting needs them all.
    // Only distinct resolved owners count. An owner we cannot resolve must not stand in for a second submitter: for an
    // unreported expense whose card we cannot find, the report lookup can never resolve one (its reportID is `0`), so a
    // search snapshot missing the money-request action would otherwise file one cardholder's bulk selection as mixed
    // and strip its report list.
    // "Auto report" resolves each destination through the expense's card. A card this user cannot resolve, because
    // it is missing or on a feed they do not administer, fails the whole request.
    const areAllManagedCardsResolvable =
        selectedTransactionsKeys.length > 0 &&
        transactions.length === selectedTransactionsKeys.length &&
        transactions.every((transaction) => canResolveTransactionCard(transaction, nonPersonalAndWorkspaceCards, isSearchCardListComplete));
    const ownerAccountIDs = new Set<number>();
    for (const transactionKey of selectedTransactionsKeys) {
        const ownerAccountID = getSelectedTransactionOwnerAccountID(transactionKey, selectedTransactions[transactionKey], {
            cardList: searchCardList,
            nonPersonalAndWorkspaceCards,
            allReports,
        });
        if (typeof ownerAccountID === 'number') {
            ownerAccountIDs.add(ownerAccountID);
        }
    }
    const hasMultipleSubmitters = ownerAccountIDs.size > 1;

    useHydrateReportsFromSnapshot(currentSearchResults, allReports);

    const createReportForPolicy = async (shouldDismissEmptyReportsConfirmation?: boolean) => {
        const [allPolicyCategories, allPolicyTags, rules, introSelected] = await Onyx.multiGet(moveToReportOnyxKeys);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        const optimisticReport = createNewReport({
            ownerPersonalDetails: targetOwnerPersonalDetails,
            hasViolations,
            isASAPSubmitBetaEnabled,
            policy: policyForMovingExpenses,
            isTrackIntentUser,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            shouldDismissEmptyReportsConfirmation,
            managedCardTransactionID,
        });
        const policyTagList = policyForMovingExpenses?.id ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyForMovingExpenses.id}`] : {};
        const reportsForCall = {
            ...reports,
            [`${ONYXKEYS.COLLECTION.REPORT}${optimisticReport.reportID}`]: {...optimisticReport, transactionCount: 0, unheldNonReimbursableTotal: 0},
        };
        setNavigationActionToMicrotaskQueue(() => {
            changeTransactionsReport({
                isVendorMatchingBetaEnabled,
                transactionIDs: selectedTransactionsKeys,
                isASAPSubmitBetaEnabled,
                accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                email: session?.email ?? '',
                currentUserPersonalDetails,
                newReport: optimisticReport,
                policy: policyForMovingExpenses,
                policies: allPolicies,
                policyCategories: allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyForMovingExpensesID}`],
                policyTagList,
                transactions,
                allTransactionViolation: transactionViolations,
                reports: reportsForCall,
                rules,
                cardList,
                searchCardList,
                isTrackIntentUser,
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                selfDMReportActions,
                delegateAccountID,
                getCurrencyDecimals,
                getCurrencySymbol,
                ...allMatchingQueryParams,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
            });
            clearSelectedTransactions();
        });
        Navigation.goBack();
    };

    const {handleCreateReport} = useConditionalCreateEmptyReportConfirmation({
        policyID: policyForMovingExpensesID,
        policyName: policyForMovingExpenses?.name ?? '',
        onCreateReport: createReportForPolicy,
        shouldBypassConfirmation: true,
    });

    const createReport = async () => {
        if (shouldBlockOfflineAllMatchingMove()) {
            showOfflineModal();
            return;
        }

        if (shouldNavigateToUpgradePath && selectedTransactionsKeys.length > 0) {
            const firstTransactionID = selectedTransactionsKeys.at(0);
            if (firstTransactionID) {
                Navigation.navigate(
                    createDynamicRoute(
                        DYNAMIC_ROUTES.MONEY_REQUEST_UPGRADE.getRoute({
                            action: CONST.IOU.ACTION.EDIT,
                            iouType: CONST.IOU.TYPE.SUBMIT,
                            transactionID: firstTransactionID,
                            reportID: selectedTransactions[firstTransactionID]?.reportID ?? CONST.REPORT.UNREPORTED_REPORT_ID,
                            upgradePath: CONST.UPGRADE_PATHS.REPORTS,
                        }),
                    ),
                );
            }
            return;
        }

        if (shouldSelectPolicy) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute(true)));
            return;
        }
        if (shouldNavigateToUpgradePath) {
            Navigation.navigate(
                createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_UPGRADE.getRoute({
                        action: CONST.IOU.ACTION.CREATE,
                        iouType: CONST.IOU.TYPE.CREATE,
                        transactionID: generateReportID(),
                        reportID: generateReportID(),
                        upgradePath: CONST.UPGRADE_PATHS.REPORTS,
                    }),
                ),
            );
            return;
        }
        if (policyForMovingExpensesID && policyForMovingExpenses) {
            const [ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed] = await Onyx.multiGet([
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ]);
            if (
                shouldRestrictUserBillableActions(policyForMovingExpenses, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, session?.accountID ?? CONST.DEFAULT_NUMBER_ID)
            ) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policyForMovingExpensesID));
                return;
            }
        }
        handleCreateReport();
    };

    const getMoveParams = async (item: TransactionGroupListItem) => {
        if (selectedTransactionsKeys.length === 0) {
            return;
        }
        if (shouldBlockOfflineAllMatchingMove()) {
            showOfflineModal();
            return;
        }

        const [allPolicyCategories, allPolicyTags, rules, introSelected] = await Onyx.multiGet(moveToReportOnyxKeys);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        const destinationReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${item.value}`];
        const policyID = destinationReport?.policyID ?? item.policyID;
        const policyTagList = policyID ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`] : {};
        const reportsForCall = destinationReport?.reportID
            ? {
                  [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
                  ...reports,
              }
            : reports;
        return {
            isVendorMatchingBetaEnabled,
            transactionIDs: selectedTransactionsKeys,
            isASAPSubmitBetaEnabled,
            accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            email: session?.email ?? '',
            currentUserPersonalDetails,
            newReport: destinationReport,
            policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`],
            policies: allPolicies,
            policyCategories: allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`],
            policyTagList,
            transactions,
            allTransactionViolation: transactionViolations,
            reports: reportsForCall,
            rules,
            cardList,
            searchCardList,
            isTrackIntentUser,
            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
            selfDMReportActions,
            delegateAccountID,
            getCurrencyDecimals,
            getCurrencySymbol,
            ...allMatchingQueryParams,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        };
    };
    const getMoveParamsRef = useRef(getMoveParams);
    // The training modal retains its original callback while report and expense subscriptions keep updating.
    useLayoutEffect(() => {
        getMoveParamsRef.current = getMoveParams;
    }, [getMoveParams]);

    const selectReport = async (item: TransactionGroupListItem) => {
        if (selectedTransactionsKeys.length === 0) {
            return;
        }
        if (shouldBlockOfflineAllMatchingMove()) {
            showOfflineModal();
            return;
        }

        const destinationReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${item.value}`];
        const moveTransactions = async () => {
            const moveParams = await getMoveParamsRef.current(item);
            if (!moveParams) {
                return false;
            }
            if (!moveParams.newReport?.reportID || isReportPendingDelete(moveParams.newReport)) {
                showMoveReportUnavailableModal();
                return false;
            }
            changeTransactionsReport(moveParams);
            Navigation.goBack(undefined, {afterTransition: clearSelectedTransactions});
            return true;
        };
        const sourceReport = selectedReportID ? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReportID}`] : undefined;
        const wasIntercepted =
            !areAllMatchingItemsSelected &&
            !!sourceReport &&
            !!destinationReport &&
            (await suggestMergeReports({
                sourceReport,
                destinationReport,
                selectedTransactionIDs: selectedTransactionsKeys,
                selectedTransactions: transactions,
                hash: currentSearchHash,
                onMove: moveTransactions,
                onMerge: (performMerge) => {
                    performMerge();
                    Navigation.goBack(undefined, {afterTransition: clearSelectedTransactions});
                },
            }));
        if (!wasIntercepted) {
            await moveTransactions();
        }
    };

    const autoReport = () => {
        if (selectedTransactionsKeys.length === 0) {
            return;
        }
        autoReportTransactions(selectedTransactionsKeys);
        Navigation.goBack(undefined, {afterTransition: clearSelectedTransactions});
    };

    const removeFromReport = async () => {
        if (selectedTransactionsKeys.length === 0) {
            return;
        }
        if (shouldBlockOfflineAllMatchingMove()) {
            showOfflineModal();
            return;
        }
        const [personalPolicyID, allPolicyTags, rules, introSelected] = await Onyx.multiGet([
            ONYXKEYS.PERSONAL_POLICY_ID,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.NVP_INTRO_SELECTED,
        ]);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        const policyTagList = personalPolicyID ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${personalPolicyID}`] : {};
        changeTransactionsReport({
            isVendorMatchingBetaEnabled,
            transactionIDs: selectedTransactionsKeys,
            isASAPSubmitBetaEnabled,
            accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            email: session?.email ?? '',
            currentUserPersonalDetails,
            policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`],
            policies: allPolicies,
            policyTagList,
            transactions,
            allTransactionViolation: transactionViolations,
            reports,
            rules,
            cardList,
            searchCardList,
            isTrackIntentUser,
            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
            selfDMReportActions,
            delegateAccountID,
            getCurrencyDecimals,
            getCurrencySymbol,
            ...allMatchingQueryParams,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        });
        clearSelectedTransactions();
        Navigation.goBack();
    };

    return (
        <IOURequestEditReportCommon
            backTo={undefined}
            transactionIDs={selectedTransactionsKeys}
            isManualDistanceRequest={transactions.some(isManualDistanceRequestUtil)}
            isOdometerDistanceRequest={transactions.some(isOdometerDistanceRequestUtil)}
            isDistanceRequest={transactions.some(isDistanceRequestUtil)}
            selectedReportID={selectedReportID}
            selectReport={selectReport}
            removeFromReport={removeFromReport}
            createReport={createReport}
            isEditing
            isUnreported={areAllTransactionsUnreported}
            targetOwnerAccountID={targetOwnerAccountID}
            transactionPolicyID={selectedReportPolicyID}
            isPerDiemRequest={hasPerDiemTransactions}
            isUnreportedManagedCardTransaction={hasUnreportedManagedCardTransactions}
            hasMultipleSubmitters={hasMultipleSubmitters}
            areAllManagedCardsResolvable={areAllManagedCardsResolvable}
            autoReport={autoReport}
            createReportSentryLabel={CONST.SENTRY_LABEL.SEARCH.CHANGE_REPORT_CREATE_REPORT}
            autoReportSentryLabel={CONST.SENTRY_LABEL.SEARCH.CHANGE_REPORT_AUTO_REPORT}
            removeFromReportSentryLabel={CONST.SENTRY_LABEL.SEARCH.CHANGE_REPORT_REMOVE_FROM_REPORT}
        />
    );
}

export default SearchTransactionsChangeReport;
