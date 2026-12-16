import MergeReportsSuggestionModalContent from '@components/MergeReportsSuggestionModalContent';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import {usePersonalDetails, useSession} from '@components/OnyxListItemProvider';
import {useSearchQueryContext, useSearchResultsContext} from '@components/Search/SearchContext';

import {mergeReports} from '@libs/actions/Report';
import {dismissProductTraining} from '@libs/actions/Welcome';
import {trackFullstoryEvent} from '@libs/Fullstory/utils';
import Log from '@libs/Log';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isArchivedReport} from '@libs/ReportUtils';
import shouldSuggestMergeReports, {hasFullSourceReportSelection} from '@libs/shouldSuggestMergeReports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isTrackIntentUserSelector} from '@src/selectors/Onboarding';
import type {DismissedProductTraining, Policy, Report, ReportActions, ReportNameValuePairs, Rule, Transaction} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {createElement, useLayoutEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

import useAlertModals from './useAlertModals';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDecisionModal from './useDecisionModal';
import useDelegateAccountID from './useDelegateAccountID';
import useFeatureTrainingModal from './useFeatureTrainingModal';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import usePermissions from './usePermissions';
import {useGetPersonalDetailsByLogin} from './usePersonalDetailByLogin';
import usePersonalPolicy from './usePersonalPolicy';
import useShouldSuppressPromotionalUI from './useShouldSuppressPromotionalUI';
import useTransactionsByID from './useTransactionsByID';

const mergeReportsSuggestionDismissedSelector = (dismissedProductTraining: OnyxEntry<DismissedProductTraining>): boolean =>
    !!dismissedProductTraining?.[CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL];

type SuggestMergeReportsParams = {
    sourceReport: OnyxEntry<Report>;
    destinationReport: OnyxEntry<Report>;
    selectedTransactionIDs: string[];
    selectedTransactions: Transaction[];
    hash?: number;
    onMove: () => boolean | void | Promise<boolean | void>;
    navigateBeforeMerge?: (mergeAfterNavigation: () => void) => void;
    onMerge: (performMerge: () => void) => void;
};

function isReportAvailable(report: OnyxEntry<Report>): report is Report {
    return !!report?.reportID && report.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

function getReportForMergeValidation(liveReport: Report, snapshotReport: OnyxEntry<Report>): Report {
    const report = snapshotReport ? {...snapshotReport, ...liveReport} : liveReport;
    // Search displays the snapshot report state, while selection and report fields must reflect current edits.
    return {
        ...report,
        fieldList: liveReport.fieldList ?? report.fieldList,
        transactionCount: liveReport.transactionCount,
    };
}

function didReportWorkflowChange(initialReport: Report, currentReport: Report): boolean {
    return (
        initialReport.type !== currentReport.type ||
        initialReport.policyID !== currentReport.policyID ||
        initialReport.ownerAccountID !== currentReport.ownerAccountID ||
        initialReport.managerID !== currentReport.managerID ||
        initialReport.stateNum !== currentReport.stateNum ||
        initialReport.statusNum !== currentReport.statusNum ||
        initialReport.isWaitingOnBankAccount !== currentReport.isWaitingOnBankAccount ||
        initialReport.isWaitingForCancelledReimbursement !== currentReport.isWaitingForCancelledReimbursement
    );
}

function useMergeReportsSuggestion(transactionIDs: string[]) {
    const {showFeatureTrainingModal, closeFeatureTrainingModal} = useFeatureTrainingModal();
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();
    const session = useSession();
    const personalDetails = usePersonalDetails();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const personalPolicy = usePersonalPolicy();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const {showDecisionModal} = useDecisionModal();
    const {showMoveReportUnavailableModal} = useAlertModals();
    const {translate} = useLocalize();
    const [isTrainingDismissed = false] = useOnyx(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {selector: mergeReportsSuggestionDismissedSelector});
    const [transactions] = useTransactionsByID(transactionIDs);
    const pendingSuggestionRef = useRef<Promise<boolean> | undefined>(undefined);
    const {currentSearchResults} = useSearchResultsContext();
    const {currentSearchHash} = useSearchQueryContext();
    const searchData = currentSearchResults?.data;
    const searchResultsRef = useRef({hash: currentSearchHash, data: searchData});

    // The suggestion can stay open across updates from SearchResultsProvider.
    useLayoutEffect(() => {
        searchResultsRef.current = {hash: currentSearchHash, data: searchData};
    }, [currentSearchHash, searchData]);

    const checkAndShowSuggestion = async ({
        sourceReport,
        destinationReport,
        selectedTransactionIDs,
        selectedTransactions,
        hash,
        onMove,
        onMerge,
        navigateBeforeMerge,
    }: SuggestMergeReportsParams): Promise<boolean> => {
        if (
            isTrainingDismissed ||
            shouldSuppressPromotionalUI ||
            !sourceReport?.reportID ||
            !destinationReport?.reportID ||
            !hasFullSourceReportSelection({sourceReport, destinationReport, selectedTransactionIDs, selectedTransactions})
        ) {
            return false;
        }

        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}` as const;
        const sourceReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReport.reportID}` as const;
        const destinationReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReport.reportID}` as const;
        // Use the results of the originating query when the picker is opened from Search.
        const getSearchData = () => (searchResultsRef.current.hash === hash ? searchResultsRef.current.data : undefined);
        const isEligible = (
            liveSourceReport: Report,
            liveDestinationReport: Report,
            selection: Transaction[],
            allTransactions: OnyxCollection<Transaction>,
            allReportActions: OnyxCollection<ReportActions>,
            allPolicies: OnyxCollection<Policy>,
            reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
            rules: OnyxCollection<Rule>,
            searchResultsData: SearchResults['data'] | undefined,
        ) => {
            const snapshotSourceReport = searchResultsData?.[sourceReportKey];
            const snapshotDestinationReport = searchResultsData?.[destinationReportKey];
            const sourceReportForValidation = getReportForMergeValidation(liveSourceReport, snapshotSourceReport);
            const destinationReportForValidation = getReportForMergeValidation(liveDestinationReport, snapshotDestinationReport);
            return shouldSuggestMergeReports({
                sourceReport: sourceReportForValidation,
                destinationReport: destinationReportForValidation,
                selectedTransactionIDs,
                selectedTransactions: selection,
                allTransactions,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                reportOwnerLogin: getLoginByAccountID(sourceReportForValidation.ownerAccountID, personalDetails),
                reportManagerLogin: getLoginByAccountID(sourceReportForValidation.managerID, personalDetails),
                policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${sourceReportForValidation.policyID}`],
                rules,
                reportNameValuePairs,
                sourceReportExportData: {
                    liveReport: liveSourceReport,
                    liveReportActions: allReportActions?.[sourceReportActionsKey],
                    snapshotReport: snapshotSourceReport,
                    snapshotReportActions: searchResultsData?.[sourceReportActionsKey],
                },
                destinationReportExportData: {
                    liveReport: liveDestinationReport,
                    liveReportActions: allReportActions?.[destinationReportActionsKey],
                    snapshotReport: snapshotDestinationReport,
                    snapshotReportActions: searchResultsData?.[destinationReportActionsKey],
                },
                // The early return checks the training state before any reads. Confirmation only checks merge eligibility.
                isTrainingDismissed: false,
                shouldSuppressPromotionalUI: false,
            });
        };

        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- The report picker screens mount outside SearchScopeProvider. The previous subscriptions read live Onyx and Search results come from context.
        const [initialReports, initialReportActions, initialPolicies, initialReportNameValuePairs, initialRules, initialTransactions] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.REPORT,
            ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            ONYXKEYS.COLLECTION.POLICY,
            ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.COLLECTION.TRANSACTION,
        ]);
        const initialSourceReport = initialReports?.[sourceReportKey];
        const initialDestinationReport = initialReports?.[destinationReportKey];
        if (
            !initialReportActions ||
            !isReportAvailable(initialSourceReport) ||
            !isReportAvailable(initialDestinationReport) ||
            !initialDestinationReport.policyID ||
            !isEligible(
                initialSourceReport,
                initialDestinationReport,
                selectedTransactions,
                initialTransactions,
                initialReportActions,
                initialPolicies,
                initialReportNameValuePairs,
                initialRules,
                getSearchData(),
            )
        ) {
            return false;
        }

        const trackOutcome = (outcome: ValueOf<typeof CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME>) => trackFullstoryEvent(CONST.FULLSTORY.EVENT.MERGE_REPORTS_SUGGESTION, {outcome});

        const moveWithoutMerging = async () => {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- The report picker is outside SearchScopeProvider and uses live report data to move expenses.
            const [currentDestinationReport, currentTransactions] = await Onyx.multiGet([destinationReportKey, ONYXKEYS.COLLECTION.TRANSACTION]);
            if (!isReportAvailable(currentDestinationReport)) {
                showMoveReportUnavailableModal();
                return;
            }

            const numberOfExpensesToMove = selectedTransactionIDs.filter(
                (transactionID) => currentTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`]?.reportID !== currentDestinationReport.reportID,
            ).length;
            if ((currentDestinationReport.transactionCount ?? 0) + numberOfExpensesToMove > CONST.REPORT.MAX_TRANSACTIONS) {
                await showDecisionModal({
                    title: translate('iou.moveExpenses'),
                    prompt: translate('iou.moveExpensesMaxTransactionsError'),
                    secondOptionText: translate('common.buttonConfirm'),
                });
                return;
            }

            const didMove = await onMove();
            if (didMove !== false) {
                trackOutcome(CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.MOVED_ANYWAY);
            }
        };

        let didChooseMove = false;
        dismissProductTraining(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
        trackOutcome(CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.SHOWN);
        const result = await showFeatureTrainingModal({
            id: CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL,
            shouldHandleNavigationBack: true,
            shouldCloseOnConfirm: false,
            children: createElement(MergeReportsSuggestionModalContent, {
                onMove: () => {
                    didChooseMove = true;
                    closeFeatureTrainingModal(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
                },
            }),
        });

        if (didChooseMove) {
            await moveWithoutMerging();
            return true;
        }
        if (result.action !== ModalActions.CONFIRM) {
            trackOutcome(CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.DISMISSED);
            return true;
        }

        // Capture the latest committed Search results before navigation can unmount the picker.
        const confirmedSearchData = getSearchData();
        const prepareMerge = async () => {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- The pickers mount outside SearchScopeProvider. Optimistic merge and rollback use the same live data the previous subscriptions read.
            const liveMergeData = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.REPORT,
                ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                ONYXKEYS.COLLECTION.POLICY,
                ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.COLLECTION.TRANSACTION,
                ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
                ONYXKEYS.SELF_DM_REPORT_ID,
                ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
                ONYXKEYS.COLLECTION.POLICY_TAGS,
                ONYXKEYS.BANK_ACCOUNT_LIST,
                ONYXKEYS.CARD_LIST,
                ONYXKEYS.NVP_INTRO_SELECTED,
            ]);
            const [
                allReports,
                allReportActions,
                allPolicies,
                reportNameValuePairs,
                rules,
                currentTransactions,
                transactionViolations,
                selfDMReportID,
                allPolicyCategories,
                allPolicyTags,
                bankAccountList,
                cardList,
                introSelected,
            ] = liveMergeData;
            const currentSourceReport = allReports?.[sourceReportKey];
            const currentDestinationReport = allReports?.[destinationReportKey];
            if (!isReportAvailable(currentDestinationReport)) {
                trackOutcome(CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.MERGE_BLOCKED);
                showMoveReportUnavailableModal();
                return;
            }

            const currentSelection = selectedTransactions.flatMap((transaction) => {
                const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
                const currentTransaction = currentTransactions?.[transactionKey];
                // Search-only expenses can lack a live entry. An expense that disappeared from live Onyx has been removed.
                return currentTransaction ?? (initialTransactions?.[transactionKey] ? [] : (confirmedSearchData?.[transactionKey] ?? transaction));
            });
            const wouldExceedExpenseLimit = (currentDestinationReport.transactionCount ?? 0) + currentSelection.length > CONST.REPORT.MAX_TRANSACTIONS;
            const currentDestinationPolicyID = currentDestinationReport.policyID;
            const destinationPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${currentDestinationPolicyID}`];
            // A snapshot can hide changes to the live approval state while the suggestion is open.
            if (
                !isReportAvailable(currentSourceReport) ||
                !currentDestinationPolicyID ||
                !allReportActions ||
                wouldExceedExpenseLimit ||
                (!!confirmedSearchData?.[sourceReportKey] && didReportWorkflowChange(initialSourceReport, currentSourceReport)) ||
                (!!confirmedSearchData?.[destinationReportKey] && didReportWorkflowChange(initialDestinationReport, currentDestinationReport)) ||
                !isEligible(
                    currentSourceReport,
                    currentDestinationReport,
                    currentSelection,
                    currentTransactions,
                    allReportActions,
                    allPolicies,
                    reportNameValuePairs,
                    rules,
                    confirmedSearchData,
                )
            ) {
                trackOutcome(CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.MERGE_BLOCKED);
                await showDecisionModal({
                    title: translate('search.mergeReportsSuggestion.mergeBlockedTitle'),
                    prompt: translate(wouldExceedExpenseLimit ? 'iou.moveExpensesMaxTransactionsError' : 'search.mergeReportsSuggestion.mergeBlockedDescription'),
                    secondOptionText: translate('common.buttonConfirm'),
                });
                return;
            }

            return () => {
                mergeReports({
                    destinationReportID: destinationReport.reportID,
                    sourceReportIDs: [sourceReport.reportID],
                    isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                    accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                    email: session?.email ?? '',
                    policy: destinationPolicy,
                    policyCategories: allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${currentDestinationPolicyID}`],
                    policyTagList: allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${currentDestinationPolicyID}`] ?? {},
                    allTransactionViolation: transactionViolations,
                    allReports,
                    allReportsTransactions: {[sourceReport.reportID]: currentSelection},
                    allReportActions,
                    hash,
                    bankAccountList,
                    rules,
                    cardList,
                    isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                    personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                    selfDMReportActions: selfDMReportID ? allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`] : undefined,
                    delegateAccountID,
                    getCurrencyDecimals,
                    getCurrencySymbol,
                    isVendorMatchingBetaEnabled: isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING),
                    isChatReportArchived: isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${currentDestinationReport.parentReportID}`]),
                    currentUserPersonalDetails,
                    personalDetailsByLogins: getPersonalDetailsByLogin(),
                });
                trackOutcome(CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.MERGED);
            };
        };
        const performMerge = await prepareMerge();
        if (!performMerge) {
            return true;
        }

        if (navigateBeforeMerge) {
            // Dismissing the picker can expose the source report before we navigate away from it.
            // The selected expenses and merge eligibility can change during either transition.
            navigateBeforeMerge(() => {
                prepareMerge()
                    .then((mergeAfterNavigation) => {
                        if (!mergeAfterNavigation) {
                            return;
                        }
                        onMerge(mergeAfterNavigation);
                    })
                    .catch((error: unknown) => {
                        Log.alert('Failed to prepare the suggested merge after navigation', {error: String(error)});
                        return showDecisionModal({
                            title: translate('search.mergeReportsSuggestion.mergeBlockedTitle'),
                            prompt: translate('search.mergeReportsSuggestion.mergeBlockedDescription'),
                            secondOptionText: translate('common.buttonConfirm'),
                        });
                    });
            });
        } else {
            onMerge(performMerge);
        }
        return true;
    };

    const suggestMergeReports = (params: SuggestMergeReportsParams): Promise<boolean> => {
        const pendingSuggestion = pendingSuggestionRef.current;
        if (pendingSuggestion !== undefined) {
            // The first caller continues an ineligible move; later presses are intercepted so they cannot run it twice.
            return pendingSuggestion.then(() => true);
        }

        const suggestionPromise = checkAndShowSuggestion(params).finally(() => {
            if (pendingSuggestionRef.current !== suggestionPromise) {
                return;
            }
            pendingSuggestionRef.current = undefined;
        });
        pendingSuggestionRef.current = suggestionPromise;
        return suggestionPromise;
    };

    return {suggestMergeReports, transactions};
}

export default useMergeReportsSuggestion;
export type {SuggestMergeReportsParams};
