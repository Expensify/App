import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {IOUAction, IOURequestType, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {OnyxInputOrEntry, Policy, Report, ReportAction, ReportNameValuePairs, Rule, Transaction} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import createDynamicRoute from './Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from './Navigation/Navigation';
import {isGroupPolicy} from './PolicyUtils';
import {getOriginalMessage} from './ReportActionMessageUtils';
import {isMoneyRequestAction} from './ReportActionTypeGuards';
import {canAddTransaction, generateReportID, getChatByParticipants, isArchivedReport, isSelfDM, shouldEnableNegative, willScanRequestCreateNewReport} from './ReportUtils';
import {endSpan, getSpan, startSpan} from './telemetry/activeSpans';
import {getTagArrayFromName, hasRoute, isDistanceRequest, isScanRequest} from './TransactionUtils';

function navigateToStartMoneyRequestStep(requestType: IOURequestType, iouType: IOUType, transactionID: string, reportID: string, iouAction?: IOUAction, backToReport?: string): void {
    if (iouAction === CONST.IOU.ACTION.CATEGORIZE || iouAction === CONST.IOU.ACTION.SUBMIT || iouAction === CONST.IOU.ACTION.SHARE) {
        Navigation.goBack();
        return;
    }
    // If the participants were automatically added to the transaction, then the user needs taken back to the starting step
    switch (requestType) {
        case CONST.IOU.REQUEST_TYPE.DISTANCE:
            Navigation.goBack(ROUTES.MONEY_REQUEST_CREATE_TAB_DISTANCE.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
        case CONST.IOU.REQUEST_TYPE.DISTANCE_MAP:
            Navigation.goBack(ROUTES.DISTANCE_REQUEST_CREATE_TAB_MAP.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
        case CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL:
            Navigation.goBack(ROUTES.DISTANCE_REQUEST_CREATE_TAB_MANUAL.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
        case CONST.IOU.REQUEST_TYPE.DISTANCE_GPS:
            Navigation.goBack(ROUTES.DISTANCE_REQUEST_CREATE_TAB_GPS.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
        case CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER:
            Navigation.goBack(ROUTES.DISTANCE_REQUEST_CREATE_TAB_ODOMETER.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
        case CONST.IOU.REQUEST_TYPE.SCAN:
            Navigation.goBack(ROUTES.MONEY_REQUEST_CREATE_TAB_SCAN.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
        case CONST.IOU.REQUEST_TYPE.TIME:
            Navigation.goBack(ROUTES.MONEY_REQUEST_CREATE_TAB_TIME.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
        default:
            Navigation.goBack(ROUTES.MONEY_REQUEST_CREATE_TAB_MANUAL.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport), {compareParams: false});
            break;
    }
}

/**
 * `request` and `send` are deprecated OldDot aliases of `submit` and `pay`. This resolves an
 * alias to the type NewDot actually renders before building a route with it.
 */
function getNonDeprecatedIOUType(iouType: IOUType): IOUType {
    switch (iouType) {
        case CONST.IOU.TYPE.REQUEST:
            return CONST.IOU.TYPE.SUBMIT;
        case CONST.IOU.TYPE.SEND:
            return CONST.IOU.TYPE.PAY;
        default:
            return iouType;
    }
}

function navigateToParticipantPage(iouType: ValueOf<typeof CONST.IOU.TYPE>, transactionID: string, reportID: string) {
    const navigationIOUType = getNonDeprecatedIOUType(iouType);

    // The base is explicit because the picker can be opened from a create tab, the Inbox or Search drop zone.
    Navigation.navigate(
        createDynamicRoute(
            DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({action: CONST.IOU.ACTION.CREATE, iouType: navigationIOUType, transactionID, reportID}),
            ROUTES.MONEY_REQUEST_CREATE.getRoute(CONST.IOU.ACTION.CREATE, navigationIOUType, transactionID, reportID),
        ),
    );
}

/**
 * Calculates the amount per split.
 *
 * @param numberOfSplits - Number of splits EXCLUDING the remainder holder ("default user").
 * @param total - IOU total amount in backend format (cents, no matter the currency)
 * @param currency - Used to know how many decimal places are valid when splitting the total
 * @param isDefaultUser - Whether we are calculating the amount for the remainder holder
 * @param useFloorToLastRounding - `false` (legacy behavior) or `true` to floor all and put full remainder on the default user
 * @param getCurrencyDecimals - Currency lookup supplied by React consumers.
 */
function calculateAmount(
    numberOfSplits: number,
    total: number,
    currency: string,
    isDefaultUser: boolean,
    useFloorToLastRounding: boolean,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): number {
    // Since the backend can maximum store 2 decimal places, any currency with more than 2 decimals
    // has to be capped to 2 decimal places
    const currencyUnit = Math.min(100, 10 ** getCurrencyDecimals(currency));
    const totalInCurrencySubunit = (total / 100) * currencyUnit;
    const totalParticipants = numberOfSplits + 1;

    // New optional mode
    if (useFloorToLastRounding) {
        // For positive totals, floor for everyone and add the full remainder to the default user
        // For negative totals, do the inverse of above and round up using Math.ceil to calculate the base share
        const baseShareSubunit = totalInCurrencySubunit >= 0 ? Math.floor(totalInCurrencySubunit / totalParticipants) : Math.ceil(totalInCurrencySubunit / totalParticipants);
        const remainderSubunit = totalInCurrencySubunit - baseShareSubunit * totalParticipants;

        const subunitAmount = baseShareSubunit + (isDefaultUser ? remainderSubunit : 0);
        return Math.round((subunitAmount * 100) / currencyUnit);
    }

    // Legacy behavior (backwards compatible): round equally and adjust default user by +/- difference
    const amountPerPerson = Math.round(totalInCurrencySubunit / totalParticipants);
    let finalAmount = amountPerPerson;
    if (isDefaultUser) {
        const sumAmount = amountPerPerson * totalParticipants;
        const difference = totalInCurrencySubunit - sumAmount;
        finalAmount = totalInCurrencySubunit !== sumAmount ? amountPerPerson + difference : amountPerPerson;
    }
    return Math.round((finalAmount * 100) / currencyUnit);
}

/**
 * Calculate a split amount in backend cents from a percentage of the original amount.
 * - Supports negative percentages (for cases where someone owes money back to the group)
 * - Preserves decimal precision in percentage (supports 0.1 precision)
 * - Handles all sign combinations: positive/negative amounts with positive/negative percentages
 */
function calculateSplitAmountFromPercentage(totalInCents: number, percentage: number): number {
    // Calculate directly without clamping to support negative percentages
    // This naturally handles all sign combinations:
    // - Positive total × Positive % = Positive split (normal expense share)
    // - Positive total × Negative % = Negative split (person owes money back)
    // - Negative total × Positive % = Negative split (person gets refund share)
    // - Negative total × Negative % = Positive split (person owes money on a refund)
    const amount = Math.round((totalInCents * percentage) / 100);
    // Return 0 for zero amounts to avoid -0
    if (amount === 0) {
        return 0;
    }
    return amount;
}

/**
 * Given a list of split amounts (in backend cents) and the original total amount, calculate display percentages
 * for each split so that:
 * - Each row is a percentage of the original total with one decimal place (0.1 precision)
 * - Equal amounts ALWAYS have equal percentages
 * - The remainder needed to reach 100% goes to the last item (which should be the largest)
 * - When the sum of split amounts does not match the original total (over/under splits), percentages still reflect
 *   each amount as a percentage of the original total and may sum to something other than 100
 * - Preserves the sign of amounts (negative amounts result in negative percentages)
 */
function calculateSplitPercentagesFromAmounts(amountsInCents: number[], totalInCents: number): number[] {
    const totalAbs = Math.abs(totalInCents);

    if (totalAbs <= 0 || amountsInCents.length === 0) {
        return amountsInCents.map(() => 0);
    }

    // Helper functions for decimal precision
    const roundToOneDecimal = (value: number): number => Math.round(value * 10) / 10;
    const floorToOneDecimal = (value: number): number => Math.floor(value * 10) / 10;

    // Calculate percentages based on the relationship between amount sign and total sign
    // When they match (both positive or both negative), show positive percentage
    // When they differ, show negative percentage
    const percentages = amountsInCents.map((amount) => {
        if (totalAbs === 0) {
            return 0;
        }
        let percentage = (amount / totalAbs) * 100;
        // Flip sign if original total is negative (so user sees intuitive percentages)

        if (totalInCents < 0) {
            percentage = -percentage;
        }

        // For negative percentages, floor towards zero (Math.ceil for negative numbers)
        return percentage < 0 ? Math.ceil(percentage * 10) / 10 : floorToOneDecimal(percentage);
    });

    // For remainder calculation, we need to work with absolute values to ensure equal amounts get equal percentages
    const amountsAbs = amountsInCents.map((amount) => Math.abs(amount ?? 0));
    const amountsTotal = amountsAbs.reduce((sum, curr) => sum + curr, 0);

    // If the split amounts don't add up to the original total, return percentages as-is
    // (the sum may not be 100, but that's expected when there's a validation error)
    if (amountsTotal !== totalAbs) {
        return percentages;
    }

    // Calculate remainder based on absolute sum and add it to the LAST item with MAXIMUM absolute amount
    const sumOfAbsPercentages = roundToOneDecimal(percentages.map(Math.abs).reduce((sum, current) => sum + current, 0));
    const remainder = roundToOneDecimal(100 - sumOfAbsPercentages);

    if (remainder <= 0) {
        return percentages;
    }

    // Add remainder to the last item with the MAXIMUM absolute amount
    // This ensures 0-amount splits stay at 0%
    const maxAmount = Math.max(...amountsAbs);
    let lastMaxIndex = amountsAbs.length - 1; // fallback to last
    for (let i = 0; i < amountsAbs.length; i += 1) {
        if (amountsAbs.at(i) === maxAmount) {
            lastMaxIndex = i;
        }
    }

    const adjustedPercentages = [...percentages];
    const currentPercentage = adjustedPercentages.at(lastMaxIndex) ?? 0;

    // Add remainder with the same sign as the current percentage
    adjustedPercentages[lastMaxIndex] = roundToOneDecimal(currentPercentage + (currentPercentage < 0 ? -remainder : remainder));

    return adjustedPercentages;
}

/**
 * The owner of the IOU report is the account who is owed money and the manager is the one who owes money!
 * In case the owner/manager swap, we need to update the owner of the IOU report and the report total, since it is always positive.
 * For example: if user1 owes user2 $10, then we have: {ownerAccountID: user2, managerID: user1, total: $10 (a positive amount, owed to user2)}
 * If user1 requests $17 from user2, then we have: {ownerAccountID: user1, managerID: user2, total: $7 (still a positive amount, but now owed to user1)}
 *
 * @param isDeleting - whether the user is deleting the expense
 * @param isUpdating - whether the user is updating the expense
 */
function updateIOUOwnerAndTotal<TReport extends OnyxInputOrEntry<Report>>(
    iouReport: TReport,
    actorAccountID: number,
    amount: number,
    currency: string,
    isDeleting = false,
    isUpdating = false,
    isOnHold = false,
    unHeldAmount = amount,
): TReport {
    // For the update case, we have calculated the diff amount in the calculateDiffAmount function so there is no need to compare currencies here
    if ((currency !== iouReport?.currency && !isUpdating) || !iouReport) {
        return iouReport;
    }

    // Make a copy so we don't mutate the original object
    const iouReportUpdate = {...iouReport};

    // Let us ensure a valid value before updating the total amount.
    iouReportUpdate.total = iouReportUpdate.total ?? 0;
    iouReportUpdate.unheldTotal = iouReportUpdate.unheldTotal ?? 0;
    // IOU reports have no non-reimbursable transactions, so reimbursableTotal mirrors total optimistically.
    iouReportUpdate.reimbursableTotal = iouReportUpdate.reimbursableTotal ?? iouReportUpdate.total;
    iouReportUpdate.unheldReimbursableTotal = iouReportUpdate.unheldReimbursableTotal ?? iouReportUpdate.unheldTotal;

    if (actorAccountID === iouReport.ownerAccountID) {
        iouReportUpdate.total += isDeleting ? -amount : amount;
        iouReportUpdate.reimbursableTotal += isDeleting ? -amount : amount;
        if (!isOnHold) {
            iouReportUpdate.unheldTotal += isDeleting ? -unHeldAmount : unHeldAmount;
            iouReportUpdate.unheldReimbursableTotal += isDeleting ? -unHeldAmount : unHeldAmount;
        }
    } else {
        iouReportUpdate.total += isDeleting ? amount : -amount;
        iouReportUpdate.reimbursableTotal += isDeleting ? amount : -amount;
        if (!isOnHold) {
            iouReportUpdate.unheldTotal += isDeleting ? unHeldAmount : -unHeldAmount;
            iouReportUpdate.unheldReimbursableTotal += isDeleting ? unHeldAmount : -unHeldAmount;
        }
    }

    if (iouReportUpdate.total < 0) {
        // The total sign has changed and hence we need to flip the manager and owner of the report.
        iouReportUpdate.ownerAccountID = iouReport.managerID;
        iouReportUpdate.managerID = iouReport.ownerAccountID;
        iouReportUpdate.total = -iouReportUpdate.total;
        iouReportUpdate.unheldTotal = -iouReportUpdate.unheldTotal;
        iouReportUpdate.reimbursableTotal = -iouReportUpdate.reimbursableTotal;
        iouReportUpdate.unheldReimbursableTotal = -iouReportUpdate.unheldReimbursableTotal;
    }

    return iouReportUpdate;
}

/**
 * Checks if the iou type is one of request, send, invoice or split.
 */
function isValidMoneyRequestType(iouType: string): boolean {
    const moneyRequestType: string[] = [
        CONST.IOU.TYPE.REQUEST,
        CONST.IOU.TYPE.SUBMIT,
        CONST.IOU.TYPE.SPLIT,
        CONST.IOU.TYPE.SPLIT_EXPENSE,
        CONST.IOU.TYPE.SEND,
        CONST.IOU.TYPE.PAY,
        CONST.IOU.TYPE.TRACK,
        CONST.IOU.TYPE.INVOICE,
        CONST.IOU.TYPE.CREATE,
    ];

    return moneyRequestType.includes(iouType);
}

/**
 * Inserts a newly selected tag into the already existing tags like a string
 *
 * @param transactionTags - currently selected tags for a report
 * @param tag - a newly selected tag, that should be added to the transactionTags
 * @param tagIndex - the index of a tag list
 * @param hasMultipleTagLists - whether the policy has multiple levels tag
 * @param tagListCount - the policy's current number of tag lists. When positive, values for tag lists the policy no longer has are dropped.
 * @returns
 */
function insertTagIntoTransactionTagsString(transactionTags: string, tag: string, tagIndex: number, hasMultipleTagLists: boolean, tagListCount?: number): string {
    if (!hasMultipleTagLists) {
        return tag;
    }

    const tagArray = transactionTags ? getTagArrayFromName(transactionTags) : [];
    tagArray[tagIndex] = tag;

    // A removed tag list leaves its value in the stored string, which keeps the "Tag no longer valid" violation on the expense
    if (tagListCount && tagListCount > 0 && tagArray.length > tagListCount) {
        tagArray.length = tagListCount;
    }

    // Fill any sparse slots created when tagIndex > tagArray.length
    for (let i = 0; i < tagArray.length; i++) {
        if (tagArray.at(i) === undefined) {
            tagArray[i] = '';
        }
    }

    while (tagArray.length > 0 && !tagArray.at(-1)) {
        tagArray.pop();
    }

    return tagArray.map((tagItem) => tagItem.trim()).join(CONST.COLON);
}

function isMovingTransactionFromTrackExpense(action?: IOUAction) {
    if (action === CONST.IOU.ACTION.SUBMIT || action === CONST.IOU.ACTION.SHARE || action === CONST.IOU.ACTION.CATEGORIZE) {
        return true;
    }

    return false;
}

function shouldShowReceiptEmptyState(iouType: IOUType, action: IOUAction, policy: OnyxInputOrEntry<Policy>, isPerDiemRequest: boolean) {
    // Determine when to show the receipt empty state:
    // - Show for pay, submit or track expense types
    // - Hide for per diem requests
    // - Hide when submitting a track expense to a non-paid group policy (personal users)
    return (
        (iouType === CONST.IOU.TYPE.SUBMIT || iouType === CONST.IOU.TYPE.TRACK || iouType === CONST.IOU.TYPE.PAY || iouType === CONST.IOU.TYPE.CREATE) &&
        !isPerDiemRequest &&
        (!isMovingTransactionFromTrackExpense(action) || isGroupPolicy(policy))
    );
}

// From global create or a track expense, per diem enablement on any active policy is enough to show the tab -
// rates load lazily and may be absent right after a cache clear, so visibility must not gate on them.
function shouldShowPerDiemTabOption(iouType: IOUType, isFromGlobalCreate: boolean, hasCurrentPolicyPerDiemEnabled: boolean, doesPerDiemPolicyExist: boolean): boolean {
    if (iouType === CONST.IOU.TYPE.SPLIT) {
        return false;
    }
    const hasCurrentPolicyPerDiem = !isFromGlobalCreate && hasCurrentPolicyPerDiemEnabled;
    const hasAnyPolicyPerDiem = (iouType === CONST.IOU.TYPE.TRACK || isFromGlobalCreate) && doesPerDiemPolicyExist;
    return hasCurrentPolicyPerDiem || hasAnyPolicyPerDiem;
}

function shouldUseTransactionDraft(action: IOUAction | undefined, type?: IOUType) {
    return action === CONST.IOU.ACTION.CREATE || type === CONST.IOU.TYPE.SPLIT_EXPENSE || isMovingTransactionFromTrackExpense(action);
}

/**
 * Whether the report list offers None, which leaves the expense off any report. Only an expense being created can start
 * without one, and a per diem or time expense only exists on a workspace.
 */
function canLeaveExpenseUnreported(action: IOUAction | undefined, iouType: IOUType, isPerDiemRequest: boolean, isTimeRequest: boolean): boolean {
    const isTypeWithoutReport = iouType === CONST.IOU.TYPE.SUBMIT || iouType === CONST.IOU.TYPE.CREATE || iouType === CONST.IOU.TYPE.TRACK;
    return action === CONST.IOU.ACTION.CREATE && isTypeWithoutReport && !isPerDiemRequest && !isTimeRequest;
}

type CanCreateReportForExpenseParams = {
    /** Workspace a new report would be made on, from `usePolicyForMovingExpenses` */
    policyForMovingExpensesID: string | undefined;

    /** Whether the user has to pick that workspace first, from `usePolicyForMovingExpenses` */
    shouldSelectPolicy: boolean;

    isPerDiemRequest: boolean;
    isUnreportedManagedCardTransaction: boolean;
};

/**
 * Whether the report list offers a new report, which needs a workspace to make it on. A per diem expense makes it on its
 * own workspace, and the server picks one for a managed card expense.
 */
function canCreateReportForExpense({policyForMovingExpensesID, shouldSelectPolicy, isPerDiemRequest, isUnreportedManagedCardTransaction}: CanCreateReportForExpenseParams): boolean {
    return !!policyForMovingExpensesID || shouldSelectPolicy || isPerDiemRequest || isUnreportedManagedCardTransaction;
}

function navigateToConfirmationPage(
    iouType: IOUType,
    transactionID: string,
    reportID: string,
    backToReport: string | undefined,
    shouldNavigateToSubmit = false,
    reportIDParam: string | undefined = undefined,
    fromManualDistanceRequest = false,
) {
    endSpan(CONST.TELEMETRY.SPAN_SCAN_PROCESS_AND_NAVIGATE);
    startSpan(CONST.TELEMETRY.SPAN_CONFIRMATION_MOUNT, {
        name: CONST.TELEMETRY.SPAN_CONFIRMATION_MOUNT,
        op: CONST.TELEMETRY.SPAN_CONFIRMATION_MOUNT,
        parentSpan: getSpan(CONST.TELEMETRY.SPAN_SHUTTER_TO_CONFIRMATION) ?? getSpan(CONST.TELEMETRY.SPAN_ODOMETER_TO_CONFIRMATION),
    });
    switch (iouType) {
        case CONST.IOU.TYPE.REQUEST:
            Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, transactionID, reportID, backToReport));
            break;
        case CONST.IOU.TYPE.CREATE:
            Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, transactionID, reportIDParam || reportID, backToReport));
            break;
        case CONST.IOU.TYPE.SEND:
            if (fromManualDistanceRequest) {
                Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, iouType, transactionID, reportID, backToReport));
            } else {
                Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.PAY, transactionID, reportID));
            }
            break;
        default:
            Navigation.navigate(
                ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(
                    CONST.IOU.ACTION.CREATE,
                    shouldNavigateToSubmit ? CONST.IOU.TYPE.SUBMIT : iouType,
                    transactionID,
                    reportIDParam || reportID,
                    backToReport,
                ),
            );
    }
}

