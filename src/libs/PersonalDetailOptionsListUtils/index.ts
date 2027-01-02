import FallbackAvatar from '@assets/images/avatars/fallback-avatar.svg';

import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {isNameOnlyAttendee, normalizeAttendeeName} from '@libs/AttendeeUtils';
import {appendCountryCode, getPhoneNumberWithoutSpecialChars} from '@libs/LoginUtils';
import {optionsOrderBy, personalDetailsComparator, processSearchString} from '@libs/OptionsListUtils';
import {addSMSDomainIfPhoneNumber, parsePhoneNumber} from '@libs/PhoneNumber';
import {getDisplayNameForParticipant} from '@libs/ReportUtils';
import {getDefaultAvatarURL, getLetterAvatarURLForName} from '@libs/UserAvatarUtils';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {LoginList, OnyxInputOrEntry, PersonalDetails, PersonalDetailsList, Report} from '@src/types/onyx';
import type {ReportAttributes} from '@src/types/onyx/DerivedValues';
import type {Attendee} from '@src/types/onyx/IOU';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import deburr from 'lodash/deburr';

import type {GetContactConfig, GetOptionsConfig, GetUserToInviteConfig, OptionData, Options, PreviewConfig, PrivateIsArchivedMap} from './types';

/**
 * Creates a personal details list option
 */
function createOption(
    personalDetail: PersonalDetails,
    report: OnyxInputOrEntry<Report>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    config?: PreviewConfig,
    reportAttributesDerived?: Pick<ReportAttributes, 'reportErrors' | 'brickRoadStatus'>,
    isReportArchived?: boolean,
    translate?: LocaleContextProps['translate'],
): OptionData {
    const {selected = false, isSelected = false, isDisabled = false, shouldStoreReportErrors = false, shouldShowBrickRoadIndicator = false} = config ?? {};
    const result: OptionData = {
        text: '',
        alternateText: undefined,
        allReportErrors: undefined,
        brickRoadIndicator: null,
        icons: undefined,
        tooltipText: null,
        accountID: 0,
        login: undefined,
        reportID: undefined,
        phoneNumber: undefined,
        keyForList: '',
        isOptimisticPersonalDetail: false,
        private_isArchived: undefined,
        lastVisibleActionCreated: undefined,
        selected,
        isSelected,
        isDisabled,
    };

    result.isOptimisticPersonalDetail = personalDetail.isOptimisticPersonalDetail ?? false;
    if (report) {
        result.private_isArchived = isReportArchived;
        result.allReportErrors = shouldStoreReportErrors ? (reportAttributesDerived?.reportErrors ?? {}) : undefined;
        result.brickRoadIndicator = shouldShowBrickRoadIndicator ? (reportAttributesDerived?.brickRoadStatus ?? '') : null;
        result.reportID = report.reportID;

        result.tooltipText = String(personalDetail.accountID);
        result.lastVisibleActionCreated = report.lastVisibleActionCreated;
    }

    result.login = personalDetail.login;
    result.accountID = personalDetail.accountID;
    result.phoneNumber = personalDetail.phoneNumber;

    result.keyForList = String(personalDetail.accountID);
    result.alternateText = formatPhoneNumber(personalDetail.login ?? '');

    result.text =
        getDisplayNameForParticipant({
            accountID: personalDetail.accountID,
            formatPhoneNumber,
            personalDetailsData: {[personalDetail.accountID]: personalDetail},
            // Callers without `translate` build invites and device contacts, which always have a login or a name, so they never reach this fallback
            hiddenTranslation: translate?.('common.hidden') ?? '',
        }) || formatPhoneNumber(personalDetail.login ?? '');
    result.icons = [
        {
            id: personalDetail.accountID,
            source: personalDetail.avatar ?? FallbackAvatar,
            type: CONST.ICON_TYPE_AVATAR,
            name: result.text,
            fallbackIcon: personalDetail.fallbackIcon,
        },
    ];
    result.searchText = deburr(`${result.text} ${result.login ?? ''}`.toLocaleLowerCase());

    return result;
}

