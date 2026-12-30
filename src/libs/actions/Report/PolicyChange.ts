/**
 * Builds the Onyx updates made when a report's expenses move to another workspace: distance rate repricing,
 * violations, Concierge actions and the recalculated report totals.
 */
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {TransactionThreadInfo} from '@libs/API/parameters';
import DateUtils from '@libs/DateUtils';
import getDistanceTransactionForPolicyChange from '@libs/getDistanceTransactionForPolicyChange';
import {hasDependentTags, isGroupPolicy} from '@libs/PolicyUtils';
import {getIOUActionsByTransactionID} from '@libs/ReportActionsUtils';
import {
    buildOptimisticConciergeAutoSelectDistanceRateReportAction,
    buildOptimisticCreatedReportAction,
    buildOptimisticModifiedExpenseReportAction,
    buildTransactionThread,
    generateReportID,
} from '@libs/ReportUtils';
import {getAmount, getConvertedAmount, getCurrency, getNegatedAmountTransaction, getReimbursable, hasValidModifiedAmount, isOnHold} from '@libs/TransactionUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyTagLists, Report, Rule, Transaction, TransactionViolations} from '@src/types/onyx';
import type {ReportActions} from '@src/types/onyx/ReportAction';

import type {OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type ChangePolicyExpenseData = {
    sourcePolicy: OnyxEntry<Policy>;
    policies: OnyxCollection<Policy>;
    policyCategories: OnyxEntry<PolicyCategories>;
    policyTagList: OnyxEntry<PolicyTagLists>;
    transactionViolations: OnyxCollection<TransactionViolations>;
    reportActions: OnyxEntry<ReportActions>;
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    isVendorMatchingBetaEnabled: boolean;
};

/** Data for repricing and violations when an IOU report moves to a workspace. `reportActions` holds the IOU report's actions. */
type MoveIOUReportExpenseData = Omit<ChangePolicyExpenseData, 'sourcePolicy' | 'policies'>;

type DistanceRateThreadData = Pick<TransactionThreadInfo, 'modifiedExpenseReportActionID' | 'transactionThreadReportID' | 'transactionThreadCreatedReportActionID'>;

/** Whether moving an expense to another workspace changed its price, given both in expense report amounts. */
function hasPolicyMoveChangedPrice(originalTransaction: Transaction, updatedTransaction: Transaction): boolean {
    return getAmount(originalTransaction, true) !== getAmount(updatedTransaction, true) || getCurrency(originalTransaction) !== getCurrency(updatedTransaction);
}

type ReportTotals = Pick<Report, 'total' | 'unheldTotal' | 'reimbursableTotal' | 'nonReimbursableTotal' | 'unheldReimbursableTotal' | 'unheldNonReimbursableTotal'>;

/**
 * Whether the transactions are all of the report's. Search can load only some of a report's expenses, while its cached totals count all of them.
 * Pass the ones waiting to be deleted too, since transactionCount includes them until the server deletes them.
 */
function isEveryReportTransactionLoaded(report: Pick<Report, 'transactionCount'>, transactions: Transaction[]): boolean {
    return report.transactionCount !== undefined && transactions.length >= report.transactionCount;
}

/**
 * Whether a moved report can switch to the workspace currency before the server responds. The app has no exchange rates, so it can only
 * total the report in that currency when every expense is loaded and already in it. Queued deletions count as loaded but aren't totaled.
 */
function isEveryExpenseInWorkspaceCurrency(
    report: Pick<Report, 'transactionCount'>,
    reportTransactions: Transaction[],
    updatedTransactions: Transaction[],
    workspaceCurrency: string,
): boolean {
    return isEveryReportTransactionLoaded(report, reportTransactions) && updatedTransactions.every((transaction) => getCurrency(transaction) === workspaceCurrency);
}

/** Adds a signed amount to each report total that counts the transaction. Totals that aren't cached stay unknown. */
function addTransactionAmountToReportTotals(totals: ReportTotals, transaction: Transaction, amount: number): ReportTotals {
    const isUnheld = !isOnHold(transaction);
    const isReimbursable = getReimbursable(transaction);
    const add = (value: number | undefined, isCounted: boolean) => (value !== undefined && isCounted ? value + amount : value);
    return {
        total: add(totals.total, true),
        unheldTotal: add(totals.unheldTotal, isUnheld),
        reimbursableTotal: add(totals.reimbursableTotal, isReimbursable),
        unheldReimbursableTotal: add(totals.unheldReimbursableTotal, isReimbursable && isUnheld),
        nonReimbursableTotal: add(totals.nonReimbursableTotal, !isReimbursable),
        unheldNonReimbursableTotal: add(totals.unheldNonReimbursableTotal, !isReimbursable && isUnheld),
    };
}

/**
 * Calculates a report's totals after its expenses move to a workspace in another currency or get repriced.
 * The original and updated transactions must be in the same order and use expense report amounts.
 */
function getPolicyChangeReportTotals({
    report,
    originalTransactions,
    updatedTransactions,
    sourceCurrency,
    destinationCurrency,
    isEveryTransactionLoaded,
}: {
    report: ReportTotals;
    originalTransactions: Transaction[];
    updatedTransactions: Transaction[];
    sourceCurrency: string | undefined;
    destinationCurrency: string;
    /** Whether the report's totals can be rebuilt from its transactions, because none are missing */
    isEveryTransactionLoaded: boolean;
}): ReportTotals {
    const isReportCurrencyUnchanged = sourceCurrency === destinationCurrency;
    const getReportCurrencyAmount = (transaction: Transaction, canUseConversion: boolean): number | undefined => {
        if (getCurrency(transaction) === destinationCurrency) {
            if (transaction.amount == null && !hasValidModifiedAmount(transaction)) {
                return undefined;
            }
            return getAmount(transaction, true);
        }
        return canUseConversion && transaction.convertedAmount != null ? getConvertedAmount(transaction, true) : undefined;
    };
    const hasUnvaluedTransaction = updatedTransactions.some((transaction, index) => {
        const originalTransaction = originalTransactions[index];
        const isPriceUnchanged = !hasPolicyMoveChangedPrice(originalTransaction, transaction);
        return getReportCurrencyAmount(transaction, isReportCurrencyUnchanged && isPriceUnchanged) === undefined;
    });
    // Unknown FX may already be included in cached totals, or excluded for an expense added offline, and expenses that aren't loaded are only in cached totals.
    // Apply only known differences to that baseline and leave absent subtotals unknown.
    const shouldAdjustCachedTotals = isReportCurrencyUnchanged && (hasUnvaluedTransaction || !isEveryTransactionLoaded);
    let newTotals: ReportTotals = shouldAdjustCachedTotals
        ? {
              total: report.total,
              unheldTotal: report.unheldTotal,
              nonReimbursableTotal: report.nonReimbursableTotal,
              unheldNonReimbursableTotal: report.unheldNonReimbursableTotal,
              reimbursableTotal: report.reimbursableTotal,
              unheldReimbursableTotal: report.unheldReimbursableTotal,
          }
        : {total: 0, unheldTotal: 0, nonReimbursableTotal: 0, unheldNonReimbursableTotal: 0, reimbursableTotal: 0, unheldReimbursableTotal: 0};

    for (const [index, transaction] of updatedTransactions.entries()) {
        const originalTransaction = originalTransactions[index];
        const isPriceUnchanged = !hasPolicyMoveChangedPrice(originalTransaction, transaction);
        const updatedAmount = getReportCurrencyAmount(transaction, isReportCurrencyUnchanged && isPriceUnchanged);
        let transactionAmount = updatedAmount;
        if (shouldAdjustCachedTotals) {
            if (isPriceUnchanged) {
                continue;
            }
            const originalAmount = getReportCurrencyAmount(originalTransaction, true);
            if (originalAmount === undefined || updatedAmount === undefined) {
                continue;
            }
            transactionAmount = updatedAmount - originalAmount;
        }
        if (transactionAmount === undefined) {
            continue;
        }

        // Keep the signed hold and reimbursement subtotals in step with the same contribution or delta.
        newTotals = addTransactionAmountToReportTotals(newTotals, transaction, -transactionAmount);
    }
    return newTotals;
}

/**
 * Restores a report's currency and totals, clearing any subtotal it didn't have. The total stops being pending,
 * since a pending marker from an earlier queued change would otherwise come back with nothing left to clear it.
 */
function getReportTotalsRollbackValue(report: Report) {
    return {
        currency: report.currency ?? null,
        total: report.total ?? null,
        unheldTotal: report.unheldTotal ?? null,
        nonReimbursableTotal: report.nonReimbursableTotal ?? null,
        unheldNonReimbursableTotal: report.unheldNonReimbursableTotal ?? null,
        reimbursableTotal: report.reimbursableTotal ?? null,
        unheldReimbursableTotal: report.unheldReimbursableTotal ?? null,
        pendingFields: {...report.pendingFields, total: null},
    };
}

/** Builds the report updates for totals a policy change recalculates. The totals stay pending until the server sends its own. */
function getPolicyChangeReportTotalsOnyxValues(originalReport: Report, currency: string, totals: ReportTotals) {
    return {
        optimisticValue: {currency, ...totals, pendingFields: {...originalReport.pendingFields, total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
        successValue: {pendingFields: {total: null}},
        failureValue: getReportTotalsRollbackValue(originalReport),
    };
}

/**
 * Clears the cached conversions a policy change makes stale, so the Total column doesn't show them until the expenses are converted again.
 * A conversion is in the report currency, so every expense's goes stale when that changes. Otherwise only repriced expenses' do.
 * The original and updated transactions must be in the same order.
 */
function getStaleConversionOnyxData(originalTransactions: Transaction[], updatedTransactions: Transaction[], isReportCurrencyChanged: boolean) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    for (const [index, transaction] of updatedTransactions.entries()) {
        const originalTransaction = originalTransactions[index];
        if (!isReportCurrencyChanged && !hasPolicyMoveChangedPrice(originalTransaction, transaction)) {
            continue;
        }
        const key = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
        optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, convertedAmount: null}});
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key, value: {pendingAction: null}});
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key,
            // This runs after the move's request fails. Requests run in order, so any earlier change that marked this expense as pending has already finished, and restoring its marker would leave the expense pending forever.
            value: {pendingAction: null, convertedAmount: originalTransaction.convertedAmount ?? null},
        });
    }
    return {optimisticData, successData, failureData};
}