/**
 * Get the existing transaction ID from a linked tracked expense report action.
 * This is used when moving a transaction from track expense to submit.
 */
function getExistingTransactionID(linkedTrackedExpenseReportAction: ReportAction | undefined): string | undefined {
    if (!linkedTrackedExpenseReportAction || !isMoneyRequestAction(linkedTrackedExpenseReportAction)) {
        return undefined;
    }
    return getOriginalMessage(linkedTrackedExpenseReportAction)?.IOUTransactionID;
}

/**
 * Resolve the `reimbursable` value a brand new expense should be created with.
 *
 * `defaultReimbursable` is optional on the policy blob and an absent value means "reimbursable",
 * which is what the backend assumes too. The policy default, locked or not, only applies when the policy
 * is where the expense goes (its policy expense chat, or a track expense). `policy` can be an unrelated
 * workspace - for example the policy for moving expenses when an unreported expense is submitted to a
 * P2P participant - and that workspace's rules must not leak into the P2P expense.
 */
function getDefaultReimbursableForPolicy({
    policy,
    isPolicyExpenseChat,
    isCreatingTrackExpense,
}: {
    policy: OnyxEntry<Policy>;
    isPolicyExpenseChat: boolean;
    isCreatingTrackExpense: boolean;
}): boolean {
    return (isPolicyExpenseChat && isGroupPolicy(policy)) || isCreatingTrackExpense ? (policy?.defaultReimbursable ?? true) : true;
}

