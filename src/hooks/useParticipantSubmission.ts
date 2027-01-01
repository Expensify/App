import {setTransactionReport} from '@libs/actions/Transaction';
import {READ_COMMANDS} from '@libs/API/types';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import HttpUtils from '@libs/HttpUtils';
import {isParticipantP2P} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {isGroupPolicy} from '@libs/PolicyUtils';
import {findSelfDMReportID, generateReportID, getReportOrDraftReport, isInvoiceRoomWithID} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {getCreated, isDistanceRequest, isManualDistanceRequest, isOdometerDistanceRequest} from '@libs/TransactionUtils';

import {
    resetDraftTransactionsCustomUnit,
    setCustomUnitRateID,
    setMoneyRequestCategory,
    setMoneyRequestParticipants,
    setMoneyRequestParticipantsFromReport,
    setMoneyRequestTag,
    setMoneyRequestVendor,
} from '@userActions/IOU/MoneyRequest';
import {setSplitShares} from '@userActions/IOU/Split';
import {createDraftWorkspace, generateDefaultWorkspaceName} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import {lastWorkspaceNumberSelector} from '@src/selectors/Policy';
import type {Policy, Transaction} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import KeyboardUtils from '@src/utils/keyboard';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useRef} from 'react';

import useBlockDistanceRequest from './useBlockDistanceRequest';
import {useCurrencyListActions} from './useCurrencyList';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';
import useMappedPolicies from './useMappedPolicies';
import useOnyx from './useOnyx';
import useOptimisticDraftTransactions from './useOptimisticDraftTransactions';
import usePersonalPolicy from './usePersonalPolicy';
import usePolicyForMovingExpenses from './usePolicyForMovingExpenses';
import useRestrictedPolicyCreationModal from './useRestrictedPolicyCreationModal';
import useTransactionsByID from './useTransactionsByID';

const policyMapper = (policy: OnyxEntry<Policy>): OnyxEntry<Policy> =>
    policy && {
        id: policy.id,
        name: policy.name,
        type: policy.type,
        role: policy.role,
        owner: policy.owner,
        outputCurrency: policy.outputCurrency,
        customUnits: policy.customUnits,
    };

type UseParticipantSubmissionParams = {
    reportID: string;
    initialTransactionID: string;
    initialTransaction: OnyxEntry<Transaction>;
    participants: Participant[] | undefined;
    iouType: IOUType;
    action: IOUAction;
    isSplitRequest: boolean;
    isMovingTransactionFromTrackExpense: boolean;
    isFocused: boolean;
    isWorkspacesOnly: boolean;
    shouldExcludeWorkspaces: boolean;
};

