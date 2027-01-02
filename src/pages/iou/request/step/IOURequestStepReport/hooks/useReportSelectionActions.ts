import {useSearchSelectionActions} from '@components/Search/SearchContext';
import type {ListItem} from '@components/SelectionList/types';

import useChangeTransactionsReportReports from '@hooks/useChangeTransactionsReportReports';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';

import {setCustomUnitID, setCustomUnitRateID, setDraftHasUserEdits, setMoneyRequestVendor} from '@libs/actions/IOU/MoneyRequest';
import {clearSubrates} from '@libs/actions/IOU/PerDiem';
import {changeTransactionsReport, setTransactionReport} from '@libs/actions/Transaction';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getPerDiemCustomUnit} from '@libs/PolicyUtils';
import {getReportOrDraftReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Session, Transaction} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {personalAndWorkspaceCardListSelector} from '@selectors/Card';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import Onyx from 'react-native-onyx';

type TransactionGroupListItem = ListItem & {
    /** reportID of the report */
    value: string;
};

type UseReportSelectionActionsParams = {
    /** The transaction being moved/assigned. */
    transaction: OnyxEntry<Transaction>;

    /** The optimistic-draft transaction list — used in the global-create flow to update every draft together. */
    transactions: Transaction[];

    /** The full POLICY collection — needed for callback-time lookups by user-selected policyID. */
    allPolicies: OnyxCollection<Policy>;

    /** The per-diem policy derived from the transaction's custom-unit ID — used to detect policy changes for per-diem flows. */
    perDiemOriginalPolicy: OnyxEntry<Policy>;

    /** True when the transaction is per-diem — triggers subrate clearing on policy change. */
    isPerDiemTransaction: boolean;

    /** True when editing an existing expense (vs. creating a new one). */
    isEditing: boolean;

    /** True when the ASAP-submit beta is enabled. */
    isASAPSubmitBetaEnabled: boolean;

    /** Current user session — provides accountID and email for the changeTransactionsReport call. */
    session: OnyxEntry<Session>;

    /** ID of the user's personal policy — used by `removeFromReport` to look up the personal-policy tag list. */
    personalPolicyID: string | undefined;

    /** Caller-provided back-navigation handler, called once a pick is made: the page goes back, the anchored dropdown closes. */
    handleGoBack: () => void;

    /**
     * Whether a regular pick writes only once the screen transition `handleGoBack` starts has ended, so the write never
     * stalls the back animation. The anchored dropdown has no transition to wait for and writes straight away. Defaults to true.
     */
    shouldWriteAfterTransition?: boolean;
};

type UseReportSelectionActionsResult = {
    /**
     * Handler invoked when the user picks a report from the global-create flow (changes report, and clears the per diem rate
     * and subrates on a policy change). `onDraftsMoved` runs once the drafts are on the report.
     */
    handleGlobalCreateReport: (item: TransactionGroupListItem, onDraftsMoved?: () => void) => Promise<void>;

    /**
     * Handler invoked for ordinary report selection — schedules the change after the back animation. It moves the one
     * expense the list was opened for, unless `shouldMoveAllDrafts` asks for every draft of the batch. `onDraftsMoved`
     * runs once the drafts are on the report.
     */
    handleRegularReportSelection: (item: TransactionGroupListItem, report: OnyxEntry<Report>, shouldMoveAllDrafts?: boolean, onDraftsMoved?: () => void) => Promise<void>;

    /** Handler invoked when the user opts to remove the expense from its current report (moves it to the personal policy). */
    removeFromReport: () => Promise<void>;
};