/** Builds a stable selection identity separate from real accounts, preserving the entered capitalization. */
function createNameOnlyAttendeeOption(displayName: string, avatarUrl?: string): OptionData {
    const name = normalizeAttendeeName(displayName);
    const login = `${CONST.EXTERNAL_ATTENDEE_LOGIN_PREFIX}${name.toLowerCase()}`;
    const accountID = generateAccountID(login);
    return {
        text: name,
        alternateText: '',
        login,
        accountID,
        // List keys become DOM attributes, so do not include the guest's name in the key.
        keyForList: `${CONST.EXTERNAL_ATTENDEE_LOGIN_PREFIX}${accountID}`,
        searchText: deburr(name.toLocaleLowerCase()),
        isNameOnlyAttendee: true,
        isOptimisticPersonalDetail: true,
        // Names with no letters (e.g. only an emoji) have no initials, so use the same default avatar other accounts without a photo get.
        icons: [{source: avatarUrl || getLetterAvatarURLForName(name) || getDefaultAvatarURL({accountID}), name, type: CONST.ICON_TYPE_AVATAR, id: accountID}],
    };
}

/**
 * We create a new user option if the following conditions are satisfied:
 * - There's no matching recent report and personal detail option
 * - The searchValue is a valid email or phone number
 * - If prop shouldAcceptName = true, the searchValue can be also a normal string
 * - The searchValue isn't the current personal detail login
 */
function getUserToInviteOption({searchValue, countryCode, formatPhoneNumber, loginList = {}, loginsToExclude = {}, shouldAcceptName = false}: GetUserToInviteConfig): OptionData | null {
    if (!searchValue.trim()) {
        return null;
    }

    const parsedPhoneNumber = parsePhoneNumber(appendCountryCode(Str.removeSMSDomain(searchValue), countryCode));
    const userDetailsLogin = addSMSDomainIfPhoneNumber(searchValue).toLowerCase();
    // Check if userDetails login exists in loginList
    const isCurrentUserLogin = Object.keys(loginList ?? {}).some((login) => login.toLowerCase() === userDetailsLogin);
    const isValidEmail = Str.isValidEmail(searchValue) && !Str.isDomainEmail(searchValue) && !Str.endsWith(searchValue, CONST.SMS.DOMAIN);
    const isValidPhoneNumber = parsedPhoneNumber.possible && Str.isValidE164Phone(getPhoneNumberWithoutSpecialChars(parsedPhoneNumber.number?.input ?? ''));
    const isInOptionToExclude = loginsToExclude[userDetailsLogin];

    // Angle brackets are not valid characters for user names
    const hasInvalidCharacters = shouldAcceptName && (searchValue.includes('<') || searchValue.includes('>'));

    if ((!isValidEmail && !isValidPhoneNumber && !shouldAcceptName) || isInOptionToExclude || isCurrentUserLogin || hasInvalidCharacters) {
        return null;
    }

    if (shouldAcceptName && !isValidEmail && !isValidPhoneNumber) {
        return createNameOnlyAttendeeOption(searchValue);
    }

    const inviteLogin = isValidPhoneNumber && parsedPhoneNumber.number?.e164 ? parsedPhoneNumber.number.e164 : searchValue.toLowerCase();

    // Generates an optimistic account ID for new users not yet saved in Onyx
    const optimisticAccountID = generateAccountID(inviteLogin);
    return createOption(
        {
            accountID: optimisticAccountID,
            login: inviteLogin,
            isOptimisticPersonalDetail: true,
        },
        undefined,
        formatPhoneNumber,
    );
}

/**
 * Whether a login is never suggested.
 */
function isLoginHiddenFromSuggestions(login: string, includeDomainEmail = false): boolean {
    return (!includeDomainEmail && Str.isDomainEmail(login)) || login === CONST.ACCOUNT_EXECUTIVE_LOGIN || login === CONST.ACCOUNT_EXECUTIVE_LEGACY_LOGIN;
}