function useParticipantSubmission({
    reportID,
    initialTransactionID,
    initialTransaction,
    participants,
    iouType,
    action,
    isSplitRequest,
    isMovingTransactionFromTrackExpense,
    isFocused,
    isWorkspacesOnly,
    shouldExcludeWorkspaces,
}: UseParticipantSubmissionParams) {
    const {getCurrencyDecimals} = useCurrencyListActions();
    const {translate} = useLocalize();
    const personalPolicy = usePersonalPolicy();

    const [allPolicies] = useMappedPolicies(policyMapper);
    const [lastSelectedDistanceRates] = useOnyx(ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES);
    const selfDMReportID = findSelfDMReportID();
    const [selfDMReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`);
    const [reportDrafts] = useOnyx(ONYXKEYS.COLLECTION.REPORT_DRAFT);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {policyForMovingExpenses} = usePolicyForMovingExpenses();
    const {isRestrictedPolicyCreation, showRestrictedPolicyCreationModal} = useRestrictedPolicyCreationModal();
    const [draftTransactions] = useOptimisticDraftTransactions(initialTransaction);
    // React Compiler memoizes `transactionIDs` — it only gets a new reference when `draftTransactions`
    // changes (i.e. on actual Onyx writes to COLLECTION.TRANSACTION_DRAFT). The search hot-path updates
    // RAM_ONLY_IS_SEARCHING_FOR_REPORTS instead, so `transactionIDs` stays stable during search and no
    // explicit useMemo is needed here.
    const transactionIDs = draftTransactions?.map((transaction) => transaction.transactionID);
    const [transactions] = useTransactionsByID(transactionIDs);
    const blockDistanceRequestIfNeeded = useBlockDistanceRequest({
        isDistanceRequest: isDistanceRequest(initialTransaction),
        isManualDistanceRequest: isManualDistanceRequest(initialTransaction),
        isOdometerDistanceRequest: isOdometerDistanceRequest(initialTransaction),
    });

    const isActivePolicyRequest =
        iouType === CONST.IOU.TYPE.CREATE &&
        isGroupPolicy(activePolicy) &&
        !shouldRestrictUserBillableActions(activePolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserPersonalDetails.accountID);

    const dataRef = useRef({
        allPolicies,
        lastSelectedDistanceRates,
        selfDMReportID,
        selfDMReport,
        reportDrafts,
        introSelected,
        currentUserPersonalDetails,
        policyForMovingExpenses,
        draftTransactions,
        isActivePolicyRequest,
        participants,
        initialTransaction,
        translate,
    });

    useEffect(() => {
        dataRef.current = {
            allPolicies,
            lastSelectedDistanceRates,
            selfDMReportID,
            selfDMReport,
            reportDrafts,
            introSelected,
            currentUserPersonalDetails,
            policyForMovingExpenses,
            draftTransactions,
            isActivePolicyRequest,
            participants,
            initialTransaction,
            translate,
        };
    });

    // We need to set selectedReportID if user has navigated back from confirmation page and navigates to confirmation page with already selected participant
    const selectedReportID = useRef<string>(participants?.length === 1 ? (participants.at(0)?.reportID ?? reportID) : reportID);
    const numberOfParticipants = useRef(participants?.length ?? 0);

    // When the step opens, reset the draft transaction's custom unit if moved from Track Expense.
    // This resets the custom unit to the p2p rate when the destination workspace changes,
    // because we want to first check if the p2p rate exists on the workspace.
    // If it doesn't exist - we'll show an error message to force the user to choose a valid rate from the workspace.
    useEffect(() => {
        if (!isMovingTransactionFromTrackExpense || !isFocused || !transactions || transactions?.length === 0) {
            return;
        }

        for (const transaction of transactions) {
            resetDraftTransactionsCustomUnit(transaction);
        }
    }, [isFocused, isMovingTransactionFromTrackExpense, transactions]);

    useEffect(() => {
        const isCategorizing = action === CONST.IOU.ACTION.CATEGORIZE;
        const isShareAction = action === CONST.IOU.ACTION.SHARE;
        if (isFocused && (isCategorizing || isShareAction)) {
            for (const transaction of dataRef.current.draftTransactions) {
                setMoneyRequestParticipants(transaction.transactionID, []);
            }
            numberOfParticipants.current = 0;
        }
    }, [isFocused, action]);

    const trackExpense = () => {
        const {
            selfDMReportID: dmReportID,
            selfDMReport: dmReport,
            draftTransactions: drafts,
            policyForMovingExpenses: movingPolicy,
            currentUserPersonalDetails: userDetails,
            isActivePolicyRequest: isActiveRequest,
            lastSelectedDistanceRates: distanceRates,
        } = dataRef.current;

        // If coming from the combined submit/track flow and the user proceeds to just track the expense,
        // we will use the track IOU type in the confirmation flow.
        if (!dmReportID) {
            return;
        }

        for (const transaction of drafts) {
            const rateID = DistanceRequestUtils.getCustomUnitRateID({
                reportID: dmReportID,
                isTrackDistanceExpense: isDistanceRequest(transaction),
                policy: movingPolicy,
                isPolicyExpenseChat: false,
                lastSelectedDistanceRates: distanceRates,
                expenseDate: transaction.created,
            });
            setCustomUnitRateID(transaction.transactionID, rateID, transaction, movingPolicy, false, personalPolicy?.outputCurrency);
            const shouldSetParticipantAutoAssignment = iouType === CONST.IOU.TYPE.CREATE;
            setMoneyRequestParticipantsFromReport(transaction.transactionID, dmReport, userDetails.accountID, shouldSetParticipantAutoAssignment ? isActiveRequest : false);
            setTransactionReport(transaction.transactionID, {reportID: CONST.REPORT.UNREPORTED_REPORT_ID}, true);
            setMoneyRequestVendor(transaction.transactionID, '', '');
        }
        const iouConfirmationPageRoute = ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, CONST.IOU.TYPE.TRACK, initialTransactionID, dmReportID);
        KeyboardUtils.dismissKeyboardAndExecute(() => {
            Navigation.setNavigationActionToMicrotaskQueue(() => {
                Navigation.goBack(iouConfirmationPageRoute, {compareParams: false});
            });
        });
    };

    // P2P chats don't support negative amounts. When a negative amount was entered before a participant was
    // selected (e.g. "Submit it to someone" from a self DM track expense), assigning it to a P2P participant
    // would fail at submit, so keep the expense on the self DM as a track expense — mirroring the guard in the
    // confirmation step's handleParticipantsAdded. This doesn't apply to an expense already bound to a policy
    // expense chat, which must stay on that workspace.
    const shouldKeepNegativeExpenseOnSelfDM = (firstParticipant: Participant | undefined) => {
        const currentTransaction = dataRef.current.initialTransaction;
        const isTransactionOnPolicyExpenseChat = currentTransaction?.participants?.some((participant) => participant?.isPolicyExpenseChat);
        return (currentTransaction?.amount ?? 0) < 0 && !isTransactionOnPolicyExpenseChat && isParticipantP2P(firstParticipant);
    };

    const addParticipant = (val: Participant[]) => {
        HttpUtils.cancelPendingRequests(READ_COMMANDS.SEARCH_FOR_REPORTS);

        const firstParticipant = val.at(0);

        if ((firstParticipant?.isSelfDM || shouldKeepNegativeExpenseOnSelfDM(firstParticipant)) && !isSplitRequest) {
            trackExpense();
            return;
        }

        // Block selecting a workspace with commuter exclusions before participants/workspace are committed.
        const selectedPolicyID =
            firstParticipant?.policyID ??
            (firstParticipant?.reportID
                ? getReportOrDraftReport({
                      reportID: firstParticipant.reportID,
                      reportDraft: dataRef.current.reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${firstParticipant.reportID}`] ?? {},
                  })?.policyID
                : undefined);
        if (blockDistanceRequestIfNeeded(selectedPolicyID)) {
            return;
        }

        const {allPolicies: policies, lastSelectedDistanceRates: distanceRates, draftTransactions: drafts, policyForMovingExpenses: movingPolicy} = dataRef.current;
        const firstParticipantReportID = val.at(0)?.reportID;
        const isPolicyExpenseChat = !!firstParticipant?.isPolicyExpenseChat;
        const policy = isPolicyExpenseChat && firstParticipant?.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${firstParticipant.policyID}`] : undefined;
        const isInvoice = iouType === CONST.IOU.TYPE.INVOICE;
        numberOfParticipants.current = val.length;

        // Use transactions array if available, otherwise use initialTransactionID directly
        // This handles the case where initialTransaction hasn't loaded yet but we still need to set participants
        if (drafts.length > 0) {
            for (const transaction of drafts) {
                // Vendors belong to a specific workspace, so clear the draft vendor when switching to a different workspace.
                if (transaction.participants?.at(0)?.policyID !== selectedPolicyID) {
                    setMoneyRequestVendor(transaction.transactionID, '', '');
                }
                setMoneyRequestParticipants(transaction.transactionID, val);
            }
        } else {
            // Fallback to using initialTransactionID directly when transaction object isn't loaded yet
            setMoneyRequestParticipants(initialTransactionID, val);
        }

        const isMovingToPolicyExpenseChat = isMovingTransactionFromTrackExpense && isPolicyExpenseChat;
        const destinationRates = isMovingToPolicyExpenseChat ? DistanceRequestUtils.getMileageRates(policy) : undefined;
        const shouldKeepTrackExpenseRate = (transaction: OnyxEntry<Transaction>) => {
            if (!isDistanceRequest(transaction)) {
                return true;
            }
            const currentRateID = transaction?.comment?.customUnit?.customUnitRateID;
            return !!currentRateID && !!destinationRates?.[currentRateID];
        };

        if (drafts.length > 0) {
            for (const transaction of drafts) {
                if (isMovingToPolicyExpenseChat && shouldKeepTrackExpenseRate(transaction)) {
                    continue;
                }
                let rateID;
                if (isMovingToPolicyExpenseChat) {
                    rateID = DistanceRequestUtils.getRateIDForMovedTrackExpense({
                        transaction,
                        policy,
                        policyForMovingExpenses: movingPolicy,
                        policies,
                        expenseDate: getCreated(transaction),
                        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                    });
                } else {
                    rateID = DistanceRequestUtils.getCustomUnitRateID({
                        reportID: firstParticipantReportID,
                        isPolicyExpenseChat,
                        policy,
                        lastSelectedDistanceRates: distanceRates,
                        expenseDate: transaction.created,
                    });
                }
                if (!rateID || (isMovingToPolicyExpenseChat && rateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID)) {
                    continue;
                }
                setCustomUnitRateID(transaction.transactionID, rateID, transaction, policy, false, personalPolicy?.outputCurrency);
            }
        } else if (!isMovingToPolicyExpenseChat) {
            // Fallback to using initialTransactionID directly
            const rateID = DistanceRequestUtils.getCustomUnitRateID({
                reportID: firstParticipantReportID,
                isPolicyExpenseChat,
                policy,
                lastSelectedDistanceRates: distanceRates,
            });
            // personalPolicyOutputCurrency is intentionally omitted: setCustomUnitRateID only resolves a (P2P) rate when a transaction is passed,
            // and no transaction is passed here, so the currency is never read.
            setCustomUnitRateID(initialTransactionID, rateID, undefined, policy, false, undefined);
        }

        // When multiple valid participants are selected, the reportID is generated at the end of the confirmation step.
        // So we are resetting selectedReportID ref to the reportID coming from params.
        // For invoices, a valid participant must have a login.

        const hasOneValidParticipant = iouType === CONST.IOU.TYPE.INVOICE && selectedReportID.current !== reportID ? val.filter((item) => !!item.login).length !== 1 : val.length !== 1;

        if (hasOneValidParticipant && !isInvoice) {
            selectedReportID.current = reportID;
            return;
        }

        // When a participant is selected, the reportID needs to be saved because that's the reportID that will be used in the confirmation step.
        // We use || to be sure that if the first participant doesn't have a reportID, we generate a new one.
        if (isInvoice) {
            selectedReportID.current = firstParticipantReportID && isInvoiceRoomWithID(firstParticipantReportID) ? firstParticipantReportID : generateReportID();
        } else {
            selectedReportID.current = firstParticipantReportID || generateReportID();
        }
    };

    const goToNextStep = (_value?: string, nextParticipants?: Participant[]) => {
        const {
            allPolicies: policies,
            draftTransactions: drafts,
            currentUserPersonalDetails: userDetails,
            introSelected: intro,
            participants: currentParticipants,
            initialTransaction: splitTransaction,
            policyForMovingExpenses: movingPolicy,
        } = dataRef.current;

        const isCategorizing = action === CONST.IOU.ACTION.CATEGORIZE;
        const isShareAction = action === CONST.IOU.ACTION.SHARE;

        // Prefer nextParticipants (passed directly from the selector callback) over currentParticipants
        // (last-rendered value from dataRef) because the Onyx write from addParticipant may not have
        // caused a re-render yet by the time goToNextStep is called.
        const effectiveParticipants = nextParticipants ?? currentParticipants;

        // ParticipantSearchResults.addSingleParticipant fires onFinish (this callback) right after onParticipantsAdded
        // for any non-self row. When the negative-amount P2P fallback in addParticipant already kept the expense on the
        // self DM as a track expense (and queued that navigation), skip the submit navigation here so it doesn't
        // override the track flow and land the user on a submit confirmation for the self-DM draft.
        if (!isSplitRequest && shouldKeepNegativeExpenseOnSelfDM(effectiveParticipants?.at(0))) {
            return;
        }

        const isPolicyExpenseChat = effectiveParticipants?.some((participant) => participant.isPolicyExpenseChat);
        if (iouType === CONST.IOU.TYPE.SPLIT && !isPolicyExpenseChat && splitTransaction?.amount && splitTransaction?.currency) {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Participant.accountID is optional, and filtering missing IDs requires changing split share key handling together
            const participantAccountIDs = effectiveParticipants?.map((participant) => participant.accountID) as number[];
            setSplitShares(splitTransaction, splitTransaction.amount, splitTransaction.currency, participantAccountIDs, userDetails.accountID, getCurrencyDecimals);
        }

        const newReportID = selectedReportID.current;
        const currentSelfDMReportID = dataRef.current.selfDMReportID;
        const transactionReportID = newReportID === currentSelfDMReportID ? CONST.REPORT.UNREPORTED_REPORT_ID : newReportID;
        const firstParticipant = effectiveParticipants?.at(0);

        for (const transaction of drafts) {
            // Check if the transaction's current reportID differs from what it should be
            const shouldUpdateTransactionReportID = transaction?.reportID !== transactionReportID;

            const tag = isMovingTransactionFromTrackExpense && transaction?.tag ? transaction?.tag : '';
            setMoneyRequestTag(transaction.transactionID, tag);
            const policy = isPolicyExpenseChat && firstParticipant?.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${firstParticipant.policyID}`] : undefined;
            const policyDistance = Object.values(policy?.customUnits ?? {}).find((customUnit) => customUnit.name === CONST.CUSTOM_UNITS.NAME_DISTANCE);
            const defaultCategory = isDistanceRequest(transaction) && policyDistance?.defaultCategory ? policyDistance?.defaultCategory : '';
            const category = isMovingTransactionFromTrackExpense ? (transaction?.category ?? '') : defaultCategory;
            setMoneyRequestCategory(transaction.transactionID, category, isMovingTransactionFromTrackExpense ? movingPolicy : undefined, isMovingTransactionFromTrackExpense);

            if (shouldUpdateTransactionReportID) {
                setTransactionReport(transaction.transactionID, {reportID: transactionReportID}, true);
            }
        }

        if ((isCategorizing || isShareAction) && numberOfParticipants.current === 0) {
            if (isRestrictedPolicyCreation) {
                showRestrictedPolicyCreationModal();
                return;
            }

            const email = userDetails.email ?? '';
            const lastWorkspaceNumber = lastWorkspaceNumberSelector(policies, email, userDetails.displayName, translate);
            const {expenseChatReportID, policyID, policyName} = createDraftWorkspace({
                introSelected: intro,
                workspaceName: generateDefaultWorkspaceName(email, userDetails.displayName, lastWorkspaceNumber, translate),
                currentUserAccountID: userDetails.accountID,
                currentUserEmail: email,
                currency: userDetails.localCurrencyCode ?? CONST.CURRENCY.USD,
            });
            for (const transaction of drafts) {
                setMoneyRequestParticipants(transaction.transactionID, [
                    {
                        selected: true,
                        accountID: 0,
                        isPolicyExpenseChat: true,
                        reportID: expenseChatReportID,
                        policyID,
                        searchText: policyName,
                    },
                ]);
            }
            Navigation.setNavigationActionToMicrotaskQueue(() => {
                if (isCategorizing) {
                    Navigation.navigate(
                        createDynamicRoute(
                            DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY.getRoute({action, iouType: CONST.IOU.TYPE.SUBMIT, transactionID: initialTransactionID, reportID: expenseChatReportID}),
                        ),
                    );
                } else {
                    Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, CONST.IOU.TYPE.SUBMIT, initialTransactionID, expenseChatReportID, undefined, true));
                }
            });
            return;
        }

        // Moving a tracked expense via "Send to someone"/"Submit it to someone" (SUBMIT) or "Share with accountant" (SHARE)
        // replaces the picker in the RHP stack, so the confirmation page needs an explicit backTo to return to it. Without it,
        // back falls through to navigateToStartMoneyRequestStep, which dismisses the whole RHP to the report. CATEGORIZE is
        // excluded because it routes through the category step, which carries its own back path. See #99145.
        const shouldReturnToParticipantPicker = isMovingTransactionFromTrackExpense && !isCategorizing;

        // For SUBMIT we reconstruct the backTo rather than snapshotting Navigation.getActiveRoute(): pinning the picker's
        // writable-report guard (its reportID param) to the persistent self DM keeps back writable after goToNextStep moves the
        // draft off the source report, and carrying isWorkspacesOnly and shouldExcludeWorkspaces keeps the employer and friend pickers filtered on
        // back (a positive transaction cannot re-infer that). The base path stays the report the user was viewing (reportID) so
        // back does not swap the visible report. If the self DM is unresolved (cold start) we fall back to the active route. See
        // #99371. SHARE always uses the active route because it routes back through the accountant step, not the picker.
        let participantPickerBackTo: string | undefined;
        if (shouldReturnToParticipantPicker) {
            if (isShareAction || !currentSelfDMReportID) {
                participantPickerBackTo = Navigation.getActiveRoute();
            } else {
                participantPickerBackTo = createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                        action,
                        iouType: CONST.IOU.TYPE.SUBMIT,
                        transactionID: initialTransactionID,
                        reportID: currentSelfDMReportID,
                        isWorkspacesOnly,
                        shouldExcludeWorkspaces,
                    }),
                    ROUTES.REPORT_WITH_ID.getRoute(reportID),
                );
            }
        }

        const iouConfirmationPageRoute = ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(
            action,
            iouType === CONST.IOU.TYPE.CREATE || iouType === CONST.IOU.TYPE.TRACK ? CONST.IOU.TYPE.SUBMIT : iouType,
            initialTransactionID,
            newReportID,
            undefined,
            undefined,
            participantPickerBackTo,
        );

        const route = isCategorizing
            ? createDynamicRoute(
                  DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY.getRoute({action, iouType, transactionID: initialTransactionID, reportID: selectedReportID.current || reportID}),
                  iouConfirmationPageRoute,
              )
            : iouConfirmationPageRoute;

        KeyboardUtils.dismissKeyboardAndExecute(() => {
            // We wrap navigation in setNavigationActionToMicrotaskQueue so that data loading in Onyx and navigation do not occur simultaneously, which resets the amount to 0.
            // More information can be found here: https://github.com/Expensify/App/issues/73728
            Navigation.setNavigationActionToMicrotaskQueue(() => {
                Navigation.goBack(route, {compareParams: false});
            });
        });
    };

    return {addParticipant, goToNextStep};
}

export default useParticipantSubmission;
export type {UseParticipantSubmissionParams};
