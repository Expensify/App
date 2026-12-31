import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {SearchActionsContextValue, SearchGroupBy, SearchStateContextValue} from '@components/Search/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {write as apiWrite, writeWhenReady} from '@libs/API';
import type {WriteReadyBarrier} from '@libs/API';
import type {RevertSplitTransactionParams, SplitTransactionParams, SplitTransactionSplitsParam} from '@libs/API/parameters';
import type {ApiRequestCommandParameters, WriteCommand} from '@libs/API/types';
import {WRITE_COMMANDS} from '@libs/API/types';
import {isCategoryMissing} from '@libs/CategoryUtils';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {calculateAmount as calculateIOUAmount} from '@libs/IOUUtils';
import Log from '@libs/Log';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {rand64} from '@libs/NumberUtils';
import {getObjectKeys, hasKey} from '@libs/ObjectUtils';
import Parser from '@libs/Parser';
import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {getDistanceRateCustomUnitRate, resolveCurrentTaxCode} from '@libs/PolicyUtils';
import {
    getIOUActionForReportID,
    getIOUActionForTransactionID,
    getLastVisibleAction,
    getOriginalMessage,
    getReportAction,
    getTrackExpenseActionableWhisper,
    isActionOfType,
    isAddCommentAction,
    isDeletedAction,
    isMoneyRequestAction,
} from '@libs/ReportActionsUtils';
import {
    buildOptimisticAddCommentReportAction,
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    getChatsByParticipantsKey,
    getParsedComment,
    getParticipantsChatKey,
    getPolicyExpenseChatsByOwnerAccountID,
    getReimbursableTotal,
    getReportOrDraftReport,
    getTransactionDetails,
    getUnheldReimbursableTotal,
    isArchivedReport,
    isMoneyRequestReport,
    isPolicyExpenseChat as isPolicyExpenseChatReportUtil,
    isReportTotalPending,
    isSelfDM,
    updateOptimisticParentReportAction,
} from '@libs/ReportUtils';
import {buildSearchQueryJSON, getDateFilterRange} from '@libs/SearchQueryUtils';
import {isTagMissing} from '@libs/TagUtils';
import {
    getChildTransactions,
    getCreated,
    hasValidModifiedAmount,
    isDistanceRequest as isDistanceRequestTransactionUtils,
    isOnHold,
    isPerDiemRequest as isPerDiemRequestTransactionUtils,
} from '@libs/TransactionUtils';

import {removeDraftSplitTransaction} from '@userActions/TransactionEdit';
import {removeActiveTransactionIDsForReport} from '@userActions/TransactionThreadNavigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant, SplitExpense} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {OnyxData} from '@src/types/onyx/Request';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import type {TransactionChanges} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import {getReportTransactionsList} from '@selectors/ReportTransactionsAndViolations';
import Onyx from 'react-native-onyx';

import type {BuildOnyxDataForMoneyRequestKeys, MoneyRequestInformationParams} from './MoneyRequestBuilder';
import type {NewTransactionFlagScope} from './PendingNewTransactions';
import type {UpdateMoneyRequestDataKeys} from './UpdateMoneyRequest';

import {getCleanUpTransactionThreadReportOnyxData} from './DeleteMoneyRequest';
import {getAllSnapshots, getIOUAndChatReportForIOUAction} from './index';
import {getMoneyRequestParticipantsFromReport} from './MoneyRequest';
import {getMoneyRequestInformation, getReportPreviewReportAction, getUpdatedMoneyRequestReportData, maybeUpdateReportNameForFormulaTitle} from './MoneyRequestBuilder';
import {getDeleteTrackExpenseInformation} from './TrackExpense';
import {getUpdateMoneyRequestParams} from './UpdateMoneyRequest';

/** The splits to save and everything they are built from. The split-expenses flow takes only this and decides how the write runs itself. */
type UpdateSplitTransactionsData = {
    translate: LocaleContextProps['translate'];
    allTransactionsList: OnyxCollection<OnyxTypes.Transaction>;

    /** Transactions grouped by reportID, so the transactions of a report are a key lookup instead of a scan of allTransactionsList */
    reportTransactionsAndViolations: OnyxEntry<OnyxTypes.ReportTransactionsAndViolationsByReportID>;
    allReportsList: OnyxCollection<OnyxTypes.Report>;
    /** Draft reports, so chats that only exist in REPORT_DRAFT (e.g. a not-yet-created workspace chat) still resolve */
    reportDrafts: OnyxCollection<OnyxTypes.Report>;
    allReportActionsList: OnyxCollection<OnyxTypes.ReportActions>;
    allReportNameValuePairsList: OnyxCollection<OnyxTypes.ReportNameValuePairs>;
    allSnapshots?: OnyxCollection<OnyxTypes.SearchResults>;
    allPolicyTags: OnyxCollection<OnyxTypes.PolicyTagLists>;
    transactionData: {
        reportID: string;
        originalTransactionID: string;
        splitExpenses: SplitExpense[];
        splitExpensesTotal: number | undefined;
    };
    searchContext?: (Partial<SearchStateContextValue & SearchActionsContextValue> & {activeGroupSearchHashes?: number[]}) | undefined;
    policyCategories: OnyxTypes.PolicyCategories | undefined;
    policy: OnyxTypes.Policy | undefined;
    policyRecentlyUsedCategories: OnyxTypes.RecentlyUsedCategories | undefined;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    firstIOU: OnyxEntry<OnyxTypes.ReportAction> | undefined;
    extraIOUActions?: OnyxTypes.ReportAction[];
    isASAPSubmitBetaEnabled: boolean;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    policyRecentlyUsedCurrencies: string[];
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    transactionReport: OnyxEntry<OnyxTypes.Report>;
    expenseReport: OnyxEntry<OnyxTypes.Report>;
    isOffline: boolean;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    isVendorMatchingBetaEnabled: boolean | undefined;
    accountIDToName?: Record<string, string>;
};

type UpdateSplitTransactionsParams = UpdateSplitTransactionsData & {
    isFromSplitExpensesFlow?: boolean;

    /** Readiness barrier the API write waits on before applying its optimistic data, handed down by whoever navigates. */
    writeBarrier?: WriteReadyBarrier;

    /** Whether the splits this update creates flash as new in the report's table. Deleting a split creates none, and flows that never show the report pass false. */
    shouldFlagNewSplitsForReportTable: boolean;

    /** The new split the "Expense added" growl was signalled for, if any. */
    growlTransactionID?: string;
};

/** The builder inputs a split sets up, which a reverse split or a confirmed workspace expense then overrides. The rest are passed to the builder directly. */
type SplitMoneyRequestInputs = Pick<MoneyRequestInformationParams, 'participantParams' | 'policyParams' | 'transactionParams' | 'parentChatReport' | 'existingTransaction'>;

/** Narrows a key read from the snapshot collection, which `Object.entries` widens to `string`, back to a snapshot key. */
function isSnapshotKey(key: string): key is `${typeof ONYXKEYS.COLLECTION.SNAPSHOT}${string}` {
    return key.startsWith(ONYXKEYS.COLLECTION.SNAPSHOT);
}

/**
 * Picks the transaction in `snapshotData` whose conversion can be reused for `transaction`: candidates are
 * tried in order and the first one holding a conversion for the same currency wins.
 */
function findSnapshotGroupSourceTransaction(
    snapshotData: OnyxTypes.SearchResults['data'] | undefined,
    transaction: OnyxTypes.Transaction,
    candidateTransactionIDs: Array<string | undefined>,
): OnyxTypes.Transaction | undefined {
    if (!snapshotData) {
        return undefined;
    }

    return candidateTransactionIDs.reduce<OnyxTypes.Transaction | undefined>((foundTransaction, candidateTransactionID) => {
        if (foundTransaction || !candidateTransactionID) {
            return foundTransaction;
        }

        const candidateTransaction = snapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${candidateTransactionID}`];
        const hasConversion = !!candidateTransaction?.groupCurrency && candidateTransaction.groupAmount !== undefined;
        return hasConversion && candidateTransaction.currency === transaction.currency ? candidateTransaction : undefined;
    }, undefined);
}

/**
 * Returns `transaction` with its group fields expressed in `groupSourceTransaction`'s grouping currency,
 * scaled by the two amounts. Every snapshot has its own grouping currency, so the source must come from the
 * snapshot being written to. Falls back to the transaction's own currency when the source has no conversion.
 */
function rescaleSnapshotGroupAmount<T extends OnyxTypes.Transaction>(transaction: T, groupSourceTransaction: OnyxTypes.Transaction | undefined): T {
    const splitAmount = hasValidModifiedAmount(transaction) ? Number(transaction.modifiedAmount) : (transaction.amount ?? 0);
    const sourceAmount = hasValidModifiedAmount(groupSourceTransaction) ? Number(groupSourceTransaction?.modifiedAmount) : (groupSourceTransaction?.amount ?? 0);

    if (!groupSourceTransaction?.groupCurrency || groupSourceTransaction.groupAmount === undefined || !sourceAmount) {
        return {
            ...transaction,
            groupAmount: splitAmount,
            groupCurrency: transaction.currency,
            groupExchangeRate: undefined,
        };
    }

    return {
        ...transaction,
        groupAmount: Math.round(groupSourceTransaction.groupAmount * (splitAmount / sourceAmount)),
        groupCurrency: groupSourceTransaction.groupCurrency,
        groupExchangeRate: groupSourceTransaction.groupExchangeRate,
    };
}

/**
 * Whether a split still belongs to the group whose drill-down snapshot held the original transaction. Each split can get
 * its own category, tag or date, which moves it to another group, so it must not be shown under the original's group.
 */
function isSplitInGroupSnapshot(
    splitTransaction: OnyxTypes.Transaction,
    groupSnapshot: OnyxEntry<OnyxTypes.SearchResults>,
    originalTransaction: OnyxTypes.Transaction | undefined,
    groupBy: SearchGroupBy | undefined,
): boolean {
    switch (groupBy) {
        // Optimistic splits get the default "Uncategorized" category, which is in the same group as an expense with no category
        case CONST.SEARCH.GROUP_BY.CATEGORY:
            return isCategoryMissing(splitTransaction.category) ? isCategoryMissing(originalTransaction?.category) : splitTransaction.category === originalTransaction?.category;
        case CONST.SEARCH.GROUP_BY.TAG:
            return isTagMissing(splitTransaction.tag) ? isTagMissing(originalTransaction?.tag) : splitTransaction.tag === originalTransaction?.tag;
        case CONST.SEARCH.GROUP_BY.DAY:
        case CONST.SEARCH.GROUP_BY.WEEK:
        case CONST.SEARCH.GROUP_BY.MONTH:
        case CONST.SEARCH.GROUP_BY.QUARTER:
        case CONST.SEARCH.GROUP_BY.YEAR: {
            // Date groups are drilled into with an explicit date range (see buildDateRangeGroupQuery), recorded in the snapshot's query
            const groupQueryJSON = groupSnapshot?.search?.inputQuery ? buildSearchQueryJSON(groupSnapshot.search.inputQuery) : undefined;
            const splitDate = getCreated(splitTransaction).substring(0, 10);
            if (!groupQueryJSON || !splitDate) {
                return true;
            }
            const {start, end} = getDateFilterRange(groupQueryJSON);
            return (!start || splitDate >= start) && (!end || splitDate <= end);
        }
        default:
            return true;
    }
}

/**
 * Whether any of the given splits still lives on a report that hasn't been submitted yet.
 */
function hasEditableSplitExpenseLeft(
    splitExpenses: SplitExpense[],
    allTransactionsList: OnyxCollection<OnyxTypes.Transaction>,
    allReportsList: OnyxCollection<OnyxTypes.Report>,
    searchReportsData: SearchResultDataType | undefined,
): boolean {
    return splitExpenses.some((expense) => {
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${expense.transactionID}` as const;
        const liveReportID = allTransactionsList?.[transactionKey]?.reportID ?? searchReportsData?.[transactionKey]?.reportID ?? expense.reportID;
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${liveReportID}` as const;
        const statusNum = allReportsList?.[reportKey]?.statusNum ?? searchReportsData?.[reportKey]?.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN;
        return statusNum < CONST.REPORT.STATUS_NUM.SUBMITTED;
    });
}

/**
 * Whether the transaction sits in the given report and isn't already pending deletion. Transactions pending deletion
 * don't keep a report alive.
 */
function isActiveTransactionInReport(transaction: OnyxEntry<OnyxTypes.Transaction>, reportID: string): boolean {
    return transaction?.reportID === reportID && transaction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

/** Whether the transaction is the split expense itself or one of its splits. */
function isPartOfSplit(transaction: OnyxEntry<OnyxTypes.Transaction>, originalTransactionID: string): boolean {
    return transaction?.transactionID === originalTransactionID || transaction?.comment?.originalTransactionID === originalTransactionID;
}

/**
 * Whether saving the split leaves the given expense report without any transactions: every transaction still active in
 * it is this expense or one of its splits, and none of the saved splits stays in it.
 */
function willSplitUpdateEmptyExpenseReport(
    expenseReportID: string | undefined,
    originalTransactionID: string,
    splitExpenses: SplitExpense[],
    allTransactionsList: OnyxCollection<OnyxTypes.Transaction>,
): boolean {
    if (!expenseReportID) {
        return false;
    }
    const activeExpenseReportTransactions = Object.values(allTransactionsList ?? {}).filter((itemTransaction) => isActiveTransactionInReport(itemTransaction, expenseReportID));
    if (activeExpenseReportTransactions.length === 0) {
        return false;
    }

    // The original expense leaves the report too: it moves to the split report, or on a reverse split to the remaining split's report.
    if (!activeExpenseReportTransactions.every((itemTransaction) => isPartOfSplit(itemTransaction, originalTransactionID))) {
        return false;
    }
    return !splitExpenses.some((splitExpense) => {
        // A split with no known destination stays in the expense report, so treat it as keeping the report alive.
        const splitDestinationReportID = splitExpense.reportID ?? allTransactionsList?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitExpense.transactionID}`]?.reportID;
        return !splitDestinationReportID || splitDestinationReportID === expenseReportID;
    });
}

/**
 * IDs of the expense reports that saving the split leaves without any transactions: the report the split flow was opened
 * from, plus every other expense report a split is removed from or moved out of.
 */
function getExpenseReportIDsEmptiedBySplitUpdate(
    expenseReportID: string | undefined,
    originalTransactionID: string,
    splitExpenses: SplitExpense[],
    allTransactionsList: OnyxCollection<OnyxTypes.Transaction>,
    allReportsList: OnyxCollection<OnyxTypes.Report>,
): string[] {
    const candidateReportIDs = new Set<string>();
    if (expenseReportID) {
        candidateReportIDs.add(expenseReportID);
    }
    for (const childTransaction of getChildTransactions(allTransactionsList, originalTransactionID)) {
        const sourceReportID = childTransaction?.reportID;
        if (!sourceReportID) {
            continue;
        }
        const savedSplit = splitExpenses.find((splitExpense) => splitExpense.transactionID === childTransaction?.transactionID);
        const isLeavingSourceReport = !savedSplit || (!!savedSplit.reportID && savedSplit.reportID !== sourceReportID);
        if (isLeavingSourceReport) {
            candidateReportIDs.add(sourceReportID);
        }
    }

    return [...candidateReportIDs].filter((reportID) => {
        // Only expense reports are removed, never the selfDM or a chat an unreported split lives in.
        const isExpenseReport = reportID === expenseReportID || allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.type === CONST.REPORT.TYPE.EXPENSE;
        return isExpenseReport && willSplitUpdateEmptyExpenseReport(reportID, originalTransactionID, splitExpenses, allTransactionsList);
    });
}

