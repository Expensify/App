import CONST from '@src/CONST';
import type {OdometerDraft, Report, Transaction} from '@src/types/onyx';
import type {Comment, WaypointCollection} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {ManuallyEnteredScanFields} from './TransactionUtils';

import {convertToBackendAmount, convertToFrontendAmountAsInteger} from './CurrencyUtils';
import replaceAllDigits from './replaceAllDigits';
import {isExpenseOrBillReport, isExpenseRequest, isPolicyExpenseChat} from './ReportUtils';
import {
    doesMoneyRequestDraftHaveUserInput,
    hasValidModifiedAmount,
    hasReceiptSource,
    haveWaypointAddressesChanged,
    isCreatedMissing,
    isExpenseUnreported,
    isPartiallyEnteredScanExpense,
} from './TransactionUtils';

/**
 * Strip comma from the amount
 */
function stripCommaFromAmount(amount: string): string {
    return amount.replaceAll(',', '');
}

/**
 * Strip spaces from the amount
 */
function stripSpacesFromAmount(amount: string): string {
    return amount.replaceAll(/\s+/g, '');
}

function replaceCommasWithPeriod(amount: string): string {
    return amount.replaceAll(/,+/g, '.');
}

/**
 * Strip decimals from the amount
 */
function stripDecimalsFromAmount(amount: string): string {
    return amount.replaceAll(/\.\d*$/g, '');
}

/**
 * Adds a leading zero to the amount if user entered just the decimal separator
 *
 * @param amount - Changed amount from user input
 * @param shouldAllowNegative - Should allow negative numbers
 */
function addLeadingZero(amount: string, shouldAllowNegative = false): string {
    if (shouldAllowNegative && amount.startsWith('-.')) {
        return `-0${amount}`;
    }
    return amount.startsWith('.') ? `0${amount}` : amount;
}

/** The backend amount for what was typed in an inline amount field, or null when the field is empty or holds only a sign. */
function getBackendAmountFromInput(value: string): number | null {
    const isNegative = value.startsWith('-');
    const cleanAmount = value.replace('-', '').trim();
    if (!cleanAmount) {
        return null;
    }

    const numericAmount = Number.parseFloat(cleanAmount);
    if (Number.isNaN(numericAmount)) {
        return null;
    }

    const absoluteBackendAmount = convertToBackendAmount(numericAmount);
    return isNegative ? -absoluteBackendAmount : absoluteBackendAmount;
}

/**
 * Check if amount is a decimal up to 3 digits
 */
function validateAmount(amount: string, decimals: number, amountMaxLength: number = CONST.IOU.AMOUNT_MAX_LENGTH, shouldAllowNegative = false): boolean {
    const regexString =
        decimals === 0
            ? `^${shouldAllowNegative ? '-?' : ''}\\d{1,${amountMaxLength}}$` // Don't allow decimal point if decimals === 0
            : `^${shouldAllowNegative ? '-?' : ''}\\d{1,${amountMaxLength}}(\\.\\d{0,${decimals}})?$`; // Allow the decimal point and the desired number of digits after the point
    const decimalNumberRegex = new RegExp(regexString, 'i');
    if (shouldAllowNegative) {
        return amount === '' || amount === '-' || decimalNumberRegex.test(amount);
    }
    return amount === '' || decimalNumberRegex.test(amount);
}

/**
 * The typed amount to send along with a newly picked currency, in the backend's units. Decimals the new currency
 * doesn't have are cut, the way the amount page's input cuts them. Gives null when nothing usable was typed.
 */
function getAmountForNewCurrency(inputValue: string, newDecimals: number, shouldAllowNegative: boolean): number | null {
    const amountForCurrency = validateAmount(inputValue, newDecimals, undefined, shouldAllowNegative) ? inputValue : stripDecimalsFromAmount(inputValue);
    return getBackendAmountFromInput(amountForCurrency);
}