/**
 * Turns a comma-separated search like "Ann, Bob, Cy" into one option per name.
 * A name that is exactly a contact's login, or the name of a single contact, becomes that contact. Any other name becomes a new option.
 * Someone who is already selected wins over anyone else with the same login or name, so they aren't offered a second time.
 */
function getCommaSeparatedOptions(options: OptionData[], config: GetUserToInviteConfig): OptionData[] {
    const contactsByLogin = new Map<string, OptionData>();
    const contactsByName = new Map<string, OptionData | undefined>();
    for (const contact of options) {
        // The contacts that a search never suggests can't be picked from a list of names either
        if (!contact.login || config.loginsToExclude?.[contact.login] || isLoginHiddenFromSuggestions(contact.login)) {
            continue;
        }
        const login = contact.login.toLowerCase();
        if (contact.isSelected || !contactsByLogin.has(login)) {
            contactsByLogin.set(login, contact);
        }

        const contactName = contact.text.toLowerCase();
        if (contact.isSelected || !contactsByName.has(contactName)) {
            contactsByName.set(contactName, contact);
        } else if (!contactsByName.get(contactName)?.isSelected) {
            // A name shared by several contacts points to nobody, because the list can't tell which of them is meant
            contactsByName.set(contactName, undefined);
        }
    }

    // Keyed by accountID so a name that is repeated in the list is only offered once
    const optionsByAccountID = new Map<number, OptionData>();
    for (const name of config.searchValue.split(',')) {
        const searchValue = name.trim();

        // A phone number can be typed in many ways, while the login of a contact is always the full number on the SMS domain
        const option =
            contactsByLogin.get(searchValue.toLowerCase()) ??
            contactsByLogin.get(addSMSDomainIfPhoneNumber(appendCountryCode(searchValue, config.countryCode))) ??
            contactsByName.get(searchValue.toLowerCase()) ??
            getUserToInviteOption({...config, searchValue});
        if (option && !optionsByAccountID.has(option.accountID)) {
            optionsByAccountID.set(option.accountID, option);
        }
    }
    return [...optionsByAccountID.values()];
}

function getContactOption({searchValue, firstName, lastName, email, phone, avatar, countryCode, loginList, formatPhoneNumber}: GetContactConfig): OptionData | null {
    // If email is provided, use it as the primary identifier
    const effectiveSearchValue = email || searchValue;

    // Handle phone number parsing for either provided phone or searchValue
    const phoneToCheck = phone || searchValue;
    const normalizedPhoneNumber = appendCountryCode(Str.removeSMSDomain(phoneToCheck), countryCode);
    const parsedPhoneNumber = parsePhoneNumber(normalizedPhoneNumber);

    // Validate email (either provided email or searchValue)
    const isValidEmail = Str.isValidEmail(effectiveSearchValue) && !Str.isDomainEmail(effectiveSearchValue) && !Str.endsWith(effectiveSearchValue, CONST.SMS.DOMAIN);

    const isValidPhoneNumber = parsedPhoneNumber.possible && Str.isValidE164Phone(getPhoneNumberWithoutSpecialChars(parsedPhoneNumber.number?.input ?? ''));

    const sanitizedPhoneLogin = isValidPhoneNumber ? addSMSDomainIfPhoneNumber(parsedPhoneNumber.number?.e164 ?? normalizedPhoneNumber) : '';
    const login = email ? effectiveSearchValue : (sanitizedPhoneLogin ?? searchValue);

    const isCurrentUserLogin = Object.keys(loginList ?? {}).some((loginToTest) => loginToTest.toLowerCase() === login);

    if (!effectiveSearchValue || isCurrentUserLogin || (!isValidEmail && !isValidPhoneNumber)) {
        return null;
    }

    // Generates an optimistic account ID for new users not yet saved in Onyx
    const optimisticAccountID = generateAccountID(login);

    // Construct display name if firstName/lastName are provided

    const displayName = firstName && lastName ? `${firstName} ${lastName}` : firstName || lastName || effectiveSearchValue;

    // Create the base user details that will be used in both item and participantsList
    const userDetails = {
        accountID: optimisticAccountID,
        avatar: avatar || FallbackAvatar,
        firstName: firstName ?? '',
        lastName: lastName ?? '',
        displayName,
        login,
        pronouns: '',
        phoneNumber: phone ?? '',
        validated: true,
    };

    return createOption(userDetails, undefined, formatPhoneNumber);
}