/**
 * Builds the updates that run once the server has moved a report that kept its old currency until then. The server always sends the new currency and total,
 * but the subtotals only when an expense falls back to another distance rate, and the conversions only of some expenses. Any left from before the move would show
 * an old currency amount in the new currency. Clearing one the server did send only hides it until the report is loaded again.
 * The original and updated transactions must be in the same order.
 */
function getKeptCurrencySuccessData(reportID: string, originalTransactions: Transaction[], updatedTransactions: Transaction[], hasFallbackDistanceRate: boolean) {
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    if (!hasFallbackDistanceRate) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {unheldTotal: null, reimbursableTotal: null, unheldReimbursableTotal: null, nonReimbursableTotal: null, unheldNonReimbursableTotal: null},
        });
    }
    for (const [index, transaction] of updatedTransactions.entries()) {
        const originalTransaction = originalTransactions[index];
        if (originalTransaction.convertedAmount == null || hasPolicyMoveChangedPrice(originalTransaction, transaction)) {
            continue;
        }
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, value: {convertedAmount: null}});
    }
    return successData;
}

/**
 * Builds the distance rate, violation and Concierge updates made when a report's expenses move to another workspace.
 * The transactions must already use expense report amounts.
 */
function buildDistanceRatePolicyChangeData({
    report,
    policy,
    transactions,
    shouldMigrateDistanceRates,
    movedReportActionCreated,
    currentUserAccountID,
    ownerLogin,
    rules,
    getCurrencyDecimals,
    sourcePolicy,
    policies,
    policyCategories,
    policyTagList,
    transactionViolations,
    reportActions,
    getCurrencySymbol,
    isVendorMatchingBetaEnabled,
}: {
    report: Report;
    policy: Policy;
    transactions: Transaction[];
    shouldMigrateDistanceRates: boolean;
    movedReportActionCreated: string;
    currentUserAccountID: number;
    ownerLogin: string | undefined;
    rules: OnyxCollection<Rule>;
} & ChangePolicyExpenseData) {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    const reportID = report.reportID;
    const isDestinationGroupPolicy = isGroupPolicy(policy);
    // Keep the expense explanation before the move so the combined single-expense timeline does not reorder after sync.
    const modifiedExpenseActionCreated = DateUtils.subtractMillisecondsFromDateTime(movedReportActionCreated, 1);
    const distanceRateUpdatedActionCreated = DateUtils.addMillisecondsFromDateTime(movedReportActionCreated, 1);
    const transactionIDToReportActionAndThreadData: Record<string, DistanceRateThreadData> = {};
    const iouActionsByTransactionID = getIOUActionsByTransactionID(reportActions, true);
    const policyHasDependentTags = hasDependentTags(policy, policyTagList);
    const enabledTagsByListName = isDestinationGroupPolicy && transactions.length > 0 ? ViolationsUtils.getEnabledTagsByListName(policyTagList, policyHasDependentTags) : undefined;
    let hasFallbackDistanceRate = false;
    let hasRepricedTransaction = false;
    const updatedTransactions = transactions.map((transaction) => {
        const {updatedTransaction, repricedTransaction, isFallback, isRepriced, commuterExclusionUpdate} = shouldMigrateDistanceRates
            ? getDistanceTransactionForPolicyChange({transaction, policy, sourcePolicy, policies, rules, isExpenseReport: true, getCurrencySymbol, getCurrencyDecimals})
            : {updatedTransaction: transaction, isFallback: false, isRepriced: false, repricedTransaction: undefined, commuterExclusionUpdate: {}};
        hasFallbackDistanceRate ||= isFallback;
        hasRepricedTransaction ||= !!repricedTransaction;
        if (updatedTransaction !== transaction) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    comment: {customUnit: {...updatedTransaction.comment?.customUnit, ...commuterExclusionUpdate, defaultP2PRate: null}},
                    ...(isRepriced
                        ? {
                              amount: updatedTransaction.amount,
                              modifiedAmount: updatedTransaction.modifiedAmount,
                              modifiedMerchant: updatedTransaction.modifiedMerchant,
                              modifiedCurrency: updatedTransaction.modifiedCurrency,
                              taxCode: updatedTransaction.taxCode ?? null,
                              taxValue: updatedTransaction.taxValue ?? null,
                              taxAmount: updatedTransaction.taxAmount ?? null,
                          }
                        : {}),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            });
            successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, value: {pendingAction: null}});
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    comment: {
                        customUnit: {
                            customUnitRateID: transaction.comment?.customUnit?.customUnitRateID ?? null,
                            defaultP2PRate: transaction.comment?.customUnit?.defaultP2PRate ?? null,
                            distanceUnit: transaction.comment?.customUnit?.distanceUnit ?? null,
                            quantity: transaction.comment?.customUnit?.quantity ?? null,
                            commuterExclusion: transaction.comment?.customUnit?.commuterExclusion ?? null,
                            reimbursableDistance: transaction.comment?.customUnit?.reimbursableDistance ?? null,
                            commuterExclusionType: transaction.comment?.customUnit?.commuterExclusionType ?? null,
                            commuterExclusionMethod: transaction.comment?.customUnit?.commuterExclusionMethod ?? null,
                        },
                    },
                    amount: transaction.amount,
                    modifiedAmount: transaction.modifiedAmount ?? null,
                    modifiedMerchant: transaction.modifiedMerchant ?? null,
                    modifiedCurrency: transaction.modifiedCurrency ?? null,
                    taxCode: transaction.taxCode ?? null,
                    taxValue: transaction.taxValue ?? null,
                    taxAmount: transaction.taxAmount ?? null,
                    // This runs after the move's request fails. Requests run in order, so any earlier change that marked this expense as pending has already finished, and restoring its marker would leave the expense pending forever.
                    pendingAction: null,
                },
            });
        }
        if (isDestinationGroupPolicy) {
            optimisticData.push(
                ViolationsUtils.getViolationsOnyxData({
                    updatedTransaction,
                    transactionViolations: transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] ?? [],
                    policy,
                    policyTagList: policyTagList ?? {},
                    policyCategories: policyCategories ?? {},
                    hasDependentTags: policyHasDependentTags,
                    enabledTagsByListName,
                    isInvoiceTransaction: false,
                    shouldRemoveRejectedExpenseViolation: true,
                    ownerLogin,
                    isVendorMatchingBetaEnabled,
                    iouReport: {...report, policyID: policy.id},
                }),
            );
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] ?? null,
            });
        }
        if (!repricedTransaction) {
            return updatedTransaction;
        }
        const iouAction = iouActionsByTransactionID.get(transaction.transactionID);
        // Legacy expenses can store '0' instead of a real thread ID on either link.
        const iouThreadReportID = iouAction?.childReportID === '0' ? undefined : iouAction?.childReportID;
        const expenseThreadReportID = transaction.transactionThreadReportID === '0' ? undefined : transaction.transactionThreadReportID;
        let transactionThreadReportID = iouThreadReportID || expenseThreadReportID;
        let transactionThreadCreatedReportActionID: string | undefined;
        if (!transactionThreadReportID && iouAction) {
            // Construct local data only. Opening each thread would queue an API request per expense.
            const thread = buildTransactionThread(iouAction, {...report, policyID: policy.id}, currentUserAccountID, undefined, generateReportID());
            transactionThreadReportID = thread.reportID;
            const createdAction = buildOptimisticCreatedReportAction({
                currentUserAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                emailCreatingAction: CONST.EMAIL.CONCIERGE,
                created: movedReportActionCreated,
            });
            transactionThreadCreatedReportActionID = createdAction.reportActionID;
            optimisticData.push(
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: thread},
                {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: {[createdAction.reportActionID]: createdAction}},
                {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, value: {transactionThreadReportID: thread.reportID}},
            );
            successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: {[createdAction.reportActionID]: {pendingAction: null}}});
            failureData.push(
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: null},
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: null},
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    value: {transactionThreadReportID: transaction.transactionThreadReportID ?? null},
                },
            );
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[iouAction.reportActionID]: {childReportID: thread.reportID}},
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[iouAction.reportActionID]: {childReportID: iouAction.childReportID ?? null}},
            });
        }
        if (!transactionThreadReportID) {
            return updatedTransaction;
        }
        const modifiedAction = buildOptimisticModifiedExpenseReportAction(
            {reportID: transactionThreadReportID},
            transaction,
            {customUnitRateID: repricedTransaction.comment?.customUnit?.customUnitRateID},
            true,
            policy,
            undefined,
            repricedTransaction,
            false,
            CONST.ACCOUNT_ID.CONCIERGE,
        );
        modifiedAction.created = modifiedExpenseActionCreated;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
            value: {[modifiedAction.reportActionID]: modifiedAction},
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
            value: {[modifiedAction.reportActionID]: {pendingAction: null}},
        });
        if (!transactionThreadCreatedReportActionID) {
            failureData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, value: {[modifiedAction.reportActionID]: null}});
        }
        transactionIDToReportActionAndThreadData[transaction.transactionID] = {
            modifiedExpenseReportActionID: modifiedAction.reportActionID,
            ...(transactionThreadCreatedReportActionID ? {transactionThreadReportID, transactionThreadCreatedReportActionID} : {}),
        };
        return updatedTransaction;
    });
    let distanceRateUpdatedReportActionID: string | undefined;
    if (hasFallbackDistanceRate) {
        const action = buildOptimisticConciergeAutoSelectDistanceRateReportAction(policy.name, distanceRateUpdatedActionCreated);
        distanceRateUpdatedReportActionID = action.reportActionID;
        optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[action.reportActionID]: action}});
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[action.reportActionID]: {pendingAction: null}}});
        failureData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[action.reportActionID]: null}});
    }

    return {
        optimisticData,
        successData,
        failureData,
        updatedTransactions,
        hasRepricedTransaction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    };
}