/**
 * Basic validation for percentage input.
 *
 * By default we keep backwards-compatible behavior and only allow whole-number percentages between 0 and 100.
 * Some callers (e.g. split-by-percentage) may temporarily allow values above 100 while the user edits; they can
 * opt into this relaxed behavior via the `allowExceedingHundred` flag.
 * The `allowDecimal` flag enables one decimal place (0.1 precision) for more granular percentage splits.
 * The `shouldAllowNegative` flag enables negative percentages (e.g. for split expenses with negative amounts).
 * Accepts both period (.) and comma (,) as decimal separators to support locale-specific input (e.g., Spanish).
 */
function validatePercentage(amount: string, allowExceedingHundred = false, allowDecimal = false, shouldAllowNegative = false): boolean {
    if (allowExceedingHundred) {
        // Build regex pattern conditionally based on flags
        const negativePattern = shouldAllowNegative ? '-?' : '';
        const decimalPattern = allowDecimal ? '[.,]?\\d?' : '';
        const regex = new RegExp(`^${negativePattern}\\d*${decimalPattern}$`, 'u');

        if (shouldAllowNegative) {
            return amount === '' || amount === '-' || regex.test(amount);
        }
        return amount === '' || regex.test(amount);
    }

    // Accept both period and comma as decimal separators
    const regexString = allowDecimal ? '^(100([.,]0)?|[0-9]{1,2}([.,]\\d)?)$' : '^(100|[0-9]{1,2})$';
    const percentageRegex = new RegExp(regexString, 'i');
    return amount === '' || percentageRegex.test(amount);
}

/**
 * Handles negative amount flipping by toggling the negative state and removing the '-' prefix
 * @param amount - The amount string to process
 * @param allowFlippingAmount - Whether flipping amount is allowed
 * @param toggleNegative - Function to toggle negative state
 * @returns The processed amount string without the '-' prefix if flipping is enabled and toggle function is provided,
 *          otherwise returns the original amount (keeping the minus sign for direct negative input)
 */
function handleNegativeAmountFlipping(amount: string, allowFlippingAmount: boolean, toggleNegative?: () => void): string {
    // Only strip the minus and toggle if both conditions are met:
    // 1. Flipping is allowed
    // 2. A toggle function is provided (indicating the component uses the toggle mechanism)
    // If no toggle function is provided, keep the minus sign for direct negative value input
    if (allowFlippingAmount && amount.startsWith('-') && toggleNegative) {
        toggleNegative();
        return amount.slice(1);
    }
    return amount;
}

const nonZeroMoneyRequestTypes = new Set<ValueOf<typeof CONST.IOU.TYPE>>([CONST.IOU.TYPE.PAY, CONST.IOU.TYPE.INVOICE, CONST.IOU.TYPE.SPLIT]);

/**
 * Validates a money request amount according to business rules.
 *
 * @param amount - Amount in backend format (cents as integer)
 * @param iouType - Type of IOU (PAY, INVOICE, SPLIT, REQUEST, SUBMIT, etc.)
 * @param allowNegative - Whether negative amounts are allowed
 * @param isIOUReport - Whether this is an IOU report (zero amounts not allowed)
 * @param isP2P - Whether this is a peer-to-peer transaction
 */
function isValidMoneyRequestAmount(amount: number | undefined, iouType: ValueOf<typeof CONST.IOU.TYPE>, allowNegative = true, isP2P = false): boolean {
    if (amount === undefined || amount === null || Number.isNaN(amount)) {
        return false;
    }

    if (amount < 0 && !allowNegative) {
        return false;
    }

    const absoluteAmount = Math.abs(amount);

    if ((iouType === CONST.IOU.TYPE.REQUEST || iouType === CONST.IOU.TYPE.SUBMIT) && isP2P) {
        return absoluteAmount >= 1;
    }

    if (nonZeroMoneyRequestTypes.has(iouType)) {
        return absoluteAmount >= 1;
    }

    return true;
}

