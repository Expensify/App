import {usePersonalDetails, useSession} from '@components/OnyxListItemProvider';
import {useSearchResultsContext, useSearchSelectionActions} from '@components/Search/SearchContext';
import type {ListItem} from '@components/SelectionList/types';

import useConditionalCreateEmptyReportConfirmation from '@hooks/useConditionalCreateEmptyReportConfirmation';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useHydrateReportsFromSnapshot from '@hooks/useHydrateReportsFromSnapshot';
import useOnyx from '@hooks/useOnyx';
import useOptimisticDraftTransactions from '@hooks/useOptimisticDraftTransactions';
import useOutstandingReportsForPolicy from '@hooks/useOutstandingReportsForPolicy';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useSelfDMReport from '@hooks/useSelfDMReport';

import {moveMoneyRequestDraftToSelfDM, resetMoneyRequestCategoryAndTagForWorkspace, setMoneyRequestDistanceRateForWorkspace} from '@libs/actions/IOU/MoneyRequest';
import {createNewReport} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isDraftExpenseOnSelfDM, isMovingTransactionFromTrackExpense} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {
    getDefaultMoneyRequestReport,
    getMoneyRequestReportCandidate,
    getPersonalDetailsForAccountID,
    getReportOrDraftReport,
    isPolicyExpenseChat,
    isReportOutstanding,
    isReportWaitingOnBankAccount,
    isSelfDM,
} from '@libs/ReportUtils';
import {
    isDistanceRequest as isDistanceRequestUtil,
    isManualDistanceRequest as isManualDistanceRequestUtil,
    isOdometerDistanceRequest as isOdometerDistanceRequestUtil,
    isPerDiemRequest,
    isScanRequest,
    isTimeRequest as isTimeRequestUtil,
    isUnreportedManagedCardTransaction as isUnreportedManagedCardTransactionUtil,
} from '@libs/TransactionUtils';

import type {IOURequestEditReportCommonProps} from '@pages/iou/request/step/IOURequestEditReportCommon';
import navigateAwayFromReportPicker from '@pages/iou/request/step/IOURequestStepReport/navigateAwayFromReportPicker';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report, ReportAction, ReportActions, Transaction} from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';

import useCreateReportRestrictionCheck from './useCreateReportRestrictionCheck';
import usePerDiemPolicyData from './usePerDiemPolicyData';
import useReportPickerChoices from './useReportPickerChoices';
import useReportSelectionActions from './useReportSelectionActions';

type TransactionGroupListItem = ListItem & {
    /** reportID of the report */
    value: string;
};

type UseReportPickerActionsParams = {
    /** The expense whose report is being picked */
    transaction: OnyxEntry<Transaction>;

    /** ID of that expense, from the route or the field row */
    transactionID: string;

    action: IOUAction;

    iouType: IOUType;

    /** The report the flow was opened from: the chat the expense is being created in, or the report it already sits on */
    reportIDFromRoute: string;

    /** Called once a pick is made or the list is dismissed: the page goes back, the anchored dropdown closes */
    goBack: () => void;

    /** Called before the picker navigates somewhere else, e.g. to pick a workspace for a new report. The anchored dropdown closes itself here, and the navigation waits for that close. */
    onNavigateAway?: () => void;

    /** Whether a regular pick writes only after the back transition, see `useReportSelectionActions`. The anchored dropdown writes straight away. */
    shouldWriteAfterTransition?: boolean;

    /** Sets the expense type on the form the picker was opened from, which reads it from its own route */
    setFormIOUType?: (iouType: IOUType) => void;
};

/** The props the list needs that depend on the expense: everything but where the list is shown */
type ReportPickerListProps = Pick<
    IOURequestEditReportCommonProps,
    | 'selectReport'
    | 'transactionIDs'
    | 'isManualDistanceRequest'
    | 'isOdometerDistanceRequest'
    | 'isDistanceRequest'
    | 'selectedReportID'
    | 'selectedPolicyID'
    | 'transactionPolicyID'
    | 'removeFromReport'
    | 'isEditing'
    | 'isCreatingExpense'
    | 'isUnreported'
    | 'isPerDiemRequest'
    | 'isTimeRequest'
    | 'isUnreportedManagedCardTransaction'
    | 'shouldOnlyListOpenReports'
    | 'createReport'
    | 'selectNoReport'
    | 'targetOwnerAccountID'
