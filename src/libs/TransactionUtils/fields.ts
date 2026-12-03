/**
 * Pure getters that read a transaction's own fields. They import only leaf siblings and never ./index, so modules
 * that TransactionUtils/index.ts itself imports, like DistanceRequestUtils, can read a transaction without an import cycle.
 */
import DateUtils from '@libs/DateUtils';
import {isInvalidMerchantValue} from '@libs/ValidationUtils';

import type {IOURequestType} from '@src/CONST';
import CONST from '@src/CONST';
import type {OnyxInputOrEntry, Transaction} from '@src/types/onyx';
import type {DistanceExpenseType} from '@src/types/onyx/IOU';
import type {UnreportedTransaction} from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import {hasValidModifiedAmount} from './amountUtils';
import getTagArrayFromName from './getTagArrayFromName';

/**
 * Return the currency field from the transaction, return the modifiedCurrency if present.
 */
function getCurrency(transaction: OnyxInputOrEntry<Partial<Pick<Transaction, 'modifiedCurrency' | 'currency'>>>): string {
    const currency = transaction?.modifiedCurrency ?? '';
    if (currency) {
        return currency;
    }
    return transaction?.currency ?? CONST.CURRENCY.USD;
}

function getCreated(transaction: OnyxInputOrEntry<Partial<Pick<Transaction, 'created' | 'modifiedCreated'>>>): string {
    return transaction?.modifiedCreated ? transaction.modifiedCreated : transaction?.created || '';
}

/**
 * Return the created field from the transaction as yyyy-MM-dd, using the modifiedCreated if present. It is the same in
 * every language, so a date shown to the user is formatted from it with the user's locale.
 */
function getFormattedCreated(transaction: OnyxInputOrEntry<Partial<Pick<Transaction, 'created' | 'modifiedCreated'>>>): string {
    return DateUtils.formatMachineDateWithUTCTimeZone(getCreated(transaction));
}

/**
 * Check if the customUnitRateID has a value default for P2P distance requests
 */
function isCustomUnitRateIDForP2P(transaction: OnyxInputOrEntry<Transaction>): boolean {
    return transaction?.comment?.customUnit?.customUnitRateID === CONST.CUSTOM_UNITS.FAKE_P2P_ID;
}

/**
 * Get custom unit rate (distance rate) ID from the transaction object
 */
function getRateID(transaction: OnyxInputOrEntry<Transaction>): string {
    return transaction?.comment?.customUnit?.customUnitRateID ?? CONST.CUSTOM_UNITS.FAKE_P2P_ID;
}

function isExpenseUnreported(transaction?: Transaction): transaction is UnreportedTransaction {
    return transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
}

function isDistanceExpenseType(requestType: IOURequestType | undefined): requestType is DistanceExpenseType {
    return (
        requestType === CONST.IOU.REQUEST_TYPE.DISTANCE ||
        requestType === CONST.IOU.REQUEST_TYPE.DISTANCE_MAP ||
        requestType === CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL ||
        requestType === CONST.IOU.REQUEST_TYPE.DISTANCE_GPS ||
        requestType === CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER
    );
}

function isDistanceRequest(transaction: OnyxEntry<Transaction>): boolean {
    const requestType = transaction?.iouRequestType;
    return requestType === CONST.IOU.REQUEST_TYPE.DISTANCE || isDistanceExpenseType(requestType);
}

function isManualDistanceRequest(transaction: OnyxEntry<Transaction>): boolean {
    return transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL;
}

function isOdometerDistanceRequest(transaction: OnyxEntry<Transaction>): boolean {
    return transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER;
}

function isPerDiemRequest(transaction: OnyxEntry<Transaction>): boolean {
    if (transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.PER_DIEM) {
        return true;
    }
    return transaction?.comment?.customUnit?.name === CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL;
}

function isTimeRequest(transaction: OnyxEntry<Transaction>): boolean {
    return transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.TIME;
}

