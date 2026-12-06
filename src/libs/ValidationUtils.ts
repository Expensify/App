import type {FormInputErrors, FormOnyxKeys, FormOnyxValues, FormValue} from '@components/Form/types';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {OnyxFormKey} from '@src/ONYXKEYS';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {HomeAddressForm} from '@src/types/form/HomeAddressForm';
import type ADDRESS_INPUT_IDS from '@src/types/form/HomeAddressForm';
import type {Report, TaxRates} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {addYears, endOfMonth, format, isAfter, isBefore, isSameDay, isValid, isWithinInterval, parse, parseISO, startOfDay, subYears} from 'date-fns';
import {CONST as COMMON_CONST, PUBLIC_DOMAINS_SET, Str, TLD_REGEX, Url} from 'expensify-common';
import isEmpty from 'lodash/isEmpty';
import isObject from 'lodash/isObject';

import {getMonthFromExpirationDateString, getYearFromExpirationDateString} from './CardUtils';
import containsHtmlTag from './containsHtmlTag';
import DateUtils from './DateUtils';
import {addErrorMessage} from './ErrorUtils';
import {getPhoneNumberWithoutSpecialChars} from './LoginUtils';
import {parsePhoneNumber} from './PhoneNumber';
import StringUtils from './StringUtils';

type CountryZipRegex = {
    regex?: RegExp;
    samples?: string;
};

/**
 * Implements the Luhn Algorithm, a checksum formula used to validate credit card
 * numbers.
 */
function validateCardNumber(value: string): boolean {
    let sum = 0;
    let shouldDouble = false;

    // Loop through the card number from right to left
    for (let i = value.length - 1; i >= 0; i--) {
        let intVal = parseInt(value[i], 10);

        // Double every second digit from the right
        if (shouldDouble) {
            intVal *= 2;
            if (intVal > 9) {
                intVal -= 9;
            }
        }

        sum += intVal;
        shouldDouble = !shouldDouble;
    }

    return sum % 10 === 0;
}

/**
 * Returns whether the value is a PO box or a private mailbox (PMB / mail drop), which are not accepted as physical addresses.
 */
function isPOBoxOrMailDrop(value: FormValue): boolean {
    if (typeof value !== 'string') {
        return false;
    }

    return CONST.REGEX.PO_BOX.test(value) || CONST.REGEX.PMB.test(value);
}

/**
 * Returns the translation path for the error to display on an invalid address input, or undefined when the value is valid.
 */
function getInvalidAddressErrorTranslationPath(value: FormValue): TranslationPaths | undefined {
    if (typeof value !== 'string') {
        return 'bankAccount.error.addressStreet';
    }

    if (!CONST.REGEX.ANY_VALUE.test(value) || value.match(CONST.REGEX.ALL_EMOJIS)) {
        return 'bankAccount.error.addressStreet';
    }

    if (isPOBoxOrMailDrop(value)) {
        return 'bankAccount.error.physicalAddressRequired';
    }

    return undefined;
}

/**
 * Validating that this is a valid address (PO boxes and PMBs are not allowed)
 */
function isValidAddress(value: FormValue): boolean {
    return getInvalidAddressErrorTranslationPath(value) === undefined;
}

/**
 * Validate date fields
 */
function isValidDate(date: string | Date): boolean {
    if (!date) {
        return false;
    }

    const pastDate = subYears(new Date(), 1000);
    const futureDate = addYears(new Date(), 1000);

    if (typeof date === 'string') {
        const parsedDate = parse(date, 'yyyy-MM-dd', new Date());
        if (!isValid(parsedDate)) {
            return false;
        }
        return isAfter(parsedDate, pastDate) && isBefore(parsedDate, futureDate);
    }

    const testDate = new Date(date);
    return isValid(testDate) && isAfter(testDate, pastDate) && isBefore(testDate, futureDate);
}

/**
 * Validate that date entered isn't a future date.
 */
function isValidPastDate(date: string | Date): boolean {
    if (!date) {
        return false;
    }

    const pastDate = subYears(new Date(), 1000);
    const currentDate = new Date();
    const testDate = startOfDay(new Date(date));
    return isValid(testDate) && isAfter(testDate, pastDate) && isBefore(testDate, currentDate);
}

/**
 * Used to validate a value that is "required".
 * @param value - field value
 */
function isRequiredFulfilled(value?: unknown): boolean {
    if (!value) {
        return false;
    }
    if (typeof value === 'string') {
        return !StringUtils.isEmptyString(value);
    }

    if (DateUtils.isDate(value)) {
        return isValidDate(value);
    }
    if (Array.isArray(value) || isObject(value)) {
        return !isEmpty(value);
    }
    return !!value;
}

/**
 * Used to add requiredField error to the fields passed.
 * @param values - all form values
 * @param requiredFields - required fields for particular form
 */