/**
 * Sort reports by archived status and last visible action
 */
const recentReportComparator = (option: OptionData) => {
    return `${option.private_isArchived ? 0 : 1}_${option.lastVisibleActionCreated ?? ''}`;
};

function canCreateOptimisticPersonalDetailOption({
    recentOptions,
    selectedOptions,
    personalDetailsOptions,
    currentUserLogin,
    searchValue,
    countryCode,
}: {
    recentOptions: OptionData[];
    selectedOptions: OptionData[];
    personalDetailsOptions: OptionData[];
    currentUserLogin: string;
    searchValue: string;
    countryCode: number;
}) {
    if (recentOptions.length + selectedOptions.length + personalDetailsOptions.length > 0) {
        return false;
    }
    return currentUserLogin !== addSMSDomainIfPhoneNumber(appendCountryCode(searchValue, countryCode)).toLowerCase() && currentUserLogin !== searchValue.toLowerCase();
}

function filterUserToInvite(options: Omit<Options, 'userToInvite'>, currentUserLogin: string, config: GetUserToInviteConfig): OptionData | null {
    const {searchValue, countryCode, canInviteUser = true, loginsToExclude = {}} = config ?? {};
    if (!canInviteUser) {
        return null;
    }

    // A guest may share a contact's name, but must not duplicate a selected or recent external attendee.
    if (config.shouldAcceptName) {
        const nameOnlyOption = getUserToInviteOption(config);
        if (nameOnlyOption?.isNameOnlyAttendee) {
            const hasExistingGuest = [...options.selectedOptions, ...options.recentOptions].some((option) => option.accountID === nameOnlyOption.accountID);
            return hasExistingGuest ? null : nameOnlyOption;
        }
    }

    const canCreateOptimisticDetail = canCreateOptimisticPersonalDetailOption({
        recentOptions: options.recentOptions,
        selectedOptions: options.selectedOptions,
        personalDetailsOptions: options.personalDetails,
        currentUserLogin,
        searchValue,
        countryCode,
    });

    if (!canCreateOptimisticDetail) {
        return null;
    }

    const excludeLogins: Record<string, boolean> = {
        [CONST.EMAIL.NOTIFICATIONS]: true,
        ...loginsToExclude,
    };
    return getUserToInviteOption({
        loginsToExclude: excludeLogins,
        ...config,
    });
}

function matchesSearchTerms(option: OptionData, searchTerms: string[], extraSearchTerms?: string[]): boolean {
    // Every option matches an empty search, so skip building the normalized search text entirely
    if (searchTerms.length === 0) {
        return true;
    }

    let searchText = option.searchText ?? deburr(`${option.text} ${option.login ?? ''}`.toLocaleLowerCase());
    if (extraSearchTerms?.length) {
        searchText += ` ${deburr(extraSearchTerms.join(' ').toLocaleLowerCase())}`;
    }
    return searchTerms.every((term) => searchText.includes(term));
}

function filterOption(option: OptionData | undefined, searchValue: string | undefined, extraSearchTerms?: string[]) {
    if (!option) {
        return null;
    }

    const searchTerms = processSearchString(searchValue);
    const isMatchingSearch = matchesSearchTerms(option, searchTerms, extraSearchTerms);

    if (isMatchingSearch) {
        return option;
    }

    return null;
}

/**
 * Options are reports and personal details. This function filters out the options that are not valid to be displayed.
 */
