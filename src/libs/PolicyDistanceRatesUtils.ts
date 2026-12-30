import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {Country, GovernmentRateCountry, IOURequestType} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CurrencyList, GovernmentMileageRate, Policy} from '@src/types/onyx';
import type {CustomUnit, GovernmentRateSnapshot, Rate, RateAttributes, Unit} from '@src/types/onyx/Policy';
import type {OnyxData} from '@src/types/onyx/Request';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {TupleToUnion} from 'type-fest';

import {format} from 'date-fns';
import {formatInTimeZone} from 'date-fns-tz';
import Onyx from 'react-native-onyx';

import type {Option} from './searchOptions';

import {isSelectableTaxRate} from './CategoryTaxRulesUtils';
import {convertAmountToDisplayString} from './CurrencyUtils';
import DateUtils from './DateUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from './ErrorUtils';
import getPermittedDecimalSeparator from './getPermittedDecimalSeparator';
import {getGovernmentRateCountryCode, getGovernmentRateSeries, isFuelBandGovernmentRate} from './GovernmentRateUtils';
import Log from './Log';
import {replaceAllDigits} from './MoneyRequestUtils';
import {generateHexadecimalValue, parseFloatAnyLocale} from './NumberUtils';
import {getDistanceRateCustomUnit, getRateValueWithDecimals, isPolicyTaxEnabled, isPolicyTaxImported, isTaxTrackingEnabled} from './PolicyUtils';
import StringUtils from './StringUtils';
import {containsHtmlTag, isRequiredFulfilled} from './ValidationUtils';

type RateValueForm = typeof ONYXKEYS.FORMS.POLICY_CREATE_DISTANCE_RATE_FORM | typeof ONYXKEYS.FORMS.POLICY_DISTANCE_RATE_EDIT_FORM;

type TaxReclaimableForm = typeof ONYXKEYS.FORMS.POLICY_DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT_FORM;

/** The reason a proposed distance rate name is invalid. Callers translate it via `getDistanceRateNameErrorMessage`. */
type DistanceRateNameError =
    | typeof CONST.INPUT_VALIDATION_ERRORS.REQUIRED
    | typeof CONST.INPUT_VALIDATION_ERRORS.EXISTING
    | typeof CONST.INPUT_VALIDATION_ERRORS.INVALID
    | typeof CONST.INPUT_VALIDATION_ERRORS.TOO_LONG;

/** The reason a proposed distance rate amount is invalid. Callers translate it via `getDistanceRateValueErrorMessage`. */
type DistanceRateValueError = typeof CONST.INPUT_VALIDATION_ERRORS.INVALID | typeof CONST.INPUT_VALIDATION_ERRORS.TOO_LOW;

/**
 * Validates a distance rate name against every rule (required, HTML-like characters, unique, length). This is the single
 * source of truth shared by the create form, the RHP edit form, and inline table editing. Pass
 * `currentName` when editing so renaming a rate to its own name isn't flagged as a duplicate.
 * Returns an error code, or undefined when the name is valid.
 */
function getDistanceRateNameError(existingRateNames: readonly string[], newName: string, currentName?: string): DistanceRateNameError | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (StringUtils.isEmptyString(sanitized)) {
        return CONST.INPUT_VALIDATION_ERRORS.REQUIRED;
    }

    // The Name page rejects these in FormProvider. Inline rename only calls this helper, so `</>` would otherwise save from the table.
    if (containsHtmlTag(sanitized)) {
        return CONST.INPUT_VALIDATION_ERRORS.INVALID;
    }

    if (sanitized !== currentName && existingRateNames.includes(sanitized)) {
        return CONST.INPUT_VALIDATION_ERRORS.EXISTING;
    }

    // Spread to count Unicode code points rather than UTF-16 code units.
    if ([...sanitized].length > CONST.TAX_RATES.NAME_MAX_LENGTH) {
        return CONST.INPUT_VALIDATION_ERRORS.TOO_LONG;
    }

    return undefined;
}

/** Translates a {@link DistanceRateNameError} into a user-facing message for the given name. */
function getDistanceRateNameErrorMessage(translate: LocalizedTranslate, error: DistanceRateNameError, name: string): string {
    switch (error) {
        case CONST.INPUT_VALIDATION_ERRORS.REQUIRED:
            return translate('workspace.distanceRates.errors.nameRequired');
        case CONST.INPUT_VALIDATION_ERRORS.EXISTING:
            return translate('workspace.distanceRates.errors.existingRateName');
        case CONST.INPUT_VALIDATION_ERRORS.INVALID:
            return translate('common.error.invalidCharacter');
        case CONST.INPUT_VALIDATION_ERRORS.TOO_LONG:
        default:
            return translate('common.error.characterLimitExceedCounter', [...StringUtils.sanitizeName(name)].length, CONST.TAX_RATES.NAME_MAX_LENGTH);
    }
}

/**
 * Validates a distance rate amount against the same rules as the RHP edit form (format and >= 0).
 * Returns an error code, or undefined when the value is valid.
 */
function getDistanceRateValueError(rate: string, toLocaleDigit: (arg: string) => string): DistanceRateValueError | undefined {
    const parsedRate = replaceAllDigits(rate, toLocaleDigit);
    const decimalSeparator = toLocaleDigit('.');
    // Allow one more decimal place for accuracy
    const rateValueRegex = RegExp(String.raw`^-?\d{0,${CONST.IOU.AMOUNT_MAX_LENGTH}}([${getPermittedDecimalSeparator(decimalSeparator)}]\d{0,${CONST.MAX_TAX_RATE_DECIMAL_PLACES}})?$`, 'i');
    const rateValue = parseFloatAnyLocale(parsedRate);

    if (!rateValueRegex.test(parsedRate) || parsedRate === '' || Number.isNaN(rateValue)) {
        return CONST.INPUT_VALIDATION_ERRORS.INVALID;
    }
    if (rateValue < 0) {
        return CONST.INPUT_VALIDATION_ERRORS.TOO_LOW;
    }

    return undefined;
}

