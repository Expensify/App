import {usePersonalDetails} from '@components/OnyxListItemProvider';

import useAccountIDToNameMap from '@hooks/useAccountIDToNameMap';
import useAllVisibleReportActions from '@hooks/useAllVisibleReportActions';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDebounce from '@hooks/useDebounce';
import useDebouncedState from '@hooks/useDebouncedState';
import useFilteredOptions from '@hooks/useFilteredOptions';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useReportAttention from '@hooks/useReportAttention';
import useReportEmptiness from '@hooks/useReportEmptiness';
import {useAllReportNames} from '@hooks/useReportNames';
import useSortedReportActionsData from '@hooks/useSortedReportActionsData';
import useTransactionsByID from '@hooks/useTransactionsByID';

import type {GetOptionsConfig, Option, OptionList, Options, SearchOption} from '@libs/OptionsListUtils';
import {getEmptyOptions, getSearchOptions, getSearchValueForPhoneOrEmail, getValidOptions} from '@libs/OptionsListUtils';
import {getPersonalDetailSearchTerms} from '@libs/OptionsListUtils/searchMatchUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getSplitAndTrackTransactionIDs} from '@libs/ReportAlternateTextUtils';
import type {OptionData} from '@libs/ReportUtils';
import {expensifyLoginsSelector} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {PermissionStatus} from 'react-native-permissions';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {useState} from 'react';

type SearchSelectorContext = (typeof CONST.SEARCH_SELECTOR)[keyof Pick<
    typeof CONST.SEARCH_SELECTOR,
    'SEARCH_CONTEXT_GENERAL' | 'SEARCH_CONTEXT_SEARCH' | 'SEARCH_CONTEXT_SHARE_DESTINATION' | 'SEARCH_CONTEXT_ATTENDEES'
>];
type SearchSelectorSelectionMode = (typeof CONST.SEARCH_SELECTOR)[keyof Pick<typeof CONST.SEARCH_SELECTOR, 'SELECTION_MODE_SINGLE' | 'SELECTION_MODE_MULTI'>];

/** Multi-select preserves each participant's fields while replacing its selection flag. */
type NewlySelectedOption<TSelected extends Option> = TSelected extends Option ? Omit<TSelected, 'isSelected'> & {isSelected: true} : never;

type SelectedOption<TSelected extends Option> = TSelected | NewlySelectedOption<TSelected> | OptionData;

type UseSearchSelectorConfig<TSelected extends Option = OptionData> = {
    /** Selection mode - single or multiple selection */
    selectionMode: SearchSelectorSelectionMode;

    /** Maximum number of results to return (for heap optimization) */
    maxResultsPerPage?: number;

    /** How many recent reports should be returned? The rest count from maxResultsPerPage will be with contacts. null value means no limit */
    maxRecentReportsToShow?: number;

    /** What is the context that we are using this hook for */
    searchContext?: SearchSelectorContext;

    /** Whether to include user to invite option */
    includeUserToInvite?: boolean;

    /** Logins to exclude from results (hard exclusions - cannot be selected at all) */
    excludeLogins?: Record<string, boolean>;

    /** Logins to exclude from suggestions only (soft exclusions - can still be manually entered) */
    excludeFromSuggestionsOnly?: Record<string, boolean>;

    /** Whether to include recent reports (for getMemberInviteOptions) */
    includeRecentReports?: boolean;

    includeCurrentUser?: boolean;

    /** Enable phone contacts integration */
    enablePhoneContacts?: boolean;

    includeSelfDM?: boolean;

    /** Additional configuration for getValidOptions function */
    getValidOptionsConfig?: Partial<GetOptionsConfig>;

    /** Callback when selection changes (multi-select mode) */
    onSelectionChange?: (selected: Array<SelectedOption<TSelected>>) => void;

    /** Callback when single option is selected (single-select mode) */
    onSingleSelect?: (option: SelectedOption<TSelected>) => void;

    /** Initial selected options */
    initialSelected?: readonly TSelected[];

    shouldInitialize?: boolean;

    /** Additional contact options to merge (used by platform-specific implementations) */
    contactOptions?: Array<SearchOption<OnyxTypes.PersonalDetails>>;

    /** Whether to filter with recent attendees */
    recentAttendees?: Array<Partial<OptionData>>;

    shouldAllowNameOnlyOptions?: boolean;

    /** Whether to keep selected options in availableOptions instead of filtering them out */
    shouldKeepSelectedInAvailableOptions?: boolean;

    /** Whether to separate selected options that are not in availableOptions.personalDetails (e.g. non-existing users invited by email) */
    shouldSeparateNonExistingSelectedOptions?: boolean;
};