/**
 * Return the amount field from the transaction, return the modifiedAmount if present.
 */
function getAmount(
    transaction: OnyxInputOrEntry<Partial<Transaction>>,
    isFromExpenseReport = false,
    isFromTrackedExpense = false,
    allowNegative = false,
    disableOppositeConversion = false,
): number {
    // IOU requests cannot have negative values, but they can be stored as negative values, let's return absolute value
    if (!isFromExpenseReport && !isFromTrackedExpense && !allowNegative) {
        const amount = Number(transaction?.modifiedAmount) ?? 0;
        if (hasValidModifiedAmount(transaction)) {
            return Math.abs(amount);
        }
        return Math.abs(transaction?.amount ?? 0);
    }

    if (disableOppositeConversion) {
        return transaction?.amount ?? 0;
    }

    // Expense report case:
    // The amounts are stored using an opposite sign and negative values can be set,
    // we need to return an opposite sign than is saved in the transaction object
    let amount = Number(transaction?.modifiedAmount) ?? 0;
    if (hasValidModifiedAmount(transaction)) {
        return -amount;
    }

    amount = transaction?.amount ?? 0;

    // To avoid -0 being shown, lets only change the sign if the value is other than 0.
    return amount ? -amount : 0;
}

/**
 * Return the tax code from the transaction.
 */
function getTaxCode(transaction: OnyxInputOrEntry<Transaction>): string {
    return transaction?.taxCode ?? '';
}

/**
 * Return the comment field (referred to as description in the App) from the transaction.
 * The comment does not have its modifiedComment counterpart.
 */
function getDescription(transaction: OnyxInputOrEntry<Transaction>): string {
    // Casting the description to string to avoid wrong data types (e.g. number) being returned from the API
    return transaction?.comment?.comment?.toString() ?? '';
}

/**
 * Return the merchant field from the transaction, return the modifiedMerchant if present.
 */
function getMerchant(transaction: OnyxInputOrEntry<Transaction>): string {
    return transaction?.modifiedMerchant ? transaction.modifiedMerchant : (transaction?.merchant ?? '');
}

function isMerchantMissing(transaction: OnyxEntry<Transaction>) {
    if (transaction?.modifiedMerchant && transaction.modifiedMerchant !== '') {
        return isInvalidMerchantValue(transaction.modifiedMerchant);
    }
    return isInvalidMerchantValue(transaction?.merchant);
}

/**
 * Determine whether a transaction is made with a centrally managed card (Expensify or Company Card).
 */
function isManagedCardTransaction(transaction: OnyxEntry<Pick<Transaction, 'managedCard'>>): boolean {
    return !!transaction?.managedCard;
}

/**
 * Determine whether a transaction is imported from a credit card.
 * This includes managed cards (Expensify/Company cards) and personal cards imported via bank connection.
 */
function isFromCreditCardImport(transaction: OnyxEntry<Transaction>): boolean {
    // CSV-imported card transactions (bank === 'upload') must be checked before transactionType to avoid search snapshot inconsistency
    if (transaction?.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD) {
        return false;
    }

    // This can be set in transactions found in the search snapshot
    if (transaction?.transactionType === CONST.SEARCH.TRANSACTION_TYPE.CARD) {
        return true;
    }

    if (transaction?.cardName === CONST.EXPENSE.TYPE.CASH_CARD_NAME) {
        return false;
    }

    if (isManagedCardTransaction(transaction)) {
        return true;
    }

    if (transaction?.cardNumber) {
        return true;
    }

    if (transaction?.bank) {
        return true;
    }

    return false;
}

/**
 * Determine whether a transaction is made with an Expensify card.
 */
function isExpensifyCardTransaction(transaction: OnyxEntry<Pick<Transaction, 'bank'>>): boolean {
    return transaction?.bank === CONST.EXPENSIFY_CARD.BANK;
}