function calculateDefaultReimbursable({
    iouType,
    policy,
    policyForMovingExpenses,
    participant,
    transactionReportID,
}: {
    iouType: ValueOf<typeof CONST.IOU.TYPE>;
    policy?: OnyxEntry<Policy>;
    policyForMovingExpenses?: OnyxEntry<Policy>;
    participant?: Participant;
    transactionReportID?: string;
}): boolean {
    const isCreatingTrackExpense = iouType === CONST.IOU.TYPE.TRACK;
    const isUnreported = transactionReportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const isPolicyExpenseChat = !!participant?.isPolicyExpenseChat;
    const reportPolicy = isCreatingTrackExpense || isUnreported ? policyForMovingExpenses : policy;
    return getDefaultReimbursableForPolicy({policy: reportPolicy, isPolicyExpenseChat, isCreatingTrackExpense});
}

function getInitialPerDiemTargetReport(
    report: OnyxEntry<Report>,
    selfDMReport: OnyxEntry<Report>,
    iouType: IOUType,
    defaultExpensePolicy: OnyxEntry<Pick<Policy, 'autoReporting'>>,
    personalPolicy: OnyxEntry<Pick<Policy, 'autoReporting'>>,
    isFromGlobalCreate: boolean,
): {
    targetReport: OnyxEntry<Report>;
    targetIouType: IOUType;
    transactionReportID: string | undefined;
} {
    let targetReport = report;
    let targetIouType = iouType;

    if (isFromGlobalCreate) {
        const shouldAutoReport = !!defaultExpensePolicy?.autoReporting || !!personalPolicy?.autoReporting;
        if (!shouldAutoReport) {
            targetReport = selfDMReport;
        }
    }

    if (targetIouType === CONST.IOU.TYPE.TRACK) {
        targetReport = selfDMReport;
    }

    const transactionReportID = isSelfDM(targetReport) ? CONST.REPORT.UNREPORTED_REPORT_ID : targetReport?.reportID;
    if (transactionReportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        targetIouType = CONST.IOU.TYPE.TRACK;
    }

    return {targetReport, targetIouType, transactionReportID};
}