function useReportSelectionActions({
    transaction,
    transactions,
    allPolicies,
    perDiemOriginalPolicy,
    isPerDiemTransaction,
    isEditing,
    isASAPSubmitBetaEnabled,
    session,
    personalPolicyID,
    handleGoBack,
    shouldWriteAfterTransition = true,
}: UseReportSelectionActionsParams): UseReportSelectionActionsResult {
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const {removeTransaction} = useSearchSelectionActions();
    const reports = useChangeTransactionsReportReports(transaction ? [transaction] : [], undefined);
    const delegateAccountID = useDelegateAccountID();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();

    const targetTransactionIDs = transaction?.transactionID ? [transaction.transactionID] : [];
    const targetTransactions = transaction ? [transaction] : [];

    const buildParticipants = (report: OnyxEntry<Report>) => [
        {
            selected: true,
            accountID: 0,
            isPolicyExpenseChat: true,
            reportID: report?.chatReportID,
            policyID: report?.policyID,
        },
    ];

    const handleGlobalCreateReport = async (item: TransactionGroupListItem, onDraftsMoved?: () => void) => {
        if (!transaction) {
            return;
        }
        const reportOrDraftReportFromValue = getReportOrDraftReport({reportID: item.value, report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${item.value}`]});
        const participants = buildParticipants(reportOrDraftReportFromValue);

        const currentPolicyID = perDiemOriginalPolicy?.id;
        const newPolicyID = reportOrDraftReportFromValue?.policyID;
        const policyChanged = currentPolicyID && newPolicyID && currentPolicyID !== newPolicyID;

        const newPolicy = newPolicyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${newPolicyID}`] : undefined;
        const newPerDiemCustomUnit = getPerDiemCustomUnit(newPolicy);
        const newCustomUnitID = newPerDiemCustomUnit?.customUnitID;

        const draftWrites = transactions.map((transactionItem) => {
            const itemPolicyID = transactionItem.participants?.at(0)?.policyID ?? currentPolicyID;
            // Vendors belong to a specific workspace, so clear the draft vendor when moving to a different workspace.
            if (itemPolicyID !== newPolicyID) {
                setMoneyRequestVendor(transactionItem.transactionID, '', '');
            }
            return setTransactionReport(
                transactionItem.transactionID,
                {
                    reportID: item.value,
                    participants,
                },
                true,
            );
        });
        setDraftHasUserEdits(transaction.transactionID);

        // Clear subrates, and update customUnitID if policy changed for per diem transactions
        if (policyChanged && isPerDiemTransaction) {
            setCustomUnitID(transaction.transactionID, newCustomUnitID ?? CONST.CUSTOM_UNITS.FAKE_P2P_ID);
            // personalPolicyOutputCurrency is intentionally omitted: no customUnitRateID is passed, so setCustomUnitRateID never resolves a rate and the currency is never read.
            setCustomUnitRateID(transaction.transactionID, undefined, transaction, newPolicy, false, undefined);
            clearSubrates(transaction.transactionID);
        }

        handleGoBack();

        // Awaited last, so the edits above and the back navigation do not wait for the draft writes. A write that fails
        // to reach storage has still moved the draft the form shows, so the form's type follows it either way.
        await Promise.allSettled(draftWrites);
        onDraftsMoved?.();
    };

    const handleRegularReportSelection = async (item: TransactionGroupListItem, report: OnyxEntry<Report>, shouldMoveAllDrafts = false, onDraftsMoved?: () => void) => {
        if (!transaction) {
            return;
        }

        const [allPolicyCategories, allPolicyTags, rules, cardList, introSelected, workspaceCards] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST,
        ]);

        handleGoBack();
        TransitionTracker.runAfterTransitions({
            runImmediately: !shouldWriteAfterTransition,
            waitForUpcomingTransition: true,
            callback: async () => {
                const participants = buildParticipants(report);

                // A batch of receipts is saved through one path with one recipient, taken from the receipt on screen. So
                // when every draft was moved off the workspace together, every draft goes back together.
                const transactionsToMove = shouldMoveAllDrafts && !isEditing ? transactions : [transaction];
                const draftWrites = transactionsToMove.map((transactionToMove) => {
                    // Vendors belong to a specific workspace, so clear the draft vendor on creation when moving to a different workspace.
                    if (!isEditing && transactionToMove.participants?.at(0)?.policyID !== report?.policyID) {
                        setMoneyRequestVendor(transactionToMove.transactionID, '', '');
                    }
                    return setTransactionReport(
                        transactionToMove.transactionID,
                        {
                            reportID: item.value,
                            participants,
                        },
                        !isEditing,
                    );
                });

                if (isEditing) {
                    const policyTagList = item?.policyID ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${item.policyID}`] : {};
                    const reportsForCall = report?.reportID ? {[`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report, ...reports} : reports;
                    changeTransactionsReport({
                        isVendorMatchingBetaEnabled,
                        transactionIDs: targetTransactionIDs,
                        isASAPSubmitBetaEnabled,
                        accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                        email: session?.email ?? '',
                        currentUserPersonalDetails,
                        newReport: report,
                        policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${item.policyID}`],
                        policies: allPolicies,
                        policyCategories: allPolicyCategories?.[`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${item.policyID}`],
                        policyTagList,
                        transactions: targetTransactions,
                        allTransactionViolation: transactionViolations,
                        reports: reportsForCall,
                        rules,
                        cardList,
                        searchCardList: personalAndWorkspaceCardListSelector(cardList, workspaceCards),
                        isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                        personalPolicyOutputCurrency: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`]?.outputCurrency,
                        selfDMReportActions,
                        delegateAccountID,
                        getCurrencyDecimals,
                        getCurrencySymbol,
                        personalDetailsByLogins: getPersonalDetailsByLogin(),
                    });
                    removeTransaction(transaction.transactionID, {isDeleted: false});
                } else {
                    setDraftHasUserEdits(transaction.transactionID);
                }

                // Awaited last, so the edits above do not wait for the draft writes. A write that fails to reach storage
                // has still moved the draft the form shows, so the form's type follows it either way.
                await Promise.allSettled(draftWrites);
                onDraftsMoved?.();
            },
        });
    };

    const removeFromReport = async () => {
        if (!transaction) {
            return;
        }
        const [allPolicyTags, rules, cardList, introSelected, workspaceCards] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.POLICY_TAGS,
            ONYXKEYS.COLLECTION.RULE,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST,
        ]);
        handleGoBack();
        TransitionTracker.runAfterTransitions({
            runImmediately: !shouldWriteAfterTransition,
            waitForUpcomingTransition: true,
            callback: () => {
                const policyTagList = personalPolicyID ? allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${personalPolicyID}`] : {};
                changeTransactionsReport({
                    isVendorMatchingBetaEnabled,
                    transactionIDs: targetTransactionIDs,
                    isASAPSubmitBetaEnabled,
                    accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                    email: session?.email ?? '',
                    currentUserPersonalDetails,
                    policy: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`],
                    policies: allPolicies,
                    policyTagList,
                    transactions: targetTransactions,
                    allTransactionViolation: transactionViolations,
                    reports,
                    rules,
                    cardList,
                    searchCardList: personalAndWorkspaceCardListSelector(cardList, workspaceCards),
                    isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                    personalPolicyOutputCurrency: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`]?.outputCurrency,
                    selfDMReportActions,
                    delegateAccountID,
                    getCurrencyDecimals,
                    getCurrencySymbol,
                    personalDetailsByLogins: getPersonalDetailsByLogin(),
                });
                removeTransaction(transaction.transactionID, {isDeleted: false});
            },
        });
    };

    return {handleGlobalCreateReport, handleRegularReportSelection, removeFromReport};
}

export default useReportSelectionActions;
