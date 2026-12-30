// The type-only import is taken from the provider's types file (not @hooks/useCurrencyList) because that file has
// no runtime dependencies, so this cannot create an import cycle back through CurrencyListContextProvider.
import type {CurrencyListActionsContextType} from '@components/CurrencyListContextProvider/types';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {Locale} from '@src/types/onyx';

import Log from './Log';
import {format, formatToParts} from './NumberFormatUtils';

/**
 * Returns true when the provided value is a syntactically valid ISO 4217 currency code
 * (exactly 3 uppercase ASCII letters).
 */
function isValidCurrencyCode(currencyCode: unknown): currencyCode is string {
    return typeof currencyCode === 'string' && /^[A-Z]{3}$/.test(currencyCode);
}

// Tracks invalid currency codes already warned about so the same bad value doesn't spam the log on every render.
const warnedInvalidCurrencyCodes = new Set<string>();

/**
 * Test-only: clears the in-memory de-dup of malformed currency codes so tests asserting on `Log.warn`
 * are not affected by warnings emitted by earlier tests. Production code should not call this.
 */
function resetInvalidCurrencyWarningsForTesting() {
    warnedInvalidCurrencyCodes.clear();
}

/**
 * Validates a currency code and returns it unchanged if it is a valid ISO 4217 code.
 * Whitespace and case-only variations (e.g. " usd ") are normalized rather than discarded.
 * Returns CONST.CURRENCY.USD and logs a warning at most once per unique malformed value, to prevent Intl.NumberFormat
 * from throwing a RangeError. See https://github.com/Expensify/App/issues/91113
 */
function sanitizeCurrencyCode(currencyCode: unknown): string {
    if (isValidCurrencyCode(currencyCode)) {
        return currencyCode;
    }
    const normalized = typeof currencyCode === 'string' ? currencyCode.trim().toUpperCase() : '';
    if (isValidCurrencyCode(normalized)) {
        return normalized;
    }
    if (!warnedInvalidCurrencyCodes.has(normalized)) {
        warnedInvalidCurrencyCodes.add(normalized);
        Log.warn('CurrencyUtils: invalid currency code, defaulting to USD', {currencyCode});
    }
    return CONST.CURRENCY.USD;
}

/**
 * Get localized currency symbol for currency(ISO 4217) Code
 */
function getLocalizedCurrencySymbol(locale: Locale | undefined, currencyCode: string): string | undefined {
    const parts = formatToParts(locale, 0, {
        style: 'currency',
        currency: sanitizeCurrencyCode(currencyCode),
    });
    return parts.find((part) => part.type === 'currency')?.value;
}

/**
 * Whether the localized currency format inserts a space between the symbol and the amount
 * (for example "CZK 100.00"). Inline editors render the symbol separately, so they pad it
 * to match the preview and the value does not jump when edit mode opens.
 * See https://github.com/Expensify/App/pull/83127#issuecomment-4240055145
 */
function hasSpaceBetweenSymbolAndAmount(locale: Locale | undefined, currencyCode: string, getCurrencyDecimalsImpl: CurrencyListActionsContextType['getCurrencyDecimals']): boolean {
    const sanitizedCurrency = sanitizeCurrencyCode(currencyCode);
    return formatToParts(locale, 0, {
        style: 'currency',
        currency: sanitizedCurrency,
        minimumFractionDigits: getCurrencyDecimalsImpl(sanitizedCurrency),
        maximumFractionDigits: CONST.DEFAULT_CURRENCY_DECIMALS,
    }).some((part) => part.type === 'literal' && part.value.trim() === '');
}

/**
 * Takes an amount as a floating point number and converts it to an integer equivalent to the amount in "cents".
 * This is because the backend always stores amounts in "cents". The backend works in integer cents to avoid precision errors
 * when doing math operations.
 *
 * @note we do not currently support any currencies with more than two decimal places. Decimal past the second place will be rounded. Sorry Tunisia :(
 */
function convertToBackendAmount(amountAsFloat: number): number {
    return Math.round(amountAsFloat * 100);
}

/**
 * Takes an amount in "cents" as an integer and converts it to a floating point amount used in the frontend.
 */
function convertToFrontendAmountAsInteger(amountAsInt: number, decimals: number): number {
    return Number((Math.trunc(amountAsInt) / 100.0).toFixed(decimals));
}

/**
 * Takes an amount in "cents" as an integer and converts it to a string amount used in the frontend.
 *
 * @note we do not support any currencies with more than two decimal places.
 */
function convertToFrontendAmountAsString(amountAsInt: number | null | undefined, decimals: number): string {
    if (amountAsInt === null || amountAsInt === undefined) {
        return '';
    }
    return (Math.trunc(amountAsInt) / 100.0).toFixed(decimals);
}

/**
 * Format an amount in "cents" with its currency symbol. The caller supplies the decimal lookup
 * so this works with either the live currency list or a snapshot.
 */