function getValidOptions(
    options: OptionData[],
    currentUserLogin: string,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    countryCode: number,
    loginList?: OnyxEntry<LoginList>,
    {
        excludeLogins = CONST.EMPTY_OBJECT,
        excludeFromSuggestionsOnly = CONST.EMPTY_OBJECT,
        includeSelectedOptions = false,
        includeRecentReports = true,
        recentAttendees,
        searchString,
        maxElements,
        recentMaxElements = CONST.IOU.MAX_RECENT_REPORTS_TO_SHOW,
        includeUserToInvite = false,
        includeCurrentUser = false,
        includeDomainEmail = false,
        extraOptions = [],
        shouldAcceptName = false,
    }: GetOptionsConfig = {},
) {
    // Gather shared configs:
    const loginsToExclude: Record<string, boolean> = {
        [CONST.EMAIL.NOTIFICATIONS]: true,
        ...excludeLogins,
        [currentUserLogin]: !includeCurrentUser,
    };

    let extendedOptions = options;
    if (extraOptions.length > 0) {
        const existingLogins = new Set(extendedOptions.map((option) => option.login));
        const filteredExtraOptions = extraOptions.filter((option) => option.login && !existingLogins.has(option.login));
        extendedOptions = [...options, ...filteredExtraOptions];
    }

    // Guest search must use the same whitespace as guest identities, including pasted tabs and non-breaking spaces.
    const normalizedSearchString = shouldAcceptName ? normalizeAttendeeName(searchString ?? '') : searchString;
    const searchTerms = processSearchString(normalizedSearchString);
    const selectedFilteringFunction = (personalDetail: OptionData) => {
        if (!personalDetail.isSelected || !personalDetail.login || !personalDetail.accountID || isLoginHiddenFromSuggestions(personalDetail.login, includeDomainEmail)) {
            return false;
        }
        if (loginsToExclude[personalDetail.login]) {
            return false;
        }

        return matchesSearchTerms(personalDetail, searchTerms);
    };

    const selectedOptions = optionsOrderBy(extendedOptions, personalDetailsComparator, maxElements, selectedFilteringFunction, true).options;
    // If we're including selected options from the search results, we only want to exclude them if the search input is empty
    // This is because on certain pages, we show the selected options at the top when the search input is empty
    // This prevents the issue of seeing the selected option twice if you have them as a recent chat and select them
    if (!includeSelectedOptions) {
        for (const option of selectedOptions) {
            if (!option.login) {
                continue;
            }
            loginsToExclude[option.login] = true;
        }
    }

    const loginsToExcludeFromSuggestions: Record<string, boolean> = {
        ...loginsToExclude,
        ...excludeFromSuggestionsOnly,
    };

    // Get valid recent reports:
    let recentOptions: OptionData[] = [];

    if (recentAttendees && recentAttendees?.length > 0) {
        const recentAttendeesSet = new Set(recentAttendees.filter((login) => !loginsToExcludeFromSuggestions[login]));
        const potentialRecentOptions: Record<string, OptionData> = {};
        for (const option of options) {
            if (!option.login) {
                continue;
            }
            const searchTermsFound = matchesSearchTerms(option, searchTerms);
            if (searchTermsFound && recentAttendeesSet.has(option.login ?? '')) {
                potentialRecentOptions[option.login] = option;
            }
        }
        for (const login of recentAttendees) {
            if (potentialRecentOptions[login]) {
                recentOptions.push(potentialRecentOptions[login]);
            } else {
                // If we don't have the personal detail for the recent attendee, we create an optimistic option
                const newOption = filterOption(
                    getUserToInviteOption({searchValue: login, formatPhoneNumber, countryCode, loginList, loginsToExclude, shouldAcceptName: true}) ?? undefined,
                    normalizedSearchString,
                );

                if (newOption && !loginsToExclude[newOption.login ?? '']) {
                    recentOptions.push(newOption);
                }
            }
        }
        recentOptions = optionsOrderBy(recentOptions, personalDetailsComparator, recentMaxElements, undefined, true).options;
    } else if (includeRecentReports) {
        // if maxElements is passed, filter the recent reports by searchString and return only most recent reports (@see recentReportsComparator)
        const filteringFunction = (option: OptionData) => {
            const searchTermsFound = matchesSearchTerms(option, searchTerms);

            if (!searchTermsFound || !option.reportID || !option.login) {
                return false;
            }

            if (loginsToExcludeFromSuggestions[option.login]) {
                return false;
            }

            return true;
        };

        recentOptions = optionsOrderBy(options, recentReportComparator, recentMaxElements, filteringFunction).options;
    }

    // Get valid personal details and check if we can find the current user:
    let personalDetailsOptions: OptionData[] = [];

    const recentOptionsByAccountID = new Set(recentOptions.map((option) => option.accountID).filter(Boolean));

    const filteringFunction = (personalDetail: OptionData) => {
        if (
            !personalDetail.login ||
            !personalDetail.accountID ||
            !!personalDetail.isOptimisticPersonalDetail ||
            isLoginHiddenFromSuggestions(personalDetail.login, includeDomainEmail) ||
            // Exclude any recent options from the personal details
            recentOptionsByAccountID.has(personalDetail.accountID)
        ) {
            return false;
        }
        if (loginsToExcludeFromSuggestions[personalDetail.login]) {
            return false;
        }

        return matchesSearchTerms(personalDetail, searchTerms);
    };

    personalDetailsOptions = optionsOrderBy(options, personalDetailsComparator, maxElements, filteringFunction, true).options;

    let userToInvite: OptionData | null = null;
    if (includeUserToInvite) {
        userToInvite = filterUserToInvite({recentOptions, selectedOptions, personalDetails: personalDetailsOptions}, currentUserLogin, {
            searchValue: searchString ?? '',
            countryCode,
            formatPhoneNumber,
            loginList,
            loginsToExclude,
            shouldAcceptName,
        });
    }

    return {
        selectedOptions,
        personalDetails: personalDetailsOptions,
        recentOptions,
        userToInvite,
    };
}