/**
 * Resolves the chat report ID for navigation, generating an optimistic ID if no existing chat is found.
 */
function resolveOptimisticChatReportID(participantAccountIDs: number[], existingReport?: OnyxInputOrEntry<Report>, optimisticChatReportID?: string) {
    const existingChat = existingReport?.reportID ? existingReport : getChatByParticipants(participantAccountIDs);
    if (existingChat?.reportID) {
        return {optimisticChatReportID: undefined, chatReportID: existingChat.reportID};
    }

    const chatReportID = optimisticChatReportID ?? generateReportID();
    return {optimisticChatReportID: chatReportID, chatReportID};
}

/** Returns `transactionReportID` if the participant isn't a workspace and has no existing chat, so the ID can be reused for their new chat report; otherwise undefined. */
function getReusableP2PReportID(participant: Participant, transactionReportID: string | undefined): string | undefined {
    const isBrandNewP2PRecipient = !participant.isPolicyExpenseChat && !participant.reportID;
    return isBrandNewP2PRecipient && !!transactionReportID && transactionReportID !== CONST.REPORT.UNREPORTED_REPORT_ID ? transactionReportID : undefined;
}

/**
 * Whether the participant picker for this transaction should be restricted to workspaces only.
 * A negative amount (or a distance request with zero quantity) implies money is owed *to* the
 * current user, so only a workspace can be the counterparty — not an individual user.
 * Scan requests are excluded because the amount isn't known until after SmartScan completes.
 */