type ContactState = {
    /** Current permission status */
    permissionStatus: PermissionStatus;

    /** Contact options from device */
    contactOptions: Array<SearchOption<OnyxTypes.PersonalDetails>>;

    showImportUI: boolean;

    /** Function to trigger contact import */
    importContacts: () => void;

    /** Opens the system contact picker and adds the picked contacts to the list. Only set where contacts can't be imported in bulk (Android) */
    pickContact?: () => void;

    setContactPermissionState: (status: PermissionStatus) => void;
};

type UseSearchSelectorReturn<TSelected extends Option = OptionData> = {
    /** Current search term */
    searchTerm: string;

    debouncedSearchTerm: string;

    /** Function to update search term */
    setSearchTerm: (value: string) => void;

    /** Filtered and optimized search options with selection state */
    searchOptions: Options;

    /** Available (unselected) options */
    availableOptions: Options;

    /** Currently selected options. This returns all selected options and are not affected by search term */
    selectedOptions: Array<SelectedOption<TSelected>>;

    /** Currently selected options used for list display. This prop can be used in selection list to display selected options that are filtered by search term */
    selectedOptionsForDisplay: Array<SelectedOption<TSelected>>;

    /** Selected options that are not present in availableOptions.personalDetails (e.g. non-existing users invited by email). Only populated when shouldSeparateNonExistingSelectedOptions is true */
    selectedNonExistingOptions?: Array<SelectedOption<TSelected>>;

    setSelectedOptions: (options: Array<SelectedOption<TSelected>>) => void;

    /** Function to toggle selection state of an option */
    toggleSelection: (option: SelectedOption<TSelected>) => void;

    areOptionsInitialized: boolean;

    /** Contact-related state and functions (when enablePhoneContacts is true) */
    contactState?: ContactState;

    /** Callback to handle list end reached */
    onListEndReached: () => void;

    /** Reads a report from the reports this hook already subscribes to, so screens don't open a second reports subscription */
    getReportByID: (reportID: string | undefined) => OnyxEntry<OnyxTypes.Report>;
};

const emptyOptionList: OptionList = {reports: [], personalDetails: []};

const CONTEXTS_APPLYING_GET_VALID_OPTIONS_CONFIG: ReadonlySet<SearchSelectorContext> = new Set([
    CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
    CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_ATTENDEES,
]);

type OptionMatchFields = Pick<Option, 'accountID' | 'reportID' | 'login'>;

/** The keys a selected option can be matched by. A key that is empty, or a reportID of '-1', never matches. */
const getOptionMatchKeys = (option: OptionMatchFields) => ({
    accountID: option.accountID || undefined,
    reportID: option.reportID && option.reportID !== '-1' ? option.reportID : undefined,
    login: option.login || undefined,
});

const doOptionsMatch = (option1: OptionMatchFields, option2: OptionMatchFields) => {
    const keys = getOptionMatchKeys(option1);
    return (
        (keys.accountID !== undefined && keys.accountID === option2.accountID) ||
        (keys.reportID !== undefined && keys.reportID === option2.reportID) ||
        (keys.login !== undefined && keys.login === option2.login)
    );
};

/**
 * Base hook that provides search functionality with selection logic for option lists.
 * This contains the core logic without platform-specific dependencies.
 */