/**
 * Builds the distance rate repricing and report totals for an IOU report that becomes an expense report on a workspace.
 * The optimistic transaction updates apply on top of the negated IOU amounts, and the failure updates must run before the original IOU transactions are restored.
 */
function buildIOUReportPolicyChangeData({
    iouReport,
    expenseReport,
    policy,
    reportTransactions,
    movedReportActionCreated,
    currentUserAccountID,
    ownerLogin,
    rules,
    expenseData,
}: {
    iouReport: Report;
    /** The converted report, with negated totals and the workspace's policyID */
    expenseReport: Report;
    policy: Policy;
    reportTransactions: Transaction[];
    movedReportActionCreated: string;
    currentUserAccountID: number;
    ownerLogin: string | undefined;
    rules: OnyxCollection<Rule>;
    expenseData: MoveIOUReportExpenseData;
}) {
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];

    // Queued deletions retain their report ID, but moving the report must not revive or count them.
    const negatedTransactions = reportTransactions
        .filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map((transaction) => getNegatedAmountTransaction(transaction));
    const {
        optimisticData,
        successData: distanceRateSuccessData,
        failureData,
        updatedTransactions,
        hasRepricedTransaction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    } = buildDistanceRatePolicyChangeData({
        ...expenseData,
        report: expenseReport,
        policy,
        transactions: negatedTransactions,
        // Every moved IOU report gets its distance expenses repriced, whatever its status.
        shouldMigrateDistanceRates: true,
        movedReportActionCreated,
        currentUserAccountID,
        ownerLogin,
        rules,
        // IOU expenses keep their P2P rate on the transaction, so there is no workspace rate to match.
        sourcePolicy: undefined,
        policies: undefined,
    });

    // The report moves to the workspace currency with the repriced expenses totaled in it. Converting the other expenses needs exchange
    // rates the app doesn't have, so the report keeps its currency and total until the server responds unless every expense is already in the workspace currency.
    const canUseWorkspaceCurrency = updatedTransactions.length > 0 && isEveryExpenseInWorkspaceCurrency(iouReport, reportTransactions, updatedTransactions, policy.outputCurrency);
    const reportCurrency = canUseWorkspaceCurrency ? policy.outputCurrency : iouReport.currency;
    const isReportCurrencyChanged = reportCurrency !== iouReport.currency;
    let reportTotalsValue: ReturnType<typeof getPolicyChangeReportTotalsOnyxValues>['optimisticValue'] | undefined;
    if (reportCurrency && (isReportCurrencyChanged || hasRepricedTransaction)) {
        const newTotals = getPolicyChangeReportTotals({
            report: expenseReport,
            originalTransactions: negatedTransactions,
            updatedTransactions,
            sourceCurrency: iouReport.currency,
            destinationCurrency: reportCurrency,
            isEveryTransactionLoaded: isEveryReportTransactionLoaded(iouReport, reportTransactions),
        });
        const {optimisticValue, successValue} = getPolicyChangeReportTotalsOnyxValues(iouReport, reportCurrency, newTotals);
        reportTotalsValue = optimisticValue;
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, value: successValue});
    }

    const staleConversionData = getStaleConversionOnyxData(negatedTransactions, updatedTransactions, isReportCurrencyChanged);
    optimisticData.push(...staleConversionData.optimisticData);
    successData.push(...distanceRateSuccessData, ...staleConversionData.successData);
    failureData.push(...staleConversionData.failureData);

    return {
        optimisticData,
        successData,
        failureData,
        reportTotalsValue,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    };
}

export {
    buildDistanceRatePolicyChangeData,
    buildIOUReportPolicyChangeData,
    getKeptCurrencySuccessData,
    getPolicyChangeReportTotals,
    getPolicyChangeReportTotalsOnyxValues,
    getReportTotalsRollbackValue,
    getStaleConversionOnyxData,
    isEveryExpenseInWorkspaceCurrency,
    isEveryReportTransactionLoaded,
};
export type {ChangePolicyExpenseData, MoveIOUReportExpenseData};