function getIsWorkspacesOnlyForTransaction(transaction: OnyxEntry<Transaction>, iouRequestType: IOURequestType): boolean {
    if (isDistanceRequest(transaction)) {
        if (!hasRoute(transaction, true)) {
            return false;
        }
        return transaction?.comment?.customUnit?.quantity === 0;
    }

    if (iouRequestType === CONST.IOU.REQUEST_TYPE.SCAN) {
        return false;
    }

    return transaction?.amount !== undefined && transaction?.amount !== null && transaction?.amount < 0;
}

/**
 * Whether a report carries a real workspace policy. The self-DM / personal report uses the placeholder
 * `CONST.POLICY.ID_FAKE` ('_FAKE_') policyID, which is truthy and would otherwise pass naive `report?.policyID`
 * checks. Money-request policy resolution must treat it as "no real policy" so a placeholder/stale route report
 * (e.g. the self-DM a submissions-disabled workspace flow is seeded onto) does not shadow the selected workspace
 * chat's real policy when picking which report to derive the policyID from. See #96576.
 */
function reportHasRealPolicy(report: OnyxEntry<Report>): boolean {
    return !!report?.policyID && report.policyID !== CONST.POLICY.ID_FAKE;
}

/**
 * Picks which report a money-request page should derive its policyID from. Candidates are passed in preference order
 * (usually route report, then transaction report, then participant report): the first one carrying a real workspace
 * policy wins, so a placeholder/stale candidate can't shadow a real one (see `reportHasRealPolicy`). When none has a
 * real policy the first defined candidate is returned, preserving each page's original fallback behavior.
 */