function useSearchSelectorBase<TSelected extends Option = OptionData>({
    selectionMode,
    maxResultsPerPage = CONST.MAX_SELECTION_LIST_PAGE_LENGTH,
    maxRecentReportsToShow,
    searchContext = 'search',
    includeUserToInvite = true,
    excludeLogins = CONST.EMPTY_OBJECT,
    excludeFromSuggestionsOnly = CONST.EMPTY_OBJECT,
    includeRecentReports = false,
    getValidOptionsConfig = CONST.EMPTY_OBJECT,
    onSelectionChange,
    onSingleSelect,
    initialSelected,
    shouldInitialize = true,
    contactOptions,
    includeCurrentUser = false,
    includeSelfDM = false,
    recentAttendees,
    shouldAllowNameOnlyOptions = false,
    shouldKeepSelectedInAvailableOptions = false,
    shouldSeparateNonExistingSelectedOptions = false,
}: UseSearchSelectorConfig<TSelected>): UseSearchSelectorReturn<TSelected> {
    const {translate, dateFnsLocale, localeCompare, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const {isBetaEnabled} = usePermissions();
    const accountIDToName = useAccountIDToNameMap();
    const reportNames = useAllReportNames();
    const reportEmptiness = useReportEmptiness();
    const reportAttention = useReportAttention();
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const [selectedOptions, setSelectedOptions] = useState<Array<SelectedOption<TSelected>>>(() => [...(initialSelected ?? [])]);
    const [maxResults, setMaxResults] = useState(maxResultsPerPage);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [draftComments] = useOnyx(ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT);
    const visibleReportActionsData = useAllVisibleReportActions();
    const sortedReportActionsData = useSortedReportActionsData();
    const sortedActions = sortedReportActionsData?.sortedActions;
    const transactionThreadIDs = sortedReportActionsData?.transactionThreadIDs;
    const lastActions = sortedReportActionsData?.lastActions;
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserPersonalDetails.accountID;
    const currentUserEmail = currentUserPersonalDetails.email ?? '';
    const personalDetails = usePersonalDetails();
    const [allPolicyTags] = useOnyx(ONYXKEYS.COLLECTION.POLICY_TAGS);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    // Searching bypasses the recent-reports pre-filter so a typed query can still match reports outside the top 500 most recently active ones.
    const isSearchingOptions = !!debouncedSearchTerm.trim();

    // Keep option-list contact building aligned with downstream includeP2P filtering.
    const appliesGetValidOptionsConfig = CONTEXTS_APPLYING_GET_VALID_OPTIONS_CONFIG.has(searchContext);
    const includeP2P = !appliesGetValidOptionsConfig || (getValidOptionsConfig.includeP2P ?? true);
    const appliedGetValidOptionsConfig = appliesGetValidOptionsConfig ? getValidOptionsConfig : CONST.EMPTY_OBJECT;

    const {
        options: filteredOptions,
        isLoading: isLoadingOptions,
        loadMore: loadMoreReports,
        hasMore: hasMoreReports,
        getReportByID,
    } = useFilteredOptions({
        enabled: shouldInitialize,
        isSearching: isSearchingOptions,
        includeP2P,
        batchSize: maxResultsPerPage,
        activePolicyID: appliesGetValidOptionsConfig ? getValidOptionsConfig.activePolicyID : undefined,
    });
    const areOptionsInitialized = !isLoadingOptions;
    const defaultOptions = filteredOptions ?? emptyOptionList;

    // Only the share destination list shows the chat preview line. A split or track action's transaction isn't part of its chat, so read it here for that preview.
    const splitAndTrackTransactionIDs =
        searchContext === CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SHARE_DESTINATION
            ? getSplitAndTrackTransactionIDs(defaultOptions.reports, sortedActions, visibleReportActionsData)
            : undefined;
    const [splitAndTrackTransactions] = useTransactionsByID(splitAndTrackTransactionIDs);

    const optionsWithContacts = (() => {
        if (!contactOptions?.length || !areOptionsInitialized) {
            return defaultOptions;
        }
        // Imported contacts get a generated accountID, so one sharing a login with a real Onyx user would show a duplicate
        // row and be treated as a new invite. Track already-represented logins and drop contacts whose login is present.
        const existingLogins = new Set<string>();

        // Seed with real personal details only; optimistic ones are filtered out by getValidOptions and mustn't suppress a contact.
        for (const option of defaultOptions.personalDetails) {
            if (option.isOptimisticPersonalDetail) {
                continue;
            }
            const login = addSMSDomainIfPhoneNumber(option.login ?? '').toLowerCase();
            if (login) {
                existingLogins.add(login);
            }
        }

        // Keep a contact only if its login is new, deduping against both the seeded accounts and earlier contacts.
        const dedupedContactOptions = contactOptions.filter((contact) => {
            const login = addSMSDomainIfPhoneNumber(contact.login ?? '').toLowerCase();
            if (!login || existingLogins.has(login)) {
                return false;
            }
            existingLogins.add(login);
            return true;
        });

        if (!dedupedContactOptions.length) {
            return defaultOptions;
        }

        return {
            ...defaultOptions,
            // Imported contacts are already hydrated.
            personalDetails: defaultOptions.personalDetails.concat(dedupedContactOptions.map((contact) => ({...contact, isHydrated: true as const}))),
        };
    })();

    // Trim before deriving the phone/email search value, otherwise a leading/trailing space makes Str.isValidEmail fail
    // and the "invite user" option disappears for logins that don't have an account yet.
    const trimmedSearchInput = debouncedSearchTerm.trim();
    const computedSearchTerm = getSearchValueForPhoneOrEmail(trimmedSearchInput, countryCode);

    const {options: baseOptions, hasMore} = (() => {
        if (!areOptionsInitialized) {
            return getEmptyOptions();
        }

        switch (searchContext) {
            case CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SEARCH:
                return getSearchOptions({
                    options: optionsWithContacts,
                    draftComments,
                    dateFnsLocale,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    isDefaultRoomsBetaEnabled: isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
                    isUsedInChatFinder: true,
                    includeReadOnly: true,
                    searchQuery: computedSearchTerm,
                    maxResults,
                    includeUserToInvite,
                    countryCode,
                    loginList,
                    visibleReportActionsData,
                    policyCollection: allPolicies,
                    currentUserAccountID,
                    currentUserEmail,
                    personalDetails,
                    reportNames,
                    reportEmptiness,
                    reportAttention,
                    allPolicyTags,
                    sortedActions,
                    transactionThreadIDs,
                    lastActions,
                    currentUserLogin: currentUserEmail,
                    localeCompare,
                    formatPhoneNumber,
                    conciergeReportID,
                    isTrackIntentUser,
                    translate,
                    getReportByID,
                    rules,
                    accountIDToName,
                });
            case CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL:
                return getValidOptions(
                    optionsWithContacts,
                    allPolicies,
                    draftComments,
                    loginList,
                    currentUserAccountID,
                    currentUserEmail,
                    conciergeReportID,
                    {
                        dateFnsLocale,
                        convertToDisplayString,
                        convertToDisplayStringWithoutCurrency,
                        isDefaultRoomsBetaEnabled: isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
                        searchString: computedSearchTerm,
                        searchInputValue: trimmedSearchInput,
                        maxElements: maxResults,
                        maxRecentReportElements: maxRecentReportsToShow,
                        includeUserToInvite,
                        excludeLogins,
                        excludeFromSuggestionsOnly,
                        personalDetails,
                        loginsToExclude: excludeLogins,
                        includeCurrentUser,
                        includeSelfDM,
                        shouldAcceptName: shouldAllowNameOnlyOptions,
                        recentAttendees,
                        includeRecentReports: !shouldAllowNameOnlyOptions,
                        countryCode,
                        reportNames,
                        reportEmptiness,
                        reportAttention,
                        allPolicyTags,
                        sortedActions,
                        transactionThreadIDs,
                        lastActions,
                        localeCompare,
                        formatPhoneNumber,
                        isTrackIntentUser,
                        getReportByID,
                        accountIDToName,
                        ...appliedGetValidOptionsConfig,
                    },
                    {translate, formatPhoneNumber},
                    rules,
                );
            case CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SHARE_DESTINATION:
                return getValidOptions(
                    optionsWithContacts,
                    allPolicies,
                    draftComments,
                    loginList,
                    currentUserAccountID,
                    currentUserEmail,
                    conciergeReportID,
                    {
                        dateFnsLocale,
                        convertToDisplayString,
                        convertToDisplayStringWithoutCurrency,
                        isDefaultRoomsBetaEnabled: isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
                        selectedOptions,
                        includeMultipleParticipantReports: true,
                        showChatPreviewLine: true,
                        splitAndTrackTransactions,
                        forcePolicyNamePreview: true,
                        includeThreads: true,
                        includeMoneyRequests: true,
                        includeTasks: true,
                        excludeLogins,
                        loginsToExclude: excludeLogins,
                        includeOwnedWorkspaceChats: true,
                        includeSelfDM: true,
                        searchString: computedSearchTerm,
                        searchInputValue: trimmedSearchInput,
                        maxElements: maxResults,
                        includeUserToInvite,
                        personalDetails,
                        countryCode,
                        reportNames,
                        reportEmptiness,
                        reportAttention,
                        allPolicyTags,
                        visibleReportActionsData,
                        sortedActions,
                        transactionThreadIDs,
                        lastActions,
                        localeCompare,
                        formatPhoneNumber,
                        isTrackIntentUser,
                        getReportByID,
                        accountIDToName,
                        bankAccountList,
                        ...appliedGetValidOptionsConfig,
                    },
                    {translate, formatPhoneNumber},
                    rules,
                );
            case CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_ATTENDEES:
                return getValidOptions(
                    optionsWithContacts,
                    allPolicies,
                    draftComments,
                    loginList,
                    currentUserAccountID,
                    currentUserEmail,
                    conciergeReportID,
                    {
                        dateFnsLocale,
                        convertToDisplayString,
                        convertToDisplayStringWithoutCurrency,
                        isDefaultRoomsBetaEnabled: isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
                        includeP2P: true,
                        includeSelectedOptions: false,
                        excludeLogins,
                        excludeFromSuggestionsOnly,
                        loginsToExclude: excludeLogins,
                        includeRecentReports,
                        maxElements: maxResults,
                        maxRecentReportElements: maxRecentReportsToShow,
                        searchString: computedSearchTerm,
                        searchInputValue: trimmedSearchInput,
                        includeUserToInvite,
                        includeCurrentUser,
                        shouldAcceptName: true,
                        personalDetails,
                        countryCode,
                        reportNames,
                        reportEmptiness,
                        reportAttention,
                        allPolicyTags,
                        sortedActions,
                        transactionThreadIDs,
                        lastActions,
                        localeCompare,
                        formatPhoneNumber,
                        isTrackIntentUser,
                        getReportByID,
                        accountIDToName,
                        ...appliedGetValidOptionsConfig,
                    },
                    {translate, formatPhoneNumber},
                    rules,
                );
            default:
                return getEmptyOptions();
        }
    })();

    // Same keys doOptionsMatch compares, indexed once so each option is checked in O(1) on every keystroke
    const selectedAccountIDs = new Set<number>();
    const selectedReportIDs = new Set<string>();
    const selectedLogins = new Set<string>();
    for (const selected of selectedOptions) {
        const {accountID, reportID, login} = getOptionMatchKeys(selected);
        if (accountID !== undefined) {
            selectedAccountIDs.add(accountID);
        }
        if (reportID !== undefined) {
            selectedReportIDs.add(reportID);
        }
        if (login !== undefined) {
            selectedLogins.add(login);
        }
    }
    const isOptionSelected = (option: OptionData) =>
        (option.accountID !== undefined && selectedAccountIDs.has(option.accountID)) ||
        (option.reportID !== undefined && selectedReportIDs.has(option.reportID)) ||
        (option.login !== undefined && selectedLogins.has(option.login));

    const searchOptions = {
        ...baseOptions,
        personalDetails: baseOptions.personalDetails.map((option) => ({
            ...option,
            isSelected: isOptionSelected(option),
        })),
        recentReports: baseOptions.recentReports.map((option) => ({
            ...option,
            isSelected: isOptionSelected(option),
        })),
        userToInvite: baseOptions.userToInvite
            ? {
                  ...baseOptions.userToInvite,
                  isSelected: isOptionSelected(baseOptions.userToInvite),
              }
            : null,
    };

    const filteredRecentReports = shouldKeepSelectedInAvailableOptions ? searchOptions.recentReports : searchOptions.recentReports.filter((option) => !option.isSelected);

    // Filter out people who appear in recent reports from personal details (recents take priority)
    const recentReportLogins = new Set(filteredRecentReports.map((option) => option.login).filter(Boolean));
    const filteredPersonalDetails = searchOptions.personalDetails.filter((option) => (shouldKeepSelectedInAvailableOptions || !option.isSelected) && !recentReportLogins.has(option.login));

    const availableOptions = {
        ...searchOptions,
        personalDetails: filteredPersonalDetails,
        recentReports: filteredRecentReports,
        userToInvite: !shouldKeepSelectedInAvailableOptions && searchOptions.userToInvite?.isSelected ? null : searchOptions.userToInvite,
    };

    const selectedOptionsForDisplay = selectedOptions.filter((option) => {
        const personalDetailSearchTerms = getPersonalDetailSearchTerms(option, currentUserAccountID, translate);
        return (
            !!option.text?.toLowerCase().includes(computedSearchTerm) ||
            !!option.login?.toLowerCase().includes(computedSearchTerm) ||
            personalDetailSearchTerms.some((term) => term.toLocaleLowerCase().includes(computedSearchTerm))
        );
    });

    const selectedNonExistingOptions = shouldSeparateNonExistingSelectedOptions
        ? (() => {
              const personalDetailLogins = new Set(filteredPersonalDetails.map((option) => option.login).filter(Boolean));
              return selectedOptionsForDisplay.filter((option) => !personalDetailLogins.has(option.login));
          })()
        : [];

    // Keep toggleSelection below the option lists so React Compiler can reuse the lists when
    // only onSingleSelect or onSelectionChange changes. Keep useDebounce below the derived
    // lists so no hook call separates them from getValidOptions.

    /**
     * Toggle selection state of option based on selection mode
     */
    const toggleSelection = (option: SelectedOption<TSelected>) => {
        if (selectionMode === CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE) {
            onSingleSelect?.(option);
            return;
        }

        if (shouldAllowNameOnlyOptions) {
            const foundOptionIndex = selectedOptions.findIndex((selectedOption: Option) => {
                // Match by accountID for real users (excluding DEFAULT_NUMBER_ID which is 0)
                if (selectedOption.accountID && selectedOption.accountID !== CONST.DEFAULT_NUMBER_ID && selectedOption.accountID === option?.accountID) {
                    return true;
                }

                // Skip reportID match for default '-1' value (used by name-only attendees)
                if (selectedOption.reportID && selectedOption.reportID !== '-1' && selectedOption.reportID === option?.reportID) {
                    return true;
                }

                // Match by login for name-only attendees
                if (selectedOption.login && selectedOption.login === option?.login) {
                    return true;
                }

                return false;
            });

            if (foundOptionIndex >= 0) {
                const newSelectedOptions = [...selectedOptions.slice(0, foundOptionIndex), ...selectedOptions.slice(foundOptionIndex + 1)];
                setSelectedOptions(newSelectedOptions);
                onSelectionChange?.(newSelectedOptions);
                return;
            }
        }

        const isSelected = selectedOptions.some((selected) => doOptionsMatch(selected, option));
        const newlySelected = isSelected ? selectedOptions.filter((selected) => !doOptionsMatch(selected, option)) : [...selectedOptions, {...option, isSelected: true}];

        setSelectedOptions(newlySelected);
        onSelectionChange?.(newlySelected);
    };

    // Two independent pagination cursors are checked here on purpose:
    // - hasMore/maxResults track how many relevance-sorted options are rendered.
    // - hasMoreReports/loadMoreReports track the raw Onyx report pool size by useFilteredOptions
    const onListEndReached = useDebounce(
        () => {
            if (!areOptionsInitialized) {
                return;
            }

            if (hasMore) {
                setMaxResults((previous) => previous + maxResultsPerPage);
            }
            if (hasMoreReports) {
                loadMoreReports();
            }
        },
        CONST.TIMING.SEARCH_OPTION_LIST_DEBOUNCE_TIME,
        // maxWait keeps pages arriving while the scrolling continues.
        {maxWait: CONST.TIMING.SEARCH_OPTION_LIST_DEBOUNCE_TIME},
    );

    return {
        searchTerm,
        debouncedSearchTerm,
        setSearchTerm,
        searchOptions,
        availableOptions,
        selectedOptions,
        setSelectedOptions,
        toggleSelection,
        areOptionsInitialized,
        contactState: undefined,
        onListEndReached,
        selectedOptionsForDisplay,
        selectedNonExistingOptions,
        getReportByID,
    };
}

export default useSearchSelectorBase;
export type {ContactState, UseSearchSelectorConfig, UseSearchSelectorReturn};