/** Translates a {@link DistanceRateValueError} into a user-facing message. */
function getDistanceRateValueErrorMessage(translate: LocalizedTranslate, error: DistanceRateValueError): string {
    switch (error) {
        case CONST.INPUT_VALIDATION_ERRORS.TOO_LOW:
            return translate('common.error.lowRateError');
        case CONST.INPUT_VALIDATION_ERRORS.INVALID:
        default:
            return translate('common.error.invalidRateError');
    }
}

function validateRateValue(values: FormOnyxValues<RateValueForm>, toLocaleDigit: (arg: string) => string, translate: LocalizedTranslate): FormInputErrors<RateValueForm> {
    const errors: FormInputErrors<RateValueForm> = {};
    const error = getDistanceRateValueError(values.rate, toLocaleDigit);

    if (error) {
        errors.rate = getDistanceRateValueErrorMessage(translate, error);
    }

    return errors;
}

function validateTaxClaimableValue(values: FormOnyxValues<TaxReclaimableForm>, rate: Rate | undefined, translate: LocalizedTranslate): FormInputErrors<TaxReclaimableForm> {
    const errors: FormInputErrors<TaxReclaimableForm> = {};

    // A $0 rate is a real rate with nothing to reclaim, so any value has to be rejected rather than silently dropped on save
    if (rate?.rate !== undefined && (rate.rate === 0 || Number(values.taxClaimableValue) > rate.rate / 100)) {
        errors.taxClaimableValue = translate('workspace.taxes.error.updateTaxClaimableFailureMessage');
    }
    return errors;
}

function validateCreateDistanceRateForm(
    values: FormOnyxValues<typeof ONYXKEYS.FORMS.POLICY_CREATE_DISTANCE_RATE_FORM>,
    toLocaleDigit: (arg: string) => string,
    translate: LocalizedTranslate,
    existingRateNames: string[],
    currency?: string,
    shouldValidateTaxClaimableValue = false,
): FormInputErrors<typeof ONYXKEYS.FORMS.POLICY_CREATE_DISTANCE_RATE_FORM> {
    const errors: FormInputErrors<typeof ONYXKEYS.FORMS.POLICY_CREATE_DISTANCE_RATE_FORM> = {};
    const nameError = getDistanceRateNameError(existingRateNames, values.name ?? '');

    if (nameError) {
        errors.name = getDistanceRateNameErrorMessage(translate, nameError, values.name ?? '');
    }

    if (!isRequiredFulfilled(values.rate)) {
        errors.rate = translate('workspace.distanceRates.errors.amountRequired');
    } else {
        const rateErrors = validateRateValue(values, toLocaleDigit, translate);
        if (rateErrors.rate) {
            errors.rate = rateErrors.rate;
        }
    }

    if (values.startDate && values.endDate && values.startDate > values.endDate) {
        errors.startDate = translate('workspace.distanceRates.errors.startDateMustBeBeforeEndDate');
    }

    if (shouldValidateTaxClaimableValue) {
        const taxClaimableValue = parseFloat(values.taxClaimableValue ?? '');
        const rate = parseFloat(values.rate ?? '');
        if (!taxClaimableValue) {
            errors.taxClaimableValue = translate('workspace.distanceRates.errors.taxReclaimableRequired');
        } else if (!errors.rate && taxClaimableValue > rate) {
            errors.taxClaimableValue = translate(
                'workspace.distanceRates.errors.taxReclaimableMoreThanRate',
                convertAmountToDisplayString(rate * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET, currency),
            );
        }
    }

    return errors;
}

type PolicyDistanceRateUpdateField = keyof Pick<Rate, 'name' | 'rate' | 'startDate' | 'endDate'> | keyof RateAttributes;

/**
 * Builds optimistic, success, and failure Onyx data for policy distance rate updates
 * @param policyID - The policy ID
 * @param customUnit - The custom unit being updated
 * @param customUnitRates - The rates being updated
 * @param fieldName - The field name being updated
 * @returns Object containing optimisticData, successData, and failureData arrays
 */