function pickReportForPolicy(...reports: Array<OnyxEntry<Report>>): OnyxEntry<Report> {
    return reports.find((report) => reportHasRealPolicy(report)) ?? reports.find((report) => !!report);
}

/** The policyID of the workspace the user explicitly picked for this expense, taken from the transaction participants. */
function getSelectedWorkspacePolicyID(transaction: OnyxEntry<Transaction>, action: IOUAction): string | undefined {
    if (action === CONST.IOU.ACTION.EDIT) {
        return undefined;
    }

    return transaction?.participants?.find((participant) => participant?.isSender)?.policyID ?? transaction?.participants?.find((participant) => participant?.isPolicyExpenseChat)?.policyID;
}

/** Resolves which Report should receive a money-request: the picked transaction report when usable, undefined to force a new optimistic IOU, otherwise the route report. */
function resolveReportForMoneyRequest({
    transaction,
    transactionReport,
    transactionReportManagerLogin,
    routeReport,
    reportNameValuePair,
    rules,
}: {
    transaction: OnyxEntry<Transaction>;
    transactionReport: OnyxEntry<Report>;
    transactionReportManagerLogin: string | undefined;
    routeReport: OnyxEntry<Report>;
    reportNameValuePair: OnyxInputOrEntry<ReportNameValuePairs>;
    rules: OnyxCollection<Rule>;
}): OnyxEntry<Report> {
    if (transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        return undefined;
    }
    const canUseTransactionReport = canAddTransaction(transactionReport, transactionReportManagerLogin, rules, isArchivedReport(reportNameValuePair), false);
    const shouldUseTransactionReport = !!transactionReport && (canUseTransactionReport || !routeReport);
    if (shouldUseTransactionReport) {
        return transactionReport;
    }
    const isTransactionReportDifferentFromRoute = !!transaction?.reportID && !!routeReport?.reportID && transaction.reportID !== routeReport.reportID;
    if (isTransactionReportDifferentFromRoute) {
        return undefined;
    }
    return routeReport;
}

