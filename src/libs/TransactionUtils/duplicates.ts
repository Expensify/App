/**
 * Helpers for reviewing and merging duplicate expenses: comparing duplicate fields, checking whether duplicates can be merged,
 * building the merge request params, and removing a transaction from duplicate-transaction violations.
 * Extracted from TransactionUtils/index.ts to keep that file smaller.
 */
import type {MergeDuplicatesParams} from '@libs/API/parameters';
import Log from '@libs/Log';
import {isMultiLevelTags as isMultiLevelTagsPolicyUtils} from '@libs/PolicyUtils/tag';
import {getTaxByID, resolveCurrentTaxCode} from '@libs/PolicyUtils/tax';
import {getReportOrDraftReport, isOpenReport, isProcessingReport} from '@libs/ReportUtils';

import type {UpdateMoneyRequestDataKeys} from '@userActions/IOU/UpdateMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyTagLists, PolicyTags, Report, ReviewDuplicates, Transaction, TransactionViolation, TransactionViolations} from '@src/types/onyx';
import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {SafeString} from 'expensify-common';
import Onyx from 'react-native-onyx';

import {getAmount, getCurrency, getDescription, getFormattedCreated, getMerchant, isCardTransactionReimbursableEditable, isExpensifyCardTransaction, isFromCreditCardImport} from './fields';

type FieldsToChange = {
    category?: Array<string | undefined>;
    merchant?: Array<string | undefined>;
    tag?: Array<string | undefined>;
    description?: string[];
    taxCode?: Array<string | undefined>;
    billable?: Array<boolean | undefined>;
    reimbursable?: Array<boolean | undefined>;
};

/**
 * Extracts a set of valid duplicate transaction IDs associated with a given transaction,
 * excluding:
 * - the transaction itself
 * - duplicate IDs that appear more than once
 * - duplicates referencing missing or invalid transactions
 * - settled or approved transactions
 *
 * @param transactionID - The ID of the transaction being validated.
 * @param transactionCollection - A collection of all transactions and their duplicates.
 * @param currentTransactionViolations - The list of violations associated with this transaction.
 * @returns A set of valid duplicate transaction IDs.
 */