/**
 * Whether a manually entered tax amount exceeds the maximum allowed tax amount (the tax computed from the
 * selected tax rate and the expense amount). `0` is a valid tax amount.
 *
 * @param currentAmount - The entered tax amount, as a frontend string (e.g. "1.50")
 * @param maxTaxAmount - The maximum allowed tax amount, in the smallest currency units
 * @param decimals - Number of decimals for the currency
 */
function isTaxAmountInvalid(currentAmount: string, maxTaxAmount: number, decimals: number): boolean {
    return Number.parseFloat(currentAmount) > convertToFrontendAmountAsInteger(Math.abs(maxTaxAmount), decimals);
}

/**
 * Determines whether a merchant value is required for the given report/transaction — i.e. whether leaving the
 * merchant empty is disallowed. Workspace expenses require a merchant; unreported expenses, IOU requests,
 * and invoices allow an empty merchant.
 */
function isMerchantRequired(report: OnyxEntry<Report>, transaction: OnyxEntry<Transaction>): boolean {
    if (transaction && isExpenseUnreported(transaction)) {
        return false;
    }
    return isExpenseOrBillReport(report) || isPolicyExpenseChat(report) || isExpenseRequest(report) || !!transaction?.participants?.some((participant) => !!participant.isPolicyExpenseChat);
}

type AmountHasUnsavedChangesParams = {
    typedAmount: string;
    committedAmount: number;
    isCreateEntry: boolean;
    selectedCurrency: string;
    originalCurrency: string;
    isSignChanged?: boolean;
};

/**
 * Whether the amount step has unsaved input. A sign flip alone counts as a change; otherwise emptiness is judged on
 * the raw string (so a typed "0" counts) and the change in backend units (so "5" vs "5.00" isn't a false positive);
 * a currency change counts on its own.
 */
function getAmountHasUnsavedChanges({typedAmount, committedAmount, isCreateEntry, selectedCurrency, originalCurrency, isSignChanged = false}: AmountHasUnsavedChangesParams): boolean {
    if (isSignChanged) {
        return true;
    }

    const currencyChanged = selectedCurrency !== originalCurrency;
    if (isCreateEntry) {
        return typedAmount !== '' || committedAmount !== 0 || currencyChanged;
    }
    const typedAmountInBackendUnits = typedAmount ? convertToBackendAmount(Number.parseFloat(typedAmount)) : 0;
    return typedAmountInBackendUnits !== committedAmount || currencyChanged;
}

/**
 * Whether a raw-string money-request step (hours, manual distance) has unsaved input.
 */
function getStringFieldHasUnsavedChanges(typedValue: string, committedValue: string, isCreateEntry: boolean): boolean {
    return isCreateEntry ? typedValue !== '' || committedValue !== '' : typedValue !== committedValue;
}

/**
 * Whether the distance (map) step has unsaved waypoints.
 */
function getWaypointsHasUnsavedChanges(
    transaction: OnyxEntry<Transaction>,
    committedWaypoints: WaypointCollection | undefined,
    currentWaypoints: WaypointCollection | undefined,
    isCreateEntry: boolean,
): boolean {
    if (isCreateEntry) {
        return doesMoneyRequestDraftHaveUserInput(transaction);
    }
    // No committed baseline yet (splits skip the backup; a normal edit's async backup may not have landed) — treat as unchanged.
    if (!committedWaypoints) {
        return false;
    }
    return haveWaypointAddressesChanged(committedWaypoints, currentWaypoints);
}

type DraftUserEditsOptions = {
    /** Odometer readings the user saved for later. They're kept after the flow closes, so a draft that still matches them has nothing to lose. */
    savedOdometerDraft?: OnyxEntry<OdometerDraft>;
};

/**
 * Whether the odometer step holds readings or photos that closing the flow would lose.
 */
