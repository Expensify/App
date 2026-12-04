import MergeReportsSuggestionModalContent from '@components/MergeReportsSuggestionModalContent';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import {usePersonalDetails, useSession} from '@components/OnyxListItemProvider';

import {mergeReports} from '@libs/actions/Report';
import {dismissProductTraining} from '@libs/actions/Welcome';
import {trackFullstoryEvent} from '@libs/Fullstory/utils';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isArchivedReport} from '@libs/ReportUtils';
import shouldSuggestMergeReports, {hasFullSourceReportSelection} from '@libs/shouldSuggestMergeReports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isTrackIntentUserSelector} from '@src/selectors/Onboarding';
import type {DismissedProductTraining, Report, Transaction} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {OnyxEntry} from 'react-native-onyx';

import {createElement, useLayoutEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useFeatureTrainingModal from './useFeatureTrainingModal';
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
    searchData?: SearchResults['data'];
    hash?: number;
    onMove: () => void;
    onMerge: (performMerge: () => void) => void;
};

function getReportForMergeValidation(liveReport: OnyxEntry<Report>, snapshotReport: OnyxEntry<Report>): OnyxEntry<Report> {
    const report = snapshotReport ?? liveReport;
    if (!report) {
        return undefined;
    }

    // Search validation keeps the snapshot report state but uses current report fields, matching SearchReportsMergeReports after hydration.
    return {
        ...report,
        fieldList: liveReport?.fieldList ?? report.fieldList,
        transactionCount: liveReport?.transactionCount ?? report.transactionCount,
    };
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
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [allReportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [isTrainingDismissed = false] = useOnyx(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {selector: mergeReportsSuggestionDismissedSelector});
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [transactions] = useTransactionsByID(transactionIDs);
    const pendingSuggestionRef = useRef<Promise<boolean> | undefined>(undefined);
    const mergeState = {
        allReports,
        allReportActions,
        allPolicies,
        allReportNameValuePairs,
        rules,
        transactionViolations,
        selfDMReportID,
        transactions,
        shouldSuppressPromotionalUI,
        personalDetails,
        currentUserPersonalDetails,
    };
    const mergeStateRef = useRef<typeof mergeState>(mergeState);
    // Modal resolution must use the latest committed subscriptions, including updates received during merge-only reads.
    useLayoutEffect(() => {
        mergeStateRef.current = mergeState;
    }, [mergeState]);

    const checkAndShowSuggestion = async ({
        sourceReport,
        destinationReport,
        selectedTransactionIDs,
        selectedTransactions,
        searchData,
        hash,
        onMove,
        onMerge,
    }: SuggestMergeReportsParams): Promise<boolean> => {
        const {
            allReports: initialAllReports,
            allReportActions: initialAllReportActions,
            allPolicies: initialAllPolicies,
            allReportNameValuePairs: initialAllReportNameValuePairs,
            rules: initialRules,
            shouldSuppressPromotionalUI: initiallySuppressPromotionalUI,
            personalDetails: initialPersonalDetails,
            currentUserPersonalDetails: initialCurrentUserPersonalDetails,
        } = mergeStateRef.current;
        if (
            !initialAllReports ||
            !initialAllReportActions ||
            initiallySuppressPromotionalUI ||
            !hasFullSourceReportSelection({
                sourceReport,
                destinationReport,
                selectedTransactionIDs,
                selectedTransactions,
            })
        ) {
            return false;
        }

        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport?.reportID}` as const;
        const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport?.reportID}` as const;
        const snapshotSourceReport = searchData?.[sourceReportKey];
        const snapshotDestinationReport = searchData?.[destinationReportKey];
        const sourceReportForValidation = getReportForMergeValidation(sourceReport, snapshotSourceReport);
        const destinationReportForValidation = getReportForMergeValidation(destinationReport, snapshotDestinationReport);
        const validationPolicyID = sourceReportForValidation?.policyID;
        const destinationPolicyID = destinationReport?.policyID;
        if (
            !validationPolicyID ||
            !destinationPolicyID ||
            !sourceReportForValidation?.reportID ||
            !destinationReportForValidation?.reportID ||
            !sourceReport?.reportID ||
            !destinationReport?.reportID
        ) {
            return false;
        }

        const validationPolicyKey = `${ONYXKEYS.COLLECTION.POLICY}${validationPolicyID}` as const;
        const sourceReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReport.reportID}` as const;
        const destinationReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReport.reportID}` as const;
        const policy = initialAllPolicies?.[validationPolicyKey];

        const eligibilityParams = {
            sourceReport: sourceReportForValidation,
            destinationReport: destinationReportForValidation,
            selectedTransactionIDs,
            selectedTransactions,
            currentUserAccountID: initialCurrentUserPersonalDetails.accountID,
            reportOwnerLogin: getLoginByAccountID(sourceReportForValidation.ownerAccountID, initialPersonalDetails),
            policy,
            rules: initialRules,
            reportNameValuePairs: initialAllReportNameValuePairs,
            sourceReportExportData: {
                liveReport: sourceReport,
                liveReportActions: initialAllReportActions?.[sourceReportActionsKey],
                snapshotReport: snapshotSourceReport,
                snapshotReportActions: searchData?.[sourceReportActionsKey],
            },
            destinationReportExportData: {
                liveReport: destinationReport,
                liveReportActions: initialAllReportActions?.[destinationReportActionsKey],
                snapshotReport: snapshotDestinationReport,
                snapshotReportActions: searchData?.[destinationReportActionsKey],
            },
            isTrainingDismissed,
            shouldSuppressPromotionalUI: initiallySuppressPromotionalUI,
        };

        if (!shouldSuggestMergeReports(eligibilityParams)) {
            return false;
        }

        dismissProductTraining(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
        trackFullstoryEvent(CONST.FULLSTORY.EVENT.MERGE_REPORTS_SUGGESTION, {outcome: CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.SHOWN});
        const moveWithoutMerging = () => {
            closeFeatureTrainingModal(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
            trackFullstoryEvent(CONST.FULLSTORY.EVENT.MERGE_REPORTS_SUGGESTION, {outcome: CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.MOVED_ANYWAY});
            if (!mergeStateRef.current) {
                return;
            }
            onMove();
        };
        const result = await showFeatureTrainingModal({
            id: CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL,
            shouldHandleNavigationBack: true,
            shouldCloseOnConfirm: false,
            children: createElement(MergeReportsSuggestionModalContent, {onMove: moveWithoutMerging}),
        });

        if (result.action !== ModalActions.CONFIRM || !sourceReport?.reportID || !destinationReport?.reportID) {
            return true;
        }

        const [allPolicyCategories, allPolicyTags, bankAccountList, cardList, introSelected] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.BANK_ACCOUNT_LIST,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.NVP_INTRO_SELECTED,
        ]);

        const currentState = mergeStateRef.current;
        const {
            allReports: currentAllReports,
            allReportActions: currentAllReportActions,
            allPolicies: currentAllPolicies,
            allReportNameValuePairs: currentAllReportNameValuePairs,
            transactionViolations: currentTransactionViolations,
            transactions: currentTransactions,
            rules: currentRules,
            selfDMReportID: currentSelfDMReportID,
        } = currentState;
        const currentSourceReport = currentAllReports?.[sourceReportKey];
        const currentDestinationReport = currentAllReports?.[destinationReportKey];
        if (!currentSourceReport?.reportID || !currentDestinationReport?.policyID || !currentAllReportActions) {
            return true;
        }

        const currentTransactionsByID = new Map(currentTransactions.map((transaction) => [transaction.transactionID, transaction]));
        const currentSelectedTransactions = selectedTransactions.map((transaction) => currentTransactionsByID.get(transaction.transactionID) ?? transaction);
        if (
            !shouldSuggestMergeReports({
                ...eligibilityParams,
                sourceReport: currentSourceReport,
                destinationReport: currentDestinationReport,
                selectedTransactions: currentSelectedTransactions,
                reportOwnerLogin: getLoginByAccountID(currentSourceReport.ownerAccountID, personalDetails),
                policy: currentAllPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${currentSourceReport.policyID}`],
                rules: currentRules,
                reportNameValuePairs: currentAllReportNameValuePairs,
                sourceReportExportData: {
                    ...eligibilityParams.sourceReportExportData,
                    liveReport: currentSourceReport,
                    liveReportActions: currentAllReportActions[sourceReportActionsKey],
                },
                destinationReportExportData: {
                    ...eligibilityParams.destinationReportExportData,
                    liveReport: currentDestinationReport,
                    liveReportActions: currentAllReportActions[destinationReportActionsKey],
                },
                // Display already dismisses this training; confirmation only needs the merge safety checks.
                isTrainingDismissed: false,
                shouldSuppressPromotionalUI: currentState.shouldSuppressPromotionalUI,
            })
        ) {
            return true;
        }

        const currentDestinationPolicyID = currentDestinationReport.policyID;
        const performMerge = () => {
            mergeReports({
                destinationReportID: destinationReport.reportID,
                sourceReportIDs: [sourceReport.reportID],
                isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                email: session?.email ?? '',
                policy: currentAllPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${currentDestinationPolicyID}`],
                policyCategories: allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${currentDestinationPolicyID}`],
                policyTagList: allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${currentDestinationPolicyID}`] ?? {},
                allTransactionViolation: currentTransactionViolations,
                allReports: currentAllReports,
                allReportsTransactions: {[sourceReport.reportID]: currentSelectedTransactions},
                allReportActions: currentAllReportActions,
                hash,
                bankAccountList,
                rules: currentRules,
                cardList,
                isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                selfDMReportActions: currentSelfDMReportID ? currentAllReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentSelfDMReportID}`] : undefined,
                delegateAccountID,
                getCurrencyDecimals,
                getCurrencySymbol,
                isVendorMatchingBetaEnabled: isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING),
                isChatReportArchived: isArchivedReport(currentAllReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${currentDestinationReport.parentReportID}`]),
                currentUserPersonalDetails,
                personalDetailsByLogins: getPersonalDetailsByLogin(),
            });
            trackFullstoryEvent(CONST.FULLSTORY.EVENT.MERGE_REPORTS_SUGGESTION, {outcome: CONST.FULLSTORY.MERGE_REPORTS_SUGGESTION_OUTCOME.MERGED});
        };
        closeFeatureTrainingModal(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
        onMerge(performMerge);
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