function getFieldRequiredErrors<TFormID extends OnyxFormKey>(
    values: FormOnyxValues<TFormID>,
    requiredFields: Array<FormOnyxKeys<TFormID>>,
    translate: LocalizedTranslate,
): FormInputErrors<TFormID> {
    const errors: FormInputErrors<TFormID> = {};

    for (const fieldKey of requiredFields) {
        if (isRequiredFulfilled(values[fieldKey])) {
            continue;
        }

        errors[fieldKey] = translate('common.error.fieldRequired');
    }

    return errors;
}

/**
 * Builds the errors for a first and last name that a display name is made of.
 */
function getDisplayNameErrors(firstName: string, lastName: string, translate: LocalizedTranslate): FormInputErrors<typeof ONYXKEYS.FORMS.DISPLAY_NAME_FORM> {
    const errors: FormInputErrors<typeof ONYXKEYS.FORMS.DISPLAY_NAME_FORM> = {};

    if (!isValidDisplayName(firstName)) {
        addErrorMessage(errors, 'firstName', translate('personalDetails.error.hasInvalidCharacter'));
    } else if (firstName.length > CONST.DISPLAY_NAME.MAX_LENGTH) {
        addErrorMessage(errors, 'firstName', translate('common.error.characterLimitExceedCounter', firstName.length, CONST.DISPLAY_NAME.MAX_LENGTH));
    } else if (!isRequiredFulfilled(firstName)) {
        addErrorMessage(errors, 'firstName', translate('personalDetails.error.requiredFirstName'));
    }
    if (doesContainReservedWord(firstName, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
        addErrorMessage(errors, 'firstName', translate('personalDetails.error.containsReservedWord'));
    }

    if (!isValidDisplayName(lastName)) {
        addErrorMessage(errors, 'lastName', translate('personalDetails.error.hasInvalidCharacter'));
    } else if (lastName.length > CONST.DISPLAY_NAME.MAX_LENGTH) {
        addErrorMessage(errors, 'lastName', translate('common.error.characterLimitExceedCounter', lastName.length, CONST.DISPLAY_NAME.MAX_LENGTH));
    }
    if (doesContainReservedWord(lastName, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
        addErrorMessage(errors, 'lastName', translate('personalDetails.error.containsReservedWord'));
    }

    return errors;
}

/**
 * Validates that this is a valid expiration date. Supports the following formats:
 * 1. MM/YY
 * 2. MM/YYYY
 * 3. MMYY
 * 4. MMYYYY
 */
function isValidExpirationDate(string: string): boolean {
    if (!CONST.REGEX.CARD_EXPIRATION_DATE.test(string)) {
        return false;
    }

    // Use the last of the month to check if the expiration date is in the future or not
    const expirationDate = `${getYearFromExpirationDateString(string)}-${getMonthFromExpirationDateString(string)}-01`;
    return isAfter(new Date(expirationDate), endOfMonth(new Date()));
}

/**
 * Validates that this is a valid security code
 * in the XXX or XXXX format.
 */
function isValidSecurityCode(string: string): boolean {
    return CONST.REGEX.CARD_SECURITY_CODE.test(string);
}

/**
 * Validates a debit card number (15 or 16 digits).
 */
function isValidDebitCard(string: string): boolean {
    if (!CONST.REGEX.CARD_NUMBER.test(string)) {
        return false;
    }

    return validateCardNumber(string);
}

function isValidIndustryCode(code: string): boolean {
    return CONST.REGEX.INDUSTRY_CODE.test(code);
}

function isValidZipCode(zipCode: string): boolean {
    return CONST.REGEX.ZIP_CODE.test(zipCode);
}

function getCountryZipRegexDetails(country?: Country | ''): CountryZipRegex | undefined {
    if (!country) {
        return undefined;
    }

    return COMMON_CONST.COUNTRY_ZIP_REGEX_DATA[country];
}

function isValidZipCodeForCountry(zipCode: string, country?: Country | ''): boolean {
    const normalizedZipCode = zipCode.trim().toUpperCase();
    const countrySpecificZipRegex = getCountryZipRegexDetails(country)?.regex;

    if (countrySpecificZipRegex) {
        return countrySpecificZipRegex.test(normalizedZipCode);
    }

    return COMMON_CONST.GENERIC_ZIP_CODE_REGEX.test(normalizedZipCode);
}

/** Values of the address inputs rendered by AddressFields */
type AddressFieldValues = Partial<Pick<HomeAddressForm, ValueOf<typeof ADDRESS_INPUT_IDS>>>;

/** Errors for the address inputs rendered by AddressFields */
type AddressFieldErrors = Partial<Record<keyof AddressFieldValues, string>>;

/** Legal name inputs an Expensify Card is shipped or activated with */
type LegalNameValues = Partial<Record<'legalFirstName' | 'legalLastName', string>>;

/** Character, length and reserved word errors for the legal name an Expensify Card is shipped or activated with */
function getLegalNameErrors(values: LegalNameValues, translate: LocalizedTranslate): LegalNameValues {
    const errors: LegalNameValues = {};
    for (const legalNameInputID of ['legalFirstName', 'legalLastName'] as const) {
        const legalName = values[legalNameInputID];
        if (!legalName) {
            continue;
        }
        if (!isValidDisplayName(legalName)) {
            errors[legalNameInputID] = translate('privatePersonalDetails.error.cannotIncludeCommaOrSemicolon');
        } else if (legalName.length > CONST.LEGAL_NAME.MAX_LENGTH) {
            errors[legalNameInputID] = translate('common.error.characterLimitExceedCounter', legalName.length, CONST.LEGAL_NAME.MAX_LENGTH);
        } else if (doesContainReservedWord(legalName, CONST.DISPLAY_NAME.RESERVED_NAMES)) {
            errors[legalNameInputID] = translate('personalDetails.error.containsReservedWord');
        }
    }
    return errors;
}

/** Length and zip format errors for the inputs rendered by AddressFields */
function getAddressFieldErrors(values: AddressFieldValues, translate: LocalizedTranslate): AddressFieldErrors {
    const errors: AddressFieldErrors = {};
    for (const addressInputID of ['addressLine1', 'addressLine2', 'city'] as const) {
        const addressPart = values[addressInputID] ?? '';
        if (addressPart.length > CONST.FORM_CHARACTER_LIMIT) {
            errors[addressInputID] = translate('common.error.characterLimitExceedCounter', addressPart.length, CONST.FORM_CHARACTER_LIMIT);
        }
    }
    for (const streetInputID of ['addressLine1', 'addressLine2'] as const) {
        const street = values[streetInputID] ?? '';
        // Cards can ship to a PO box, so only a street with invalid characters is rejected
        if (street && !errors[streetInputID] && getInvalidAddressErrorTranslationPath(street) === 'bankAccount.error.addressStreet') {
            errors[streetInputID] = translate('bankAccount.error.addressStreet');
        }
    }
    const state = values.state ?? '';
    if (values.country !== CONST.COUNTRY.US && state.length > CONST.STATE_CHARACTER_LIMIT) {
        errors.state = translate('common.error.characterLimitExceedCounter', state.length, CONST.STATE_CHARACTER_LIMIT);
    }
    if (values.zipPostCode && !isValidZipCodeForCountry(values.zipPostCode, values.country)) {
        errors.zipPostCode = translate('privatePersonalDetails.error.incorrectZipFormat', getCountryZipRegexDetails(values.country)?.samples);
    }
    return errors;
}

function isValidPaymentZipCode(zipCode: string): boolean {
    return CONST.REGEX.ALPHANUMERIC_WITH_SPACE_AND_HYPHEN.test(zipCode);
}

function isValidSSNLastFour(ssnLast4: string): boolean {
    return CONST.REGEX.SSN_LAST_FOUR.test(ssnLast4);
}

function isValidSSNFullNine(ssnFull9: string): boolean {
    return CONST.REGEX.SSN_FULL_NINE.test(ssnFull9);
}

/**
 * Validate that a date meets the minimum age requirement.
 */
function meetsMinimumAgeRequirement(date: string): boolean {
    const testDate = new Date(date);
    const minDate = subYears(new Date(), CONST.DATE_BIRTH.MIN_AGE_FOR_PAYMENT);
    return isValid(testDate) && (isSameDay(testDate, minDate) || isBefore(testDate, minDate));
}

/**
 * Validate that a date meets the maximum age requirement.
 */
function meetsMaximumAgeRequirement(date: string): boolean {
    const testDate = new Date(date);
    const maxDate = subYears(new Date(), CONST.DATE_BIRTH.MAX_AGE);
    return isValid(testDate) && (isSameDay(testDate, maxDate) || isAfter(testDate, maxDate));
}

/**
 * Validate that given date is in a specified range of years before now.
 */
function getAgeRequirementError(translate: LocalizedTranslate, date: string, minimumAge: number, maximumAge: number): string {
    const currentDate = startOfDay(new Date());
    const testDate = parse(date, CONST.DATE.FNS_FORMAT_STRING, currentDate);

    if (!isValid(testDate)) {
        return translate('common.error.dateInvalid');
    }

    const maximalDate = subYears(currentDate, minimumAge);
    const minimalDate = subYears(currentDate, maximumAge);

    if (isWithinInterval(testDate, {start: minimalDate, end: maximalDate})) {
        return '';
    }

    if (isSameDay(testDate, maximalDate) || isAfter(testDate, maximalDate)) {
        return translate('privatePersonalDetails.error.dateShouldBeBefore', format(maximalDate, CONST.DATE.FNS_FORMAT_STRING));
    }

    return translate('privatePersonalDetails.error.dateShouldBeAfter', format(minimalDate, CONST.DATE.FNS_FORMAT_STRING));
}

/**
 * Validate that a date sits inside the range its calendar would have offered. Typing reaches dates the calendar
 * cannot, so a field that once could only hold a date the calendar offered now has to say when it does not.
 */
function getDateRangeError(translate: LocalizedTranslate, date: string, minimumDate: Date, maximumDate: Date): string {
    const testDate = parse(date, CONST.DATE.FNS_FORMAT_STRING, new Date());

    if (!isValid(testDate)) {
        return translate('common.error.dateInvalid');
    }

    if (isAfter(testDate, startOfDay(maximumDate))) {
        return translate('privatePersonalDetails.error.dateShouldBeBefore', format(maximumDate, CONST.DATE.FNS_FORMAT_STRING));
    }

    if (isBefore(testDate, startOfDay(minimumDate))) {
        return translate('privatePersonalDetails.error.dateShouldBeAfter', format(minimumDate, CONST.DATE.FNS_FORMAT_STRING));
    }

    return '';
}

/**
 * Validate that given date is not in the past.
 */
function getDatePassedError(translate: LocalizedTranslate, inputDate: string): string {
    const currentDate = new Date();
    const parsedDate = new Date(`${inputDate}T00:00:00`); // set time to 00:00:00 for accurate comparison

    // If input date is not valid, return an error
    if (!isValid(parsedDate)) {
        return translate('common.error.dateInvalid');
    }

    // Clear time for currentDate so comparison is based solely on the date
    currentDate.setHours(0, 0, 0, 0);

    if (parsedDate < currentDate) {
        return translate('common.error.dateInvalid');
    }

    return '';
}

/**
 * Similar to backend, checks whether a website has a valid URL or not.
 * http/https/ftp URL scheme required.
 */
function isValidWebsite(url: string): boolean {
    return new RegExp(`^${Url.URL_REGEX_WITH_REQUIRED_PROTOCOL}$`, 'i').test(url);
}

/** Checks if the domain is public */
function isPublicDomain(domain: string): boolean {
    return PUBLIC_DOMAINS_SET.has(domain.toLowerCase());
}

function isValidUSPhone(phoneNumber = '', isCountryCodeOptional?: boolean): boolean {
    const phone = phoneNumber || '';
    const regionCode = isCountryCodeOptional ? CONST.COUNTRY.US : undefined;

    // When we pass regionCode as an option to parsePhoneNumber it wrongly assumes inputs like '=15123456789' as valid
    // so we need to check if it is a valid phone.
    if (regionCode && !Str.isValidPhoneFormat(phone)) {
        return false;
    }

    const parsedPhoneNumber = parsePhoneNumber(phone, {regionCode});

    // US territories share the +1 country calling code but have their own ISO region codes.
    // We accept these as valid US phone numbers for wallet/bank account verification.
    const validUSRegionCodes: string[] = [CONST.COUNTRY.US, CONST.COUNTRY.PR, CONST.COUNTRY.GU, CONST.COUNTRY.VI, CONST.COUNTRY.AS, CONST.COUNTRY.MP];
    return parsedPhoneNumber.possible && validUSRegionCodes.includes(parsedPhoneNumber.regionCode ?? '');
}

function isValidPhoneNumber(phoneNumber: string): boolean {
    if (!CONST.ACCEPTED_PHONE_CHARACTER_REGEX.test(phoneNumber) || CONST.REPEATED_SPECIAL_CHAR_PATTERN.test(phoneNumber)) {
        return false;
    }
    const parsedPhoneNumber = parsePhoneNumber(phoneNumber);
    return parsedPhoneNumber.possible;
}

function isValidValidateCode(validateCode: string): boolean {
    return !!validateCode.match(CONST.VALIDATE_CODE_REGEX_STRING);
}

function isValidRecoveryCode(recoveryCode: string): boolean {
    return !!recoveryCode.match(CONST.RECOVERY_CODE_REGEX_STRING);
}

function isValidTwoFactorCode(code: string): boolean {
    return !!code.match(CONST.REGEX.CODE_2FA);
}

/**
 * Checks whether a value is a numeric string including `(`, `)`, `-` and optional leading `+`
 */
function isNumericWithSpecialChars(input: string): boolean {
    return /^\+?[\d\\+]*$/.test(getPhoneNumberWithoutSpecialChars(input));
}

/**
 * Checks the given number is a valid US Routing Number
 * using ABA routingNumber checksum algorithm: http://www.brainjar.com/js/validation/
 */
function isValidRoutingNumber(routingNumber: string): boolean {
    let n = 0;
    for (let i = 0; i < routingNumber.length; i += 3) {
        n += parseInt(routingNumber.charAt(i), 10) * 3 + parseInt(routingNumber.charAt(i + 1), 10) * 7 + parseInt(routingNumber.charAt(i + 2), 10);
    }

    // If the resulting sum is an even multiple of ten (but not zero),
    // the ABA routing number is valid.
    if (n !== 0 && n % 10 === 0) {
        return true;
    }
    return false;
}

/**
 * Checks that the provided name doesn't contain any emojis
 */
function isValidCompanyName(name: string) {
    return !name.match(CONST.REGEX.ALL_EMOJIS);
}

/**
 * Checks that the provided name doesn't contain any commas or semicolons
 */
function isValidDisplayName(name: string): boolean {
    return !name.includes(',') && !name.includes(';');
}

/**
 * Checks that the provided name on card does not contain HTML-like tags (e.g. `<script>`).
 * Lone `<` or `>` characters are allowed; the backend sanitizes the value before embossing.
 */
function isValidNameOnCard(name: string): boolean {
    return !CONST.REGEX.NAME_ON_CARD_INVALID_CHARS.test(name);
}

/**
 * Checks that the provided name doesn't contain special characters or numbers
 */
function isValidPersonName(value: string) {
    return /^[^\d^!#$%*=<>;{}"]+$/.test(value);
}

/**
 * Checks if the provided string includes any of the provided reserved words
 */
function doesContainReservedWord(value: string, reservedWords: typeof CONST.DISPLAY_NAME.RESERVED_NAMES): boolean {
    const valueToCheck = value.trim().toLowerCase();
    return reservedWords.some((reservedWord) => valueToCheck.includes(reservedWord.toLowerCase()));
}

/**
 * Checks if is one of the certain names which are reserved for default rooms
 * and should not be used for policy rooms.
 */
function isReservedRoomName(roomName: string): boolean {
    return (CONST.REPORT.RESERVED_ROOM_NAMES as readonly string[]).includes(roomName);
}

/**
 * Checks if the room name already exists.
 */
function isExistingRoomName(roomName: string, reports: OnyxCollection<Report>, policyID: string | undefined): boolean {
    return Object.values(reports ?? {}).some((report) => report && policyID && report.policyID === policyID && report.reportName === roomName);
}

/**
 * Checks if a room name is valid by checking that:
 * - It starts with a hash '#'
 * - After the first character, it contains only lowercase letters, numbers, and dashes
 * - It's between 1 and MAX_ROOM_NAME_LENGTH characters long
 */
function isValidRoomName(roomName: string): boolean {
    return CONST.REGEX.ROOM_NAME.test(roomName);
}

/**
 * Checks if a room name is valid by checking that:
 * - It starts with a hash '#'
 * - After the first character, it contains only lowercase letters, numbers, and dashes
 */
function isValidRoomNameWithoutLimits(roomName: string): boolean {
    return CONST.REGEX.ROOM_NAME_WITHOUT_LIMIT.test(roomName);
}

/**
 * Checks if tax ID consists of 9 digits
 */
function isValidTaxID(taxID: string): boolean {
    return CONST.REGEX.TAX_ID.test(taxID);
}

/**
 * Checks if a string value is a number.
 */
function isNumeric(value: string): boolean {
    if (typeof value !== 'string') {
        return false;
    }
    return CONST.REGEX.NUMBER.test(value);
}

/**
 * Checks that the provided accountID is a number and bigger than 0.
 */
function isValidAccountRoute(accountID: number): boolean {
    return CONST.REGEX.NUMBER.test(String(accountID)) && accountID > 0;
}

type DateTimeValidationErrorKeys = {
    dateValidationErrorKey: string;
    timeValidationErrorKey: string;
};
/**
 * Validates that the date and time are at least one minute in the future.
 * data - A date and time string in 'YYYY-MM-DD HH:mm:ss.sssZ' format
 * returns an object containing the error messages for the date and time
 */
const validateDateTimeIsAtLeastOneMinuteInFuture = (translate: LocalizedTranslate, data: string): DateTimeValidationErrorKeys => {
    if (!data) {
        return {
            dateValidationErrorKey: '',
            timeValidationErrorKey: '',
        };
    }
    const parsedInputData = parseISO(data);

    const dateValidationErrorKey = DateUtils.getDayValidationErrorKey(translate, parsedInputData);
    const timeValidationErrorKey = DateUtils.getTimeValidationErrorKey(translate, parsedInputData);
    return {
        dateValidationErrorKey,
        timeValidationErrorKey,
    };
};

type ValuesType = Record<string, unknown>;

/**
 * This function is used to remove invisible characters from strings before validation and submission.
 */
function prepareValues(values: ValuesType): ValuesType {
    const trimmedStringValues: ValuesType = {};

    for (const [inputID, inputValue] of Object.entries(values)) {
        if (typeof inputValue === 'string') {
            trimmedStringValues[inputID] = StringUtils.removeInvisibleCharacters(inputValue);
        } else {
            trimmedStringValues[inputID] = inputValue;
        }
    }

    return trimmedStringValues;
}

/**
 * Validates the given value if it is correct percentage value.
 */
function isValidPercentage(value: string): boolean {
    const parsedValue = Number(value);
    return !Number.isNaN(parsedValue) && parsedValue >= 0 && parsedValue <= 100;
}

/**
 * Validates the given value if it is correct tax name.
 */
function isExistingTaxName(taxName: string, taxRates: TaxRates): boolean {
    const trimmedTaxName = taxName.trim();
    return !!Object.values(taxRates).find((taxRate) => taxRate.name === trimmedTaxName);
}

function isExistingTaxCode(taxCode: string, taxRates: TaxRates): boolean {
    const trimmedTaxCode = taxCode.trim();
    return !!Object.keys(taxRates).find((taxID) => taxID === trimmedTaxCode);
}

/**
 * Validates the given value if it is correct subscription size.
 */
function isValidSubscriptionSize(subscriptionSize: string): boolean {
    const parsedSubscriptionSize = Number(subscriptionSize);
    return !Number.isNaN(parsedSubscriptionSize) && parsedSubscriptionSize > 0 && parsedSubscriptionSize <= CONST.SUBSCRIPTION_SIZE_LIMIT && Number.isInteger(parsedSubscriptionSize);
}

/**
 * Validates the given value if it is correct email address.
 * @param email
 */
function isValidEmail(email: string): boolean {
    return Str.isValidEmail(email);
}

const VALID_TLD_REGEX = new RegExp(`^(${TLD_REGEX})$`, 'i');

/**
 * Validates the given value if it is correct email address including TLD check against IANA list.
 * @param email
 */
function isValidEmailWithTLD(email: string): boolean {
    if (!Str.isValidEmail(email)) {
        return false;
    }
    const domain = Str.extractEmailDomain(email);
    if (!domain) {
        return false;
    }
    const tld = domain.split('.').pop() ?? '';
    return VALID_TLD_REGEX.test(tld);
}

/**
 * Validates the given value if it is correct phone number in E164 format (international standard).
 * @param phoneNumber
 */
function isValidPhoneInternational(phoneNumber: string): boolean {
    const parsedPhoneNumber = parsePhoneNumber(phoneNumber);

    return parsedPhoneNumber.possible && Str.isValidE164Phone(parsedPhoneNumber.number?.e164 ?? '');
}

/**
 * Validates the given value if it is correct zip code for international addresses.
 * @param zipCode
 */
function isValidZipCodeInternational(zipCode: string): boolean {
    return /^[a-z0-9][a-z0-9\- ]{0,10}[a-z0-9]$/.test(zipCode);
}

/**
 * Validates the given value if it is correct ownership percentage
 * @param value
 * @param totalOwnedPercentage
 * @param ownerBeingModifiedID
 */
function isValidOwnershipPercentage(value: string, totalOwnedPercentage: Record<string, number>, ownerBeingModifiedID: string): boolean {
    const parsedValue = Number(value);
    const isValidNumber = !Number.isNaN(parsedValue) && parsedValue >= 25 && parsedValue <= 100;

    let totalOwnedPercentageSum = 0;
    const totalOwnedPercentageKeys = Object.keys(totalOwnedPercentage);
    for (const key of totalOwnedPercentageKeys) {
        if (key === ownerBeingModifiedID) {
            continue;
        }

        totalOwnedPercentageSum += totalOwnedPercentage[key];
    }

    const isTotalSumValid = totalOwnedPercentageSum + parsedValue <= 100;

    return isValidNumber && isTotalSumValid;
}

/**
 * Validates the given value if it is correct ABN number - https://abr.business.gov.au/Help/AbnFormat
 * @param registrationNumber - number to validate.
 */
function isValidABN(registrationNumber: string): boolean {
    const cleanedAbn: string = registrationNumber.replaceAll(/[ _]/g, '');
    if (cleanedAbn.length !== 11) {
        return false;
    }

    const weights: number[] = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
    const checksum: number = [...cleanedAbn].reduce((total: number, char: string, index: number) => {
        let digit = Number(char);
        if (index === 0) {
            digit--;
        } // First digit special rule
        return total + digit * (weights.at(index) ?? 0); // Using optional chaining for safety
    }, 0);

    return checksum % 89 === 0;
}

/**
 * Validates the given value if it is correct ACN number - https://asic.gov.au/for-business/registering-a-company/steps-to-register-a-company/australian-company-numbers/australian-company-number-digit-check/
 * @param registrationNumber - number to validate.
 */
function isValidACN(registrationNumber: string): boolean {
    const cleanedAcn: string = registrationNumber.replaceAll(/\s|-/g, '');
    if (cleanedAcn.length !== 9 || Number.isNaN(Number(cleanedAcn))) {
        return false;
    }

    const weights: number[] = [8, 7, 6, 5, 4, 3, 2, 1];
    const tally: number = weights.reduce((total: number, weight: number, index: number) => {
        return total + Number(cleanedAcn[index]) * weight;
    }, 0);

    const checkDigit: number = 10 - (tally % 10);
    return checkDigit === Number(cleanedAcn[8]) || (checkDigit === 10 && Number(cleanedAcn[8]) === 0);
}

/**
 * Validates the given value if it is correct australian registration number.
 * @param registrationNumber
 */
function isValidAURegistrationNumber(registrationNumber: string): boolean {
    return isValidABN(registrationNumber) || isValidACN(registrationNumber);
}

/**
 * Validates the given value if it is correct british registration number.
 * @param registrationNumber
 */
function isValidGBRegistrationNumber(registrationNumber: string): boolean {
    return /^(?:\d{8}|[A-Z]{2}\d{6})$/.test(registrationNumber);
}

/**
 * Validates the given value if it is correct canadian registration number.
 * @param registrationNumber
 */
function isValidCARegistrationNumber(registrationNumber: string): boolean {
    return /^\d{9}(?:[A-Z]{2}\d{4})?$/.test(registrationNumber);
}

type EUCountry = keyof typeof CONST.ALL_EUROPEAN_UNION_COUNTRIES;

/**
 * Validates the given value if it is EU member country
 * @param country
 */
function isEUMember(country: Country | ''): country is EUCountry {
    return country in CONST.ALL_EUROPEAN_UNION_COUNTRIES;
}

/**
 * Validates the given values if its is correct registration number for given EU member country
 * @param registrationNumber
 * @param country
 */
function isValidEURegistrationNumber(registrationNumber: string, country: EUCountry): boolean {
    const regex = CONST.EU_REGISTRATION_NUMBER_REGEX[country];
    return !!regex && regex.test(registrationNumber);
}

/**
 * Validates the given value if it is correct registration number for the given country.
 * @param registrationNumber
 * @param country
 */
function isValidRegistrationNumber(registrationNumber: string, country: Country | '') {
    if (isEUMember(country)) {
        return isValidEURegistrationNumber(registrationNumber, country);
    }

    switch (country) {
        case CONST.COUNTRY.AU:
            return isValidAURegistrationNumber(registrationNumber);
        case CONST.COUNTRY.GB:
            return isValidGBRegistrationNumber(registrationNumber);
        case CONST.COUNTRY.CA:
            return isValidCARegistrationNumber(registrationNumber);
        case CONST.COUNTRY.US:
            return isValidTaxID(registrationNumber);
        default:
            return true;
    }
}

/**
 * Checks if the `inputValue` byte length exceeds the specified byte length,
 * returning `isValid` (boolean) and `byteLength` (number) to be used in dynamic error copy.
 */
function isValidInputLength(inputValue: string, byteLength: number) {
    const valueByteLength = StringUtils.getUTF8ByteLength(inputValue);
    return {
        isValid: valueByteLength <= byteLength,
        byteLength: valueByteLength,
    };
}

/**
 * Validates the given value as a U.S. Employer Identification Number (EIN).
 * Format: XX-XXXXXXX
 * @param ein - The EIN to validate.
 */
function isValidEIN(ein: string): boolean {
    return /^\d{2}-\d{7}$/.test(ein);
}

/**
 * Validates the given value as a UK VAT Registration Number (VRN).
 * Format: Optional "GB" prefix followed by 9 digits.
 * @param vrn - The VRN to validate.
 */
function isValidVRN(vrn: string): boolean {
    return /^(GB)?\d{9}$/.test(vrn);
}

/**
 * Validates the given value as a Canadian Business Number (BN).
 * Format: 9 digits, optionally followed by a 2-letter program ID and 4-digit reference number.
 * Valid program IDs include: RT, RC, RM, RP, etc.
 * @param bn - The Business Number to validate.
 */
function isValidBN(bn: string): boolean {
    return /^\d{9}([A-Z]{2}\d{4})?$/.test(bn);
}

/**
 * Validates the given value as a European Union VAT Number.
 * Format: Two-letter country code followed by 8–12 alphanumeric characters.
 * @param vat - The VAT number to validate.
 * @returns True if the value is a valid EU VAT number; otherwise, false.
 */
function isValidEUVATNumber(vat: string): boolean {
    return /^[A-Z]{2}[A-Z0-9]{8,12}$/.test(vat);
}

/**
 * Validates the given value as a country-specific tax identification number.
 * Delegates to the appropriate country-specific validation function.
 * @param number - The tax ID number to validate.
 * @param country - The country code (e.g., 'US', 'GB', 'CA', 'AU').
 */
function isValidTaxIDEINNumber(number: string, country: Country | '') {
    switch (country) {
        case CONST.COUNTRY.AU:
            return isValidABN(number);
        case CONST.COUNTRY.GB:
            return isValidVRN(number);
        case CONST.COUNTRY.CA:
            return isValidBN(number);
        case CONST.COUNTRY.US:
            return isValidEIN(number);
        default:
            return isValidEUVATNumber(number);
    }
}

/**
 * Checks if a merchant string value is considered invalid/empty
 */
function isInvalidMerchantValue(merchant?: string): boolean {
    return merchant === '' || merchant === CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT || merchant === CONST.TRANSACTION.DEFAULT_MERCHANT;
}

type MerchantValidationError =
    | {type: typeof CONST.INPUT_VALIDATION_ERRORS.REQUIRED}
    | {type: typeof CONST.INPUT_VALIDATION_ERRORS.INVALID}
    | {type: typeof CONST.INPUT_VALIDATION_ERRORS.TOO_LONG; byteLength: number};

/**
 * Copy for a merchant validation error on the merchant form.
 */
function getMerchantErrorMessage(translate: LocalizedTranslate, error: MerchantValidationError): string {
    // Disabling the default-case lint rule here is actually safer as this forces us to make the switch cases exhaustive
    // eslint-disable-next-line default-case
    switch (error.type) {
        case CONST.INPUT_VALIDATION_ERRORS.REQUIRED:
            return translate('common.error.fieldRequired');
        case CONST.INPUT_VALIDATION_ERRORS.INVALID:
            return translate('iou.error.invalidMerchant');
        case CONST.INPUT_VALIDATION_ERRORS.TOO_LONG:
            return translate('common.error.characterLimitExceedCounter', error.byteLength, CONST.MERCHANT_NAME_MAX_BYTES);
    }
}

/**
 * Returns the first merchant validation error (required, invalid value, or too long), or `undefined` if the merchant is valid.
 */
function getMerchantError(merchant: string | undefined, isMerchantRequired: boolean): MerchantValidationError | undefined {
    const trimmedMerchant = merchant?.trim() ?? '';

    if (isMerchantRequired && !trimmedMerchant) {
        return {type: CONST.INPUT_VALIDATION_ERRORS.REQUIRED};
    }
    if (trimmedMerchant && isInvalidMerchantValue(trimmedMerchant)) {
        return {type: CONST.INPUT_VALIDATION_ERRORS.INVALID};
    }
    const {isValid: isLengthValid, byteLength} = isValidInputLength(trimmedMerchant, CONST.MERCHANT_NAME_MAX_BYTES);
    if (!isLengthValid) {
        return {type: CONST.INPUT_VALIDATION_ERRORS.TOO_LONG, byteLength};
    }
    return undefined;
}

/**
 * The error for a merchant edited outside the merchant form, checked the way the form checks it, or `undefined` when
 * the merchant can be saved.
 */
function getInlineMerchantErrorMessage(translate: LocalizedTranslate, merchant: string, isMerchantRequired: boolean): string | undefined {
    // The merchant form uses strict HTML validation, which also rejects values like <✓>. FormProvider runs that
    // check after validate and overwrites any length error, so a value that fails both must show invalid character.
    if (containsHtmlTag(merchant, true)) {
        return translate('common.error.invalidCharacter');
    }
    const merchantError = getMerchantError(merchant, isMerchantRequired);
    return merchantError ? getMerchantErrorMessage(translate, merchantError) : undefined;
}

/**
 * Checks if a merchant is a placeholder the user never typed: the flow seeded the "Expense" / "(none)" value,
 * so it should be treated as empty rather than as an invalid entry the user is responsible for.
 */
function isUntypedPlaceholderMerchant(isMerchantSet: boolean | undefined, merchant?: string): boolean {
    return !isMerchantSet && isInvalidMerchantValue(merchant);
}

/**
 * Checks if the merchant field is empty from the user's point of view: nothing but whitespace, or a placeholder the
 * flow seeded and the user never typed.
 */
function isMerchantBlank(isMerchantSet: boolean | undefined, merchant?: string): boolean {
    const trimmedMerchant = merchant?.trim() ?? '';
    return !trimmedMerchant || isUntypedPlaceholderMerchant(isMerchantSet, trimmedMerchant);
}

/**
 * Validates a 4-digit PIN for UK/EU Expensify Card.
 * PIN must be exactly 4 digits and not in the list of invalid/weak PINs.
 */
function isValidPIN(pin: string): boolean {
    if (!/^\d{4}$/.test(pin)) {
        return false;
    }
    return !(CONST.EXPENSIFY_CARD.PIN.INVALID_PINS as readonly string[]).includes(pin);
}

export {
    meetsMinimumAgeRequirement,
    meetsMaximumAgeRequirement,
    getAgeRequirementError,
    isValidAddress,
    isPOBoxOrMailDrop,
    getInvalidAddressErrorTranslationPath,
    isValidDate,
    isValidPastDate,
    isValidSecurityCode,
    isValidExpirationDate,
    isValidDebitCard,
    isValidIndustryCode,
    isValidZipCode,
    getCountryZipRegexDetails,
    isValidZipCodeForCountry,
    getAddressFieldErrors,
    getLegalNameErrors,
    isValidPaymentZipCode,
    isRequiredFulfilled,
    getDisplayNameErrors,
    getFieldRequiredErrors,
    isValidUSPhone,
    isValidPhoneNumber,
    isValidWebsite,
    isValidTwoFactorCode,
    isNumericWithSpecialChars,
    isValidRoutingNumber,
    isValidSSNLastFour,
    isValidSSNFullNine,
    isReservedRoomName,
    isExistingRoomName,
    isValidRoomName,
    isValidRoomNameWithoutLimits,
    isValidTaxID,
    isValidValidateCode,
    isValidCompanyName,
    isValidNameOnCard,
    isValidDisplayName,
    doesContainReservedWord,
    isNumeric,
    isValidAccountRoute,
    getDatePassedError,
    getDateRangeError,
    isValidRecoveryCode,
    validateDateTimeIsAtLeastOneMinuteInFuture,
    prepareValues,
    isValidPersonName,
    isValidPercentage,
    isExistingTaxName,
    isValidSubscriptionSize,
    isExistingTaxCode,
    isPublicDomain,
    isValidEmail,
    isValidEmailWithTLD,
    isValidPhoneInternational,
    isValidZipCodeInternational,
    isValidOwnershipPercentage,
    isValidRegistrationNumber,
    isValidInputLength,
    isValidTaxIDEINNumber,
    isInvalidMerchantValue,
    getMerchantError,
    getMerchantErrorMessage,
    getInlineMerchantErrorMessage,
    isUntypedPlaceholderMerchant,
    isMerchantBlank,
    isValidPIN,
    containsHtmlTag,
};