function hasOdometerDraftUserEdits(comment: Comment | undefined, savedOdometerDraft: OnyxEntry<OdometerDraft>): boolean {
    const hasReadings = (comment?.odometerStart ?? null) !== null || (comment?.odometerEnd ?? null) !== null;
    if (savedOdometerDraft) {
        // Saved photos get new URIs each time the draft is loaded, so they can't be compared here: the photo handlers set
        // `hasUserEdits` instead. The odometer step only saves both readings at once, so a draft without readings is one the
        // saved trip hasn't been restored into yet.
        return (
            hasReadings &&
            ((savedOdometerDraft.odometerStartReading ?? null) !== (comment?.odometerStart ?? null) || (savedOdometerDraft.odometerEndReading ?? null) !== (comment?.odometerEnd ?? null))
        );
    }
    return hasReadings || !!comment?.odometerStartImage || !!comment?.odometerEndImage;
}

/**
 * Whether the user entered anything in this draft that closing the flow would lose. Values the app fills in by itself (default
 * category, tag and tax, billable, the distance amount and merchant, the test and test drive receipts, ...) don't count, so a draft
 * the user didn't touch has nothing to lose.
 */
function hasDraftUserEdits(transaction: OnyxEntry<Transaction>, options: DraftUserEditsOptions = {}): boolean {
    if (!transaction) {
        return false;
    }

    const comment = transaction.comment;
    if (transaction.hasUserEdits || transaction.isCreatedSet || !!comment?.comment?.trim() || Object.values(transaction.splitShares ?? {}).some((splitShare) => !!splitShare?.isModified)) {
        return true;
    }

    switch (transaction.iouRequestType) {
        case CONST.IOU.REQUEST_TYPE.DISTANCE:
        case CONST.IOU.REQUEST_TYPE.DISTANCE_MAP:
            return doesMoneyRequestDraftHaveUserInput(transaction);
        case CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL:
            return typeof comment?.customUnit?.quantity === 'number';
        case CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER:
            return hasOdometerDraftUserEdits(comment, options.savedOdometerDraft);
        case CONST.IOU.REQUEST_TYPE.DISTANCE_GPS:
            // The GPS trip is saved separately and is kept after the flow closes.
            return false;
        case CONST.IOU.REQUEST_TYPE.PER_DIEM:
            return !!comment?.customUnit?.customUnitRateID || !!comment?.customUnit?.subRates?.length;
        case CONST.IOU.REQUEST_TYPE.TIME:
            return comment?.units?.count !== undefined;
        default: {
            const receipt = transaction.receipt;
            const hasUserReceipt = hasReceiptSource(transaction) && !receipt?.isTestReceipt && !receipt?.isTestDriveReceipt;
            return hasUserReceipt || !!transaction.isAmountSet || !!transaction.isMerchantSet;
        }
    }
}

/**
 * Whether any draft of the flow has user input. Multi-scan has one draft per receipt.
 */
function haveDraftsUserEdits(drafts: OnyxCollection<Transaction>, options?: DraftUserEditsOptions): boolean {
    return Object.values(drafts ?? {}).some((draft) => hasDraftUserEdits(draft, options));
}

/**
 * Determines whether the date field should be shown on the money request confirmation surface.
 * This is the single source of truth shared by the confirmation footer (where the date field is rendered)
 * and the confirmation-step validation (where a missing date is blocked), so the two never drift out of sync.
 */
function shouldShowConfirmationDate(shouldShowSmartScanFields: boolean, isDistanceRequest: boolean): boolean {
    return shouldShowSmartScanFields || isDistanceRequest;
}

/** The amount the money request confirmation works with: an edited amount when there is one, otherwise the original. */
function getConfirmationAmount(transaction: OnyxEntry<Transaction>): number {
    return hasValidModifiedAmount(transaction) ? Number(transaction?.modifiedAmount) : (transaction?.amount ?? 0);
}

type ConfirmationMerchantRequirementParams = {
    isPolicyExpenseChat: boolean;
    isScanRequest: boolean;
    isEditingSplitBill: boolean | undefined;
    shouldShowMerchant: boolean;
};