function getValidDuplicateTransactionIDs(transactionID: string, transactionCollection: OnyxCollection<Transaction>, currentTransactionViolations: TransactionViolation[]): Set<string> {
    const result = new Set<string>();
    const seen = new Set<string>();
    let foundDuplicateViolation = false;

    if (!transactionCollection) {
        return result;
    }

    for (const violation of currentTransactionViolations) {
        if (violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION) {
            continue;
        }

        // Skip further violations
        if (foundDuplicateViolation) {
            Log.warn(`Multiple duplicate violations found for transaction. Only one expected.`, {transactionID});
            break;
        }

        foundDuplicateViolation = true;
        const duplicatesIDs = violation.data?.duplicates ?? [];

        const validTransactions: Transaction[] = [];

        for (const duplicateID of duplicatesIDs) {
            // Skip self-reference
            if (duplicateID === transactionID || seen.has(duplicateID)) {
                continue;
            }
            seen.add(duplicateID);

            const transaction = transactionCollection?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${duplicateID}`];
            if (!transaction?.transactionID) {
                Log.warn(`Transaction does not exist or is invalid. Found in transaction.`, {duplicateID, transactionID});
                continue;
            }

            validTransactions.push(transaction);
        }

        // Filter out transactions assumed that they have be reviewed by removing settled and approved transactions.
        // A peer whose report isn't loaded still references this transaction, so it is kept for the cleanup.
        const filtered = validTransactions.filter((transaction) => {
            const report = getReportOrDraftReport({reportID: transaction.reportID, reportDraft: {}});
            return !report || isReportMergeableForDuplicates(report, transaction.reportID);
        });

        for (const transaction of filtered) {
            result.add(transaction.transactionID);
        }
    }

    return result;
}

/**
 * Adds onyx updates to the passed onyxData to update the DUPLICATED_TRANSACTION violation data
 * by removing the passed transactionID from any violation that referenced it.
 * @param onyxData - An object to store optimistic and failure updates.
 * @param transactionID - The ID of the transaction being deleted or updated.
 * @param transactions - A collection of all transactions and their duplicates.
 * @param transactionViolations - The collection of the transaction violations including the duplicates violations.
 *
 */
function removeTransactionFromDuplicateTransactionViolation(
    onyxData: OnyxData<UpdateMoneyRequestDataKeys>,
    transactionID: string,
    transactions: OnyxCollection<Transaction>,
    transactionViolations: OnyxCollection<TransactionViolations>,
) {
    if (!transactionID || !transactions || !transactionViolations) {
        return;
    }
    const violations = transactionViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];

    if (!violations) {
        return;
    }

    const duplicateIDs = getValidDuplicateTransactionIDs(transactionID, transactions, violations);

    for (const duplicateID of duplicateIDs) {
        const duplicateViolations = transactionViolations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateID}`];

        if (!duplicateViolations) {
            continue;
        }

        const duplicateTransactionViolations = duplicateViolations.filter((violation) => violation.name === CONST.VIOLATIONS.DUPLICATED_TRANSACTION);

        if (duplicateTransactionViolations.length === 0) {
            continue;
        }

        if (duplicateTransactionViolations.length > 1) {
            Log.warn(`There are  duplicate transaction violations for transactionID. This should not happen.`, {duplicateTransactionViolations, duplicateID});
            continue;
        }

        const duplicateTransactionViolation = duplicateTransactionViolations.at(0);
        if (!duplicateTransactionViolation?.data?.duplicates) {
            continue;
        }

        // If the transactionID is not in the duplicates list, we don't need to update the violation
        const duplicateTransactionIDs = duplicateTransactionViolation.data.duplicates.filter((duplicateTransactionID) => duplicateTransactionID !== transactionID);
        if (duplicateTransactionIDs.length === duplicateTransactionViolation.data.duplicates.length) {
            continue;
        }

        const optimisticViolations = duplicateViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.DUPLICATED_TRANSACTION);

        if (duplicateTransactionIDs.length > 0) {
            optimisticViolations.push({
                ...duplicateTransactionViolation,
                data: {
                    ...duplicateTransactionViolation.data,
                    duplicates: duplicateTransactionIDs,
                },
            });
        }

        const cleanedValue = optimisticViolations.length > 0 ? optimisticViolations : null;

        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateID}`,
            value: cleanedValue,
        });

        // Re-apply the cleaned violations on success so that stale data from a
        // queued command (e.g. OpenReport resolving between optimistic apply and
        // the server response) doesn't re-introduce one-sided duplicate violations.
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateID}`,
            value: cleanedValue,
        });

        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${duplicateID}`,
            value: duplicateViolations,
        });
    }
}

/**
 * Whether a report is still editable for a duplicate merge, i.e. one that Auth's MergeTransactions command would
 * accept. A report is mergeable when it is open or awaiting first-level approval, and an unreported expense stays
 * editable in Auth. Anything approved, closed (Submit & Close), or reimbursed is rejected server-side, and a report
 * that isn't loaded could be any of those, so it isn't treated as mergeable.
 */
function isReportMergeableForDuplicates(report: OnyxEntry<Report>, reportID: string | undefined): boolean {
    if (!report) {
        return !reportID || reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    }
    return isOpenReport(report) || isProcessingReport(report);
}

/**
 * Keeps only transactions that Auth's MergeTransactions command would accept, so filtering here prevents sending a
 * merge request that would fail server-side.
 */
function removeSettledAndApprovedTransactions(transactions: Array<OnyxEntry<Transaction>>): Transaction[] {
    return transactions.filter(
        (transaction): transaction is Transaction =>
            !!transaction && isReportMergeableForDuplicates(getReportOrDraftReport({reportID: transaction.reportID, reportDraft: {}}), transaction.reportID),
    );
}

/**
 * Whether a duplicate merge can be submitted. Auth's MergeTransactions rejects the merge when the kept expense's
 * report is no longer editable or when there are no duplicates left to merge, so callers should block the request
 * in those cases.
 */
function canMergeDuplicates(keptReport: OnyxEntry<Report>, keptReportID: string | undefined, transactionIDList: string[]): boolean {
    return isReportMergeableForDuplicates(keptReport, keptReportID) && transactionIDList.length > 0;
}

/** Auth rejects a duplicate merge that contains two or more card expenses. */
function hasMultipleCardImports(transactions: Array<OnyxEntry<Transaction>>): boolean {
    // Counted by ID because the duplicate violation can list the same expense twice
    const cardTransactionIDs = new Set(transactions.filter((transaction) => isFromCreditCardImport(transaction)).map((transaction) => transaction?.transactionID));
    return cardTransactionIDs.size >= 2;
}

/**
 * Whether keeping the given expense would delete a card expense. Auth rejects a duplicate merge that deletes a card
 * expense, so the card expense can only be the one that is kept.
 */
function wouldDeleteCardExpense(keptTransactionID: string | undefined, transactions: Array<OnyxEntry<Transaction>>): boolean {
    return transactions.some((transaction) => transaction?.transactionID !== keptTransactionID && isFromCreditCardImport(transaction));
}

/**
 * Whether a report still has an expense after a duplicate merge discards the given transactions. Expenses that are
 * already pending deletion don't count. A report whose transactions aren't all loaded (fewer than its `transactionCount`)
 * is treated as keeping its expenses, because an expense that hasn't loaded may still stay on it.
 */
function doesReportKeepExpensesAfterMerge(reportTransactions: Transaction[], discardedTransactionIDs: Set<string>, reportTransactionCount: number): boolean {
    if (reportTransactions.length === 0 || reportTransactions.length < reportTransactionCount) {
        return true;
    }
    return reportTransactions.some((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !discardedTransactionIDs.has(transaction.transactionID));
}

function hasDifferentFieldValues<Value>(values: Set<Value>): boolean {
    if (values.size < 2) {
        return false;
    }

    // Missing and empty values can compare equal, but an explicit blank must remain available as a choice.
    const firstValue = SafeString(values.values().next().value);
    for (const value of values) {
        if (SafeString(value) !== firstValue) {
            return true;
        }
    }
    return false;
}

function getAvailableFieldChoices(values: Set<string | undefined>, policyOptions: PolicyCategories | PolicyTags | undefined): string[] | undefined {
    if (!policyOptions) {
        return undefined;
    }

    // Walk the policy options in order so the review page shows choices in the same order as the workspace.
    const choices: string[] = [];
    for (const key in policyOptions) {
        if (!Object.hasOwn(policyOptions, key)) {
            continue;
        }
        const option = policyOptions[key];
        if (values.has(option.name) && option.enabled && option.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            choices.push(option.name);
        }
    }
    if (values.has('')) {
        choices.push('');
    }
    return choices.length > 1 ? choices : undefined;
}

/** The order of the keys in `change` determines the order of the duplicate review screens. */
function compareDuplicateTransactionFields(
    policyTags: PolicyTagLists,
    reviewingTransaction: OnyxEntry<Transaction>,
    duplicates: Array<OnyxEntry<Transaction>> | undefined,
    report: OnyxEntry<Report>,
    selectedTransactionID: string | undefined,
    policy: OnyxEntry<Policy>,
    policyCategories: OnyxEntry<PolicyCategories>,
): {keep: Partial<ReviewDuplicates>; change: FieldsToChange} {
    if (!reviewingTransaction?.transactionID || !report?.reportID) {
        return {change: {}, keep: {}};
    }

    const keep: Partial<ReviewDuplicates> = {};
    const change: FieldsToChange = {};
    const transactions = removeSettledAndApprovedTransactions([reviewingTransaction, ...(duplicates ?? [])]);
    const firstTransaction = transactions.at(0);
    const selectedTransaction = selectedTransactionID ? transactions.find((transaction) => transaction.transactionID === selectedTransactionID) : undefined;

    // Use the kept expense's card rules so navigating back from another step doesn't bring back an inapplicable choice.
    const keptTransaction = selectedTransaction ?? firstTransaction;
    const isExpensifyCard = isExpensifyCardTransaction(keptTransaction);
    const canChooseReimbursable = !isExpensifyCard && isCardTransactionReimbursableEditable(keptTransaction);
    const values = {
        merchant: new Set<string>(),
        category: policy?.areCategoriesEnabled && policyCategories ? new Set<string | undefined>() : undefined,
        tag: policy?.areTagsEnabled ? new Set<string | undefined>() : undefined,
        description: new Set<string>(),
        taxCode: new Set<string | undefined>(),
        billable: new Set<boolean | undefined>(),
        reimbursable: canChooseReimbursable ? new Set<boolean | undefined>() : undefined,
    };
    for (const transaction of transactions) {
        values.merchant.add(getMerchant(transaction));
        values.category?.add(transaction.category);
        values.tag?.add(transaction.tag);
        values.description.add(getDescription(transaction));
        values.taxCode.add(transaction.taxCode);
        values.billable.add(transaction.billable);
        values.reimbursable?.add(transaction.reimbursable);
    }

    // The confirmation page needs the selected transaction's custom unit and waypoints as well as the reviewed description.
    if (selectedTransactionID) {
        keep.comment = selectedTransaction?.comment ?? {};
    }

    if (values.merchant.size > 1) {
        change.merchant = Array.from(values.merchant);
    } else {
        keep.merchant = values.merchant.values().next().value ?? '';
    }

    const categories = values.category && hasDifferentFieldValues(values.category) ? getAvailableFieldChoices(values.category, policyCategories) : undefined;
    if (categories) {
        change.category = categories;
    } else {
        keep.category = firstTransaction?.category ?? undefined;
    }

    if (values.tag && hasDifferentFieldValues(values.tag)) {
        const tagChoices = isMultiLevelTagsPolicyUtils(policyTags) ? Array.from(values.tag) : getAvailableFieldChoices(values.tag, Object.values(policyTags).at(0)?.tags);
        if (tagChoices) {
            change.tag = tagChoices;
        }
    }
    if (!change.tag) {
        keep.tag = firstTransaction?.tag ?? undefined;
    }

    if (values.description.size > 1) {
        change.description = Array.from(values.description);
    } else {
        keep.description = values.description.values().next().value ?? '';
    }

    const firstTaxCode = firstTransaction?.taxCode;
    let taxCodeToKeep = firstTaxCode;
    const validTaxCodes = new Set<string>();
    for (const taxCode of values.taxCode) {
        if (typeof taxCode !== 'string') {
            continue;
        }
        const currentTaxCode = resolveCurrentTaxCode(policy, taxCode);
        // Keep an explicitly blank code blank when there is no tax choice to review.
        if (taxCode && taxCode === firstTaxCode) {
            taxCodeToKeep = currentTaxCode;
        }
        const tax = getTaxByID(policy, currentTaxCode);
        if (tax?.name && !tax.isDisabled && tax.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            validTaxCodes.add(currentTaxCode);
        }
    }
    if (validTaxCodes.size > 1) {
        change.taxCode = Array.from(validTaxCodes);
    } else {
        keep.taxCode = taxCodeToKeep;
    }

    if (hasDifferentFieldValues(values.billable)) {
        change.billable = Array.from(values.billable);
    } else {
        keep.billable = firstTransaction?.billable ?? undefined;
    }

    if (isExpensifyCard) {
        keep.reimbursable = false;
    } else if (!canChooseReimbursable) {
        keep.reimbursable = keptTransaction?.reimbursable ?? false;
    } else if (values.reimbursable && hasDifferentFieldValues(values.reimbursable)) {
        change.reimbursable = Array.from(values.reimbursable);
    } else {
        keep.reimbursable = firstTransaction?.reimbursable ?? undefined;
    }

    return {keep, change};
}

function buildNewTransactionAfterReviewingDuplicates(reviewDuplicateTransaction: OnyxEntry<ReviewDuplicates>, duplicatedTransaction: OnyxEntry<Transaction>): Partial<Transaction> {
    const {duplicates, taxAmount, ...restReviewDuplicateTransaction} = reviewDuplicateTransaction ?? {};
    const hasUpdatedTaxCode = reviewDuplicateTransaction?.taxCode !== undefined && reviewDuplicateTransaction?.taxCode !== duplicatedTransaction?.taxCode;

    return {
        ...duplicatedTransaction,
        ...restReviewDuplicateTransaction,
        modifiedMerchant: reviewDuplicateTransaction?.merchant,
        merchant: reviewDuplicateTransaction?.merchant,
        comment: {...reviewDuplicateTransaction?.comment, comment: reviewDuplicateTransaction?.description},
        // If the taxCode changes, apply the reviewed tax amount and clear stale taxName/taxValue so MoneyRequestView derives them fresh from the policy.
        ...(hasUpdatedTaxCode && {taxAmount, taxName: undefined, taxValue: undefined}),
    };
}

type MergeDuplicatesTransactionParams = Omit<MergeDuplicatesParams, 'transactionID' | 'transactionIDList'> & {
    transaction: OnyxEntry<Transaction>;
    transactionList: Transaction[];
};

function buildMergeDuplicatesParams(
    reviewDuplicates: OnyxEntry<ReviewDuplicates>,
    duplicatedTransactions: Array<OnyxEntry<Transaction>>,
    originalTransaction: Partial<Transaction>,
    keptTransaction: OnyxEntry<Transaction>,
): MergeDuplicatesTransactionParams {
    return {
        amount: -getAmount(originalTransaction, true),
        reportID: originalTransaction?.reportID,
        receiptID: originalTransaction?.receipt?.receiptID ?? CONST.DEFAULT_NUMBER_ID,
        currency: getCurrency(originalTransaction),
        created: getFormattedCreated(originalTransaction),
        transaction: keptTransaction,
        transactionList: removeSettledAndApprovedTransactions(duplicatedTransactions ?? []),
        billable: reviewDuplicates?.billable ?? false,
        reimbursable: reviewDuplicates?.reimbursable ?? false,
        category: reviewDuplicates?.category ?? '',
        tag: reviewDuplicates?.tag ?? '',
        merchant: reviewDuplicates?.merchant ?? '',
        comment: reviewDuplicates?.description ?? '',
    };
}

export {
    buildMergeDuplicatesParams,
    buildNewTransactionAfterReviewingDuplicates,
    canMergeDuplicates,
    hasMultipleCardImports,
    compareDuplicateTransactionFields,
    doesReportKeepExpensesAfterMerge,
    removeSettledAndApprovedTransactions,
    removeTransactionFromDuplicateTransactionViolation,
    wouldDeleteCardExpense,
};

export type {MergeDuplicatesTransactionParams};
