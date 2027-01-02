import {usePersonalDetails} from '@components/OnyxListItemProvider';
import {useSearchQueryContext, useSearchResultsContext, useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import type {ListItem} from '@components/SelectionList/types';

import useAlertModals from '@hooks/useAlertModals';
import useChangeTransactionsReportReports from '@hooks/useChangeTransactionsReportReports';
import useConditionalCreateEmptyReportConfirmation from '@hooks/useConditionalCreateEmptyReportConfirmation';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useHasPerDiemTransactions from '@hooks/useHasPerDiemTransactions';
import useHydrateReportsFromSnapshot from '@hooks/useHydrateReportsFromSnapshot';
import useMergeReportsSuggestion from '@hooks/useMergeReportsSuggestion';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useTransactionsByID from '@hooks/useTransactionsByID';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {changeTransactionsReport} from '@libs/actions/Transaction';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import setNavigationActionToMicrotaskQueue from '@libs/Navigation/helpers/setNavigationActionToMicrotaskQueue';
import Navigation from '@libs/Navigation/Navigation';
import {getPersonalDetailsForAccountID, hasViolations as hasViolationsReportUtils, isReportPendingDelete, navigateOnDeleteExpense} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {
    isDistanceRequest as isDistanceRequestUtil,
    isManualDistanceRequest as isManualDistanceRequestUtil,
    isOdometerDistanceRequest as isOdometerDistanceRequestUtil,
    isUnreportedManagedCardTransaction,
} from '@libs/TransactionUtils';

import {createNewReport} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PersonalDetails, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {personalAndWorkspaceCardListSelector} from '@selectors/Card';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useLayoutEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import IOURequestEditReportCommon from './IOURequestEditReportCommon';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type TransactionGroupListItem = ListItem & {
    /** reportID of the report */
    value: string;
};

type DynamicIOURequestEditReportProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_EDIT_REPORT>;

function DynamicIOURequestEditReport({route}: DynamicIOURequestEditReportProps) {
    const {reportID, action, shouldTurnOffSelectionMode, transactionID: transactionIDFromParams} = route.params;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_EDIT_REPORT.path);
    const {selectedTransactionIDs} = useSearchSelectionContext();
    const transactionIDs = transactionIDFromParams ? [transactionIDFromParams] : selectedTransactionIDs;
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const [allReports] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}`);
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchHash} = useSearchQueryContext();
    useHydrateReportsFromSnapshot(currentSearchResults, allReports);
    const [selectedReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const personalPolicy = usePersonalPolicy();
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const personalDetails = usePersonalDetails();
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the owner's details can lack an accountID until they load, and createNewReport requires one
    const ownerPersonalDetails = getPersonalDetailsForAccountID(selectedReport?.ownerAccountID, personalDetails) as PersonalDetails;
    const [transactions] = useTransactionsByID(transactionIDs);
    const managedCardTransactionID = transactions.find((transaction) => isUnreportedManagedCardTransaction(transaction))?.transactionID;
    const hasUnreportedManagedCardTransactions = !!managedCardTransactionID;
    const hasPerDiemTransactions = useHasPerDiemTransactions(transactionIDs);

    // When moving an expense that belongs to another user, or when the selection includes per diem
    // transactions, use the policy of their report (or the transaction's policy as fallback) so the
    // selected workspace is preserved.
    // For the current user's own non-per-diem expenses, fall back to undefined to let the default workspace apply.
    const isOwnedByOther = selectedReport?.ownerAccountID !== currentUserPersonalDetails.accountID;
    const isOwnedByOtherOrHasPerDiem = isOwnedByOther || hasPerDiemTransactions;
    const targetExpensePolicyID = isOwnedByOtherOrHasPerDiem ? selectedReport?.policyID : undefined;
    const {policyForMovingExpensesID, shouldSelectPolicy} = usePolicyForMovingExpenses(hasPerDiemTransactions, undefined, targetExpensePolicyID, hasUnreportedManagedCardTransactions);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const hasViolations = hasViolationsReportUtils(undefined, transactionViolations, currentUserPersonalDetails.accountID ?? CONST.DEFAULT_NUMBER_ID, currentUserPersonalDetails.email ?? '');
    const policyForMovingExpenses = policyForMovingExpensesID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyForMovingExpensesID}`] : undefined;
    const reports = useChangeTransactionsReportReports(transactions, selectedReport?.reportID);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {suggestMergeReports} = useMergeReportsSuggestion();
    const {showMoveReportUnavailableModal} = useAlertModals();
    const getMoveParams = (item: TransactionGroupListItem, report?: OnyxEntry<Report>) => {
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${item.value}` as const;
        const liveReport = allReports?.[reportKey];
        const newReport = liveReport ?? report;
        if (transactionIDs.length === 0) {
            return;
        }
        const reportForMove =
            newReport && report
                ? {
                      ...newReport,
                      transactionCount: newReport.transactionCount ?? report.transactionCount,
                      unheldNonReimbursableTotal: newReport.unheldNonReimbursableTotal ?? report.unheldNonReimbursableTotal,
                  }
                : newReport;
        const policyID = reportForMove?.policyID ?? item.policyID;
        return {
            isVendorMatchingBetaEnabled,
            transactionIDs,
            isASAPSubmitBetaEnabled,
            accountID: currentUserPersonalDetails.accountID ?? CONST.DEFAULT_NUMBER_ID,
            email: currentUserPersonalDetails.email ?? '',
            currentUserPersonalDetails,
            newReport: reportForMove,
            policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`],
            policies: allPolicies,
            transactions,
            allTransactionViolation: transactionViolations,
            reports: {...reports, [reportKey]: reportForMove},
            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
            selfDMReportActions,
            delegateAccountID,
            getCurrencyDecimals,
            getCurrencySymbol,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        };
    };
    const getMoveParamsRef = useRef(getMoveParams);
    // The modal keeps its original callback while the selected expenses and destination can change.
    useLayoutEffect(() => {
        getMoveParamsRef.current = getMoveParams;
    }, [getMoveParams]);

    const selectReport = async (item: TransactionGroupListItem, report?: OnyxEntry<Report>) => {
        if (transactionIDs.length === 0 || item.value === reportID) {
            Navigation.dismissToSuperWideRHP();
            return;
        }

        const newReport = report ?? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${item.value}`];
        const moveTransactions = async () => {
            const [allPolicyCategories, allPolicyTags, rules, cardList, introSelected, workspaceCards] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
                ONYXKEYS.COLLECTION.POLICY_TAGS,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.CARD_LIST,
                ONYXKEYS.NVP_INTRO_SELECTED,
                ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST,
            ]);
            const moveParams = getMoveParamsRef.current(item, report);
            if (!moveParams) {
                return false;
            }
            const destinationReport = moveParams.newReport;
            if (!destinationReport?.reportID || isReportPendingDelete(destinationReport)) {
                showMoveReportUnavailableModal();
                return false;
            }

            // Give Onyx time to add a report created offline before moving expenses into it, without delaying dismissal.
            setNavigationActionToMicrotaskQueue(() => {
                const policyID = destinationReport.policyID ?? item.policyID;
                changeTransactionsReport({
                    ...moveParams,
                    newReport: destinationReport,
                    policyCategories: allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`],
                    policyTagList: policyID ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`] : {},
                    rules,
                    cardList,
                    searchCardList: personalAndWorkspaceCardListSelector(cardList, workspaceCards),
                    isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                });
                turnOffMobileSelectionMode();
                clearSelectedTransactions(true);
            });
            Navigation.dismissToSuperWideRHP();
            return true;
        };

        const isSearchContext = isSearchTopmostFullScreenRoute();
        const wasIntercepted =
            !report &&
            !!selectedReport &&
            !!newReport &&
            (await suggestMergeReports({
                sourceReport: selectedReport,
                destinationReport: newReport,
                selectedTransactionIDs: transactionIDs,
                selectedTransactions: transactions,
                hash: isSearchContext ? currentSearchHash : undefined,
                onMove: moveTransactions,
                onMerge: (performMerge) => {
                    performMerge();
                    turnOffMobileSelectionMode();
                    clearSelectedTransactions(true);
                },
                navigateBeforeMerge: (performMerge) => {
                    Navigation.dismissToSuperWideRHP({
                        afterTransition: () => {
                            if (Navigation.getFocusedReportId() !== selectedReport.reportID) {
                                performMerge();
                                return;
                            }

                            if (selectedReport.parentReportID) {
                                navigateOnDeleteExpense(ROUTES.REPORT_WITH_ID.getRoute(selectedReport.parentReportID), performMerge);
                                return;
                            }

                            Navigation.goBack(undefined, {afterTransition: performMerge});
                        },
                    });
                },
            }));
        if (!wasIntercepted) {
            await moveTransactions();
        }
    };

    const removeFromReport = async () => {
        if (!selectedReport || transactionIDs.length === 0) {
            return;
        }
        const [personalPolicyID, allPolicyTags, rules, cardList, introSelected, workspaceCards] = await Onyx.multiGet([
            ONYXKEYS.PERSONAL_POLICY_ID,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST,
        ]);
        const policyTagList = personalPolicyID ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${personalPolicyID}`] : {};
        changeTransactionsReport({
            isVendorMatchingBetaEnabled,
            transactionIDs,
            isASAPSubmitBetaEnabled,
            accountID: currentUserPersonalDetails.accountID,
            email: currentUserPersonalDetails.email ?? '',
            currentUserPersonalDetails,
            policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`],
            policies: allPolicies,
            policyTagList,
            transactions,
            allTransactionViolation: transactionViolations,
            reports,
            rules,
            cardList,
            searchCardList: personalAndWorkspaceCardListSelector(cardList, workspaceCards),
            isTrackIntentUser: isTrackIntentUserSelector(introSelected),
            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
            selfDMReportActions,
            delegateAccountID,
            getCurrencyDecimals,
            getCurrencySymbol,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
        });
        if (shouldTurnOffSelectionMode) {
            turnOffMobileSelectionMode();
        }
        clearSelectedTransactions(true);
        Navigation.dismissToSuperWideRHP();
    };

    const createReportForPolicy = async (shouldDismissEmptyReportsConfirmation?: boolean) => {
        if (!hasPerDiemTransactions && !hasUnreportedManagedCardTransactions && !policyForMovingExpenses?.id) {
            return;
        }

        const [rules, introSelected] = await Onyx.multiGet([ONYXKEYS.COLLECTION.RULE, ONYXKEYS.NVP_INTRO_SELECTED]);
        const optimisticReport = createNewReport({
            ownerPersonalDetails,
            hasViolations,
            isASAPSubmitBetaEnabled,
            policy: policyForMovingExpenses,
            isTrackIntentUser: isTrackIntentUserSelector(introSelected),
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            shouldDismissEmptyReportsConfirmation,
            managedCardTransactionID,
        });
        selectReport(
            {
                value: optimisticReport.reportID,
                keyForList: optimisticReport.reportID,
                policyID: policyForMovingExpenses?.id,
            },
            {...optimisticReport, transactionCount: 0, unheldNonReimbursableTotal: 0},
        );
    };

    const {handleCreateReport} = useConditionalCreateEmptyReportConfirmation({
        policyID: policyForMovingExpensesID,
        policyName: policyForMovingExpenses?.name ?? '',
        onCreateReport: createReportForPolicy,
        shouldBypassConfirmation: true,
    });

    const canCreateReport = !!policyForMovingExpensesID || shouldSelectPolicy || hasUnreportedManagedCardTransactions;

    const createReport = async () => {
        const restrictionPolicy = policyForMovingExpenses;
        if (restrictionPolicy) {
            const [userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ]);
            if (shouldRestrictUserBillableActions(restrictionPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserPersonalDetails.accountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(restrictionPolicy.id));
                return;
            }
        }
        if (hasPerDiemTransactions) {
            handleCreateReport();
            return;
        }
        if (shouldSelectPolicy) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute(true)));
            return;
        }
        handleCreateReport();
    };

    return (
        <IOURequestEditReportCommon
            backTo={backPath}
            selectedReportID={reportID}
            transactionIDs={transactionIDs}
            isManualDistanceRequest={transactions.some(isManualDistanceRequestUtil)}
            isOdometerDistanceRequest={transactions.some(isOdometerDistanceRequestUtil)}
            isDistanceRequest={transactions.some(isDistanceRequestUtil)}
            selectReport={selectReport}
            removeFromReport={removeFromReport}
            isEditing={action === CONST.IOU.ACTION.EDIT}
            createReport={canCreateReport ? createReport : undefined}
            isPerDiemRequest={hasPerDiemTransactions}
            isUnreportedManagedCardTransaction={hasUnreportedManagedCardTransactions}
            transactionPolicyID={targetExpensePolicyID}
            createReportSentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.EDIT_REPORT_CREATE_REPORT}
            autoReportSentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.EDIT_REPORT_AUTO_REPORT}
            removeFromReportSentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.EDIT_REPORT_REMOVE_FROM_REPORT}
        />
    );
}

export default withWritableReportOrNotFound(DynamicIOURequestEditReport);