function buildOnyxDataForPolicyDistanceRateUpdates(
    policyID: string,
    customUnit: CustomUnit,
    customUnitRates: Rate[],
    fieldName: PolicyDistanceRateUpdateField,
): OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> {
    const currentRates = customUnit.rates;
    const optimisticRates: Record<string, NullishDeep<Rate>> = {};
    const successRates: Record<string, NullishDeep<Rate>> = {};
    const failureRates: Record<string, NullishDeep<Rate>> = {};
    const rateIDs = new Set(customUnitRates.map((rate) => rate.customUnitRateID));

    for (const rateID of Object.keys(customUnit.rates)) {
        if (rateIDs.has(rateID)) {
            const foundRate = customUnitRates.find((rate) => rate.customUnitRateID === rateID);
            optimisticRates[rateID] = {
                ...foundRate,
                pendingFields: {[fieldName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            };
            successRates[rateID] = {
                ...foundRate,
                pendingFields: {[fieldName]: null},
            };
            failureRates[rateID] = {
                ...currentRates[rateID],
                pendingFields: {[fieldName]: null},
                errorFields: {[fieldName]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            };
        }
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnit.customUnitID]: {
                        rates: optimisticRates,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnit.customUnitID]: {
                        rates: successRates,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnit.customUnitID]: {
                        rates: failureRates,
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function getRateStatus(rate: Rate): string {
    if (!rate.enabled) {
        return CONST.CUSTOM_UNITS.RATE_STATUS.INACTIVE;
    }

    const today = new Date();
    const now = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

    if (rate.startDate && rate.startDate > now) {
        return CONST.CUSTOM_UNITS.RATE_STATUS.FUTURE;
    }

    if (rate.endDate && rate.endDate < now) {
        return CONST.CUSTOM_UNITS.RATE_STATUS.EXPIRED;
    }

    return CONST.CUSTOM_UNITS.RATE_STATUS.ACTIVE;
}

/**
 * The tax reclaimable amount of a distance rate (taxClaimablePercentage × rate), in the rate's currency subunits.
 * It doesn't depend on the rate's tax rate: expenses still use the percentage when the rate has no valid tax rate.
 * Returns undefined when the percentage or the rate is zero or missing.
 */
function getTaxReclaimableAmount(rate: Rate): number | undefined {
    const taxClaimablePercentage = rate.attributes?.taxClaimablePercentage;
    if (!taxClaimablePercentage || !rate.rate) {
        return undefined;
    }
    return taxClaimablePercentage * rate.rate;
}

function getGovernmentRateAmountForUnit(governmentRateAmount: number, sourceRateID: string | undefined, currentUnit: Unit | undefined): number {
    if (!sourceRateID || !currentUnit) {
        return governmentRateAmount;
    }

    const snapshotCountry = getGovernmentRateCountryCode(sourceRateID);
    const countryToUnit: Partial<Record<string, Unit>> = CONST.CUSTOM_UNITS.GOVERNMENT_RATE_COUNTRY_TO_UNIT;
    const snapshotUnit = snapshotCountry ? countryToUnit[snapshotCountry] : undefined;

    if (!snapshotUnit || snapshotUnit === currentUnit) {
        return governmentRateAmount;
    }

    // If a rate is expressed in cents / km, converting to cents / mi means multiplying by a factor that cancels the kilometers:
    // cents / km * km / mi = cents / mi. Do the opposite for a rate expressed in cents / mi.
    const convertedAmount =
        snapshotUnit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS
            ? governmentRateAmount * CONST.CUSTOM_UNITS.MILES_TO_KILOMETERS
            : governmentRateAmount / CONST.CUSTOM_UNITS.MILES_TO_KILOMETERS;

    return Math.round(convertedAmount * 100) / 100;
}

/** The tax reclaimable amount, in currency units, as the distance rate tax reclaimable page shows it. */
function getTaxClaimableDisplayAmount(taxClaimablePercentage: number, rate: number): string {
    return getRateValueWithDecimals((taxClaimablePercentage * rate) / CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET);
}

/**
 * Whether a government-managed rate still matches the government-published snapshot it was copied from.
 * Returns true only when the rate amount, start date, and end date each match the snapshot in attributes.governmentRate.
 * The amount is compared within a small tolerance to absorb floating-point noise from the stored cents value.
 * A date omitted on both sides counts as a match; a date omitted on only one side does not.
 * When the snapshot has a tax reclaimable fraction, the reclaimable amount must also match at the precision the edit page
 * shows it, so re-entering the shown value counts as unmodified. Snapshots without one ignore the reclaimable amount.
 */
function isGovernmentRateUnmodified(rate: Rate, currentUnit?: Unit): boolean {
    const governmentRate = rate.attributes?.governmentRate;
    // A snapshot without a rate amount (e.g. malformed data) can never be matched, otherwise `undefined === undefined` would
    // incorrectly report an unset rate as unmodified.
    if (!governmentRate || governmentRate.rate === undefined || rate.rate === undefined) {
        return false;
    }

    // The submit path stores the amount as `Number(value) * 100`, which can introduce tiny floating-point errors (e.g. restoring
    // 0.29 yields 28.999999999999996), so compare amounts within a tolerance rather than requiring strict equality.
    const governmentRateAmount = getGovernmentRateAmountForUnit(governmentRate.rate, governmentRate.sourceRateID, currentUnit);
    const isRateAmountMatching = Math.abs(rate.rate - governmentRateAmount) < CONST.CUSTOM_UNITS.GOVERNMENT_RATE_MATCH_TOLERANCE;
    const isTaxClaimableAmountMatching =
        governmentRate.taxClaimablePercentage === undefined ||
        getTaxClaimableDisplayAmount(rate.attributes?.taxClaimablePercentage ?? 0, rate.rate) === getTaxClaimableDisplayAmount(governmentRate.taxClaimablePercentage, governmentRateAmount);

    return isRateAmountMatching && isTaxClaimableAmountMatching && (rate.startDate ?? undefined) === governmentRate.startDate && (rate.endDate ?? undefined) === governmentRate.endDate;
}

/** The country publishing government mileage rates for a currency, or undefined when the currency alone cannot pick one. */
function getGovernmentRateCountryForCurrency(currency?: string): GovernmentRateCountry | undefined {
    if (!currency) {
        return undefined;
    }

    const currencyToCountry: Record<string, GovernmentRateCountry> = CONST.CUSTOM_UNITS.GOVERNMENT_RATE_CURRENCY_TO_COUNTRY;
    return currencyToCountry[currency];
}

/** Whether the currency is shared by several supported countries, so the workspace chooses the country itself. */
function isSharedGovernmentRateCurrency(currency?: string): boolean {
    return currency === CONST.CURRENCY.EUR;
}

/** Whether we can auto-update government distance rates for this output currency. */
function isCurrencySupportedForAutoUpdate(currency?: string): boolean {
    return !!getGovernmentRateCountryForCurrency(currency) || isSharedGovernmentRateCurrency(currency);
}

/** The country whose government mileage rates this policy auto-updates: the stored choice for EUR, derived from the currency otherwise. */
function getAutoUpdateGovernmentRateCountry(policy: Policy | null | undefined): GovernmentRateCountry | undefined {
    if (!policy) {
        return undefined;
    }

    if (isSharedGovernmentRateCurrency(policy.outputCurrency)) {
        const selectedCountry = policy.autoUpdateGovernmentRateCountry;
        return CONST.CUSTOM_UNITS.GOVERNMENT_RATE_SUPPORTED_EUR_COUNTRIES.find((country) => country === selectedCountry);
    }

    return getGovernmentRateCountryForCurrency(policy.outputCurrency);
}

/** The snapshots of the government rates copied for the policy's currency. Copied rates stay in the list after auto-update is turned off. */
function getCopiedGovernmentRates(policy: OnyxEntry<Policy>): Array<{country: GovernmentRateCountry; snapshot: GovernmentRateSnapshot}> {
    const currency = policy?.outputCurrency;
    const countries: ReadonlyArray<GovernmentRateCountry | undefined> = isSharedGovernmentRateCurrency(currency)
        ? CONST.CUSTOM_UNITS.GOVERNMENT_RATE_SUPPORTED_EUR_COUNTRIES
        : [getGovernmentRateCountryForCurrency(currency)];
    return Object.values(getDistanceRateCustomUnit(policy)?.rates ?? {}).flatMap((rate) => {
        const snapshot = rate.attributes?.governmentRate;
        const sourceRateCountry = getGovernmentRateCountryCode(snapshot?.sourceRateID);
        const country = countries.find((countryCode) => countryCode === sourceRateCountry);
        if (!snapshot || !country || rate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            return [];
        }
        return [{country, snapshot}];
    });
}

/** The country of the government rate copied for the policy's currency. */
function getCopiedGovernmentRateCountry(policy: OnyxEntry<Policy>): GovernmentRateCountry | undefined {
    return getCopiedGovernmentRates(policy).at(0)?.country;
}

/**
 * Builds a check for whether a government rate's period is over. The server adds the end date only to rates the admin left
 * unmodified, so a rate without one is over once a later rate from its series in seriesRates has started.
 */
function buildGovernmentRateEndedCheck(seriesRates: Array<GovernmentRateSnapshot | undefined>, today: string): (rate: GovernmentRateSnapshot) => boolean {
    const latestStartedDateBySeries = new Map<string, string>();
    for (const rate of seriesRates) {
        if (!rate?.sourceRateID || !rate.startDate || rate.startDate > today) {
            continue;
        }
        const series = getGovernmentRateSeries(rate.sourceRateID);
        const latestStartedDate = latestStartedDateBySeries.get(series);
        if (!latestStartedDate || rate.startDate > latestStartedDate) {
            latestStartedDateBySeries.set(series, rate.startDate);
        }
    }

    // ISO 8601 dates sort chronologically as plain strings
    return (rate) => {
        if (rate.endDate) {
            return rate.endDate < today;
        }
        const latestStartedDate = rate.sourceRateID ? latestStartedDateBySeries.get(getGovernmentRateSeries(rate.sourceRateID)) : undefined;
        return !!latestStartedDate && latestStartedDate > (rate.startDate ?? '');
    };
}

/**
 * Whether the policy has a government rate for its currency that is in effect or starts later. The published government
 * rates show when an edited rate, which has no end date, was replaced after its successor was deleted from the policy.
 */
function hasGovernmentRateForCurrency(
    policy: OnyxEntry<Policy>,
    governmentMileageRates: OnyxEntry<GovernmentMileageRate[]> = [],
    // The server dates government rates in UTC
    today = formatInTimeZone(new Date(), 'UTC', CONST.DATE.FNS_FORMAT_STRING),
): boolean {
    const copiedRates = getCopiedGovernmentRates(policy);
    const hasRateEnded = buildGovernmentRateEndedCheck([...copiedRates.map((rate) => rate.snapshot), ...governmentMileageRates], today);
    return copiedRates.some((rate) => !hasRateEnded(rate.snapshot));
}

/**
 * Whether the server turns auto-update off when these rates are deleted. Auto-update keeps the government rates that are
 * in effect or start later, so deleting one of those for the auto-update country turns it off. Past rates don't count. The
 * governmentRate snapshot dates each rate, since the admin can edit the rate's own dates.
 */
function shouldDeletingRatesTurnOffAutoUpdate(
    policy: OnyxEntry<Policy>,
    customUnit: CustomUnit | undefined,
    rateIDsToDelete: string[],
    // The server dates government rates in UTC
    today = formatInTimeZone(new Date(), 'UTC', CONST.DATE.FNS_FORMAT_STRING),
): boolean {
    const autoUpdateCountry = policy?.shouldAutoUpdateGovernmentDistanceRates ? getAutoUpdateGovernmentRateCountry(policy) : undefined;
    if (!autoUpdateCountry) {
        return false;
    }

    const hasRateEnded = buildGovernmentRateEndedCheck(
        Object.values(customUnit?.rates ?? {}).map((rate) => rate.attributes?.governmentRate),
        today,
    );
    return rateIDsToDelete.some((rateID) => {
        const governmentRate = customUnit?.rates?.[rateID]?.attributes?.governmentRate;
        if (!governmentRate?.sourceRateID || getGovernmentRateCountryCode(governmentRate.sourceRateID) !== autoUpdateCountry) {
            return false;
        }
        return !hasRateEnded(governmentRate);
    });
}

/** The delete confirmation prompt, which warns when deleting the rates turns government rate auto-update off. */
function getDeleteDistanceRatesPrompt(translate: LocalizedTranslate, policy: OnyxEntry<Policy>, customUnit: CustomUnit | undefined, rateIDs: string[]): string {
    const translationKey = shouldDeletingRatesTurnOffAutoUpdate(policy, customUnit, rateIDs)
        ? 'workspace.distanceRates.areYouSureDeleteGovernmentRate'
        : 'workspace.distanceRates.areYouSureDelete';
    return translate(translationKey, {count: rateIDs.length});
}

/** The unit a country publishes its mileage rates in. */
function getExpectedUnitForCountry(country?: string): Unit | undefined {
    if (!country) {
        return undefined;
    }

    const countryToUnit: Partial<Record<string, Unit>> = CONST.CUSTOM_UNITS.GOVERNMENT_RATE_COUNTRY_TO_UNIT;
    return countryToUnit[country];
}

/** The unit the currency's country publishes its mileage rates in. */
function getExpectedUnitForCurrency(currency?: string): Unit | undefined {
    return getExpectedUnitForCountry(getGovernmentRateCountryForCurrency(currency));
}

/** Translation key for the country phrase in the auto-update copy, e.g. "the United States". */
function getGovernmentRateCountryPhraseTranslationKey(country?: GovernmentRateCountry): TranslationPaths | undefined {
    if (!country) {
        return undefined;
    }

    return `workspace.distanceRates.governmentRateCountries.${country}`;
}

/** Sorted options for the countries that share the EUR government mileage rates. */
function getGovernmentRateCountryOptions(translate: LocalizedTranslate, localeCompare: (a: string, b: string) => number, selectedCountry?: string): Option[] {
    return CONST.CUSTOM_UNITS.GOVERNMENT_RATE_SUPPORTED_EUR_COUNTRIES.map((countryCode) => {
        const countryName = translate(`allCountries.${countryCode}` as TranslationPaths);
        return {
            value: countryCode,
            keyForList: countryCode,
            text: countryName,
            isSelected: selectedCountry === countryCode,
            searchValue: StringUtils.sanitizeString(`${countryCode}${countryName}`),
        };
    }).sort((a, b) => localeCompare(a.text, b.text));
}

/** Whether Expensify publishes a government rate for this country. */
function isGovernmentRateCountry(country?: string): country is GovernmentRateCountry {
    const governmentRateCountries: readonly string[] = [
        ...Object.values(CONST.CUSTOM_UNITS.GOVERNMENT_RATE_CURRENCY_TO_COUNTRY),
        ...CONST.CUSTOM_UNITS.GOVERNMENT_RATE_SUPPORTED_EUR_COUNTRIES,
    ];
    return !!country && governmentRateCountries.includes(country);
}

function isKnownCountry(country?: string): country is Country {
    return !!country && country in CONST.ALL_COUNTRIES;
}

function isEuroDistanceRateCountry(country?: string): country is TupleToUnion<typeof CONST.CUSTOM_UNITS.DISTANCE_RATE_EURO_COUNTRIES> {
    const euroCountries: readonly string[] = CONST.CUSTOM_UNITS.DISTANCE_RATE_EURO_COUNTRIES;
    return !!country && euroCountries.includes(country);
}

function isCountryWithNoGovernmentRateNote(country: string): country is TupleToUnion<typeof CONST.CUSTOM_UNITS.DISTANCE_RATE_COUNTRIES_WITH_NO_GOVERNMENT_RATE_NOTE> {
    const countriesWithNote: readonly string[] = CONST.CUSTOM_UNITS.DISTANCE_RATE_COUNTRIES_WITH_NO_GOVERNMENT_RATE_NOTE;
    return countriesWithNote.includes(country);
}

/**
 * The country a new distance rate is for, based on the workspace currency. Returns undefined when the currency is
 * used by several countries. EUR workspaces pick the country themselves, see getDefaultEuroDistanceRateCountry.
 */
function getDistanceRateCountryForCurrency(currency: string | undefined, currencyList: OnyxEntry<CurrencyList>): Country | undefined {
    const governmentRateCountry = getGovernmentRateCountryForCurrency(currency);
    if (governmentRateCountry) {
        return governmentRateCountry;
    }

    const countries = currency ? currencyList?.[currency]?.countries : undefined;
    const onlyCountry = countries?.length === 1 ? countries.at(0) : undefined;
    return isKnownCountry(onlyCountry) ? onlyCountry : undefined;
}

/**
 * The euro country a new distance rate defaults to. A workspace that already has a government rate keeps that rate's
 * country, even with auto-update off. Otherwise we try the company address, then the admin's IP address, then fall back to Austria.
 */
function getDefaultEuroDistanceRateCountry(policy: OnyxEntry<Policy>, countryByIp: string | undefined): Country {
    const governmentRateCountry = (policy?.shouldAutoUpdateGovernmentDistanceRates ? getAutoUpdateGovernmentRateCountry(policy) : undefined) ?? getCopiedGovernmentRateCountry(policy);
    if (governmentRateCountry) {
        return governmentRateCountry;
    }

    const addressCountry = policy?.address?.country;
    if (isEuroDistanceRateCountry(addressCountry)) {
        return addressCountry;
    }

    if (isEuroDistanceRateCountry(countryByIp)) {
        return countryByIp;
    }

    return CONST.CUSTOM_UNITS.DISTANCE_RATE_DEFAULT_EURO_COUNTRY;
}

/** Sorted options for the countries an EUR workspace can add a distance rate for. */
function getEuroDistanceRateCountryOptions(translate: LocalizedTranslate, localeCompare: (a: string, b: string) => number): Array<{value: string; label: string}> {
    return CONST.CUSTOM_UNITS.DISTANCE_RATE_EURO_COUNTRIES.map((countryCode) => ({
        value: countryCode,
        label: translate(`allCountries.${countryCode}`),
    })).sort((a, b) => localeCompare(a.label, b.label));
}

/**
 * The government car rate in effect today for the country, which is the one with the latest start date that has already
 * started. UK fuel bands are skipped because they are only used for tax reclaim.
 */
function getCurrentGovernmentMileageRate(
    governmentMileageRates: OnyxEntry<GovernmentMileageRate[]>,
    currency: string | undefined,
    country: GovernmentRateCountry,
    today = format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
): GovernmentMileageRate | undefined {
    let currentRate: GovernmentMileageRate | undefined;
    for (const governmentMileageRate of governmentMileageRates ?? []) {
        const {sourceRateID, startDate} = governmentMileageRate;
        const isForCountry = governmentMileageRate.currency === currency && getGovernmentRateCountryCode(sourceRateID) === country && !isFuelBandGovernmentRate(sourceRateID);
        if (isForCountry && startDate <= today && (!currentRate || startDate > currentRate.startDate)) {
            currentRate = governmentMileageRate;
        }
    }
    return currentRate;
}

/** The UK fuel-band rates in effect today, one per band, in the order the government data lists the bands. */
function getCurrentFuelBandGovernmentRates(
    governmentMileageRates: OnyxEntry<GovernmentMileageRate[]>,
    currency: string | undefined,
    today = format(new Date(), CONST.DATE.FNS_FORMAT_STRING),
): GovernmentMileageRate[] {
    const currentRates = new Map<string, GovernmentMileageRate>();
    for (const governmentMileageRate of governmentMileageRates ?? []) {
        const {sourceRateID, startDate} = governmentMileageRate;
        if (governmentMileageRate.currency !== currency || !isFuelBandGovernmentRate(sourceRateID) || startDate > today) {
            continue;
        }
        const series = getGovernmentRateSeries(sourceRateID);
        const currentRate = currentRates.get(series);
        if (!currentRate || startDate > currentRate.startDate) {
            currentRates.set(series, governmentMileageRate);
        }
    }
    return [...currentRates.values()];
}

/** The tax rate VAT on fuel is linked to by default, which is the first enabled 20% rate whatever its name. */
function getUKFuelVATTaxRateCode(policy: OnyxEntry<Policy>): string | undefined {
    return Object.entries(policy?.taxRates?.taxes ?? {}).find(([, taxRate]) => isSelectableTaxRate(taxRate) && parseFloat(taxRate.value) === CONST.CUSTOM_UNITS.UK_FUEL_VAT_PERCENTAGE)?.[0];
}

/**
 * Whether reclaiming VAT on fuel adds a Standard VAT (20%) tax rate. An integration's next sync deletes tax rates it didn't import, so a workspace that imports them never gets one added.
 * The fuel bands need a 20% rate, so a government rate adds one even when taxes are already on.
 */
function shouldAddUKFuelVATTaxRate(policy: OnyxEntry<Policy>, isReclaimVATOn: boolean, isGovernmentRate: boolean): boolean {
    return isReclaimVATOn && (!isPolicyTaxEnabled(policy) || isGovernmentRate) && !isPolicyTaxImported(policy) && !getUKFuelVATTaxRateCode(policy);
}

/** Explains why the Add rate page offers no government rate for this country. An undefined country means "Other country". */
function getNoGovernmentRateNote(translate: LocalizedTranslate, country: Country | undefined): string {
    if (!country) {
        return translate('workspace.distanceRates.addRatePage.noGovernmentRateForOtherCountry');
    }

    if (isCountryWithNoGovernmentRateNote(country)) {
        return translate(`workspace.distanceRates.addRatePage.noGovernmentRateNotes.${country}`);
    }

    return translate('workspace.distanceRates.addRatePage.noGovernmentRateForCountry', translate(`allCountries.${country}`));
}

function isCountryWithGovernmentRateNote(country: string): country is TupleToUnion<typeof CONST.CUSTOM_UNITS.DISTANCE_RATE_COUNTRIES_WITH_GOVERNMENT_RATE_NOTE> {
    const countriesWithNote: readonly string[] = CONST.CUSTOM_UNITS.DISTANCE_RATE_COUNTRIES_WITH_GOVERNMENT_RATE_NOTE;
    return countriesWithNote.includes(country);
}

/** Whether the Add rate summary shows a note for this country's government rate. Belgium and Sweden build theirs from the rate. */
function hasGovernmentRateNote(country: GovernmentRateCountry): boolean {
    return isCountryWithGovernmentRateNote(country) || country === CONST.COUNTRY.BE || country === CONST.COUNTRY.SE;
}

/**
 * Explains how the authority's rules apply to the country's government rate, for the Add rate summary. Returns undefined
 * when the country has no note, or when its note needs the rate and the rate hasn't loaded yet.
 */
function getGovernmentRateNote(
    translate: LocalizedTranslate,
    country: GovernmentRateCountry,
    governmentRate: GovernmentMileageRate | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
): string | undefined {
    if (isCountryWithGovernmentRateNote(country)) {
        return translate(`workspace.distanceRates.addRatePage.governmentRateNotes.${country}`);
    }

    if (!governmentRate) {
        return undefined;
    }

    if (country === CONST.COUNTRY.BE) {
        return translate('workspace.distanceRates.addRatePage.governmentRateIndexedQuarterly', DateUtils.formatToLongDateInUTC(governmentRate.startDate, dateFnsLocale));
    }

    if (country === CONST.COUNTRY.SE) {
        const amountPerKilometer = getGovernmentRateAmountForUnit(governmentRate.rate, governmentRate.sourceRateID, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
        return translate(
            'workspace.distanceRates.addRatePage.governmentRatePerSwedishMil',
            convertAmountToDisplayString(amountPerKilometer * CONST.CUSTOM_UNITS.KILOMETERS_PER_SWEDISH_MIL, governmentRate.currency),
        );
    }

    return undefined;
}

/**
 * Builds the optimistic, success and failure Onyx data for enabling or disabling government rate auto-update,
 * including the optimistic copy of the country's reference rates and the distance unit correction. Shared by the
 * SetWorkspaceDistanceAutoUpdate command and the merged currency change in updateGeneralSettings.
 *
 * The distance custom unit can be missing when the server-created custom unit isn't in Onyx yet. The rate copying and unit
 * correction are skipped then, and the server response fills them in.
 *
 * A UK workspace tracking distance tax gets the fuel-band rates instead of the standard rate when the reference list has
 * fuel bands, and the standard rate otherwise. Every copied rate keeps the enabled state of the previous rate in its series
 * (ordered by the snapshot's start date) when that rate is an unmodified government rate, and is enabled otherwise.
 *
 * A failed request restores the policy's current auto-update flag and country, which is what the server still has.
 * Tax toggles pass shouldUpdateSettings: false to preserve auto-update settings while correcting the distance unit to match the server.
 */
function buildOnyxDataForGovernmentRateAutoUpdate(
    policy: Policy,
    shouldAutoUpdateGovernmentDistanceRates: boolean,
    governmentMileageRates: GovernmentMileageRate[],
    outputCurrency: string | undefined,
    countryCode?: string,
    {shouldUpdateSettings = true}: {shouldUpdateSettings?: boolean} = {},
): {optimisticRateIDs: Record<string, string>; onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY>} {
    const policyID = policy.id;
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const customUnit = getDistanceRateCustomUnit(policy);
    const customUnitID = customUnit?.customUnitID;
    const currentUnit = customUnit?.attributes?.unit;

    const optimisticRates: Record<string, Rate> = {};
    const clearedRatePendingActions: Record<string, NullishDeep<Rate>> = {};
    const failureRates: Record<string, null> = {};
    const optimisticRateIDs: Record<string, string> = {};

    if (shouldAutoUpdateGovernmentDistanceRates && customUnit) {
        const copiedSourceRateIDs = new Set(Object.values(customUnit.rates ?? {}).map((rate) => rate.attributes?.governmentRate?.sourceRateID));
        // Until the server publishes fuel bands, it copies the standard UK rate to every workspace, so only use bands when there are some
        const shouldUseFuelBandRates = isTaxTrackingEnabled(true, policy, true) && governmentMileageRates.some((rate) => isFuelBandGovernmentRate(rate.sourceRateID));

        // Rates already in each series, so a copied rate can take the enabled state of the one before it. Rates copied in
        // this request are added as they go, so a second rate of the same series inherits from the first. Rates are ordered
        // by the snapshot's start date, since the admin can edit the rate's own dates.
        const seriesRates = new Map<string, Array<{startDate: string; enabled: boolean}>>();
        const addSeriesRate = (sourceRateID: string, startDate: string | undefined, enabled: boolean | undefined) => {
            if (!startDate) {
                return;
            }
            const series = getGovernmentRateSeries(sourceRateID);
            seriesRates.set(series, [...(seriesRates.get(series) ?? []), {startDate, enabled: enabled ?? true}]);
        };
        for (const rate of Object.values(customUnit.rates ?? {})) {
            const sourceRateID = rate.attributes?.governmentRate?.sourceRateID;
            if (sourceRateID) {
                // A rate the admin edited is their own, so its enabled state doesn't decide the next government rate
                addSeriesRate(sourceRateID, rate.attributes?.governmentRate?.startDate, isGovernmentRateUnmodified(rate, currentUnit) ? rate.enabled : true);
            }
        }
        const getPreviousSeriesRateEnabled = (sourceRateID: string, startDate: string): boolean | undefined => {
            let previousRate: {startDate: string; enabled: boolean} | undefined;
            for (const seriesRate of seriesRates.get(getGovernmentRateSeries(sourceRateID)) ?? []) {
                if (seriesRate.startDate < startDate && (!previousRate || seriesRate.startDate > previousRate.startDate)) {
                    previousRate = seriesRate;
                }
            }
            return previousRate?.enabled;
        };

        // ISO 8601 dates sort chronologically as plain strings
        const sortedGovernmentMileageRates = [...governmentMileageRates].sort((a, b) => {
            if (a.startDate === b.startDate) {
                return 0;
            }
            return a.startDate < b.startDate ? -1 : 1;
        });
        for (const governmentMileageRate of sortedGovernmentMileageRates) {
            // GOVERNMENT_MILEAGE_RATES is one key shared by every policy, so it can still hold another policy's rates
            if (governmentMileageRate.currency !== outputCurrency) {
                Log.warn('[buildOnyxDataForGovernmentRateAutoUpdate] Skipping a government reference rate loaded for another currency', {
                    policyID,
                    outputCurrency,
                    rateCurrency: governmentMileageRate.currency,
                    sourceRateID: governmentMileageRate.sourceRateID,
                });
                continue;
            }

            // Several countries share the EUR currency, so also match the selected country from the sourceRateID prefix
            const rateCountry = getGovernmentRateCountryCode(governmentMileageRate.sourceRateID);
            if (countryCode && rateCountry !== countryCode) {
                continue;
            }

            // The UK publishes fuel-band rates alongside its standard rate. Workspaces using fuel bands get only the bands,
            // and every other workspace gets only the standard rate.
            if (rateCountry === CONST.CUSTOM_UNITS.GOVERNMENT_RATE_FUEL_BAND_COUNTRY && isFuelBandGovernmentRate(governmentMileageRate.sourceRateID) !== shouldUseFuelBandRates) {
                continue;
            }

            // The server de-dupes by sourceRateID, so skip what the policy already has
            if (copiedSourceRateIDs.has(governmentMileageRate.sourceRateID)) {
                continue;
            }

            copiedSourceRateIDs.add(governmentMileageRate.sourceRateID);

            const enabled = getPreviousSeriesRateEnabled(governmentMileageRate.sourceRateID, governmentMileageRate.startDate) ?? true;
            addSeriesRate(governmentMileageRate.sourceRateID, governmentMileageRate.startDate, enabled);

            const taxClaimablePercentage = governmentMileageRate.taxClaimablePercentage;
            const customUnitRateID = generateHexadecimalValue(13);
            optimisticRateIDs[governmentMileageRate.sourceRateID] = customUnitRateID;
            // The server links the tax rate, so taxRateExternalID comes back in its response
            optimisticRates[customUnitRateID] = {
                customUnitRateID,
                name: governmentMileageRate.name,
                rate: governmentMileageRate.rate,
                currency: governmentMileageRate.currency,
                enabled,
                startDate: governmentMileageRate.startDate,
                ...(governmentMileageRate.endDate ? {endDate: governmentMileageRate.endDate} : {}),
                attributes: {
                    ...(taxClaimablePercentage !== undefined ? {taxClaimablePercentage} : {}),
                    governmentRate: {
                        sourceRateID: governmentMileageRate.sourceRateID,
                        rate: governmentMileageRate.rate,
                        startDate: governmentMileageRate.startDate,
                        ...(governmentMileageRate.endDate ? {endDate: governmentMileageRate.endDate} : {}),
                        ...(taxClaimablePercentage !== undefined ? {taxClaimablePercentage} : {}),
                    },
                },
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };
            clearedRatePendingActions[customUnitRateID] = {pendingAction: null};
            failureRates[customUnitRateID] = null;
        }
    }

    const expectedUnit = countryCode ? getExpectedUnitForCountry(countryCode) : getExpectedUnitForCurrency(outputCurrency);
    const shouldCorrectUnit = shouldAutoUpdateGovernmentDistanceRates && !!expectedUnit && !!currentUnit && currentUnit !== expectedUnit;

    // The failure data restores the state the server still has, so the previous values decide what to write back
    const failureAutoUpdateValue = policy.shouldAutoUpdateGovernmentDistanceRates ? true : null;

    const optimisticCustomUnit: NullishDeep<CustomUnit> = {
        ...(Object.keys(optimisticRates).length > 0 ? {rates: optimisticRates} : {}),
        ...(shouldCorrectUnit ? {attributes: {unit: expectedUnit}, pendingFields: {attributes: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}} : {}),
    };

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    ...(shouldUpdateSettings
                        ? {
                              shouldAutoUpdateGovernmentDistanceRates: shouldAutoUpdateGovernmentDistanceRates ? true : null,
                              ...(countryCode ? {autoUpdateGovernmentRateCountry: countryCode} : {}),
                              pendingFields: {
                                  shouldAutoUpdateGovernmentDistanceRates: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                  ...(countryCode ? {autoUpdateGovernmentRateCountry: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : {}),
                              },
                              errorFields: {shouldAutoUpdateGovernmentDistanceRates: null},
                          }
                        : {}),
                    ...(customUnitID && Object.keys(optimisticCustomUnit).length > 0 ? {customUnits: {[customUnitID]: optimisticCustomUnit}} : {}),
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    ...(shouldUpdateSettings
                        ? {
                              pendingFields: {
                                  shouldAutoUpdateGovernmentDistanceRates: null,
                                  ...(countryCode ? {autoUpdateGovernmentRateCountry: null} : {}),
                              },
                          }
                        : {}),
                    ...(customUnitID && (Object.keys(clearedRatePendingActions).length > 0 || shouldCorrectUnit)
                        ? {
                              customUnits: {
                                  [customUnitID]: {
                                      ...(Object.keys(clearedRatePendingActions).length > 0 ? {rates: clearedRatePendingActions} : {}),
                                      ...(shouldCorrectUnit ? {pendingFields: {attributes: null}} : {}),
                                  },
                              },
                          }
                        : {}),
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    ...(shouldUpdateSettings
                        ? {
                              shouldAutoUpdateGovernmentDistanceRates: failureAutoUpdateValue,
                              ...(countryCode ? {autoUpdateGovernmentRateCountry: policy.autoUpdateGovernmentRateCountry ?? null} : {}),
                              pendingFields: {
                                  shouldAutoUpdateGovernmentDistanceRates: null,
                                  ...(countryCode ? {autoUpdateGovernmentRateCountry: null} : {}),
                              },
                              errorFields: {shouldAutoUpdateGovernmentDistanceRates: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                          }
                        : {}),
                    ...(customUnitID && (Object.keys(failureRates).length > 0 || shouldCorrectUnit)
                        ? {
                              customUnits: {
                                  [customUnitID]: {
                                      ...(Object.keys(failureRates).length > 0 ? {rates: failureRates} : {}),
                                      ...(shouldCorrectUnit ? {attributes: {unit: currentUnit}, pendingFields: {attributes: null}} : {}),
                                  },
                              },
                          }
                        : {}),
                },
            },
        ],
    };

    return {optimisticRateIDs, onyxData};
}

function isCommuterExclusionEnabled(policy: Policy | null | undefined): policy is Policy & {id: string; commuterExclusions: NonNullable<Policy['commuterExclusions']>} {
    return !!policy?.id && !!policy.commuterExclusions;
}

/**
 * Whether distance expenses on this workspace must come from a mapped route or a GPS track, which rules out the
 * manual and odometer flows. Commuter exclusions are derived from the mapped route, so configuring them enforces
 * the requirement on its own, whatever `requireMapOrGPS` is set to.
 */
function isMapOrGPSRequired(policy: Policy | null | undefined): boolean {
    if (!policy?.id) {
        return false;
    }

    return !!policy.requireMapOrGPS || isCommuterExclusionEnabled(policy);
}

/**
 * The distance type an entry point should open the flow on. `lastDistanceExpenseType` only records what the member
 * picked last time, so it goes stale the moment the workspace starts requiring GPS or map entry. Falling back to map
 * matches what the start page renders anyway, since it hides the manual and odometer tabs, and it keeps a stale
 * preference from blocking a flow the member is still allowed to start.
 */
function getDistanceExpenseTypeForPolicy(policy: Policy | null | undefined, lastDistanceExpenseType: IOURequestType | undefined): IOURequestType | undefined {
    const isManualOrOdometer = lastDistanceExpenseType === CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL || lastDistanceExpenseType === CONST.IOU.REQUEST_TYPE.DISTANCE_ODOMETER;

    if (!isManualOrOdometer || !isMapOrGPSRequired(policy)) {
        return lastDistanceExpenseType;
    }

    return CONST.IOU.REQUEST_TYPE.DISTANCE_MAP;
}

export {
    validateRateValue,
    validateTaxClaimableValue,
    validateCreateDistanceRateForm,
    buildOnyxDataForPolicyDistanceRateUpdates,
    buildOnyxDataForGovernmentRateAutoUpdate,
    getRateStatus,
    getTaxReclaimableAmount,
    getGovernmentRateCountryForCurrency,
    isSharedGovernmentRateCurrency,
    isCurrencySupportedForAutoUpdate,
    getAutoUpdateGovernmentRateCountry,
    hasGovernmentRateForCurrency,
    shouldDeletingRatesTurnOffAutoUpdate,
    getDeleteDistanceRatesPrompt,
    getExpectedUnitForCountry,
    getExpectedUnitForCurrency,
    getGovernmentRateCountryPhraseTranslationKey,
    getGovernmentRateCountryOptions,
    isCommuterExclusionEnabled,
    isMapOrGPSRequired,
    getDistanceExpenseTypeForPolicy,
    isGovernmentRateUnmodified,
    getGovernmentRateSeries,
    getTaxClaimableDisplayAmount,
    getDistanceRateNameError,
    getDistanceRateNameErrorMessage,
    getDistanceRateValueError,
    getDistanceRateValueErrorMessage,
    isGovernmentRateCountry,
    getDistanceRateCountryForCurrency,
    getDefaultEuroDistanceRateCountry,
    getEuroDistanceRateCountryOptions,
    getCurrentGovernmentMileageRate,
    getCurrentFuelBandGovernmentRates,
    getUKFuelVATTaxRateCode,
    shouldAddUKFuelVATTaxRate,
    getNoGovernmentRateNote,
    hasGovernmentRateNote,
    getGovernmentRateNote,
    getGovernmentRateAmountForUnit,
    isEuroDistanceRateCountry,
};
