import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, Card, CardList} from '@src/types/onyx';
import type {ExpensifyCardSettingsBase} from '@src/types/onyx/ExpensifyCardSettings';

import type {OnyxEntry} from 'react-native-onyx';

import addEncryptedAuthTokenToURL from './addEncryptedAuthTokenToURL';
import {getLastFourDigits} from './BankAccountUtils';
import fileDownload from './fileDownload';
import {buildSecureDownloadURL} from './UrlUtils';

/**
 * Checks whether Travel Billing is enabled based on the card settings.
 * Returns true if:
 * 1. isEnabled is explicitly true
 * 2. For backward compat: isEnabled is undefined but paymentBankAccountID exists (legacy enabled state)
 * Returns false if:
 * 1. No settings exist
 * 2. isEnabled is explicitly false
 * 3. Only loading state exists (new account opening page)
 */
function getIsTravelBillingEnabled(cardSettings: ExpensifyCardSettingsBase | undefined): boolean {
    if (!cardSettings) {
        return false;
    }

    // If isEnabled is explicitly set, use that value
    if (cardSettings.isEnabled !== undefined) {
        return cardSettings.isEnabled;
    }

    // For backward compatibility: if isEnabled is undefined but we have a payment account,
    // assume it was enabled before the isEnabled field existed
    // This prevents false positives from just having loading state
    if (cardSettings.paymentBankAccountID && cardSettings.paymentBankAccountID !== CONST.DEFAULT_NUMBER_ID) {
        return true;
    }

    // No explicit isEnabled and no payment account - not enabled
    return false;
}

/**
 * Checks whether the workspace pays its Travel Billing settlement by invoice (wire) instead of an ACH debit.
 */
function getIsTravelBillingPayByInvoice(cardSettings: ExpensifyCardSettingsBase | undefined): boolean {
    return typeof cardSettings?.invoiceTo === 'string' && cardSettings.invoiceTo.length > 0;
}

/**
 * Checks if a settlement account is configured for Travel Billing.
 */
function hasTravelBillingSettlementAccount(cardSettings: ExpensifyCardSettingsBase | undefined): boolean {
    if (!cardSettings) {
        return false;
    }
    return !!cardSettings.paymentBankAccountID && cardSettings.paymentBankAccountID !== CONST.DEFAULT_NUMBER_ID;
}

/**
 * Gets the travel limit for Travel Billing.
 * Backend may return 'limit' or 'remainingLimit' - we check both.
 * Returns 0 if no settings are available.
 */
function getTravelLimit(cardSettings: ExpensifyCardSettingsBase | undefined): number {
    // Backend uses 'limit', some flows may use 'remainingLimit' - check both
    return cardSettings?.limit ?? cardSettings?.remainingLimit ?? 0;
}

/**
 * Gets the amount (in cents) awaiting payment on a sent Consolidated Travel Billing invoice.
 * Non-zero for pay-by-invoice customers between the invoice being sent and paid.
 * Returns 0 if no settings are available.
 */
function getPendingTravelBillingAmount(cardSettings: ExpensifyCardSettingsBase | undefined): number {
    return cardSettings?.pendingInvoiceAmount ?? 0;
}

/**
 * Checks if the workspace has an outstanding Travel Billing balance.
 * Returns true if there is unpaid travel spend, a queued settlement, or an unpaid invoice, blocking disable.
 */
function hasOutstandingTravelBalance(cardSettings: ExpensifyCardSettingsBase | undefined): boolean {
    const currentBalance = cardSettings?.currentBalance ?? 0;
    const pendingSettlementAmount = cardSettings?.pendingSettlementAmount ?? 0;
    const pendingInvoiceAmount = cardSettings?.pendingInvoiceAmount ?? 0;
    return currentBalance > 0 || pendingSettlementAmount > 0 || pendingInvoiceAmount > 0;
}

/**
 * Gets the current spend for Travel Billing.
 * This is the sum of all posted Travel Billing card transactions.
 * Returns 0 if no settings are available.
 */
function getTravelSpend(cardSettings: ExpensifyCardSettingsBase | undefined): number {
    return cardSettings?.currentBalance ?? 0;
}

type TravelSettlementAccountInfo = {
    displayName: string;
    last4: string;
    bankAccountID: number;
};

/**
 * Gets the settlement account information for Travel Billing.
 * Returns undefined if no settlement account is configured.
 */