/**
 * Check whether a money-request participant represents a P2P chat (i.e. another user, not a
 * policy-expense chat and not a self DM).
 */
function isParticipantP2P(participant: {accountID?: number; isPolicyExpenseChat?: boolean; isSelfDM?: boolean} | undefined): boolean {
    return !!(participant?.accountID && !participant.isPolicyExpenseChat && !participant.isSelfDM);
}

/**
 * A participant points at the current user's self-DM when it carries the self-DM flag, or — for flows that seed the
 * raw account before the flag is set (e.g. the new manual expense flow, which skips the iouType -> TRACK conversion) —
 * when it resolves to the current user. Workspace (policy expense chat) and sender (invoice) participants are excluded.
 */
function isSelfDMParticipant(participant: Participant | undefined, currentUserAccountID: number | undefined): boolean {
    if (!participant || participant.isSender || participant.isPolicyExpenseChat) {
        return false;
    }
    return participant.isSelfDM === true || (!!currentUserAccountID && participant.accountID === currentUserAccountID);
}

/**
 * Whether the expense is addressed 1:1 to another user (a P2P IOU). P2P chats don't support negative amounts, so the
 * amount input and the confirmation validation both rely on this. Unlike `isParticipantP2P`, it also excludes a raw
 * current-user participant (self-DM seeded before the flag is set) and an invoice sender.
 */
function isP2PRecipient(participant: Participant | undefined, currentUserAccountID: number | undefined): boolean {
    return isParticipantP2P(participant) && !isSelfDMParticipant(participant, currentUserAccountID);
}

/**
 * Whether the amount of an expense being created may be negative. The route report doesn't reflect a recipient picked
 * from the confirmation page's "To" field, so a 1:1 recipient is read from the participants.
 */
function canEnterNegativeAmount(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    iouType: IOUType,
    participants: Participant[] | undefined,
    currentUserAccountID: number | undefined,
): boolean {
    return shouldEnableNegative(report, policy, iouType, participants) && !isP2PRecipient(participants?.at(0), currentUserAccountID);
}

/**
 * An expense targets the current user's self-DM (and therefore must be tracked rather than requested) when it has a
 * single selected participant that resolves to the current user's self-DM. SPLIT/INVOICE/PAY are never self-DM
 * destinations. This is the single source of truth shared by the confirmation step (to resolve the destination report)
 * and the submission hook (to route through trackExpense), so both stay in sync.
 */
function isSelfDMSoleDestination(participants: Participant[], iouType: IOUType, currentUserAccountID: number | undefined): boolean {
    if (iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.INVOICE || iouType === CONST.IOU.TYPE.PAY) {
        return false;
    }
    const selectedParticipants = participants.filter((participant) => participant.selected);
    const soleSelectedParticipant = selectedParticipants.length === 1 ? selectedParticipants.at(0) : undefined;
    return isSelfDMParticipant(soleSelectedParticipant, currentUserAccountID);
}