>;

type UseReportPickerActionsResult = {
    /** Props for `IOURequestEditReportCommon`, the report list */
    listProps: ReportPickerListProps;

    /** The report the flow was opened from, resolved from the saved reports or the drafts */
    reportOrDraftReport: OnyxEntry<Report>;
};

const getIOUActionsSelector = (actions: OnyxEntry<ReportActions>): Array<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> => {
    return Object.values(actions ?? {}).filter(isMoneyRequestAction);
};

// Isolate this calculation so the compiler can cache it before the picker subscribes to the selected report.
function useIsASAPSubmitBetaEnabled(): boolean {
    const {isBetaEnabled} = usePermissions();
    return isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
}

/**
 * Everything the report list needs to know about the expense it picks a report for, and what a pick does to the
 * expense. Both the full-page selector and the anchored dropdown go through here, so a pick in either lands in the
 * same place.
 */
function useReportPickerActions({
    transaction,
    transactionID,
    action,
    iouType,
    reportIDFromRoute,
    goBack,
    onNavigateAway,
    shouldWriteAfterTransition = true,
    setFormIOUType,
}: UseReportPickerActionsParams): UseReportPickerActionsResult {
    const session = useSession();
    // An expense started in the self DM keeps that chat's ID on the draft, yet it is saved off any report like one that
    // carries the unreported ID. Both are unreported here, so the list marks None for them and a pick puts either one
    // back on a workspace the same way.
    const isUnreported = transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID || isDraftExpenseOnSelfDM(action, iouType, transaction?.participants, session?.accountID);
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${transaction?.reportID}`);
    const [reportNameValuePair] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const participantReportID = transaction?.participants?.at(0)?.reportID;
    const [participantReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${participantReportID}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const personalDetails = usePersonalDetails();
    const shouldUseTransactionReport =
        (!!transactionReport &&
            isReportOutstanding(
                transactionReport,
                transactionReport?.policyID,
                rules,
                getLoginByAccountID(transactionReport?.ownerAccountID, personalDetails),
                getLoginByAccountID(transactionReport?.managerID, personalDetails),
                reportNameValuePair,
            )) ||
        isUnreported;
    const [chatIOUReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(participantReport?.iouReportID)}`);
    const isASAPSubmitBetaEnabled = useIsASAPSubmitBetaEnabled();
    const outstandingReportsForPolicy = useOutstandingReportsForPolicy(participantReport?.policyID);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    // Start from the same report the Report field does, so the picker marks the report it shows.
    const candidateReport = getMoneyRequestReportCandidate(
        chatIOUReport,
        action,
        participantReport?.policyID,
        participantReport?.ownerAccountID,
        getLoginByAccountID(participantReport?.ownerAccountID, personalDetails),
        rules,
        personalDetails,
        reportNameValuePairs,
        outstandingReportsForPolicy,
    );
    // Mark the report the Report field shows. When saving would start a new report, e.g. for a scan in the ASAP Submit beta, nothing is
    // marked, so picking the chat's open report writes it to the expense instead of only closing the picker.
    const isChatIOUReportWaitingOnBankAccount = isReportWaitingOnBankAccount(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${participantReport?.iouReportID}`]);
    const outstandingReportID = isPolicyExpenseChat(participantReport)
        ? getDefaultMoneyRequestReport(candidateReport, participantReport, isScanRequest(transaction), isASAPSubmitBetaEnabled, rules, action, isChatIOUReportWaitingOnBankAccount)?.reportID
        : participantReportID;
    // An unreported expense has no report to mark, so the self DM a draft may still point at is left out.
    const transactionReportID = isUnreported ? undefined : transactionReport?.reportID;
    const selectedReportID = shouldUseTransactionReport ? transactionReportID : outstandingReportID;
    const [selectedReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selectedReportID}`);
    const {allPolicies, perDiemOriginalPolicy} = usePerDiemPolicyData(transaction);
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const {setSelectedTransactions} = useSearchSelectionActions();
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const {currentSearchResults} = useSearchResultsContext();
    useHydrateReportsFromSnapshot(currentSearchResults, allReports);
    const reportOrDraftReport = useReportOrReportDraft(reportIDFromRoute);
    const [iouActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportOrDraftReport?.parentReportID}`, {selector: getIOUActionsSelector});
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isCreateReport = action === CONST.IOU.ACTION.CREATE;
    const isFromGlobalCreate = !!transaction?.isFromGlobalCreate;
    const ownerAccountID = isUnreported
        ? iouActions?.find((iouAction) => getOriginalMessage(iouAction)?.IOUTransactionID === transaction?.transactionID)?.actorAccountID
        : selectedReport?.ownerAccountID;
    // A new report needs an owner even when the expense has no report to read one from yet, e.g. after the chat's report was submitted
    // and its iouReportID cleared. Fall back to the workspace chat's owner, then the current user, so the report is linked to the chat.
    // ownerAccountID itself stays unchanged, because the workspace rule below relies on it being unknown while no
    // report is preselected: that is what keeps the workspace picked as the recipient in global create.
    const newReportOwnerAccountID = ownerAccountID ?? (isPolicyExpenseChat(participantReport) ? participantReport?.ownerAccountID : undefined) ?? session?.accountID;
    const ownerPersonalDetails: CurrentUserPersonalDetails = {
        ...getPersonalDetailsForAccountID(newReportOwnerAccountID, personalDetails),
        accountID: newReportOwnerAccountID ?? CONST.DEFAULT_NUMBER_ID,
    };
    const isPerDiemTransaction = isPerDiemRequest(transaction);
    const isTimeTransaction = isTimeRequestUtil(transaction);
    const selfDMReport = useSelfDMReport();
    // The form resolves an expense on the self DM against the user's default workspace, so its distance rate comes from there.
    const {policyForMovingExpenses: policyForSelfDMExpenses} = usePolicyForMovingExpenses();
    const [lastSelectedDistanceRates] = useOnyx(ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES);
    const isUnreportedManagedCardTransaction = isUnreportedManagedCardTransactionUtil(transaction);

    const transactionPolicyID = transaction?.participants?.at(0)?.isPolicyExpenseChat ? transaction?.participants.at(0)?.policyID : undefined;
    // Keep the workspace of the expense when it belongs to another user, when it is a per diem expense, or when it is
    // being created from a workspace chat, so "Create report" opens the report in the same workspace as the listed reports.
    // An expense with no report preselected has no known owner, so it keeps its workspace too: in global create that is
    // the workspace picked as the recipient. Otherwise (editing the current user's own expense, or creating it from
    // global create onto their own report) let the default workspace apply.
    const shouldKeepExpenseWorkspace = ownerAccountID !== session?.accountID || isPerDiemTransaction || (!isEditing && !isFromGlobalCreate);
    const targetExpensePolicyID = shouldKeepExpenseWorkspace ? (selectedReport?.policyID ?? transactionPolicyID) : undefined;

    // None left the expense with no workspace of its own, so a new report would go on the default workspace while
    // the list still shows the reports of the chat the expense was started in. Make it on that chat's workspace.
    const newReportPolicyID =
        targetExpensePolicyID ?? (isCreateReport && isUnreported && !isFromGlobalCreate && isPolicyExpenseChat(reportOrDraftReport) ? reportOrDraftReport?.policyID : undefined);

    // We need to fall back to transactionPolicyID because for a new workspace there is no report created yet
    // and if we choose this workspace as participant we want to create a new report in the chosen workspace
    // A new expense with no report is saved on the user's self DM, the same as picking themselves as the recipient.
    // Per diem and time expenses only exist on a workspace, and splits and invoices have no report to leave.
    const {canCreateReport, canLeaveUnreported, policyForMovingExpensesID, shouldSelectPolicy} = useReportPickerChoices({
        action,
        iouType,
        isPerDiemRequest: isPerDiemTransaction,
        isTimeRequest: isTimeTransaction,
        isUnreportedManagedCardTransaction,
        expensePolicyID: newReportPolicyID,
    });

    // No violations exist for a report that hasn't been created yet — kept as a literal to avoid subscribing to the entire TRANSACTION_VIOLATIONS collection.
    const hasViolations = false;
    const [policyForMovingExpenses] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyForMovingExpensesID}`);
    const [transactions] = useOptimisticDraftTransactions(transaction);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const {getCurrencyDecimals} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const isCreateReportRestricted = useCreateReportRestrictionCheck(session);

    const {handleGlobalCreateReport, handleRegularReportSelection, removeFromReport} = useReportSelectionActions({
        transaction,
        transactions,
        allPolicies,
        perDiemOriginalPolicy,
        isPerDiemTransaction,
        isEditing,
        isASAPSubmitBetaEnabled,
        session,
        personalPolicyID,
        handleGoBack: goBack,
        shouldWriteAfterTransition,
    });

    // None moves every receipt of a batch to the self DM, so a report picked afterwards has to take every receipt back.
    const isReturningToWorkspace = isCreateReport && isUnreported;

    // A report puts the expense back on a workspace, so confirming must not track it there. The form's type only
    // changes once the draft is on the report: a regular expense that is still on the self DM hides the workspace
    // fields for a moment, and they would come back highlighted as new.
    const makeFormRegularExpense = () => {
        if (!isReturningToWorkspace || iouType !== CONST.IOU.TYPE.TRACK) {
            return;
        }
        setFormIOUType?.(CONST.IOU.TYPE.CREATE);
    };

    // None moved the expense to the self DM, which listed the default workspace's categories and tags, and gave a
    // distance expense the rate the self DM uses. A report puts the expense back on a workspace, so that is undone
    // here, the same as picking a workspace as the recipient does.
    const returnDraftToWorkspace = (report: OnyxEntry<Report>) => {
        if (!isReturningToWorkspace) {
            return;
        }

        const workspacePolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
        // A category or tag picked while the expense was off any report is one of the default workspace's. Another
        // workspace does not have it, and nothing in the form would clear it.
        if (report?.policyID && report.policyID !== policyForSelfDMExpenses?.id) {
            for (const draftTransaction of transactions) {
                resetMoneyRequestCategoryAndTagForWorkspace({
                    transactionID: draftTransaction.transactionID,
                    policy: workspacePolicy,
                    isDistanceRequest: isDistanceRequestUtil(draftTransaction),
                });
            }
        }

        if (!transaction || !isDistanceRequestUtil(transaction)) {
            return;
        }
        // The self DM's rate comes from the default workspace. On another workspace it does not exist, and the form
        // would show a rate error unless that workspace happens to have a rate of the same amount.
        setMoneyRequestDistanceRateForWorkspace({
            transaction,
            policy: workspacePolicy,
            reportID: report?.chatReportID,
            lastSelectedDistanceRates,
        });
    };

    const selectReport = (item: TransactionGroupListItem) => {
        if (!transaction) {
            return;
        }
        const isSameReport = item.value === transaction.reportID;

        // Early return for same report selection
        if (isSameReport) {
            goBack();
            return;
        }

        const report = getReportOrDraftReport({reportID: item.value});
        returnDraftToWorkspace(report);

        // Handle global create report
        if (isCreateReport && isFromGlobalCreate) {
            handleGlobalCreateReport(item, makeFormRegularExpense);
            return;
        }

        // Handle regular report selection
        handleRegularReportSelection(item, report, isReturningToWorkspace, makeFormRegularExpense);
    };

    const createReportForPolicy = (shouldDismissEmptyReportsConfirmation?: boolean) => {
        if (!isPerDiemTransaction && !isUnreportedManagedCardTransaction && !policyForMovingExpenses?.id) {
            return;
        }

        const policyForNewReport = isPerDiemTransaction && perDiemOriginalPolicy ? perDiemOriginalPolicy : policyForMovingExpenses;
        const optimisticReport = createNewReport({
            ownerPersonalDetails,
            hasViolations,
            isASAPSubmitBetaEnabled,
            policy: policyForNewReport,
            isTrackIntentUser,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins: getPersonalDetailsByLogin(),
            shouldDismissEmptyReportsConfirmation,
            managedCardTransactionID: isUnreportedManagedCardTransaction ? transactionID : undefined,
        });
        returnDraftToWorkspace(optimisticReport);
        handleRegularReportSelection(
            {value: optimisticReport.reportID, keyForList: optimisticReport.reportID, policyID: policyForNewReport?.id},
            optimisticReport,
            isReturningToWorkspace,
            makeFormRegularExpense,
        );
    };

    const {handleCreateReport} = useConditionalCreateEmptyReportConfirmation({
        policyID: policyForMovingExpensesID,
        policyName: policyForMovingExpenses?.name ?? '',
        onCreateReport: createReportForPolicy,
        shouldBypassConfirmation: true,
    });

    const createReport = () => {
        const restrictionPolicy = isPerDiemTransaction ? perDiemOriginalPolicy : policyForMovingExpenses;
        if (restrictionPolicy && isCreateReportRestricted(restrictionPolicy)) {
            navigateAwayFromReportPicker(ROUTES.RESTRICTED_ACTION.getRoute(restrictionPolicy.id), onNavigateAway);
            return;
        }
        if (isPerDiemTransaction) {
            handleCreateReport();
            return;
        }
        if (!isPerDiemTransaction && !isUnreportedManagedCardTransaction && !policyForMovingExpensesID && !shouldSelectPolicy) {
            return;
        }
        if (shouldSelectPolicy) {
            setSelectedTransactions([transactionID]);
            navigateAwayFromReportPicker(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute(true)), onNavigateAway);
            return;
        }
        handleCreateReport();
    };

    const selectNoReport = () => {
        goBack();
        if (isUnreported) {
            return;
        }
        for (const draftTransaction of transactions) {
            moveMoneyRequestDraftToSelfDM({
                transaction: draftTransaction,
                selfDMReport,
                currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                policyForMovingExpenses: policyForSelfDMExpenses,
                lastSelectedDistanceRates,
                personalPolicyOutputCurrency: allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${personalPolicyID}`]?.outputCurrency,
            });
        }
        // The form shows an expense on the self DM as a tracked expense, which decides its category, tax and rate fields.
        if (iouType !== CONST.IOU.TYPE.TRACK) {
            setFormIOUType?.(CONST.IOU.TYPE.TRACK);
        }
    };

    let selectedPolicyID;
    if (isPerDiemTransaction) {
        selectedPolicyID = isFromGlobalCreate ? undefined : perDiemOriginalPolicy?.id;
    } else {
        // The route can hold a generated ID for a report that doesn't exist yet (the field shows "New report"), so fall back to the
        // workspace chat the expense is created in. Otherwise the list would offer reports from every workspace.
        // The self DM carries a placeholder workspace that has no reports, so an expense started there lists every
        // workspace's reports instead.
        const routeReportPolicyID = isSelfDM(reportOrDraftReport) ? undefined : reportOrDraftReport?.policyID;
        selectedPolicyID = !isEditing && !isFromGlobalCreate ? (routeReportPolicyID ?? transactionPolicyID) : undefined;
    }

    return {
        reportOrDraftReport,
        listProps: {
            selectReport,
            transactionIDs: transaction ? [transaction.transactionID] : [],
            isManualDistanceRequest: transactions.some(isManualDistanceRequestUtil),
            isOdometerDistanceRequest: transactions.some(isOdometerDistanceRequestUtil),
            isDistanceRequest: transactions.some(isDistanceRequestUtil),
            selectedReportID,
            selectedPolicyID,
            // The list names the workspace on its new report row and checks it before making the report, so it gets the
            // same one the report is made on.
            transactionPolicyID: newReportPolicyID,
            removeFromReport,
            isEditing,
            isCreatingExpense: isCreateReport,
            isUnreported,
            isPerDiemRequest: transaction ? isPerDiemTransaction : false,
            isTimeRequest: isTimeTransaction,
            isUnreportedManagedCardTransaction: transaction ? isUnreportedManagedCardTransaction : false,
            shouldOnlyListOpenReports: isMovingTransactionFromTrackExpense(action),
            createReport: canCreateReport ? createReport : undefined,
            selectNoReport: canLeaveUnreported ? selectNoReport : undefined,
            targetOwnerAccountID: newReportOwnerAccountID,
        },
    };
}

export default useReportPickerActions;
export type {ReportPickerListProps};