function getTravelSettlementAccount(cardSettings: ExpensifyCardSettingsBase | undefined, bankAccountList: OnyxEntry<BankAccountList>): TravelSettlementAccountInfo | undefined {
    if (!cardSettings?.paymentBankAccountID) {
        return undefined;
    }

    const bankAccountID = cardSettings.paymentBankAccountID;
    const bankAccountIDStr = bankAccountID.toString();
    const bankAccount = bankAccountList?.[bankAccountIDStr];

    // Use paymentBankAccountAddressName if available, else fallback to bank account data
    const displayName = cardSettings.paymentBankAccountAddressName ?? bankAccount?.accountData?.addressName ?? '';

    // Use paymentBankAccountNumber if available, else fallback to bank account data
    const accountNumber = cardSettings.paymentBankAccountNumber ?? bankAccount?.accountData?.accountNumber ?? '';
    const last4 = getLastFourDigits(accountNumber);

    return {
        displayName,
        last4,
        bankAccountID,
    };
}

/**
 * Gets the settlement frequency for Travel Billing.
 * - If monthlySettlementDate is truthy (a day of the month), frequency is Monthly.
 * - If monthlySettlementDate is falsy (null/undefined), frequency is Daily.
 * - If cardSettings is missing, default to Monthly per design doc.
 */
function getTravelSettlementFrequency(cardSettings: ExpensifyCardSettingsBase | undefined): string {
    // Default to monthly per design doc when no settings exist
    if (!cardSettings) {
        return CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.MONTHLY;
    }
    return cardSettings.monthlySettlementDate ? CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.MONTHLY : CONST.EXPENSIFY_CARD.FREQUENCY_SETTING.DAILY;
}

/**
 * Gets the Onyx key for Travel Billing card settings.
 * Uses the same key pattern as Expensify Card (no program suffix).
 */
function getTravelBillingCardSettingsKey(workspaceAccountID: number): `${typeof ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${number}` {
    return `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${workspaceAccountID}`;
}

/**
 * Builds the card-feed ID for a Travel Billing card feed (the `_TRAVEL_US` variant).
 */
function getTravelBillingFeedID(fundID: number | string): `${string}_${typeof CONST.EXPENSIFY_CARD.BANK}_${typeof CONST.TRAVEL.PROGRAM_TRAVEL_US}` {
    return `${fundID}_${CONST.EXPENSIFY_CARD.BANK}_${CONST.TRAVEL.PROGRAM_TRAVEL_US}`;
}

/**
 * Gets the key that holds the file name of a generated statement in the travel billing statement Onyx data.
 * The backend writes the file name under the same key.
 */
function getTravelBillingStatementCacheKey(policyID: string, startDate: string, endDate: string): string {
    return `${policyID}_${startDate}_${endDate}`;
}

/**
 * Downloads a cached Travel Billing Statement PDF.
 * Constructs a secure URL with encrypted auth token and triggers the download.
 */
function downloadTravelBillingStatementPDF(
    translate: LocalizedTranslate,
    baseURL: string,
    fileName: string,
    startDate: string,
    endDate: string,
    currentUserEmail: string,
    encryptedAuthToken: string,
): Promise<void> {
    const downloadFileName = `Travel_Statement_${startDate}_${endDate}.pdf`;
    const pdfURL = buildSecureDownloadURL({baseURL, secureType: CONST.SECURE_DOWNLOAD_TYPE.PDF_REPORT, fileName, downloadName: downloadFileName, email: currentUserEmail});
    return fileDownload(translate, addEncryptedAuthTokenToURL(pdfURL, encryptedAuthToken, true), downloadFileName, '');
}

/**
 * Gets the user's Travel Billing card from the card list.
 * Returns the first card with feedCountry set to PROGRAM_TRAVEL_US.
 */
function getTravelBillingCard(cardList: OnyxEntry<CardList>) {
    if (!cardList) {
        return undefined;
    }

    const allCards = Object.values(cardList).filter((card): card is Card => !!card && typeof card?.cardID === 'number');
    return allCards.find((card) => card.nameValuePairs?.feedCountry === CONST.TRAVEL.PROGRAM_TRAVEL_US);
}

/**
 * Checks if user is eligible to see Travel CVV in Wallet.
 * Requires having a travel card.
 */
function isTravelCVVEligible(cardList: OnyxEntry<CardList>): boolean {
    return !!getTravelBillingCard(cardList);
}

export {
    getIsTravelBillingEnabled,
    getIsTravelBillingPayByInvoice,
    hasTravelBillingSettlementAccount,
    hasOutstandingTravelBalance,
    getTravelLimit,
    getTravelSpend,
    getPendingTravelBillingAmount,
    getTravelSettlementAccount,
    getTravelSettlementFrequency,
    getTravelBillingCardSettingsKey,
    getTravelBillingFeedID,
    getTravelBillingStatementCacheKey,
    downloadTravelBillingStatementPDF,
    getTravelBillingCard,
    isTravelCVVEligible,
};