function createOptionList(
    currentUserAccountID: number,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    accountIDToReportIDMap: Record<number, string>,
    reports: OnyxCollection<Report>,
    reportAttributesDerived: Record<string, Pick<ReportAttributes, 'reportErrors' | 'brickRoadStatus'>> | undefined,
    privateIsArchivedMap: PrivateIsArchivedMap,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocaleContextProps['translate'],
    config?: PreviewConfig,
) {
    if (isEmptyObject(personalDetails)) {
        return {
            currentUserOption: undefined,
            options: [],
        };
    }
    const currentUserRef = {
        current: undefined as OptionData | undefined,
    };
    const allPersonalDetailsOptions = [] as OptionData[];

    for (const personalDetail of Object.values(personalDetails)) {
        if (!personalDetail?.accountID) {
            continue;
        }
        const reportID = accountIDToReportIDMap[personalDetail.accountID];
        const report = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        const reportAttributes = report?.reportID ? reportAttributesDerived?.[report.reportID] : undefined;
        const isReportArchived = privateIsArchivedMap[reportID];
        const option = createOption(personalDetail, report, formatPhoneNumber, config, reportAttributes, isReportArchived, translate);
        allPersonalDetailsOptions.push(option);
        if (option.accountID === currentUserAccountID) {
            currentUserRef.current = option;
        }
    }

    return {
        currentUserOption: currentUserRef.current,
        options: allPersonalDetailsOptions,
    };
}

/**
 * Keeps only the personal details whose login is in the given set. Meant to be applied before createOptionList so that no
 * option is built for the accounts that are going to be filtered out anyway (e.g. everyone outside of a workspace).
 */
function filterPersonalDetailsByLogins(personalDetails: OnyxEntry<PersonalDetailsList>, logins: Set<string>): PersonalDetailsList {
    const filteredPersonalDetails: PersonalDetailsList = {};
    for (const [accountID, personalDetail] of Object.entries(personalDetails ?? {})) {
        if (!personalDetail?.login || !logins.has(personalDetail.login)) {
            continue;
        }
        filteredPersonalDetails[accountID] = personalDetail;
    }
    return filteredPersonalDetails;
}

/**
 * Excludes the personal details of agents whom account ID is not in the whitelist `accountIDs`
 * Meant to be applied before createOptionList so that agents you do not own are not listed (e.g. when inviting members to workspace)
 */