/**
 * Determine whether the reimbursable value of a transaction can be changed by the user.
 * Company card transactions use the restriction saved at import so later feed changes don't affect existing expenses.
 * A boolean locks the expense to that value; null or a missing value means "Do Not Force".
 */
function isCardTransactionReimbursableEditable(transaction: OnyxEntry<Pick<Transaction, 'managedCard' | 'bank' | 'comment'>>): boolean {
    if (!isManagedCardTransaction(transaction)) {
        return true;
    }

    if (isExpensifyCardTransaction(transaction)) {
        return false;
    }

    return typeof transaction?.comment?.forceReimbursable !== 'boolean';
}

function isScanRequest(transaction: OnyxEntry<Pick<Transaction, 'iouRequestType'>>): boolean {
    return transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.SCAN;
}

/**
 * Verify if the transaction is expecting the distance to be calculated on the server
 */
function isFetchingWaypointsFromServer(transaction: OnyxInputOrEntry<Transaction>): boolean {
    return !!transaction?.pendingFields?.waypoints;
}

/**
 * Whether the transaction's route distance is already known locally (from a computed route or stored quantity),
 * so amount/merchant can be recalculated without waiting for the server.
 *
 * A waypoint edit whose route is still being computed by the server zeroes the amount but leaves the
 * quantity/routes of the pre-edit route in place, so a zero amount means the stored distance is stale.
 */
function hasLocallyKnownDistance(transaction: OnyxInputOrEntry<Transaction>): boolean {
    const hasDistanceSource = !!transaction?.comment?.customUnit?.quantity || !!transaction?.routes?.route0?.distance;
    return hasDistanceSource && !!getAmount(transaction);
}

function hasAppliedCommuterExclusion(transaction: OnyxEntry<Transaction>): boolean {
    return isDistanceRequest(transaction) && (transaction?.comment?.customUnit?.commuterExclusion ?? 0) > 0;
}

/**
 * Return the category from the transaction. This "category" field has no "modified" complement.
 */
function getCategory(transaction: OnyxInputOrEntry<Transaction>): string {
    return transaction?.category ?? '';
}

/**
 * Return the tag from the transaction. When the tagIndex is passed, return the tag based on the index.
 * This "tag" field has no "modified" complement.
 */
function getTag(transaction: OnyxInputOrEntry<Pick<Transaction, 'tag'>>, tagIndex?: number): string {
    if (tagIndex !== undefined) {
        const tagsArray = getTagArrayFromName(transaction?.tag ?? '');
        return tagsArray.at(tagIndex) ?? '';
    }

    return transaction?.tag ?? '';
}

/**
 * Return the reimbursable value. Defaults to true to match BE logic.
 */
function getReimbursable(transaction: OnyxInputOrEntry<Transaction>): boolean {
    return transaction?.reimbursable ?? true;
}

function hasNonReimbursableTransactions(transactions?: Transaction[]): boolean {
    return !!transactions?.some((transaction) => !getReimbursable(transaction));
}

/**
 * Check if the transaction status is set to Pending.
 */
function isPending(transaction: OnyxEntry<Transaction>): boolean {
    if (!transaction?.status) {
        return false;
    }
    return transaction.status === CONST.TRANSACTION.STATUS.PENDING;
}

export {
    getCurrency,
    getCreated,
    getFormattedCreated,
    isCustomUnitRateIDForP2P,
    getRateID,
    isExpenseUnreported,
    isDistanceExpenseType,
    isDistanceRequest,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    isPerDiemRequest,
    isTimeRequest,
    getAmount,
    getTaxCode,
    getDescription,
    getMerchant,
    isFromCreditCardImport,
    isMerchantMissing,
    isManagedCardTransaction,
    isExpensifyCardTransaction,
    isCardTransactionReimbursableEditable,
    isScanRequest,
    isFetchingWaypointsFromServer,
    hasLocallyKnownDistance,
    hasAppliedCommuterExclusion,
    getCategory,
    getTag,
    getReimbursable,
    hasNonReimbursableTransactions,
    isPending,
};