/**
 * Whether the merchant is required on the money request confirmation surface. Only a workspace chat requires one, and
 * a scan leaves it to SmartScan unless its split is being edited.
 */
function isConfirmationMerchantRequired(params: ConfirmationMerchantRequirementParams): boolean {
    return params.isPolicyExpenseChat && (!params.isScanRequest || !!params.isEditingSplitBill) && params.shouldShowMerchant;
}

/**
 * Whether the required amount is still missing on the money request confirmation surface.
 * `isAmountSet` is only ever set by the manual flow (scan, per diem, distance and time populate the amount
 * programmatically and never set it), so the manual gate is part of the predicate rather than of each call site.
 * A Scan the user started filling in counts too: its three revealed fields are all-or-nothing, so once any of them
 * carries a value the blank ones are missing rather than SmartScan's to read.
 * `getConfirmationFieldErrors` reads it to build the amount error, and the field and the blocked confirm both read
 * that one map, so an amount reported missing is always the one shown as missing.
 */
function isConfirmationAmountMissing(transaction: OnyxEntry<ManuallyEnteredScanFields>, canEnterScanFieldsManually = false, shouldRequireMerchant = true): boolean {
    if (isPartiallyEnteredScanExpense(transaction, canEnterScanFieldsManually, shouldRequireMerchant)) {
        return !transaction?.isAmountSet;
    }
    return transaction?.iouRequestType === CONST.IOU.REQUEST_TYPE.MANUAL && !transaction?.isAmountSet;
}

/**
 * Whether the merchant is still missing on a Scan the user started filling in, under the same all-or-nothing rule.
 * The merchant only takes part in that rule where it is required (a workspace chat), as in the manual flow.
 */
function isConfirmationMerchantMissing(transaction: OnyxEntry<ManuallyEnteredScanFields>, canEnterScanFieldsManually = false, shouldRequireMerchant = true): boolean {
    return shouldRequireMerchant && isPartiallyEnteredScanExpense(transaction, canEnterScanFieldsManually, shouldRequireMerchant) && !transaction?.isMerchantSet;
}

/**
 * Whether the required date is still missing on the money request confirmation surface.
 * It is gated on the same `shouldShowConfirmationDate && !isReadOnly` condition that renders the inline date picker,
 * so a date the user can't enter is never reported missing, and read-only flows get their date server-side.
 * Like `isConfirmationAmountMissing`, it feeds `getConfirmationFieldErrors`.
 */
function isConfirmationDateMissing(
    transaction: OnyxEntry<Transaction>,
    shouldShowDate: boolean,
    isReadOnly: boolean,
    canEnterScanFieldsManually = false,
    shouldRequireMerchant = true,
): boolean {
    if (isPartiallyEnteredScanExpense(transaction, canEnterScanFieldsManually, shouldRequireMerchant)) {
        return !transaction?.isCreatedSet;
    }
    return shouldShowDate && !isReadOnly && isCreatedMissing(transaction);
}

export {
    getBackendAmountFromInput,
    getAmountForNewCurrency,
    addLeadingZero,
    getConfirmationAmount,
    isConfirmationAmountMissing,
    isConfirmationDateMissing,
    isConfirmationMerchantMissing,
    isConfirmationMerchantRequired,
    shouldShowConfirmationDate,
    replaceAllDigits,
    stripCommaFromAmount,
    stripDecimalsFromAmount,
    stripSpacesFromAmount,
    replaceCommasWithPeriod,
    validateAmount,
    validatePercentage,
    handleNegativeAmountFlipping,
    isValidMoneyRequestAmount,
    isTaxAmountInvalid,
    isMerchantRequired,
    getAmountHasUnsavedChanges,
    getStringFieldHasUnsavedChanges,
    getWaypointsHasUnsavedChanges,
    hasDraftUserEdits,
    haveDraftsUserEdits,
};