function filterAgentsPersonalDetailsByAccountIDs(personalDetails: OnyxEntry<PersonalDetailsList>, accountIDs: Set<number>): PersonalDetailsList {
    const filteredPersonalDetails: PersonalDetailsList = {};
    for (const [accountID, personalDetail] of Object.entries(personalDetails ?? {})) {
        if (personalDetail?.isCustomAgent && !accountIDs.has(Number(accountID))) {
            continue;
        }
        filteredPersonalDetails[accountID] = personalDetail;
    }
    return filteredPersonalDetails;
}

/**
 * Helper method that returns the text to be used for the header's message and title (if any)
 */
function getHeaderMessage(translate: LocaleContextProps['translate'], searchValue: string, countryCode: number, hasMatchedParticipant = false): string {
    // Without a search value, it would be very confusing to see a search validation message.
    // Therefore, this skips the validation when there is no search value.
    if (!searchValue) {
        return '';
    }
    const isValidPhone = parsePhoneNumber(appendCountryCode(searchValue, countryCode)).possible;

    const isValidEmail = Str.isValidEmail(searchValue);

    if (CONST.REGEX.DIGITS_AND_PLUS.test(searchValue) && !isValidPhone) {
        return translate('messages.errorMessageInvalidPhone');
    }
    if (/@/.test(searchValue) && !isValidEmail) {
        return translate('messages.errorMessageInvalidEmail');
    }
    if (hasMatchedParticipant && (isValidEmail || isValidPhone)) {
        return '';
    }
    return translate('common.noResultsFound');
}

/**
 * Returns the logins of recent attendees to suggest, ensuring the current user is included, deduplicated,
 * and excluding attendees that are already selected. The returned logins are fed to getValidOptions as
 * `recentAttendees`, which rebuilds the full options (matching personal details or creating optimistic ones).
 */
function getFilteredRecentAttendees(attendees: Attendee[], recentAttendees: Attendee[], currentUserEmail: string): string[] {
    const allRecentAttendees = Array.isArray(recentAttendees) ? [...recentAttendees] : [];
    if (currentUserEmail && !allRecentAttendees.some((attendee) => attendee.email === currentUserEmail)) {
        allRecentAttendees.push({email: currentUserEmail, displayName: currentUserEmail, avatarUrl: ''});
    }

    const selectedAttendeeEmails = new Set(attendees.filter((attendee) => !isNameOnlyAttendee(attendee)).map(({email}) => email));
    const selectedAttendeeDisplayNames = new Set(attendees.filter(isNameOnlyAttendee).map(({displayName}) => normalizeAttendeeName(displayName).toLowerCase()));
    const seenAttendees = new Set<string>();
    return allRecentAttendees
        .filter((attendee) => {
            const isGuest = isNameOnlyAttendee(attendee);
            const identity = isGuest ? normalizeAttendeeName(attendee.displayName ?? '').toLowerCase() : attendee.email;
            const key = `${isGuest ? 'name' : 'email'}:${identity}`;
            if (!identity || seenAttendees.has(key)) {
                return false;
            }
            seenAttendees.add(key);
            return true;
        })
        .filter((attendee) =>
            isNameOnlyAttendee(attendee) ? !selectedAttendeeDisplayNames.has(normalizeAttendeeName(attendee.displayName).toLowerCase()) : !selectedAttendeeEmails.has(attendee.email),
        )
        .map((attendee) => (isNameOnlyAttendee(attendee) ? normalizeAttendeeName(attendee.displayName) : (attendee.email ?? '')));
}

export {
    createOption,
    createNameOnlyAttendeeOption,
    getContactOption,
    canCreateOptimisticPersonalDetailOption,
    filterOption,
    matchesSearchTerms,
    getValidOptions,
    createOptionList,
    filterPersonalDetailsByLogins,
    filterAgentsPersonalDetailsByAccountIDs,
    getHeaderMessage,
    getUserToInviteOption,
    getCommaSeparatedOptions,
    getFilteredRecentAttendees,
};

export type {OptionData};