function convertToDisplayStringForLocale(
    locale: Locale | undefined,
    amountInCents: number | undefined,
    currency: string | undefined,
    getCurrencyDecimalsImpl: CurrencyListActionsContextType['getCurrencyDecimals'],
): string {
    const currencyWithFallback = sanitizeCurrencyCode(currency);
    const decimals = getCurrencyDecimalsImpl(currencyWithFallback);
    const convertedAmount = convertToFrontendAmountAsInteger(amountInCents ?? 0, decimals);
    return format(locale, convertedAmount, {
        style: 'currency',
        currency: currencyWithFallback,

        // We are forcing the number of decimals because we override the default number of decimals in the backend for some currencies
        // See: https://github.com/Expensify/PHP-Libs/pull/834
        minimumFractionDigits: decimals,
        // For currencies that have decimal places > 2, floor to 2 instead as we don't support more than 2 decimal places.
        maximumFractionDigits: 2,
    });
}

/**
 * Optimistic report action messages are stored in English regardless of the viewer's locale.
 */
function convertToDisplayStringEnLocale(amountInCents: number, currency: string | undefined, getCurrencyDecimalsImpl: CurrencyListActionsContextType['getCurrencyDecimals']): string {
    return convertToDisplayStringForLocale(CONST.LOCALES.EN, amountInCents, currency, getCurrencyDecimalsImpl);
}

/**
 * Given an amount in "cents", format it for the passed locale without the currency symbol. Decimals are
 * injected because this module does not read the currency list.
 */
function convertToDisplayStringWithoutCurrencyForLocale(
    locale: Locale | undefined,
    amountInCents: number,
    currency: string | undefined,
    getCurrencyDecimalsImpl: CurrencyListActionsContextType['getCurrencyDecimals'],
): string {
    const sanitizedCurrency = sanitizeCurrencyCode(currency);
    const decimals = getCurrencyDecimalsImpl(sanitizedCurrency);
    const convertedAmount = convertToFrontendAmountAsInteger(amountInCents, decimals);
    return formatToParts(locale, convertedAmount, {
        style: 'currency',
        currency: sanitizedCurrency,

        // We are forcing the number of decimals because we override the default number of decimals in the backend for some currencies
        // See: https://github.com/Expensify/PHP-Libs/pull/834
        minimumFractionDigits: decimals,
        // For currencies that have decimal places > 2, floor to 2 instead as we don't support more than 2 decimal places.
        maximumFractionDigits: 2,
    })
        .filter((x) => x.type !== 'currency')
        .filter((x) => x.type !== 'literal' || x.value.trim().length !== 0)
        .map((x) => x.value)
        .join('');
}

/**
 * Same as convertToDisplayStringWithoutCurrency but always formats with the `en` locale, with decimals
 * injected. Used alongside convertToDisplayStringEnLocale for stored values (e.g. formula-computed
 * report titles) that must not depend on the viewer's locale.
 */
function convertToDisplayStringWithoutCurrencyEnLocale(
    amountInCents: number,
    currency: string | undefined,
    getCurrencyDecimalsImpl: CurrencyListActionsContextType['getCurrencyDecimals'],
): string {
    return convertToDisplayStringWithoutCurrencyForLocale(CONST.LOCALES.EN, amountInCents, currency, getCurrencyDecimalsImpl);
}

/**
 * Given the amount in the "cents", convert it to a short string (no decimals) for display in the UI.
 * The backend always handle things in "cents" (subunit equal to 1/100)
 *
 * @param amountInCents – should be an integer. Anything after a decimal place will be dropped.
 * @param currency - IOU currency
 */
function convertToShortDisplayString(amountInCents = 0, currency: string = CONST.CURRENCY.USD): string {
    // We want to make sure that we are not showing any decimals in the short display string, so we pass 0 as the decimals parameter
    const convertedAmount = convertToFrontendAmountAsInteger(amountInCents, 0);

    return format(IntlStore.getCurrentLocale(), convertedAmount, {
        style: 'currency',
        currency: sanitizeCurrencyCode(currency),

        // There will be no decimals displayed (e.g. $9)
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
    });
}

/**
 * Given an amount, convert it to a string for display in the UI.
 *
 * @param amount – should be a float.
 * @param currency - IOU currency
 */
function convertAmountToDisplayString(amount = 0, currency: string = CONST.CURRENCY.USD): string {
    const convertedAmount = amount / 100.0;
    return format(IntlStore.getCurrentLocale(), convertedAmount, {
        style: 'currency',
        currency: sanitizeCurrencyCode(currency),
        minimumFractionDigits: CONST.MIN_TAX_RATE_DECIMAL_PLACES,
        maximumFractionDigits: CONST.MAX_TAX_RATE_DECIMAL_PLACES,
    });
}

export {
    isValidCurrencyCode,
    sanitizeCurrencyCode,
    resetInvalidCurrencyWarningsForTesting,
    getLocalizedCurrencySymbol,
    hasSpaceBetweenSymbolAndAmount,
    convertToBackendAmount,
    convertToFrontendAmountAsInteger,
    convertToFrontendAmountAsString,
    convertToDisplayStringEnLocale,
    convertToDisplayStringForLocale,
    convertAmountToDisplayString,
    convertToDisplayStringWithoutCurrencyEnLocale,
    convertToDisplayStringWithoutCurrencyForLocale,
    convertToShortDisplayString,
};