/**
 * Whether an expense that is still being created is headed to the self DM, where it is saved off any report. A draft
 * says so with the unreported report ID once the user picks None or themselves as the recipient, but one started in
 * the self DM chat keeps that chat's ID, so the recipient is what tells. The Report row and its list go by this, so
 * they treat the expense the same however it got there.
 */
function isDraftExpenseOnSelfDM(action: IOUAction | undefined, iouType: IOUType, participants: Participant[] | undefined, currentUserAccountID: number | undefined): boolean {
    return action === CONST.IOU.ACTION.CREATE && isSelfDMSoleDestination(participants ?? [], iouType, currentUserAccountID);
}

/**
 * Single source of truth for whether a LOOKING_AROUND user's self-DM create routes to Spend > Expenses (Search).
 * Suppressed offline because Search reads a server-populated snapshot that can't load offline (would render empty),
 * so offline these users fall back to the self-DM (Personal Space) landing. Every create path calls this so the
 * pre-mount / dismiss / final-landing decisions can't disagree.
 */
function isLookingAroundSearchRoutingActive(isLookingAroundUser: boolean | undefined, isOffline: boolean | undefined): boolean {
    return !!isLookingAroundUser && !isOffline;
}

/**
 * Resolves the reportID that should be set on the transaction draft for
 * global-create flows with default participants. Returns undefined when
 * no early set is needed (non-global-create or empty participants).
 */
function resolveEarlyReportID(isFromGlobalCreate: boolean, participants: Participant[] | undefined): string | undefined {
    if (!isFromGlobalCreate || !participants || participants.length === 0) {
        return undefined;
    }
    const firstParticipant = participants.at(0);
    if (firstParticipant?.isSelfDM) {
        return CONST.REPORT.UNREPORTED_REPORT_ID;
    }
    return firstParticipant?.reportID;
}

/** Parameters used to decide if a batch item should defer instant auto-submit. */
type ShouldDeferAutoSubmitForBatchItemParams = {
    /** Next transaction in the batch, or undefined when the next receipt has no draft transaction. */
    nextTransaction: OnyxEntry<Transaction>;
    hasNextItem: boolean;
    /** True when the batch targets an existing expense report rather than a chat report. */
    isFromExistingReport: boolean;
    isASAPSubmitBetaEnabled: boolean;
    /** IOU action for the batch, used to keep tracked-expense submissions on the same report. */
    action?: IOUAction;
};

/**
 * Whether an item in a multi-expense batch should defer instant auto-submit.
 * Defers only when another item follows and will land on the same report, so earlier items do not close
 * the report before the rest arrive and no report stays open when the next item starts a new report.
 */
function shouldDeferAutoSubmitForBatchItem({nextTransaction, hasNextItem, isFromExistingReport, isASAPSubmitBetaEnabled, action}: ShouldDeferAutoSubmitForBatchItemParams): boolean {
    if (!hasNextItem) {
        return false;
    }

    // Under ASAP Submit, a SmartScan next item starts a new report unless it targets an existing report or submits a tracked expense.
    return !willScanRequestCreateNewReport(isScanRequest(nextTransaction), isASAPSubmitBetaEnabled, action, isFromExistingReport);
}

export {
    calculateAmount,
    calculateSplitAmountFromPercentage,
    calculateSplitPercentagesFromAmounts,
    getExistingTransactionID,
    getNonDeprecatedIOUType,
    insertTagIntoTransactionTagsString,
    isMovingTransactionFromTrackExpense,
    shouldUseTransactionDraft,
    canLeaveExpenseUnreported,
    canCreateReportForExpense,
    isValidMoneyRequestType,
    navigateToStartMoneyRequestStep,
    updateIOUOwnerAndTotal,
    navigateToParticipantPage,
    shouldShowReceiptEmptyState,
    shouldShowPerDiemTabOption,
    navigateToConfirmationPage,
    calculateDefaultReimbursable,
    getDefaultReimbursableForPolicy,
    getInitialPerDiemTargetReport,
    getIsWorkspacesOnlyForTransaction,
    getReusableP2PReportID,
    isParticipantP2P,
    isP2PRecipient,
    canEnterNegativeAmount,
    isSelfDMSoleDestination,
    isDraftExpenseOnSelfDM,
    isLookingAroundSearchRoutingActive,
    resolveOptimisticChatReportID,
    resolveReportForMoneyRequest,
    resolveEarlyReportID,
    reportHasRealPolicy,
    pickReportForPolicy,
    getSelectedWorkspacePolicyID,
    shouldDeferAutoSubmitForBatchItem,
};