function getSplitReportSnapshotUpdate(report: OnyxTypes.Report) {
    return {
        total: report.total ?? null,
        unheldTotal: report.unheldTotal ?? null,
        nonReimbursableTotal: report.nonReimbursableTotal ?? null,
        unheldNonReimbursableTotal: report.unheldNonReimbursableTotal ?? null,
        reimbursableTotal: report.reimbursableTotal ?? null,
        unheldReimbursableTotal: report.unheldReimbursableTotal ?? null,
        reportName: report.reportName ?? null,
        ownerAccountID: report.ownerAccountID ?? null,
        managerID: report.managerID ?? null,
        pendingFields: {total: report.pendingFields?.total ?? null},
    };
}

function updateSplitTransactions({
    translate,
    allTransactionsList,
    reportTransactionsAndViolations,
    allReportsList,
    reportDrafts,
    allReportActionsList,
    allReportNameValuePairsList,
    allSnapshots,
    allPolicyTags,
    transactionData,
    searchContext,
    policyCategories,
    policy,
    policyRecentlyUsedCategories,
    iouReport,
    firstIOU,
    extraIOUActions = [],
    isASAPSubmitBetaEnabled,
    currentUserPersonalDetails,
    transactionViolations,
    quickAction,
    policyRecentlyUsedCurrencies,
    isFromSplitExpensesFlow,
    writeBarrier,
    shouldFlagNewSplitsForReportTable,
    growlTransactionID,
    personalDetails,
    transactionReport,
    expenseReport: expenseReportFromParams,
    isOffline,
    delegateAccountID,
    isTrackIntentUser,
    formatPhoneNumber,
    getCurrencyDecimals,
    getCurrencySymbol,
    rules,
    personalDetailsByLogins,
    isVendorMatchingBetaEnabled,
    accountIDToName,
}: UpdateSplitTransactionsParams) {
    const parentTransactionReport = getReportOrDraftReport({
        reportID: transactionReport?.parentReportID,
        reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${transactionReport?.parentReportID}`] ?? {},
    });
    // For selfDM-origin splits the caller can't resolve a real `expenseReport` (the draft/source
    // transaction lives in a selfDM chat whose parent isn't an expense report), so it ends up `undefined`
    let expenseReport: OnyxEntry<OnyxTypes.Report> = expenseReportFromParams;
    if (!expenseReport || expenseReport.type !== CONST.REPORT.TYPE.EXPENSE) {
        const splitExpensesForFallback = transactionData?.splitExpenses ?? [];
        for (const splitExpense of splitExpensesForFallback) {
            const candidateReportID = splitExpense?.reportID;
            if (!candidateReportID || candidateReportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
                continue;
            }
            const candidate = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${candidateReportID}`];
            if (candidate?.type === CONST.REPORT.TYPE.EXPENSE) {
                expenseReport = candidate;
                break;
            }
        }
    }

    const chatReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${expenseReport?.chatReportID}`];

    // Determine if the original transaction is in a selfDM report (used for first IOU action handling)
    let isOriginalTransactionInSelfDM = false;
    let originalSelfDMReportID: string | undefined;

    if (isSelfDM(transactionReport)) {
        isOriginalTransactionInSelfDM = true;
        originalSelfDMReportID = transactionReport?.reportID;
    } else if (isSelfDM(parentTransactionReport)) {
        isOriginalTransactionInSelfDM = true;
        originalSelfDMReportID = parentTransactionReport?.reportID;
    } else if (isSelfDM(chatReport)) {
        isOriginalTransactionInSelfDM = true;
        originalSelfDMReportID = chatReport?.reportID;
    }

    const expenseReportParentChat = getReportOrDraftReport({
        reportID: chatReport?.parentReportID,
        reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${chatReport?.parentReportID}`] ?? {},
    });
    const originalTransactionID = transactionData?.originalTransactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
    const originalTransaction = allTransactionsList?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`];
    const originalTransactionDetails = getTransactionDetails(originalTransaction);
    const autoParticipants = getMoneyRequestParticipantsFromReport(expenseReport, currentUserPersonalDetails.accountID);
    // Delegate split edit can reach this flow without the workspace expense chat in Onyx.
    const fallbackPolicyParticipant =
        autoParticipants.length === 0 && !chatReport && expenseReport?.chatReportID && expenseReport?.policyID
            ? {
                  accountID: 0,
                  reportID: expenseReport.chatReportID,
                  isPolicyExpenseChat: true,
                  selected: true,
                  policyID: expenseReport.policyID,
              }
            : undefined;
    const participants = fallbackPolicyParticipant ? [fallbackPolicyParticipant] : autoParticipants;

    let fallbackPolicyParentChatReport = expenseReportParentChat;
    if (!fallbackPolicyParentChatReport && chatReport && isPolicyExpenseChatReportUtil(chatReport)) {
        fallbackPolicyParentChatReport = chatReport;
    }
    if (!fallbackPolicyParentChatReport && fallbackPolicyParticipant) {
        fallbackPolicyParentChatReport = {
            reportID: fallbackPolicyParticipant.reportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID: fallbackPolicyParticipant.policyID,
            ownerAccountID: expenseReport?.ownerAccountID,
        } as OnyxTypes.Report;
    }

    const policyTags = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${expenseReport?.policyID}`] ?? {};

    const splitExpenses = transactionData?.splitExpenses ?? [];

    const allChildTransactions = getChildTransactions(allTransactionsList, originalTransactionID);
    const processedChildTransactionIDs: string[] = [];

    const splitExpensesTotal = transactionData?.splitExpensesTotal ?? 0;

    // Transactions whose snapshot conversion can be reused for this expense's splits, best source first
    const groupSourceCandidateTransactionIDs = [
        ...allChildTransactions.map((childTransaction) => childTransaction?.transactionID),
        ...splitExpenses.map((splitExpense) => splitExpense.transactionID),
        originalTransactionID,
    ];

    const isCreationOfSplits = allChildTransactions.length === 0;
    const currentSnapshotDataForSplits = allSnapshots?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}${searchContext?.currentSearchHash}`]?.data;
    const hasEditableSplitExpensesLeft = hasEditableSplitExpenseLeft(splitExpenses, allTransactionsList, allReportsList, currentSnapshotDataForSplits);
    const isReverseSplitOperation = splitExpenses.length === 1 && allChildTransactions.length > 0 && hasEditableSplitExpensesLeft;

    let splitThreadComments: OnyxTypes.ReportAction[] = [];
    let splitThreadReportAction: OnyxTypes.ReportAction | undefined;
    let splitTransactionThreadReportID: string | undefined;

    if (isReverseSplitOperation) {
        const revertSplitTransactionID = splitExpenses.at(0)?.transactionID;
        const revertSplitTransaction = allTransactionsList?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${revertSplitTransactionID}`];
        const revertSplitReportActions = allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${revertSplitTransaction?.reportID}`] ?? {};
        splitThreadReportAction = revertSplitTransactionID ? getIOUActionForTransactionID(Object.values(revertSplitReportActions ?? {}), revertSplitTransactionID) : undefined;
        splitTransactionThreadReportID = splitThreadReportAction?.childReportID;
        if (splitTransactionThreadReportID) {
            const splitTransactionThreadActions = allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitTransactionThreadReportID}`] ?? {};
            splitThreadComments = Object.values(splitTransactionThreadActions).filter(
                (action): action is OnyxTypes.ReportAction =>
                    isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) && !isDeletedAction(action) && (action.actorAccountID ?? CONST.DEFAULT_NUMBER_ID) > 0,
            );
        }
    }

    let changesInReportTotal = 0;
    // Validate custom unit rate before proceeding with split
    const customUnitRateID = originalTransaction?.comment?.customUnit?.customUnitRateID;
    const isPerDiem = isPerDiemRequestTransactionUtils(originalTransaction);

    if (customUnitRateID && policy && !isPerDiem && isCreationOfSplits && !isFromSplitExpensesFlow) {
        const customUnitRate = getDistanceRateCustomUnitRate(policy, customUnitRateID);

        // If the rate doesn't exist or is disabled, show an error and return early
        if (!customUnitRate?.enabled) {
            // Show error to user
            Onyx.merge(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`, {
                errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.invalidRate'),
            });
            return;
        }
    }

    const splits: SplitTransactionSplitsParam =
        splitExpenses.map((split) => {
            const currentDescription = getParsedComment(Parser.htmlToMarkdown(split.description ?? '', {accountIDToName}));
            changesInReportTotal += split.amount;
            return {
                amount: split.amount,
                category: split.category ?? '',
                tag: split.tags?.[0] ?? '',
                created: split.created,
                merchant: split?.merchant ?? '',
                transactionID: split.transactionID,
                reportID: split.reportID,
                comment: {
                    comment: currentDescription,
                },
                reimbursable: split?.reimbursable,
                billable: split?.billable,
                taxCode: split?.taxCode,
                taxAmount: split?.taxAmount,
                taxValue: split?.taxValue,
                quantity: split.customUnit?.quantity ?? undefined,
                customUnitRateID: split.customUnit?.customUnitRateID,
                distanceUnit: split.customUnit?.distanceUnit,
                odometerStart: split.odometerStart,
                odometerEnd: split.odometerEnd,
                waypoints: split.waypoints,
            };
        }) ?? [];
    changesInReportTotal -= splitExpensesTotal;

    const onyxData: OnyxData<
        BuildOnyxDataForMoneyRequestKeys | UpdateMoneyRequestDataKeys | typeof ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT | typeof ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS
    > = {
        successData: [],
        failureData: [],
        optimisticData: [],
    };

    const selfDMReport = Object.values(allReportsList ?? {}).find((r) => isSelfDM(r));

    // The split transactions can be in different reports, so we need to calculate the total for each report.
    const reportTotals = new Map<string, number>();
    const expenseReportID = expenseReport?.reportID;

    if (expenseReportID) {
        const expenseReportKey = `${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`;
        const expenseReportTotal = allReportsList?.[expenseReportKey]?.total ?? expenseReport?.total ?? 0;
        reportTotals.set(expenseReportID, expenseReportTotal - changesInReportTotal);
    }

    for (const expense of splitExpenses) {
        const splitExpenseReportID = expense.reportID;
        if (!splitExpenseReportID || reportTotals.has(splitExpenseReportID)) {
            continue;
        }

        const splitExpenseReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${splitExpenseReportID}`];
        reportTotals.set(splitExpenseReportID, splitExpenseReport?.total ?? 0);
    }

    let updatedReportPreviewAction: Partial<OnyxTypes.ReportAction> | undefined;
    const originalReportPreviewAction = getReportPreviewReportAction(
        expenseReport?.chatReportID,
        expenseReport?.reportID,
        allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport?.chatReportID}`],
    );
    const transactionReportActions = allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${firstIOU?.childReportID}`] ?? {};
    const expenseReportNameValuePairs = allReportNameValuePairsList?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReport?.reportID}`];
    const isArchivedExpenseReport = isArchivedReport(expenseReportNameValuePairs);
    const canUserPerformWriteAction = chatReport ? !!canUserPerformWriteActionReportUtils(chatReport, isArchivedExpenseReport) : true;
    const lastVisibleAction = getLastVisibleAction(expenseReport?.reportID, canUserPerformWriteAction, {}, undefined, undefined, currentUserPersonalDetails.accountID);
    const isTransactionOnHold = isOnHold(originalTransaction);
    const holdReportAction = getReportAction(firstIOU?.childReportID, `${originalTransaction?.comment?.hold ?? ''}`);

    let holdCommentReportAction: OnyxTypes.ReportAction<'ADDCOMMENT'> | undefined;
    const allCommentActionsFromOriginalTransactionThread: Array<OnyxTypes.ReportAction<'ADDCOMMENT'>> = [];
    for (const action of Object.values(transactionReportActions ?? {})) {
        if (!isAddCommentAction(action)) {
            continue;
        }

        if (holdReportAction && !(holdCommentReportAction?.timestamp && holdReportAction?.timestamp === holdCommentReportAction.timestamp)) {
            // The HOLD report action and its corresponding comment share the same `timestamp` value.
            if (holdReportAction.timestamp !== undefined && holdReportAction.timestamp === action.timestamp) {
                holdCommentReportAction = action;
            } else if (action.created >= holdReportAction.created && (!holdCommentReportAction || holdCommentReportAction.created >= action.created)) {
                // If `timestamp` is unavailable, fall back to finding the comment whose `created` value
                // is greater than and closest to that of the holdReportAction.
                holdCommentReportAction = action;
            }
        }

        if (isDeletedAction(action) || action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        allCommentActionsFromOriginalTransactionThread.push(action);
    }
    // We will pre-sort to ensure that comments are inserted in the correct order.
    allCommentActionsFromOriginalTransactionThread.sort((a, b) => (a.created > b.created ? 1 : -1));

    const updateParentActions = (iouAction: OnyxTypes.ReportAction, childVisibleActionCountToAdd: number) => {
        if (childVisibleActionCountToAdd <= 0) {
            return undefined;
        }

        const updatedIOUAction = updateOptimisticParentReportAction(iouAction, iouAction.created, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, childVisibleActionCountToAdd);

        if (originalReportPreviewAction) {
            const nextUpdatedReportPreviewAction = updateOptimisticParentReportAction(
                (updatedReportPreviewAction ?? originalReportPreviewAction) as OnyxTypes.ReportAction,
                lastVisibleAction?.childLastVisibleActionCreated ?? lastVisibleAction?.created ?? '',
                CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                childVisibleActionCountToAdd,
            ) as Partial<OnyxTypes.ReportAction>;
            nextUpdatedReportPreviewAction.reportActionID = originalReportPreviewAction.reportActionID;
            updatedReportPreviewAction = nextUpdatedReportPreviewAction;
        }

        return updatedIOUAction;
    };
    const updateParentActionsFromSourceThread = (
        sourceThreadReportAction: OnyxEntry<OnyxTypes.ReportAction>,
        sourceThreadCommentActions: OnyxTypes.ReportAction[],
        isSourceTransactionOnHold: boolean,
    ) => {
        // Keep positive stored counts when available, but recover from stale zero/negative metadata using the derived fallback.
        const getMergedPositiveCount = (storedCount: number | undefined, fallbackCount: number) => {
            if ((storedCount ?? 0) <= 0) {
                return fallbackCount;
            }
            return Math.max(storedCount ?? 0, fallbackCount);
        };

        const fallbackChildVisibleActionCount = sourceThreadCommentActions.length + (isSourceTransactionOnHold ? 1 : 0);
        const childVisibleActionCount = getMergedPositiveCount(sourceThreadReportAction?.childVisibleActionCount, fallbackChildVisibleActionCount);

        if (childVisibleActionCount <= 0) {
            return undefined;
        }

        const commenterAccountIDs = new Set<number>();
        const storedChildLastVisibleActionCreated = sourceThreadReportAction?.childLastVisibleActionCreated ?? '';
        let latestCommentCreated = storedChildLastVisibleActionCreated;

        for (const sourceThreadCommentAction of sourceThreadCommentActions) {
            if (sourceThreadCommentAction.actorAccountID && sourceThreadCommentAction.actorAccountID > 0) {
                commenterAccountIDs.add(sourceThreadCommentAction.actorAccountID);
            }
            if (!storedChildLastVisibleActionCreated && sourceThreadCommentAction.created > latestCommentCreated) {
                latestCommentCreated = sourceThreadCommentAction.created;
            }
        }

        const fallbackThreadMetadata = {
            childCommenterCount: commenterAccountIDs.size,
            childOldestFourAccountIDs: [...commenterAccountIDs].slice(0, 4).join(','),
        };
        const storedThreadMetadata = {
            childCommenterCount: sourceThreadReportAction?.childCommenterCount,
            childOldestFourAccountIDs: sourceThreadReportAction?.childOldestFourAccountIDs ?? '',
        };
        const childCommenterCount = getMergedPositiveCount(storedThreadMetadata.childCommenterCount, fallbackThreadMetadata.childCommenterCount);
        const storedChildOldestFourAccountIDSet = new Set(storedThreadMetadata.childOldestFourAccountIDs.split(',').filter(Boolean));
        const hasConsistentStoredCommenterIDs =
            fallbackThreadMetadata.childCommenterCount === 0 || [...commenterAccountIDs].every((accountID) => storedChildOldestFourAccountIDSet.has(String(accountID)));
        const childOldestFourAccountIDs =
            (storedThreadMetadata.childCommenterCount ?? 0) > 0 && storedThreadMetadata.childOldestFourAccountIDs && hasConsistentStoredCommenterIDs
                ? storedThreadMetadata.childOldestFourAccountIDs
                : fallbackThreadMetadata.childOldestFourAccountIDs;

        return {
            childVisibleActionCount,
            childCommenterCount,
            childLastVisibleActionCreated: latestCommentCreated,
            childOldestFourAccountIDs,
        };
    };

    // Optimistically removes an expense report, together with its report preview, once none of its transactions are left in it.
    const pushExpenseReportDeletionToOnyxData = (reportID: string) => {
        const reportToDelete = reportID === expenseReportID ? expenseReport : allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportID: null,
                pendingFields: {
                    preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            },
        });
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: null,
        });
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportID,
                pendingFields: null,
            },
        });
        if (reportToDelete?.parentReportID && reportToDelete?.parentReportActionID) {
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportToDelete?.parentReportID}`,
                value: {
                    [reportToDelete?.parentReportActionID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                },
            });
            onyxData.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportToDelete?.parentReportID}`,
                value: {
                    [reportToDelete?.parentReportActionID]: {
                        pendingAction: null,
                    },
                },
            });
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportToDelete?.parentReportID}`,
                value: {
                    [reportToDelete?.parentReportActionID]: {
                        pendingAction: null,
                    },
                },
            });
        }
    };
    const pushUpdatedReportPreviewActionToOnyxData = () => {
        if (!updatedReportPreviewAction) {
            return;
        }

        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [updatedReportPreviewAction?.reportActionID ?? CONST.DEFAULT_NUMBER_ID]: updatedReportPreviewAction,
            },
        });

        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [updatedReportPreviewAction?.reportActionID ?? CONST.DEFAULT_NUMBER_ID]: {
                    childVisibleActionCount: originalReportPreviewAction?.childVisibleActionCount,
                    childCommenterCount: originalReportPreviewAction?.childCommenterCount,
                    childLastVisibleActionCreated: originalReportPreviewAction?.childLastVisibleActionCreated,
                    childOldestFourAccountIDs: originalReportPreviewAction?.childOldestFourAccountIDs,
                },
            },
        });
    };

    const newSelfDMSplitTransactions: OnyxTypes.Transaction[] = [];
    // Collect optimistic child transactions to add to the search snapshot (forward split only)
    const optimisticChildSnapshotEntries: SearchResultDataType = {};
    const optimisticChildSnapshotKeys: Array<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`> = [];
    // Collect optimistic IOU actions (per chat report) so they can be embedded into the search
    // snapshot's report_actions. Without this, search list items for newly created / reverted
    // selfDM split transactions can't resolve their IOU action, which leaves the "From" column
    // blank and breaks downstream ownership lookups.
    const optimisticSelfDMIouActionsByReportID: Record<string, Record<string, OnyxTypes.ReportAction>> = {};

    // Everything created optimistically for brand-new splits is removed on failure. These updates are pushed after all
    // other failure data so no earlier failure MERGE (errors, hold state, etc.) recreates the removed keys.
    const newSplitsFailureCleanupData: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];

    // Reports whose totals the optimistic pass rewrites, keyed by reportID, so the pre-split values can be restored on failure
    const reportsToRestoreOnFailure = new Map<string, OnyxTypes.Report>();

    // Creation and deletion use separate total calculations. For edits that keep every child, reuse each
    // report's preceding optimistic state so sibling updates don't each start from the cached total.
    const existingChildIDs = new Set(allChildTransactions.map((transaction) => transaction?.transactionID));
    const isEditingExistingSplits = !isReverseSplitOperation && splitExpenses.length === existingChildIDs.size && splitExpenses.every((split) => existingChildIDs.has(split.transactionID));
    const optimisticReportsByID = new Map<string, OnyxTypes.Report>();
    const savedTransactionsForReportTotals: OnyxTypes.Transaction[] = [];
    const reportsWithMembershipChanges = new Set<string>();
    const snapshotsBeforeSplit = allSnapshots ?? getAllSnapshots();

    // SelfDM reports that splits are routed to, keyed by reportID, so the chat preview the optimistic pass points at a split can be restored on failure
    const selfDMReportsToRestoreOnFailure = new Map<string, OnyxTypes.Report>();

    const savedSplitCountByReportID = new Map<string, number>();

    // Built on first use so editing many splits doesn't scan every report for each of them. The loop changes some
    // reports in place but never adds one, so the indexes stay valid for the whole loop.
    let oneOnOneChatsByParticipantsKey: Map<string, OnyxTypes.Report> | undefined;
    const policyExpenseChatsByPolicyID = new Map<string, Map<number, OnyxTypes.Report>>();
    const getOwnerPolicyExpenseChat = (policyID: string | undefined, ownerAccountID: number | undefined) => {
        if (!policyID || !ownerAccountID) {
            return undefined;
        }
        let chatsByOwnerAccountID = policyExpenseChatsByPolicyID.get(policyID);
        if (!chatsByOwnerAccountID) {
            chatsByOwnerAccountID = getPolicyExpenseChatsByOwnerAccountID(policyID, allReportsList);
            policyExpenseChatsByPolicyID.set(policyID, chatsByOwnerAccountID);
        }
        return chatsByOwnerAccountID.get(ownerAccountID);
    };

    // The original transaction a reverse split SETs back, read after the loop to update the snapshots
    let revertedOriginalTransaction: OnyxTypes.Transaction | undefined;
    const newTransactionFlagScope: NewTransactionFlagScope = new Map();
    for (const [index, splitExpense] of splitExpenses.entries()) {
        const existingTransactionID = isReverseSplitOperation ? originalTransactionID : splitExpense.transactionID;
        const splitTransaction = allTransactionsList?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`];
        if (splitTransaction) {
            processedChildTransactionIDs.push(splitTransaction.transactionID);
        }

        // Determine if this split expense is going to a selfDM report FIRST
        // We need this before finding report actions because selfDM report actions are stored in selfDM report, not in "0"
        let isSelfDMSplit = splitExpense.reportID === CONST.REPORT.UNREPORTED_REPORT_ID || splitTransaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        let selfDMReportID: string | undefined = isSelfDMSplit ? originalSelfDMReportID : undefined;

        // If the split is selfDM but we couldn't derive the selfDM report ID from the transaction
        // context (e.g. saving from a workspace split screen where none of transactionReport/
        // expenseReport/chatReport are selfDM), fall back to finding it in allReportsList.
        if (isSelfDMSplit && !selfDMReportID) {
            selfDMReportID = selfDMReport?.reportID;
        }

        // If the existing transaction already lives in a real workspace report, it is NOT a selfDM split.
        // splitExpense.reportID may have been set to the selfDM report ID for navigation purposes
        // (see initSplitExpense), so we must not rely on it to detect workspace splits.
        const existingTransactionReport =
            splitTransaction?.reportID && splitTransaction.reportID !== CONST.REPORT.UNREPORTED_REPORT_ID
                ? getReportOrDraftReport({reportID: splitTransaction.reportID, reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${splitTransaction.reportID}`] ?? {}})
                : undefined;
        const isConfirmedWorkspaceTransaction = !!existingTransactionReport && !isSelfDM(existingTransactionReport);
        if (isConfirmedWorkspaceTransaction) {
            isSelfDMSplit = false;
            selfDMReportID = undefined;
        }

        // If not already determined as selfDM and not a confirmed workspace transaction,
        // check the report hierarchy. Skip this check for confirmed workspace transactions
        // because splitExpense.reportID may point to selfDM for navigation reasons only.
        if (!isSelfDMSplit && !isConfirmedWorkspaceTransaction) {
            const splitExpenseReport = getReportOrDraftReport({
                reportID: splitExpense.reportID,
                reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${splitExpense.reportID}`] ?? {},
            });
            const splitExpenseParentReport = getReportOrDraftReport({
                reportID: splitExpenseReport?.parentReportID,
                reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${splitExpenseReport?.parentReportID}`] ?? {},
            });
            const splitExpenseChatReport = getReportOrDraftReport({
                reportID: splitExpenseReport?.chatReportID,
                reportDraft: reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${splitExpenseReport?.chatReportID}`] ?? {},
            });

            if (isSelfDM(splitExpenseReport)) {
                isSelfDMSplit = true;
                selfDMReportID = splitExpenseReport?.reportID;
            } else if (isSelfDM(splitExpenseParentReport)) {
                isSelfDMSplit = true;
                selfDMReportID = splitExpenseParentReport?.reportID;
            } else if (isSelfDM(splitExpenseChatReport)) {
                isSelfDMSplit = true;
                selfDMReportID = splitExpenseChatReport?.reportID;
            }
        }

        // For selfDM, report actions are stored in the selfDM report, not in "0"
        let reportActionsReportID: string | undefined;
        if (isReverseSplitOperation) {
            reportActionsReportID = isOriginalTransactionInSelfDM ? originalSelfDMReportID : expenseReport?.reportID;
        } else if (isSelfDMSplit) {
            reportActionsReportID = selfDMReportID ?? originalSelfDMReportID;
        } else {
            reportActionsReportID = splitTransaction?.reportID;
        }

        const splitReportActions = allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsReportID}`] ?? {};
        const currentReportAction = Object.values(splitReportActions).find((action) => {
            const transactionID = isMoneyRequestAction(action) ? (getOriginalMessage(action)?.IOUTransactionID ?? CONST.DEFAULT_NUMBER_ID) : CONST.DEFAULT_NUMBER_ID;
            return transactionID === existingTransactionID;
        });

        const linkedTrackedExpenseChildReportExistsInOnyx =
            !!currentReportAction?.childReportID && !!allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${currentReportAction.childReportID}`]?.reportID;
        const reverseSplitLinkedTrackedExpenseReportAction = isReverseSplitOperation && linkedTrackedExpenseChildReportExistsInOnyx ? currentReportAction : undefined;

        const splitExpenseMerchant = splitExpense.merchant ?? '';
        const originalTransactionTaxCode = resolveCurrentTaxCode(policy, originalTransactionDetails?.taxCode ?? '');
        const originalTransactionAttendees = Array.isArray(originalTransactionDetails?.attendees) ? originalTransactionDetails.attendees : undefined;

        const requestMoneyInformation: SplitMoneyRequestInputs = {
            participantParams: {
                participant: participants.at(0) ?? ({} as Participant),
                payeeEmail: currentUserPersonalDetails?.login ?? '',
                payeeAccountID: currentUserPersonalDetails?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            },
            policyParams: {
                policy,
                policyCategories,
            },
            transactionParams: {
                amount: Math.abs(originalTransaction?.amount ?? 0),
                modifiedAmount: splitExpense.amount ?? 0,
                currency: originalTransactionDetails?.currency ?? CONST.CURRENCY.USD,
                created: splitExpense.created,
                merchant: splitExpenseMerchant,
                comment: splitExpense.description,
                category: splitExpense.category,
                tag: splitExpense.tags?.[0],
                originalTransactionID,
                attendees: splitTransaction?.comment?.attendees ?? originalTransactionAttendees,
                source: CONST.IOU.TYPE.SPLIT,
                linkedTrackedExpenseReportAction: currentReportAction,
                pendingAction: splitTransaction ? (splitTransaction.pendingAction ?? null) : CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                pendingFields: splitTransaction ? splitTransaction.pendingFields : undefined,
                reimbursable: splitExpense.reimbursable ?? originalTransactionDetails?.reimbursable,
                taxCode: splitExpense.taxCode ?? originalTransactionTaxCode,
                taxAmount:
                    splitExpense.taxAmount ??
                    calculateIOUAmount(
                        splitExpenses.length - 1,
                        originalTransactionDetails?.taxAmount ?? 0,
                        originalTransactionDetails?.currency ?? CONST.CURRENCY.USD,
                        false,
                        false,
                        getCurrencyDecimals,
                    ),
                taxValue: splitExpense.taxValue ?? originalTransactionDetails?.taxValue,
                billable: splitExpense.billable ?? originalTransactionDetails?.billable,
                waypoints: splitExpense.waypoints,
                customUnit: splitExpense.customUnit,
                // For distance transactions, also pass distance from customUnit.quantity so buildOptimisticTransaction sets it correctly
                distance: splitExpense.customUnit?.quantity ?? undefined,
                odometerStart: splitExpense.odometerStart,
                odometerEnd: splitExpense.odometerEnd,
                // Mark this split as belonging to self DM so money-request
                // logic can route IOU actions to the self DM report instead
                // of creating separate IOU/chat reports.
                isSelfDMSplit,
                selfDMReportID,
            },
            // For selfDM, use the selfDM report as the parent chat report so report actions are stored there
            parentChatReport: isSelfDMSplit && selfDMReportID ? getReportOrDraftReport({reportID: selfDMReportID, reportDraft: {}}) : fallbackPolicyParentChatReport,
            existingTransaction: originalTransaction,
        };

        if (isReverseSplitOperation) {
            requestMoneyInformation.transactionParams = {
                amount: splitExpense.amount ?? 0,
                modifiedAmount: splitExpense.amount ?? 0,
                currency: originalTransactionDetails?.currency ?? CONST.CURRENCY.USD,
                created: splitExpense.created,
                merchant: splitExpense.merchant ?? '',
                comment: splitExpense.description,
                category: splitExpense.category,
                tag: splitExpense.tags?.[0],
                attendees: originalTransactionAttendees,
                linkedTrackedExpenseReportAction: reverseSplitLinkedTrackedExpenseReportAction,
                taxCode: splitExpense.taxCode ?? originalTransactionTaxCode,
                taxAmount:
                    splitExpense.taxAmount ??
                    calculateIOUAmount(
                        splitExpenses.length - 1,
                        originalTransactionDetails?.taxAmount ?? 0,
                        originalTransactionDetails?.currency ?? CONST.CURRENCY.USD,
                        false,
                        false,
                        getCurrencyDecimals,
                    ),
                taxValue: splitExpense.taxValue ?? originalTransactionDetails?.taxValue,
                reimbursable: splitExpense.reimbursable ?? originalTransactionDetails?.reimbursable,
                billable: splitExpense.billable ?? originalTransactionDetails?.billable,
                waypoints: splitExpense.waypoints,
                customUnit: splitExpense.customUnit,
                // For distance transactions, also pass distance from customUnit.quantity so buildOptimisticTransaction sets it correctly
                distance: splitExpense.customUnit?.quantity ?? undefined,
                odometerStart: splitExpense.odometerStart,
                odometerEnd: splitExpense.odometerEnd,
                // Preserve selfDM context so getMoneyRequestInformation doesn't create a new IOU report
                isSelfDMSplit,
                selfDMReportID,
            };
            if (originalTransaction) {
                requestMoneyInformation.existingTransaction = {
                    ...originalTransaction,
                    comment: {
                        ...originalTransaction.comment,
                        source: undefined,
                        originalTransactionID: undefined,
                        splits: undefined,
                        splitExpenses: undefined,
                        splitsStartDate: undefined,
                        splitsEndDate: undefined,
                        splitExpensesTotal: undefined,
                    },
                };
            }
        }

        // For confirmed workspace transactions, override participant and parentChatReport.
        // When viewing from selfDM context, participants and expenseReport are null/selfDM-based,
        // so we must derive the correct workspace expense chat from the existing transaction data.
        // The editor may be an admin or delegate, so use the transaction report's chat and owner instead.
        const workspaceChatReport = isConfirmedWorkspaceTransaction
            ? (allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${existingTransactionReport?.chatReportID}`] ??
              reportDrafts?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${existingTransactionReport?.chatReportID}`] ??
              getOwnerPolicyExpenseChat(existingTransactionReport?.policyID, existingTransactionReport?.ownerAccountID))
            : undefined;
        if (workspaceChatReport?.reportID && isPolicyExpenseChatReportUtil(workspaceChatReport)) {
            requestMoneyInformation.participantParams.participant = {
                accountID: 0,
                reportID: workspaceChatReport.reportID,
                isPolicyExpenseChat: true,
                selected: true,
                policyID: existingTransactionReport?.policyID,
            };
            requestMoneyInformation.parentChatReport = workspaceChatReport;
        }

        const {participantParams, policyParams, transactionParams, parentChatReport, existingTransaction} = requestMoneyInformation;
        const parsedComment = getParsedComment(Parser.htmlToMarkdown(transactionParams.comment ?? '', {accountIDToName}));
        transactionParams.comment = parsedComment;

        const splitExpenseIOUReportPolicyID =
            (splitExpense.reportID ? allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${splitExpense.reportID}`]?.policyID : undefined) ??
            parentChatReport?.policyID ??
            allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${participantParams.participant?.reportID}`]?.policyID;
        const policyTagList = allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${splitExpenseIOUReportPolicyID}`] ?? {};

        // For selfDM, use UNREPORTED_REPORT_ID for moneyRequestReportID.
        // For confirmed workspace transactions, use splitTransaction.reportID directly because
        // splitExpense.reportID may be set to selfDMReportID for navigation purposes.
        let moneyRequestReportIDForSplit: string | undefined;
        if (isSelfDMSplit) {
            moneyRequestReportIDForSplit = CONST.REPORT.UNREPORTED_REPORT_ID;
        } else if (isConfirmedWorkspaceTransaction) {
            moneyRequestReportIDForSplit = splitTransaction?.reportID;
        } else {
            moneyRequestReportIDForSplit = splitExpense?.reportID;
        }
        const isEditingExistingSplit = isEditingExistingSplits && !isSelfDMSplit && !!splitTransaction && splitTransaction.reportID === moneyRequestReportIDForSplit;
        if (!isEditingExistingSplit) {
            if (splitTransaction?.reportID) {
                reportsWithMembershipChanges.add(splitTransaction.reportID);
            }
            if (moneyRequestReportIDForSplit) {
                reportsWithMembershipChanges.add(moneyRequestReportIDForSplit);
            }
        }

        // getMoneyRequestInformation resolves the chat report on its own, so it gets the actions of both candidates:
        // the parent chat report and the participant's existing chat.
        const {participant} = participantParams;
        const participantChatReportID = participant.isPolicyExpenseChat
            ? participant.reportID
            : (oneOnOneChatsByParticipantsKey ??= getChatsByParticipantsKey(allReportsList)).get(
                  getParticipantsChatKey([Number(participant.accountID), currentUserPersonalDetails.accountID]),
              )?.reportID;

        // getMoneyRequestInformation sets lastVisibleActionCreated on the selfDM report object in place, so copy the
        // pre-split selfDM before the first call that can touch it
        const selfDMReportBeforeSplit = isSelfDMSplit && selfDMReportID ? allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`] : undefined;
        if (selfDMReportBeforeSplit && !selfDMReportsToRestoreOnFailure.has(selfDMReportBeforeSplit.reportID)) {
            selfDMReportsToRestoreOnFailure.set(selfDMReportBeforeSplit.reportID, {...selfDMReportBeforeSplit});
        }

        const {
            transactionThreadReportID,
            createdReportActionIDForThread,
            transaction: optimisticTransactionFromGetMoneyRequest,
            onyxData: moneyRequestInformationOnyxData,
            transactionOnyxValue,
            iouAction,
            iouReport: moneyRequestIOUReport,
        } = getMoneyRequestInformation({
            isVendorMatchingBetaEnabled,
            participantParams,
            parentChatReport,
            policyParams: {...policyParams, policyTagList},
            transactionParams,
            moneyRequestReportID: moneyRequestReportIDForSplit,
            existingTransaction,
            existingTransactionID,
            // No `?? 0` fallback: a missing entry must stay `undefined` so the builder keeps applying its own
            // per-transaction arithmetic. It now honours a real `0`, which the old truthiness check dropped.
            newReportTotal: reportTotals.get(splitExpense?.reportID ?? String(CONST.DEFAULT_NUMBER_ID)),
            newNonReimbursableTotal: (transactionReport?.nonReimbursableTotal ?? 0) - changesInReportTotal,
            // New splits inherit the source expense's hold, so a held expense's change in total is all held spend
            isReportTotalChangeOnHold: isCreationOfSplits && isTransactionOnHold,
            isSplitExpense: true,
            isEditingExistingSplit,
            isTransactionAlreadyOnReport: isEditingExistingSplit,
            isReverseSplitOperation,
            // A reverse split brings the original expense back in place of the remaining split, so it adds no row.
            shouldFlagNewTransactionForReportTable: shouldFlagNewSplitsForReportTable && !isReverseSplitOperation,
            newTransactionFlagScope,
            currentReportActionID: !isReverseSplitOperation ? currentReportAction?.reportActionID : undefined,
            isASAPSubmitBetaEnabled,
            currentUserAccountIDParam: currentUserPersonalDetails?.accountID,
            currentUserEmailParam: currentUserPersonalDetails?.login ?? '',
            transactionViolations,
            quickAction,
            shouldGenerateTransactionThreadReport: true,
            policyRecentlyUsedCurrencies,
            personalDetails,
            delegateAccountID,
            isTrackIntentUser,
            formatPhoneNumber,
            getCurrencyDecimals,
            rules,
            personalDetailsByLogins,
            parentChatReportActions: allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentChatReport?.reportID}`],
            participantChatReportActions: allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${participantChatReportID}`],
            currentUserPersonalDetails,
        });
        if (optimisticTransactionFromGetMoneyRequest) {
            savedTransactionsForReportTotals.push({
                ...optimisticTransactionFromGetMoneyRequest,
                comment: {
                    ...optimisticTransactionFromGetMoneyRequest.comment,
                    hold: isReverseSplitOperation ? optimisticTransactionFromGetMoneyRequest.comment?.hold : splitTransaction?.comment?.hold,
                },
            });
        }
        if (!isSelfDMSplit) {
            savedSplitCountByReportID.set(moneyRequestIOUReport.reportID, (savedSplitCountByReportID.get(moneyRequestIOUReport.reportID) ?? 0) + 1);
        }

        let updateMoneyRequestParamsOnyxData: OnyxData<UpdateMoneyRequestDataKeys> = {};
        const currentSplit = splits.at(index);

        // Whether this split has actual changes or is brand-new.
        // getMoneyRequestInformation always generates a new iouAction with pendingAction: ADD,
        // which would overwrite the existing action's pending state for unchanged splits.
        // We still call getMoneyRequestInformation for all splits to obtain iouAction.reportActionID
        // (needed for API params), but we only push its Onyx data when the split actually changed.
        let hasChanges = !splitTransaction;

        // For existing split transactions, update the field change messages
        // For new transactions, skip this step
        if (splitTransaction) {
            const transactionChanges = {
                ...currentSplit,
                comment: currentSplit?.comment?.comment,
                customUnitRateID: currentSplit?.customUnitRateID ?? CONST.CUSTOM_UNITS.FAKE_P2P_ID,
            } as TransactionChanges;
            delete transactionChanges.reportID;

            const existing = getTransactionDetails(splitTransaction);
            const oldTransactionChanges = {
                ...existing,
                quantity: splitTransaction.comment?.customUnit?.quantity ?? existing?.distance,
                distanceUnit: splitTransaction.comment?.customUnit?.distanceUnit,
            };

            if (currentSplit) {
                currentSplit.reimbursable = splitTransaction.reimbursable;
                currentSplit.billable = splitTransaction.billable;
            }

            for (const key of getObjectKeys(transactionChanges)) {
                const newValue = transactionChanges[key];
                const oldValue = hasKey(oldTransactionChanges, key) ? oldTransactionChanges[key] : undefined;
                if (newValue === oldValue) {
                    delete transactionChanges[key];
                    // Ensure we pass the currency to getUpdateMoneyRequestParams as well, so the amount message is created correctly
                } else if (key === 'amount') {
                    transactionChanges.currency = originalTransactionDetails?.currency;
                } else if (key === 'waypoints') {
                    // For waypoints, we need to compare the stringified version of the arrays since they are arrays of objects
                    const newWaypoints = JSON.stringify(transactionChanges.waypoints);
                    const oldWaypoints = JSON.stringify(oldTransactionChanges?.waypoints);
                    if (newWaypoints === oldWaypoints) {
                        delete transactionChanges.waypoints;
                    }
                }
            }

            if (isReverseSplitOperation) {
                delete transactionChanges.transactionID;

                // For revert splits (self-DM and workspace alike), ALL field changes are already captured in
                // requestMoneyInformation.transactionParams (amount, date, merchant, category, etc.)
                for (const key of getObjectKeys(transactionChanges)) {
                    delete transactionChanges[key];
                }

                // Ensure moneyRequestInformationOnyxData is applied even though transactionChanges is now empty.
                hasChanges = true;
            }

            if (Object.keys(transactionChanges).length > 0) {
                // For confirmed workspace transactions viewed from selfDM context, we must use the
                // real workspace reports instead of splitExpense.reportID (which points to selfDM).
                const existingTransactionThreadID = isConfirmedWorkspaceTransaction ? currentReportAction?.childReportID : undefined;

                // The split stays on its own report. The workspace chat's iouReportID is only its latest open report, which can
                // belong to another split, so preferring it moved this split there whenever its amount changed.
                const workspaceExpenseReportID = isConfirmedWorkspaceTransaction ? (splitTransaction?.reportID ?? workspaceChatReport?.iouReportID) : undefined;
                const transactionThreadReportKey = isReverseSplitOperation ? splitExpense?.reportID : (existingTransactionThreadID ?? transactionThreadReportID);
                const transactionThreadReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportKey}`];
                const iouReportID = workspaceExpenseReportID ?? splitExpense?.reportID ?? transactionThreadReport?.parentReportID;
                const transactionIOUReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`];
                const newTransactionReportID = isSelfDMSplit ? CONST.REPORT.UNREPORTED_REPORT_ID : (workspaceExpenseReportID ?? splitExpense?.reportID);
                const {
                    onyxData: moneyRequestParamsOnyxData,
                    params,
                    updatedMoneyRequestReport,
                } = getUpdateMoneyRequestParams({
                    translate,
                    isVendorMatchingBetaEnabled,
                    transactionID: existingTransactionID,
                    transaction: splitTransaction,
                    transactionThreadReport,
                    iouReport: (transactionIOUReport && optimisticReportsByID.get(transactionIOUReport.reportID)) ?? transactionIOUReport,
                    // Keep the deprecated lookup inside getUpdateMoneyRequestParams until 13B makes this required
                    iouReportTransactions: reportTransactionsAndViolations ? getReportTransactionsList(reportTransactionsAndViolations, transactionIOUReport?.reportID) : undefined,
                    iouReportOwnerLogin: getLoginByAccountID(transactionIOUReport?.ownerAccountID, personalDetails),
                    transactionChanges,
                    policy,
                    policyTagList: policyTags ?? null,
                    reportPolicyTags: allPolicyTags?.[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${transactionIOUReport?.policyID}`],
                    policyCategories: policyCategories ?? null,
                    newTransactionReportID,
                    policyRecentlyUsedCategories,
                    currentUserAccountIDParam: currentUserPersonalDetails?.accountID,
                    currentUserEmailParam: currentUserPersonalDetails?.login ?? '',
                    isASAPSubmitBetaEnabled,
                    isSplitTransaction: true,
                    isEditingExistingSplit,
                    isSelfDMSplit,
                    isOffline,
                    delegateAccountID,
                    isTrackIntentUser,
                    violations: transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${existingTransactionID}`],
                    getCurrencyDecimals,
                    getCurrencySymbol,
                    rules,
                });
                if (isEditingExistingSplit && transactionIOUReport && updatedMoneyRequestReport && newTransactionReportID === transactionIOUReport.reportID) {
                    optimisticReportsByID.set(transactionIOUReport.reportID, updatedMoneyRequestReport);
                    if (!reportsToRestoreOnFailure.has(transactionIOUReport.reportID)) {
                        reportsToRestoreOnFailure.set(transactionIOUReport.reportID, transactionIOUReport);
                    }
                }
                if (currentSplit) {
                    currentSplit.modifiedExpenseReportActionID = params.reportActionID;
                }
                updateMoneyRequestParamsOnyxData = moneyRequestParamsOnyxData;
                updateMoneyRequestParamsOnyxData.optimisticData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`,
                    value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
                if (transactionChanges.amount !== undefined && splitTransaction) {
                    const previousAmount = splitTransaction.amount ?? 0;
                    const previousConverted = splitTransaction.convertedAmount ?? null;
                    const previousModified = splitTransaction.modifiedAmount ?? null;
                    const targetAmount = optimisticTransactionFromGetMoneyRequest?.amount ?? null;
                    const targetModified = optimisticTransactionFromGetMoneyRequest?.modifiedAmount ?? null;
                    const targetConverted = optimisticTransactionFromGetMoneyRequest?.convertedAmount ?? null;
                    if (targetAmount != null || targetConverted != null || targetModified != null) {
                        updateMoneyRequestParamsOnyxData.optimisticData?.push({
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`,
                            value: {
                                ...(targetAmount != null ? {amount: targetAmount} : {}),
                                ...(targetModified != null ? {modifiedAmount: targetModified} : {}),
                                ...(targetConverted != null ? {convertedAmount: targetConverted} : {}),
                            },
                        });
                        updateMoneyRequestParamsOnyxData.failureData?.push({
                            onyxMethod: Onyx.METHOD.MERGE,
                            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`,
                            value: {
                                amount: previousAmount,
                                modifiedAmount: previousModified,
                                convertedAmount: previousConverted,
                            },
                        });
                    }
                }

                if (isReverseSplitOperation && transactionIOUReport) {
                    updateMoneyRequestParamsOnyxData.optimisticData?.push({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT}${transactionIOUReport.reportID}`,
                        value: {
                            total: transactionIOUReport.total,
                            unheldTotal: transactionIOUReport.unheldTotal,
                            nonReimbursableTotal: transactionIOUReport.nonReimbursableTotal,
                            unheldNonReimbursableTotal: transactionIOUReport.unheldNonReimbursableTotal,
                            reimbursableTotal: getReimbursableTotal(transactionIOUReport),
                            unheldReimbursableTotal: getUnheldReimbursableTotal(transactionIOUReport),
                        },
                    });
                }
                hasChanges = true;
            }

            // For new split transactions, set the reportID once the transaction and associated report are created
        } else if (currentSplit) {
            // For selfDM reports, use UNREPORTED_REPORT_ID (0) for the API params
            currentSplit.reportID = isSelfDMSplit ? CONST.REPORT.UNREPORTED_REPORT_ID : splitExpense?.reportID;
        }

        if (currentSplit) {
            currentSplit.transactionThreadReportID = transactionThreadReportID;
            currentSplit.createdReportActionIDForThread = createdReportActionIDForThread;
            currentSplit.splitReportActionID = iouAction.reportActionID;
        }

        // Copy comments to the transaction report thread of the split expense
        const optimisticDataComments: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];
        const successDataComments: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];
        const failureDataComments: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];
        const addCommentToSplitTransactionThread = (commentAction: OnyxTypes.ReportAction) => {
            const newReportActionID = rand64();
            const reportComment = buildOptimisticAddCommentReportAction({
                text: '',
                actorAccountID: commentAction.actorAccountID,
                reportID: transactionThreadReportID,
                reportActionID: newReportActionID,
                delegateAccountIDParam: delegateAccountID,
            });
            const reportActionComment = {
                ...reportComment.reportAction,
                created: DateUtils.getDBTime(),
                message: commentAction.message,
                originalMessage: getOriginalMessage(commentAction),
            };

            optimisticDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[newReportActionID]: reportActionComment},
            });
            successDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {[newReportActionID]: {pendingAction: null, isOptimisticAction: null}},
            });
            failureDataComments.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, value: {[newReportActionID]: null}});

            if (currentSplit) {
                currentSplit.copiedComments ??= {};
                currentSplit.copiedComments[commentAction.reportActionID] = newReportActionID;
            }
        };

        // An internal helper to find transaction violations within onyxUpdates.
        // If one exists, it modifies the value for the update instead of adding a new one.
        const updateTransactionViolationsOnyxData = (
            targetTransactionID: string,
            onyxUpdates: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys | UpdateMoneyRequestDataKeys>> | undefined,
            fallbackViolations: OnyxTypes.TransactionViolation[],
        ) => {
            const transactionViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${targetTransactionID}` as const;
            const latestViolationUpdate = onyxUpdates?.findLast((update): update is OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS> => update.key === transactionViolationsKey);
            const baseViolations = latestViolationUpdate && 'value' in latestViolationUpdate && Array.isArray(latestViolationUpdate.value) ? latestViolationUpdate.value : fallbackViolations;
            const nextViolations = [
                ...baseViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.HOLD),
                {name: CONST.VIOLATIONS.HOLD, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true},
            ];

            if (latestViolationUpdate && 'value' in latestViolationUpdate) {
                latestViolationUpdate.value = nextViolations;
                return;
            }

            optimisticDataComments.push({
                onyxMethod: Onyx.METHOD.SET,
                key: transactionViolationsKey,
                value: nextViolations,
            });

            failureDataComments.push({
                onyxMethod: Onyx.METHOD.SET,
                key: transactionViolationsKey,
                value: fallbackViolations,
            });
        };
        const addHoldToTransactionThread = (commentAction?: OnyxTypes.ReportAction) => {
            if (!holdReportAction) {
                return;
            }
            // Generate new IDs and timestamps for each split
            const newHoldReportActionID = rand64();
            const timestamp = DateUtils.getDBTime();

            // Create new optimistic hold report action with new ID and timestamp, keeping other information
            const newHoldReportAction = {
                ...holdReportAction,
                reportActionID: newHoldReportActionID,
                created: timestamp,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                timestamp: undefined,
            };

            const newHoldReportActionCommentID = commentAction ? rand64() : undefined;
            const newHoldReportActionComment =
                commentAction && newHoldReportActionCommentID
                    ? {
                          ...commentAction,
                          reportActionID: newHoldReportActionCommentID,
                          created: DateUtils.addMillisecondsFromDateTime(timestamp, 1),
                          pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                          timestamp: undefined,
                      }
                    : undefined;

            // Add to optimisticData for this split's reportActions
            optimisticDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {
                    [newHoldReportActionID]: newHoldReportAction,
                    ...(newHoldReportActionCommentID && newHoldReportAction ? {[newHoldReportActionCommentID]: newHoldReportActionComment} : {}),
                },
            });

            optimisticDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`,
                value: {
                    comment: {
                        hold: newHoldReportActionID,
                    },
                },
            });

            // Add successData to clear pendingAction after API call succeeds
            successDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {
                    [newHoldReportActionID]: {pendingAction: null},
                    ...(newHoldReportActionCommentID ? {[newHoldReportActionCommentID]: {pendingAction: null}} : {}),
                },
            });

            // Add failureData to remove optimistic hold report actions if the request fails
            failureDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: {
                    [newHoldReportActionID]: null,
                    ...(newHoldReportActionCommentID ? {[newHoldReportActionCommentID]: null} : {}),
                },
            });
            failureDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`,
                value: {
                    comment: {
                        hold: splitTransaction?.comment?.hold ?? null,
                    },
                },
            });

            // Add hold transaction violation to optimisticData
            updateTransactionViolationsOnyxData(
                existingTransactionID,
                updateMoneyRequestParamsOnyxData.optimisticData ?? moneyRequestInformationOnyxData.optimisticData,
                transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${existingTransactionID}`] ?? [],
            );

            if (currentSplit) {
                currentSplit.holdReportActionID = newHoldReportActionID;
                currentSplit.holdReportActionCommentID = newHoldReportActionCommentID;
            }
        };

        let updatedIOUAction: Partial<OnyxTypes.ReportAction> | undefined;
        const copyCommentsAndHoldState = ({commentActions, isSourceTransactionOnHold}: {commentActions: OnyxTypes.ReportAction[]; isSourceTransactionOnHold: boolean}) => {
            let hasInsertedHoldState = !isSourceTransactionOnHold || !holdReportAction;

            for (const commentAction of commentActions) {
                if (!hasInsertedHoldState && holdReportAction && commentAction.reportActionID === holdCommentReportAction?.reportActionID) {
                    addHoldToTransactionThread(commentAction);
                    hasInsertedHoldState = true;
                    continue;
                }

                addCommentToSplitTransactionThread(commentAction);
            }

            // If the commentAction is not found, it means the action has been deleted.
            // We call insertHoldState here to ensure the hold state is always added.
            if (!hasInsertedHoldState) {
                addHoldToTransactionThread();
            }
        };

        if (isCreationOfSplits && transactionThreadReportID && firstIOU?.childReportID) {
            copyCommentsAndHoldState({
                commentActions: allCommentActionsFromOriginalTransactionThread,
                isSourceTransactionOnHold: isTransactionOnHold,
            });
            // Prefer the count of comments we actually copied into the split thread so the parent
            // action's childVisibleActionCount stays in sync with the thread contents. When the
            // source thread's report actions aren't available in Onyx but the source IOU reports a
            // non-zero count, fall back to that count so the split doesn't drop to 0 while the
            // backend still has the original comments.
            const sourceThreadActionsUnavailable = isEmptyObject(transactionReportActions);
            const commentCount =
                sourceThreadActionsUnavailable && (firstIOU?.childVisibleActionCount ?? 0) > 0
                    ? (firstIOU?.childVisibleActionCount ?? 0)
                    : allCommentActionsFromOriginalTransactionThread.length;
            updatedIOUAction = updateParentActions(iouAction, commentCount);
        }

        // When isReverseSplitOperation is true, we move all comments from the remaining transaction to the original transaction
        if (isReverseSplitOperation && transactionThreadReportID) {
            const remainingTransaction = allTransactionsList?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${splitExpense.transactionID}`];
            const remainTransactionThreadReportAction = getIOUActionForReportID(splitExpense.reportID, splitExpense.transactionID);
            const allReportActions = allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${remainTransactionThreadReportAction?.childReportID}`] ?? {};
            const isRemainingTransactionOnHold = isOnHold(remainingTransaction);
            const remainingHoldReportAction = getReportAction(remainTransactionThreadReportAction?.childReportID, `${remainingTransaction?.comment?.hold ?? ''}`);

            const optimisticActionsData: OnyxTypes.ReportActions = {};
            const successActionsData: Record<string, Record<string, null>> = {};
            const failureActionsData: Record<string, null> = {};
            const remainingCommentActions: OnyxTypes.ReportAction[] = [];

            for (const action of Object.values(allReportActions)) {
                if (!isAddCommentAction(action) || isDeletedAction(action) || action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                    continue;
                }
                remainingCommentActions.push(action);
                optimisticActionsData[action.reportActionID] = {...action, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
                successActionsData[action.reportActionID] = {pendingAction: null, isOptimisticAction: null};
                failureActionsData[action.reportActionID] = null;
            }
            if (isRemainingTransactionOnHold && remainingHoldReportAction) {
                const savedTransaction = savedTransactionsForReportTotals.at(-1);
                if (savedTransaction) {
                    savedTransaction.comment = {...savedTransaction.comment, hold: remainingHoldReportAction.reportActionID};
                }
                optimisticActionsData[remainingHoldReportAction.reportActionID] = {...remainingHoldReportAction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
                successActionsData[remainingHoldReportAction.reportActionID] = {pendingAction: null, isOptimisticAction: null};
                failureActionsData[remainingHoldReportAction.reportActionID] = null;

                optimisticDataComments.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`,
                    value: {
                        comment: {
                            hold: remainingHoldReportAction.reportActionID,
                        },
                    },
                });

                failureDataComments.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`,
                    value: {
                        comment: {
                            hold: splitTransaction?.comment?.hold ?? null,
                        },
                    },
                });

                // Add hold transaction violation to optimisticData
                updateTransactionViolationsOnyxData(
                    existingTransactionID,
                    updateMoneyRequestParamsOnyxData.optimisticData ?? moneyRequestInformationOnyxData.optimisticData,
                    transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${existingTransactionID}`] ?? [],
                );
            }
            optimisticDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: optimisticActionsData,
            });

            successDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: successActionsData,
            });

            failureDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
                value: failureActionsData,
            });

            const sourceThreadReportAction = remainTransactionThreadReportAction ?? splitThreadReportAction;
            const sourceThreadCommentActions = remainingCommentActions.length > 0 ? remainingCommentActions : splitThreadComments;
            updateParentActions(iouAction, sourceThreadReportAction?.childVisibleActionCount ?? sourceThreadCommentActions.length + (isRemainingTransactionOnHold ? 1 : 0));
            updatedIOUAction = updateParentActionsFromSourceThread(sourceThreadReportAction, sourceThreadCommentActions, isRemainingTransactionOnHold);
        }

        if (updatedIOUAction) {
            // For selfDM splits the new IOU action lives in the selfDM report, not the (missing)
            // expense report — write the bumped childVisibleActionCount to that same report so
            // copied comments are counted on the split's parent action. For workspace flows keep
            // writing to the expense report where the IOU action is stored.
            const iouActionReportID = isSelfDMSplit ? (selfDMReportID ?? originalSelfDMReportID) : expenseReport?.reportID;
            optimisticDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouActionReportID}`,
                value: {[iouAction.reportActionID]: updatedIOUAction},
            });
            failureDataComments.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouActionReportID}`,
                value: {
                    [iouAction.reportActionID]: {
                        childVisibleActionCount: iouAction.childVisibleActionCount,
                        childCommenterCount: iouAction.childCommenterCount,
                        childLastVisibleActionCreated: null,
                        childOldestFourAccountIDs: null,
                    },
                },
            });
        }

        // Ensure merchant from splitExpense is preserved in optimisticData for new and existing transactions
        const transactionIDFromOptimistic = optimisticTransactionFromGetMoneyRequest?.transactionID;
        if (transactionIDFromOptimistic) {
            const expectedMerchant = optimisticTransactionFromGetMoneyRequest?.merchant;
            if (expectedMerchant && transactionOnyxValue.merchant !== expectedMerchant) {
                transactionOnyxValue.merchant = expectedMerchant;
            }

            // For distance transactions, the split inherits the original transaction's modifiedMerchant
            // (e.g. the full-distance "10.00 mi @ rate" string set when the original's rate was edited).
            // The UI shows modifiedMerchant in preference to merchant, so align it with the split's own
            // merchant — otherwise the split displays the stale original merchant instead of its own.
            if (
                expectedMerchant &&
                isDistanceRequestTransactionUtils(transactionOnyxValue) &&
                !!transactionOnyxValue.modifiedMerchant &&
                transactionOnyxValue.modifiedMerchant !== expectedMerchant
            ) {
                transactionOnyxValue.modifiedMerchant = expectedMerchant;
            }
        }

        if (isSelfDMSplit && optimisticTransactionFromGetMoneyRequest && hasChanges) {
            // For initial splits, both optimistic transactions reuse originalTransactionID as their transactionID.
            // Use splitExpense.transactionID (the real draft ID) for snapshot entries so they share the same key
            // as the Onyx transactions. This prevents getChildTransactions from treating them as separate
            // orphaned children on the next edit, which would incorrectly delete them from the snapshot.
            const snapshotTransactionID = isCreationOfSplits ? splitExpense.transactionID : optimisticTransactionFromGetMoneyRequest.transactionID;

            // Align the snapshot's modifiedMerchant with the split's own merchant for distance transactions,
            // so the Search/Expenses view doesn't show the stale inherited original merchant (see the same fix
            // applied to the main transaction's optimisticData above).
            const snapshotModifiedMerchant =
                isDistanceRequestTransactionUtils(optimisticTransactionFromGetMoneyRequest) && !!optimisticTransactionFromGetMoneyRequest.modifiedMerchant
                    ? optimisticTransactionFromGetMoneyRequest.merchant
                    : optimisticTransactionFromGetMoneyRequest.modifiedMerchant;
            newSelfDMSplitTransactions.push({
                ...optimisticTransactionFromGetMoneyRequest,
                transactionID: snapshotTransactionID,
                modifiedMerchant: snapshotModifiedMerchant,
                ...(!isCreationOfSplits && {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}),
            });

            const reportActionsTargetReportID = selfDMReportID ?? originalSelfDMReportID;
            const targetReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsTargetReportID}` as const;
            if (iouAction && reportActionsTargetReportID) {
                const iouActionForSnapshot: OnyxTypes.ReportAction = {
                    ...iouAction,
                    // Reuse the chat reportID so downstream consumers reading the snapshot don't lose context.
                    reportID: reportActionsTargetReportID,
                } as OnyxTypes.ReportAction;
                optimisticSelfDMIouActionsByReportID[targetReportActionsKey] ??= {};
                optimisticSelfDMIouActionsByReportID[targetReportActionsKey][iouAction.reportActionID] = iouActionForSnapshot;
            }
        }

        // Only apply the money-request Onyx data when the split actually changed or is new.
        // For unchanged existing splits we still called getMoneyRequestInformation to get the
        // iouAction.reportActionID for API params, but pushing its Onyx data would overwrite
        // the split's existing pendingAction (transaction SET) and pendingAction on the IOU action
        // (report action MERGE with pendingAction: ADD), making unmodified splits appear pending.
        // Collect the optimistic child transaction for snapshot update (forward split only)
        if (!isReverseSplitOperation && optimisticTransactionFromGetMoneyRequest) {
            const childTransactionID = optimisticTransactionFromGetMoneyRequest.transactionID;
            const transactionKey: `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}` = `${ONYXKEYS.COLLECTION.TRANSACTION}${childTransactionID}`;
            // Use the transaction value from optimisticData (it may have merchant fixes applied)
            optimisticChildSnapshotEntries[transactionKey] = transactionOnyxValue;
            optimisticChildSnapshotKeys.push(transactionKey);
        }

        if (hasChanges) {
            onyxData.optimisticData?.push(...(moneyRequestInformationOnyxData.optimisticData ?? []));
            onyxData.successData?.push(...(moneyRequestInformationOnyxData.successData ?? []));
            onyxData.failureData?.push(...(moneyRequestInformationOnyxData.failureData ?? []));
            // Merging with the cached original can drop `reportID`, and the snapshot update only takes a transaction that has it
            if (isReverseSplitOperation && Object.hasOwn(transactionOnyxValue, 'reportID')) {
                revertedOriginalTransaction = transactionOnyxValue;
            }

            const reportToRestore = isSelfDMSplit ? undefined : allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${moneyRequestIOUReport.reportID}`];
            if (reportToRestore && !reportsToRestoreOnFailure.has(reportToRestore.reportID)) {
                reportsToRestoreOnFailure.set(reportToRestore.reportID, reportToRestore);
            }
        }

        // A brand-new split has no server counterpart, so on failure remove it and its thread rather than leaving it next to the restored original
        if (!splitTransaction && !isReverseSplitOperation && optimisticTransactionFromGetMoneyRequest) {
            const newSplitTransactionID = optimisticTransactionFromGetMoneyRequest.transactionID;
            const iouActionReportID = isSelfDMSplit && selfDMReportID ? selfDMReportID : moneyRequestIOUReport.reportID;
            newSplitsFailureCleanupData.push(
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.TRANSACTION}${newSplitTransactionID}`, value: null},
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${newSplitTransactionID}`, value: null},
                {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouActionReportID}`, value: {[iouAction.reportActionID]: null}},
            );
            if (transactionThreadReportID) {
                newSplitsFailureCleanupData.push(
                    {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, value: null},
                    {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, value: null},
                    {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReportID}`, value: null},
                );
            }
        }
        onyxData.optimisticData?.push(...(updateMoneyRequestParamsOnyxData.optimisticData ?? []), ...optimisticDataComments);
        onyxData.successData?.push(...(updateMoneyRequestParamsOnyxData.successData ?? []), ...successDataComments);
        onyxData.failureData?.push(...(updateMoneyRequestParamsOnyxData.failureData ?? []), ...failureDataComments);
    }

    // All transactions that were deleted in the split list will be marked as deleted in onyx.
    // Unfiltered — the loop below already branches on isSelfDMTransaction per item.
    const undeletedTransactions = allChildTransactions.filter(
        (currentTransaction) => !processedChildTransactionIDs.includes(currentTransaction?.transactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID),
    );
    const removedSplitTransactionIDs = new Set<string>();

    for (const undeletedTransaction of undeletedTransactions) {
        const splitTransaction = allTransactionsList?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${undeletedTransaction?.transactionID}`];
        const isSelfDMTransaction = splitTransaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        const selfDMReportIDForLookup = originalSelfDMReportID ?? selfDMReport?.reportID;
        const reportActionsReportID = isSelfDMTransaction ? selfDMReportIDForLookup : splitTransaction?.reportID;
        const splitReportActions = allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsReportID}`] ?? {};
        const reportNameValuePairs = allReportNameValuePairsList?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${splitTransaction?.reportID}`];
        const splitReportID = isSelfDMTransaction ? (selfDMReportIDForLookup ?? String(CONST.DEFAULT_NUMBER_ID)) : (splitTransaction?.reportID ?? String(CONST.DEFAULT_NUMBER_ID));
        const splitTransactionReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${splitReportID}`];
        const isReportArchived = isArchivedReport(reportNameValuePairs);
        const currentReportAction = Object.values(splitReportActions).find((action) => {
            const transactionID = isMoneyRequestAction(action) ? (getOriginalMessage(action)?.IOUTransactionID ?? CONST.DEFAULT_NUMBER_ID) : CONST.DEFAULT_NUMBER_ID;
            return transactionID === undeletedTransaction?.transactionID;
        });

        if (!currentReportAction) {
            Log.warn(`[Split] Can't find the report action for transaction ${undeletedTransaction?.transactionID} in report ${splitTransaction?.reportID}`);
            continue;
        }

        // For a reverse split operation (i.e. deleting one transaction from a 2-split), the other split(undeleted)
        // transaction also gets marked for deletion optimistically. This causes the undeleted split to remain visible,
        // resulting in 3 transactions(deleted, undeleted, and original) being shown at the same time when offline.
        // Since original transaction will be reverted and both splits will eventually be deleted, we remove
        // the undeleted split entirely instead of marking it for deletion.
        const forceDeleteSplitTransactionID = isReverseSplitOperation ? splitExpenses.at(0)?.transactionID : undefined;
        const shouldRemoveIOUTransaction = isReportArchived || undeletedTransaction?.transactionID === forceDeleteSplitTransactionID;
        if (shouldRemoveIOUTransaction && undeletedTransaction?.transactionID) {
            removedSplitTransactionIDs.add(undeletedTransaction.transactionID);
        }

        const {
            optimisticData: deleteExpenseOptimisticData,
            failureData: deleteExpenseFailureData,
            successData: deleteExpenseSuccessData,
        } = getDeleteTrackExpenseInformation({
            chatReport: splitTransactionReport,
            transactionID: undeletedTransaction?.transactionID,
            reportAction: currentReportAction,
            isChatReportArchived: undefined,
            currentUserAccountID: currentUserPersonalDetails.accountID,
            transactionThread: allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${currentReportAction?.childReportID}`],
            transactionThreadReportActions: allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentReportAction?.childReportID}`],
            shouldRemoveIOUTransaction,
        });

        // getDeleteTrackExpenseInformation only handles deleting the transaction report thread, so we need to update the report preview action here
        if (originalReportPreviewAction) {
            const {iouReport: currentActionIOUReport, chatReport: currentActionChatReport} = getIOUAndChatReportForIOUAction(currentReportAction, allReportsList);
            const cleanUpTransactionThreadReportOnyxData = getCleanUpTransactionThreadReportOnyxData({
                shouldDeleteTransactionThread: false,
                reportAction: currentReportAction,
                updatedReportPreviewAction: (updatedReportPreviewAction ?? originalReportPreviewAction) as OnyxTypes.ReportAction,
                shouldAddUpdatedReportPreviewActionToOnyxData: false,
                currentUserAccountID: currentUserPersonalDetails.accountID,
                iouReport: currentActionIOUReport,
                chatReport: currentActionChatReport,
                isArchivedIOUReport: isArchivedReport(allReportNameValuePairsList?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${currentActionIOUReport?.reportID}`]),
                // shouldDeleteTransactionThread is false, so the transaction-thread report actions are never read here.
                transactionThreadReportActionsParam: undefined,
            });
            updatedReportPreviewAction = cleanUpTransactionThreadReportOnyxData.updatedReportPreviewAction;
        }

        onyxData.optimisticData?.push(...(deleteExpenseOptimisticData ?? []));
        onyxData.successData?.push(...(deleteExpenseSuccessData ?? []));
        onyxData.failureData?.push(...(deleteExpenseFailureData ?? []));

        if (undeletedTransaction?.transactionID && undeletedTransaction.transactionID === forceDeleteSplitTransactionID) {
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsReportID}`,
                value: {[currentReportAction.reportActionID]: null},
            });
            // On failure restore the action so the user doesn't lose visibility. Strip child-thread
            // metadata fields — they are managed by the dedicated parent-metadata revert pushes elsewhere
            // in this flow, and re-emitting them here would double-count against those.
            const {childVisibleActionCount, childCommenterCount, childLastVisibleActionCreated, childOldestFourAccountIDs, ...restoredActionWithoutChildMetadata} = currentReportAction;
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsReportID}`,
                value: {[currentReportAction.reportActionID]: restoredActionWithoutChildMetadata},
            });
        }
    }

    // Clean up deleted split transactions from ALL snapshots to prevent stale data from showing in search results.
    // We scan allSnapshots instead of relying on currentSearchHash because the user may navigate
    // from a non-search route (e.g., from the selfDM report), making currentSearchHash undefined
    // even when valid snapshots with stale data exist.
    if (!isReverseSplitOperation && undeletedTransactions.length > 0) {
        const deletedSplitKeys = undeletedTransactions.reduce<Array<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`>>((acc, tx) => {
            if (tx?.transactionID) {
                acc.push(`${ONYXKEYS.COLLECTION.TRANSACTION}${tx.transactionID}`);
            }
            return acc;
        }, []);

        for (const [snapshotKey, snapshotValue] of Object.entries(allSnapshots ?? {})) {
            const snapshotData = snapshotValue?.data;
            if (!snapshotData || !isSnapshotKey(snapshotKey)) {
                continue;
            }
            const hasDeletedKey = deletedSplitKeys.some((k) => Object.hasOwn(snapshotData, k));
            if (!hasDeletedKey) {
                continue;
            }
            const optimisticSnapshotData: Partial<Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, null>> = {};
            const failureSnapshotData: Partial<Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, OnyxTypes.Transaction | null>> = {};
            for (const key of deletedSplitKeys) {
                optimisticSnapshotData[key] = null;
                failureSnapshotData[key] = snapshotData[key] ?? null;
            }
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: snapshotKey,
                value: {data: optimisticSnapshotData},
            });
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: snapshotKey,
                value: {data: failureSnapshotData},
            });
        }
    }
    if (isReverseSplitOperation) {
        const deletedSplitSnapshotKeys = allChildTransactions.reduce<Array<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`>>((acc, childTransaction) => {
            if (!childTransaction?.transactionID) {
                return acc;
            }

            acc.push(`${ONYXKEYS.COLLECTION.TRANSACTION}${childTransaction.transactionID}`);
            return acc;
        }, []);

        if (deletedSplitSnapshotKeys.length > 0 || newSelfDMSplitTransactions.length > 0) {
            const snapshotKeysToUpdate = new Set<`${typeof ONYXKEYS.COLLECTION.SNAPSHOT}${string}`>();
            const currentSearchHash = searchContext?.currentSearchHash;
            const activeGroupSearchHashes = searchContext?.activeGroupSearchHashes ?? [];

            if (currentSearchHash !== undefined && currentSearchHash >= 0) {
                snapshotKeysToUpdate.add(`${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchHash}` as const);
            }

            for (const searchHash of activeGroupSearchHashes) {
                if (searchHash >= 0) {
                    snapshotKeysToUpdate.add(`${ONYXKEYS.COLLECTION.SNAPSHOT}${searchHash}` as const);
                }
            }

            const originalSnapshotTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}` as const;

            // Scan all snapshots to update any that contain the split children, regardless of whether
            // the user navigated from a search route. This mirrors the approach in the !isReverseSplitOperation
            // block and fixes the case where the user initiates the revert from the selfDM report (not the
            // Expenses page), where searchContext.currentSearchHash would be undefined.
            for (const [snapshotKey, snapshotValue] of Object.entries(allSnapshots ?? {})) {
                const previousSnapshotData = snapshotValue?.data;
                if (!previousSnapshotData || !isSnapshotKey(snapshotKey)) {
                    continue;
                }

                const optimisticSnapshotData: Partial<Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, OnyxTypes.Transaction | null>> = {};
                const failureSnapshotData: Partial<Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, OnyxTypes.Transaction | null>> = {};

                const hasSplitKeys = deletedSplitSnapshotKeys.some((key) => Object.hasOwn(previousSnapshotData, key));
                if (hasSplitKeys) {
                    for (const deletedSplitSnapshotKey of deletedSplitSnapshotKeys) {
                        optimisticSnapshotData[deletedSplitSnapshotKey] = null;
                        failureSnapshotData[deletedSplitSnapshotKey] = previousSnapshotData[deletedSplitSnapshotKey] ?? null;
                    }

                    if (revertedOriginalTransaction) {
                        const groupSourceTransaction = findSnapshotGroupSourceTransaction(previousSnapshotData, revertedOriginalTransaction, groupSourceCandidateTransactionIDs);

                        optimisticSnapshotData[originalSnapshotTransactionKey] = groupSourceTransaction
                            ? rescaleSnapshotGroupAmount(revertedOriginalTransaction, groupSourceTransaction)
                            : revertedOriginalTransaction;
                        failureSnapshotData[originalSnapshotTransactionKey] = previousSnapshotData[originalSnapshotTransactionKey] ?? null;
                    }
                } else if (snapshotKeysToUpdate.has(snapshotKey)) {
                    // Snapshot doesn't contain the split children but is an active search snapshot —
                    // inject the restored original transaction so it appears in Reports > Expenses.
                    for (const newSelfDMSplitTransaction of newSelfDMSplitTransactions) {
                        const groupSourceTransaction = findSnapshotGroupSourceTransaction(previousSnapshotData, newSelfDMSplitTransaction, [
                            newSelfDMSplitTransaction.transactionID,
                            ...groupSourceCandidateTransactionIDs,
                        ]);
                        optimisticSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${newSelfDMSplitTransaction.transactionID}`] = rescaleSnapshotGroupAmount(
                            newSelfDMSplitTransaction,
                            groupSourceTransaction,
                        );
                        failureSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${newSelfDMSplitTransaction.transactionID}`] = null;
                    }
                }

                const reportActionsMergePatch: Record<string, Record<string, OnyxTypes.ReportAction>> = {};
                const reportActionsFailurePatch: Record<string, Record<string, null>> = {};
                let didTouchReportActions = false;
                if (optimisticSnapshotData[originalSnapshotTransactionKey] || Object.keys(optimisticSnapshotData).some((k) => k.startsWith(ONYXKEYS.COLLECTION.TRANSACTION))) {
                    for (const [actionsKey, actionsMap] of Object.entries(optimisticSelfDMIouActionsByReportID)) {
                        if (Object.keys(actionsMap).length === 0) {
                            continue;
                        }
                        reportActionsMergePatch[actionsKey] = actionsMap;
                        reportActionsFailurePatch[actionsKey] = Object.fromEntries(Object.keys(actionsMap).map((actionID) => [actionID, null]));
                        didTouchReportActions = true;
                    }
                }

                if (Object.keys(optimisticSnapshotData).length === 0 && !didTouchReportActions) {
                    continue;
                }

                onyxData.optimisticData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: snapshotKey,
                    value: {
                        data: {
                            ...optimisticSnapshotData,
                            ...reportActionsMergePatch,
                        },
                    },
                });
                onyxData.failureData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: snapshotKey,
                    value: {
                        data: {
                            ...failureSnapshotData,
                            ...reportActionsFailurePatch,
                        },
                    },
                });
            }
        }
    }

    if (!isReverseSplitOperation) {
        // Use SET to update originalTransaction more quickly in Onyx as compared to MERGE to prevent UI inconsistency
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`,
            value: {
                ...originalTransaction,
                reportID: CONST.REPORT.SPLIT_REPORT_ID,
            },
        });

        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`,
            value: originalTransaction ?? null,
        });

        // On repeated split→revert→split cycles, a reverse split always mints a brand-new report action for the
        // revived original transaction (see `currentReportActionID: undefined` below) instead of reusing/deleting
        // the previous one. If the user never goes back online between cycles, those old report actions pile up
        // as undeleted duplicates of the same transaction. Clean up every one of them here, not just `firstIOU`.
        const iouActionsToCleanUp = [firstIOU, ...extraIOUActions].filter(
            (action): action is OnyxTypes.ReportAction => !!action && action.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        );
        if (iouActionsToCleanUp.length > 0 && isCreationOfSplits) {
            // For selfDM splits, also resolve the Concierge "What would you like to do with this expense?"
            // whisper so it disappears along with the original expense when splits are created.
            const whisperAction = isOriginalTransactionInSelfDM
                ? getTrackExpenseActionableWhisper(originalTransactionID, originalSelfDMReportID, allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalSelfDMReportID}`])
                : undefined;
            const whisperActionID = whisperAction?.reportActionID;
            // For selfDM, use the selfDM report ID for report actions
            const reportActionsReportID = isOriginalTransactionInSelfDM ? originalSelfDMReportID : iouReport?.reportID;

            for (const iouActionToCleanUp of iouActionsToCleanUp) {
                const updatedReportAction = {
                    [iouActionToCleanUp.reportActionID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        previousMessage: iouActionToCleanUp.message,
                        message: [
                            {
                                type: 'COMMENT',
                                html: '',
                                text: '',
                                isEdited: true,
                                isDeletedParentAction: true,
                            },
                        ],
                        originalMessage: {
                            IOUTransactionID: null,
                        },
                        errors: null,
                        childReportID: null,
                    },
                    ...(whisperActionID && {
                        [whisperActionID]: {
                            originalMessage: {resolution: CONST.REPORT.ACTIONABLE_TRACK_EXPENSE_WHISPER_RESOLUTION.NOTHING},
                        },
                    }),
                };
                const {iouReport: iouActionIOUReport, chatReport: iouActionChatReport} = getIOUAndChatReportForIOUAction(iouActionToCleanUp, allReportsList);

                const {optimisticData, successData, failureData} = getCleanUpTransactionThreadReportOnyxData({
                    transactionThreadID: iouActionToCleanUp.childReportID,
                    shouldDeleteTransactionThread: true,
                    reportAction: iouActionToCleanUp,
                    updatedReportPreviewAction: updatedReportPreviewAction as OnyxTypes.ReportAction,
                    currentUserAccountID: currentUserPersonalDetails.accountID,
                    transactionThread: allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${iouActionToCleanUp.childReportID}`],
                    iouReport: iouActionIOUReport,
                    chatReport: iouActionChatReport,
                    isArchivedIOUReport: isArchivedReport(allReportNameValuePairsList?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouActionIOUReport?.reportID}`]),
                    transactionThreadReportActionsParam: allReportActionsList?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouActionToCleanUp.childReportID}`],
                });

                onyxData.optimisticData?.push(...optimisticData);
                onyxData.optimisticData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsReportID}`,
                    value: updatedReportAction,
                });

                onyxData.successData?.push(...successData);
                onyxData.successData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${isOriginalTransactionInSelfDM ? originalSelfDMReportID : iouReport?.reportID}`,
                    value: {
                        [iouActionToCleanUp.reportActionID]: {
                            pendingAction: null,
                        },
                    },
                });

                onyxData.failureData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportActionsReportID}`,
                    value: {
                        [iouActionToCleanUp.reportActionID]: {
                            ...iouActionToCleanUp,
                            pendingAction: null,
                        },
                        // Revert the optimistic "resolved" state on the Concierge actionable whisper so that if
                        // the split API call fails, the whisper reappears alongside the restored original expense.
                        ...(whisperActionID && {
                            [whisperActionID]: {
                                originalMessage: {
                                    resolution:
                                        (whisperAction && isActionOfType(whisperAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER)
                                            ? getOriginalMessage(whisperAction)?.resolution
                                            : null) ?? null,
                                },
                            },
                        }),
                    },
                });
                onyxData.failureData?.push(...failureData);
            }
        } else {
            pushUpdatedReportPreviewActionToOnyxData();
        }

        // Update all snapshots containing the relevant transactions.
        // We scan allSnapshots instead of relying solely on currentSearchHash because the user may navigate
        // from a non-search route (e.g., Inbox), making currentSearchHash undefined even when valid snapshots exist.
        if (newSelfDMSplitTransactions.length > 0) {
            const originalTransactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}` as const;
            const splitTransactionKeys = newSelfDMSplitTransactions.map((tx) => `${ONYXKEYS.COLLECTION.TRANSACTION}${tx.transactionID}` as const);

            for (const [snapshotKey, snapshot] of Object.entries(allSnapshots ?? {})) {
                if (!snapshot?.data || !isSnapshotKey(snapshotKey)) {
                    continue;
                }

                const optimisticSnapshotData: Partial<Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, OnyxTypes.Transaction | null>> = {};
                const failureSnapshotData: Partial<Record<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}`, OnyxTypes.Transaction | null>> = {};

                // When creating splits: replace the original transaction with the new split transactions.
                if (isCreationOfSplits && Object.hasOwn(snapshot.data, originalTransactionSnapshotKey)) {
                    const previousOriginalTransaction = snapshot.data[originalTransactionSnapshotKey] as OnyxTypes.Transaction | undefined;
                    optimisticSnapshotData[originalTransactionSnapshotKey] = null;
                    failureSnapshotData[originalTransactionSnapshotKey] = previousOriginalTransaction ?? originalTransaction ?? null;
                    for (const newSelfDMSplitTransaction of newSelfDMSplitTransactions) {
                        optimisticSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${newSelfDMSplitTransaction.transactionID}`] = rescaleSnapshotGroupAmount(
                            newSelfDMSplitTransaction,
                            previousOriginalTransaction,
                        );
                        failureSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${newSelfDMSplitTransaction.transactionID}`] = null;
                    }
                } else if (!isCreationOfSplits && splitTransactionKeys.some((k) => Object.hasOwn(snapshot.data, k))) {
                    // When editing splits: update the existing split transactions in place.
                    for (const newSelfDMSplitTransaction of newSelfDMSplitTransactions) {
                        const splitTransactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${newSelfDMSplitTransaction.transactionID}` as const;
                        const previousSplitTransaction = snapshot.data[splitTransactionKey] as OnyxTypes.Transaction | undefined;
                        const groupSourceTransaction = findSnapshotGroupSourceTransaction(snapshot.data, newSelfDMSplitTransaction, [
                            newSelfDMSplitTransaction.transactionID,
                            ...groupSourceCandidateTransactionIDs,
                        ]);
                        optimisticSnapshotData[splitTransactionKey] = rescaleSnapshotGroupAmount(newSelfDMSplitTransaction, groupSourceTransaction);
                        failureSnapshotData[splitTransactionKey] = previousSplitTransaction ?? null;
                    }
                }

                // Embed the new IOU actions for newly-written selfDM split transactions so search-page
                // rendering can resolve `from` / actorAccountID for them.
                const reportActionsMergePatch: Record<string, Record<string, OnyxTypes.ReportAction>> = {};
                const reportActionsFailurePatch: Record<string, Record<string, null>> = {};
                let didTouchReportActions = false;
                if (Object.keys(optimisticSnapshotData).length > 0) {
                    for (const [actionsKey, actionsMap] of Object.entries(optimisticSelfDMIouActionsByReportID)) {
                        if (Object.keys(actionsMap).length === 0) {
                            continue;
                        }
                        reportActionsMergePatch[actionsKey] = actionsMap;
                        reportActionsFailurePatch[actionsKey] = Object.fromEntries(Object.keys(actionsMap).map((actionID) => [actionID, null]));
                        didTouchReportActions = true;
                    }
                }

                if (Object.keys(optimisticSnapshotData).length === 0 && !didTouchReportActions) {
                    continue;
                }

                onyxData.optimisticData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: snapshotKey,
                    value: {data: {...optimisticSnapshotData, ...reportActionsMergePatch}},
                });
                onyxData.failureData?.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: snapshotKey,
                    value: {data: {...failureSnapshotData, ...reportActionsFailurePatch}},
                });
            }
        }
        // Build the snapshot data update: remove original transaction and add child transactions.
        // Besides the current search snapshot, also update the snapshot of every active group (group-by views) that contains
        // the original transaction. Otherwise, while offline, the expanded group keeps the original transaction with the
        // optimistic SPLIT_REPORT_ID and it is shown as "Unreported".
        const originalTransactionSnapshotKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}` as const;
        const currentSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${searchContext?.currentSearchHash}` as const;
        const snapshotKeysToUpdate: Array<`${typeof ONYXKEYS.COLLECTION.SNAPSHOT}${string}`> = [currentSnapshotKey];
        for (const searchHash of searchContext?.activeGroupSearchHashes ?? []) {
            const groupSnapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${searchHash}` as const;
            const groupSnapshotData = allSnapshots?.[groupSnapshotKey]?.data;
            if (groupSnapshotKey === currentSnapshotKey || !groupSnapshotData || !Object.hasOwn(groupSnapshotData, originalTransactionSnapshotKey)) {
                continue;
            }
            snapshotKeysToUpdate.push(groupSnapshotKey);
        }

        const activeGroupBy = searchContext?.currentSearchQueryJSON?.groupBy;
        for (const snapshotKey of snapshotKeysToUpdate) {
            const snapshotData = allSnapshots?.[snapshotKey]?.data;
            const rescaledChildSnapshotEntries: SearchResultDataType = {};
            for (const childKey of optimisticChildSnapshotKeys) {
                const childTransaction = optimisticChildSnapshotEntries[childKey];
                if (!childTransaction) {
                    continue;
                }
                if (
                    snapshotKey !== currentSnapshotKey &&
                    !isSplitInGroupSnapshot(childTransaction, allSnapshots?.[snapshotKey], snapshotData?.[originalTransactionSnapshotKey], activeGroupBy)
                ) {
                    continue;
                }
                const groupSourceTransaction = findSnapshotGroupSourceTransaction(snapshotData, childTransaction, [childTransaction.transactionID, ...groupSourceCandidateTransactionIDs]);
                rescaledChildSnapshotEntries[childKey] = rescaleSnapshotGroupAmount(childTransaction, groupSourceTransaction);
            }

            const optimisticSnapshotData: SearchResultDataType = {
                [originalTransactionSnapshotKey]: null,
                ...rescaledChildSnapshotEntries,
            };

            // On failure, restore the original transaction and remove the child transactions
            // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
            const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
            failureSnapshotData[originalTransactionSnapshotKey] =
                snapshotKey === currentSnapshotKey ? (originalTransaction ?? null) : (snapshotData?.[originalTransactionSnapshotKey] ?? originalTransaction ?? null);
            for (const childKey of optimisticChildSnapshotKeys) {
                failureSnapshotData[childKey] = null;
            }

            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: snapshotKey,
                value: {
                    data: optimisticSnapshotData,
                },
            });

            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: snapshotKey,
                value: {
                    data: failureSnapshotData,
                },
            });
        }
    } else {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`,
            value: {
                errors: null,
            },
        });
        pushUpdatedReportPreviewActionToOnyxData();

        const originalTransactionThreadReportID = splits.at(0)?.transactionThreadReportID;
        if (splitThreadComments.length > 0 && originalTransactionThreadReportID && splitTransactionThreadReportID) {
            const optimisticMovedComments: Record<string, OnyxTypes.ReportAction> = {};
            const optimisticRemovedComments: Record<string, null> = {};
            const successMovedComments: OnyxCollection<NullishDeep<OnyxTypes.ReportAction>> = {};
            const failureMovedCommentsRemoval: Record<string, null> = {};
            const failureRestoredComments: Record<string, OnyxTypes.ReportAction> = {};

            for (const comment of splitThreadComments) {
                optimisticMovedComments[comment.reportActionID] = {
                    ...comment,
                    reportID: originalTransactionThreadReportID,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                };
                optimisticRemovedComments[comment.reportActionID] = null;
                successMovedComments[comment.reportActionID] = {pendingAction: null};
                failureMovedCommentsRemoval[comment.reportActionID] = null;
                failureRestoredComments[comment.reportActionID] = comment;
            }

            onyxData.optimisticData?.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalTransactionThreadReportID}`,
                    value: optimisticMovedComments,
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitTransactionThreadReportID}`,
                    value: optimisticRemovedComments,
                },
            );

            onyxData.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalTransactionThreadReportID}`,
                value: successMovedComments,
            });

            onyxData.failureData?.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalTransactionThreadReportID}`,
                    value: failureMovedCommentsRemoval,
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${splitTransactionThreadReportID}`,
                    value: failureRestoredComments,
                },
            );
        }
    }

    // Removing every split that lived in an expense report empties it, both for a regular update and a reverse split. Without
    // this the report and its preview stay behind holding only pending-delete splits, and opening it shows the Not Found page.
    // Pushed after both branches so the updated report preview action above can't overwrite the preview's pending deletion.
    const emptiedExpenseReportIDs = isCreationOfSplits
        ? []
        : getExpenseReportIDsEmptiedBySplitUpdate(expenseReportID, originalTransactionID, splitExpenses, allTransactionsList, allReportsList);
    for (const emptiedExpenseReportID of emptiedExpenseReportIDs) {
        pushExpenseReportDeletionToOnyxData(emptiedExpenseReportID);
    }

    // Each split write sets the old count plus one, so the count is rebuilt from the report's own count, as Onyx may hold only some of its transactions.
    const splitMemberTransactions = Object.values(allTransactionsList ?? {}).filter((transaction) => isPartOfSplit(transaction, originalTransactionID));
    // A split pending deletion keeps its row and stays counted, as with any delete, so only the original, saved splits and removed splits leave.
    const isLeavingItsReport = (transaction: OnyxEntry<OnyxTypes.Transaction>) =>
        transaction?.transactionID === originalTransactionID ||
        processedChildTransactionIDs.includes(transaction?.transactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID) ||
        removedSplitTransactionIDs.has(transaction?.transactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID);
    const countedReportIDs = new Set([expenseReportID, ...splitMemberTransactions.map((splitMemberTransaction) => splitMemberTransaction?.reportID), ...savedSplitCountByReportID.keys()]);
    for (const countedReportID of countedReportIDs) {
        if (!countedReportID || emptiedExpenseReportIDs.includes(countedReportID)) {
            continue;
        }
        if (optimisticReportsByID.has(countedReportID) && !reportsWithMembershipChanges.has(countedReportID)) {
            continue;
        }
        const countedReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${countedReportID}`];
        if (!countedReport || !isMoneyRequestReport(countedReport)) {
            continue;
        }
        const isWrittenBySplit = reportsToRestoreOnFailure.has(countedReportID);
        if (countedReport.transactionCount === undefined) {
            // With no count to start from, the split write's guess is cleared rather than kept
            if (isWrittenBySplit) {
                onyxData.optimisticData?.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${countedReportID}`, value: {transactionCount: null}});
            }
            continue;
        }
        const membersInReport = splitMemberTransactions.filter((splitMemberTransaction) => splitMemberTransaction?.reportID === countedReportID);
        const leavingCount = membersInReport.filter(isLeavingItsReport).length;
        const savedSplitCount = savedSplitCountByReportID.get(countedReportID) ?? 0;
        // The report holds at least the rows this split leaves in it, even when its count was already wrong
        const transactionCount = Math.max(countedReport.transactionCount - leavingCount + savedSplitCount, membersInReport.length - leavingCount + savedSplitCount);
        if (!isWrittenBySplit && transactionCount === countedReport.transactionCount) {
            continue;
        }
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${countedReportID}`,
            value: {transactionCount},
        });
        if (!isWrittenBySplit) {
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${countedReportID}`,
                value: {transactionCount: countedReport.transactionCount},
            });
        }
    }

    if (!isCreationOfSplits && !isReverseSplitOperation) {
        const splitUpdateFailureDataKeys: Array<`${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}` | `${typeof ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${string}`> = [
            `${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${originalTransactionID}`,
            `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`,
            ...splitExpenses.filter((splitExpense) => !!splitExpense.transactionID).map((splitExpense) => `${ONYXKEYS.COLLECTION.TRANSACTION}${splitExpense.transactionID}` as const),
        ];

        for (const key of new Set(splitUpdateFailureDataKeys)) {
            onyxData.failureData?.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key,
                    value: {errors: null},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key,
                    value: {errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage')},
                },
            );
        }
    }

    // The new splits are removed on failure, so surface the error on the restored original expense instead
    if (isCreationOfSplits) {
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`,
            value: {errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericSplitFailureMessage')},
        });

        // Expense previews and threads only render report action errors, so put the error on the original expense's action too
        const originalActionReportID = isOriginalTransactionInSelfDM ? originalSelfDMReportID : iouReport?.reportID;
        if (firstIOU?.reportActionID && originalActionReportID) {
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalActionReportID}`,
                value: {[firstIOU.reportActionID]: {errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericSplitFailureMessage')}},
            });
        }
    }

    const reconciledDeletionReportIDs = new Set<string>();
    if (!isCreationOfSplits && (isReverseSplitOperation || splitExpenses.length < existingChildIDs.size) && splitExpenses.every((split) => existingChildIDs.has(split.transactionID))) {
        const deletionReportsByID = new Map<string, OnyxTypes.Report>();
        const applySplitAmount = (transaction: OnyxTypes.Transaction, isRemoval: boolean) => {
            const reportID = transaction.reportID;
            const originalReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
            if (!reportID || !originalReport || !isMoneyRequestReport(originalReport) || emptiedExpenseReportIDs.includes(reportID)) {
                return;
            }
            const previousReport = deletionReportsByID.get(reportID) ?? originalReport;
            const zeroTransaction = {...transaction, amount: 0, modifiedAmount: 0};
            const {updatedMoneyRequestReport, isTotalIndeterminate} = getUpdatedMoneyRequestReportData(
                previousReport,
                isRemoval ? zeroTransaction : transaction,
                isRemoval ? transaction : zeroTransaction,
                isOnHold(transaction),
                policy,
                getCurrencyDecimals,
                currentUserPersonalDetails.accountID,
            );
            if (updatedMoneyRequestReport) {
                deletionReportsByID.set(reportID, {
                    ...updatedMoneyRequestReport,
                    ...(isTotalIndeterminate && {pendingFields: {...updatedMoneyRequestReport.pendingFields, total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}),
                });
            }
        };
        // Removing a split can redistribute its amount or reduce the expense. Reconcile both from the
        // original report, not from sibling writes, without discarding spend outside the cached split.
        for (const child of allChildTransactions) {
            if (child) {
                applySplitAmount(child, true);
            }
        }
        for (const savedTransaction of savedTransactionsForReportTotals) {
            applySplitAmount(savedTransaction, false);
        }
        const transactionsForFormula: Record<string, OnyxTypes.Transaction> = {};
        for (const child of allChildTransactions) {
            if (child) {
                transactionsForFormula[child.transactionID] = {...child, reportID: CONST.REPORT.UNREPORTED_REPORT_ID};
            }
        }
        for (const savedTransaction of savedTransactionsForReportTotals) {
            transactionsForFormula[savedTransaction.transactionID] = savedTransaction;
        }
        for (const [reportID, financialReport] of deletionReportsByID) {
            const updatedReport = isReportTotalPending(financialReport)
                ? financialReport
                : maybeUpdateReportNameForFormulaTitle(
                      financialReport,
                      policy,
                      getCurrencyDecimals,
                      transactionsForFormula,
                      allReportNameValuePairsList?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`],
                  );
            optimisticReportsByID.set(reportID, updatedReport);
            reconciledDeletionReportIDs.add(reportID);
            if (!reportsToRestoreOnFailure.has(reportID)) {
                const originalReport = allReportsList?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
                if (originalReport) {
                    reportsToRestoreOnFailure.set(reportID, originalReport);
                }
            }
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: getSplitReportSnapshotUpdate(updatedReport),
            });
        }
    }

    // Search embeds reports separately from the live collection. Use the final sibling total in every
    // affected snapshot, including snapshots the builder creates optimistically during this request.
    for (const [reportID, updatedReport] of optimisticReportsByID) {
        if (reportsWithMembershipChanges.has(reportID) && !reconciledDeletionReportIDs.has(reportID)) {
            continue;
        }
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
        const snapshotKeys = new Set<`${typeof ONYXKEYS.COLLECTION.SNAPSHOT}${string}`>();
        for (const [snapshotKey, snapshot] of Object.entries(snapshotsBeforeSplit ?? {})) {
            if (snapshot?.data?.[reportKey]) {
                snapshotKeys.add(`${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotKey.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length)}`);
            }
        }
        for (const update of onyxData.optimisticData ?? []) {
            if (
                update.key.startsWith(ONYXKEYS.COLLECTION.SNAPSHOT) &&
                update.value &&
                typeof update.value === 'object' &&
                'data' in update.value &&
                update.value.data &&
                typeof update.value.data === 'object' &&
                reportKey in update.value.data
            ) {
                snapshotKeys.add(`${ONYXKEYS.COLLECTION.SNAPSHOT}${update.key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length)}`);
            }
        }
        for (const snapshotKey of snapshotKeys) {
            const previousReport = snapshotsBeforeSplit?.[snapshotKey]?.data?.[reportKey];
            const optimisticSnapshotData: NullishDeep<SearchResultDataType> = {};
            optimisticSnapshotData[reportKey] = {
                ...getSplitReportSnapshotUpdate(updatedReport),
                // A newly inserted report needs its known count for export; existing snapshot counts may be newer.
                ...(!previousReport && updatedReport.transactionCount !== undefined && {transactionCount: updatedReport.transactionCount}),
            };
            const successSnapshotData: NullishDeep<SearchResultDataType> = {};
            successSnapshotData[reportKey] = {pendingFields: {total: null}};
            const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
            failureSnapshotData[reportKey] = previousReport ? getSplitReportSnapshotUpdate(previousReport) : null;
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: snapshotKey,
                value: {data: optimisticSnapshotData},
            });
            onyxData.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: snapshotKey,
                value: {data: successSnapshotData},
            });
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: snapshotKey,
                value: {data: failureSnapshotData},
            });
        }
    }

    for (const [reportID, reportToRestore] of reportsToRestoreOnFailure) {
        const isEditingReportOnly = optimisticReportsByID.has(reportID) && !reportsWithMembershipChanges.has(reportID);
        // Rollback restores the original state, but success must clear the marker: the captured value
        // may belong to an earlier queued request that has also completed by the time cleanup is applied.
        const accumulatedReportFailureCleanup = optimisticReportsByID.has(reportID) ? {pendingFields: {total: reportToRestore.pendingFields?.total ?? null}} : {};
        if (optimisticReportsByID.has(reportID)) {
            onyxData.successData?.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {pendingFields: {total: null}}});
        }
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                ...(optimisticReportsByID.has(reportID)
                    ? {
                          reportName: reportToRestore.reportName ?? null,
                          ownerAccountID: reportToRestore.ownerAccountID ?? null,
                          managerID: reportToRestore.managerID ?? null,
                          ...(!isEditingReportOnly && {lastReadTime: reportToRestore.lastReadTime ?? null}),
                          ...accumulatedReportFailureCleanup,
                      }
                    : {}),
                total: reportToRestore.total ?? null,
                unheldTotal: reportToRestore.unheldTotal ?? null,
                nonReimbursableTotal: reportToRestore.nonReimbursableTotal ?? null,
                unheldNonReimbursableTotal: reportToRestore.unheldNonReimbursableTotal ?? null,
                reimbursableTotal: reportToRestore.reimbursableTotal ?? null,
                unheldReimbursableTotal: reportToRestore.unheldReimbursableTotal ?? null,
                ...(!isEditingReportOnly && {
                    transactionCount: reportToRestore.transactionCount ?? null,
                    lastVisibleActionCreated: reportToRestore.lastVisibleActionCreated ?? null,
                }),
            },
        });
    }

    // The selfDM split builder's own failure data only covers the transaction and IOU action, so put back the preview fields it overwrote
    for (const [reportID, selfDMReportToRestore] of selfDMReportsToRestoreOnFailure) {
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastMessageText: selfDMReportToRestore.lastMessageText ?? null,
                lastMessageHtml: selfDMReportToRestore.lastMessageHtml ?? null,
                lastReadTime: selfDMReportToRestore.lastReadTime ?? null,
                lastVisibleActionCreated: selfDMReportToRestore.lastVisibleActionCreated ?? null,
            },
        });
    }
    onyxData.failureData?.push(...newSplitsFailureCleanupData);

    // The growl waits for the server, and a rejected split removes the new split it waits on, so the growl would never show.
    // Point it at an expense that stays and carries the error instead: the restored original when creating splits, or a
    // split that already existed when editing them.
    if (growlTransactionID) {
        const existingChildTransactionIDs = new Set(allChildTransactions.map((childTransaction) => childTransaction?.transactionID));
        const failedGrowlTransactionID = isCreationOfSplits
            ? originalTransactionID
            : splitExpenses.find((splitExpense) => existingChildTransactionIDs.has(splitExpense.transactionID))?.transactionID;
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS,
            value: {[growlTransactionID]: null, ...(failedGrowlTransactionID ? {[failedGrowlTransactionID]: CONST.SEARCH.DATA_TYPES.EXPENSE} : {})},
        });
    }

    // A caller that navigates as part of saving passes a barrier, because applying optimisticData mid-transition re-renders the screen it is navigating to. Callers with no navigation pass none and write immediately.
    const writeSplit = <TCommand extends WriteCommand>(command: TCommand, parameters: ApiRequestCommandParameters[TCommand]) => {
        if (!writeBarrier) {
            apiWrite(command, parameters, onyxData);
            return;
        }
        writeWhenReady(command, parameters, onyxData, writeBarrier);
    };

    if (isReverseSplitOperation) {
        // A reverse split always has exactly one split left.
        const [firstSplit] = splits;
        const parameters: RevertSplitTransactionParams = {
            ...firstSplit,
            comment: firstSplit.comment?.comment,
            waypoints: firstSplit.waypoints ? JSON.stringify(firstSplit.waypoints) : undefined,
            copiedComments: firstSplit.copiedComments ? JSON.stringify(firstSplit.copiedComments) : undefined,
        };
        writeSplit(WRITE_COMMANDS.REVERT_SPLIT_TRANSACTION, parameters);
    } else {
        // Prepare splitApiParams for the Transaction_Split API call which requires a specific format for the splits
        // The format is: splits[0][amount], splits[0][category], splits[0][tag] etc.
        const splitApiParams = {} as Record<string, string | number | boolean>;
        for (const [i, split] of splits.entries()) {
            for (const [key, value] of Object.entries(split)) {
                splitApiParams[`splits[${i}][${key}]`] = value !== null && typeof value === 'object' ? JSON.stringify(value) : value;
            }
        }

        const splitParameters: SplitTransactionParams = {
            ...splitApiParams,
            transactionID: originalTransactionID,
        };

        writeSplit(isCreationOfSplits ? WRITE_COMMANDS.SPLIT_TRANSACTION : WRITE_COMMANDS.UPDATE_SPLIT_TRANSACTION, splitParameters);
    }

    // Creating splits moves the original to SPLIT_REPORT_ID, so drop it from a carousel seeded from the report it left, like any
    // other move. Otherwise the arrows keep paging to it. In the split-expenses flow, wait for the navigation like writeSplit does.
    if (isCreationOfSplits) {
        const removeOriginalTransactionFromCarousel = () => {
            removeActiveTransactionIDsForReport([originalTransactionID], originalTransaction?.reportID);
        };
        if (isFromSplitExpensesFlow) {
            TransitionTracker.runAfterTransitions({callback: removeOriginalTransactionFromCarousel, waitForUpcomingTransition: true});
        } else {
            removeOriginalTransactionFromCarousel();
        }
    }
    TransitionTracker.runAfterTransitions({callback: () => removeDraftSplitTransaction(originalTransactionID), waitForUpcomingTransition: true});
}

export {getExpenseReportIDsEmptiedBySplitUpdate, hasEditableSplitExpenseLeft, updateSplitTransactions, willSplitUpdateEmptyExpenseReport};
export type {UpdateSplitTransactionsData};
