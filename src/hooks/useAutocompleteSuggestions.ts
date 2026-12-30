import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {SubstitutionMap} from '@components/Search/SearchRouter/getQueryWithSubstitutions';
import type {SearchFilterKey, SearchQueryTextKey, UserFriendlyKey} from '@components/Search/types';

import {EXPORT_TEMPLATE_SEARCH_PREFIX, getExportedToDisplayName, getExportedToPickerValue} from '@libs/AccountingUtils';
import {getBankAccountSearchLabel, isFilterableBankAccount} from '@libs/BankAccountUtils';
import {getCardFeedsForDisplay} from '@libs/CardFeedUtils';
import {getCardDescription, isCard, isCardHiddenFromSearch} from '@libs/CardUtils';
import {getDecodedCategoryName} from '@libs/CategoryUtils';
import isSyntaxFilterSupported from '@libs/isSyntaxFilterSupported';
import type {GetOptionsConfig, OptionList} from '@libs/OptionsListUtils';
import {getSearchOptions} from '@libs/OptionsListUtils';
import {getAllTaxRates, getCleanedTagName, getExpensifyTeamExclusions, shouldShowPolicy} from '@libs/PolicyUtils';
import {
    CONTINUATION_DETECTION_SEARCH_FILTER_KEYS,
    getAutocompleteCategories,
    getAutocompletePolicyData,
    getAutocompleteRecentCategories,
    getAutocompleteRecentTags,
    getAutocompleteTags,
    getAutocompleteTaxList,
    parseForAutocomplete,
} from '@libs/SearchAutocompleteUtils';
import {getUserFriendlyKey, getUserFriendlyValue, getViolationDisplayName, isFilterSupported, isGroupBySupportedBySearch, VIOLATION_FILTER_VALUES} from '@libs/SearchQueryUtils';
import {getTravelPlatformDisplayName, getTravelTypeDisplayName} from '@libs/SearchTravelUtils';
import {getDatePresets, getHasOptionAvailability, getHasOptions} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardFeeds, CardList, PersonalDetailsList, Policy, VisibleReportActions} from '@src/types/onyx';
import type {ReportAttributesDerivedValue} from '@src/types/onyx/DerivedValues';
import type {Icon} from '@src/types/onyx/OnyxCommon';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';

import type {FeedKeysWithAssignedCards} from './useFeedKeysWithAssignedCards';

import useAccountIDToNameMap from './useAccountIDToNameMap';
import {useCurrencyListActions, useCurrencyListState} from './useCurrencyList';
import useExportedToFilterOptions from './useExportedToFilterOptions';
import useLoadSearchCategoryData from './useLoadSearchCategoryData';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import useSortedReportActionsData from './useSortedReportActionsData';

type AutocompleteItemData = {
    filterKey: SearchQueryTextKey;
    text: string;
    autocompleteID?: string;
    mapKey?: SearchFilterKey;
    /** Workspace avatar/name that owns the report. Only set for report-backed `in:` suggestions so the row can show which workspace the room belongs to. */
    workspaceIcon?: Icon;
};

type UseAutocompleteSuggestionsParams = {
    autocompleteQueryValue: string;
    allCards: CardList | undefined;
    allFeeds: Record<string, CardFeeds | undefined> | undefined;
    options: OptionList;
    /** Resolves a report from the same snapshot `options` was built from @see useFilteredOptions */
    getReportByID: GetOptionsConfig['getReportByID'];
    draftComments: OnyxCollection<string>;
    isDefaultRoomsBetaEnabled: boolean;
    /** Trip searches return trip rooms with the TravelApproval beta, which have their own statuses and no group-by */
    isTravelApprovalBetaEnabled: boolean;
    /** Bill searches stay hidden without the newDotBillPay beta, so `type:bill` is only suggested when enabled */
    isBillPayBetaEnabled?: boolean;
    countryCode: OnyxEntry<number>;
    loginList: OnyxEntry<Record<string, unknown>>;
    policies: NonNullable<OnyxCollection<Policy>>;
    visibleReportActionsData?: VisibleReportActions;
    reportAttributesDerived?: ReportAttributesDerivedValue['reports'];
    currentUserAccountID: number;
    currentUserEmail: string;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    feedKeysWithCards?: FeedKeysWithAssignedCards;
    translate: LocaleContextProps['translate'];
    /** Map of display values to IDs for filters (e.g. workspace name → policy ID); used to exclude by ID when names duplicate */
    autocompleteSubstitutions?: SubstitutionMap;
};

// Static autocomplete lists derived from CONST values, computed once at module load
const SYNTAX_ROOT_KEY_VALUES = new Set<string>(Object.values(CONST.SEARCH.SYNTAX_ROOT_KEYS));

const DATA_TYPE_VALUES = Object.values(CONST.SEARCH.DATA_TYPES);
const DATA_TYPE_BY_VALUE = new Map<string, SearchDataTypes>(DATA_TYPE_VALUES.map((dataType) => [dataType, dataType]));
// Insights-only group-bys aren't suggested because Search can't group by them
const GROUP_BY_FRIENDLY_VALUES = Object.values(CONST.SEARCH.GROUP_BY)
    .filter(isGroupBySupportedBySearch)
    .map((value) => getUserFriendlyValue(value));
const VIOLATION_GROUP_BY_FRIENDLY_VALUE = getUserFriendlyValue(CONST.SEARCH.GROUP_BY.VIOLATION);
const VIEW_FRIENDLY_VALUES = Object.values(CONST.SEARCH.VIEW).map((value) => getUserFriendlyValue(value));
const EXPENSE_TYPE_FRIENDLY_VALUES = Object.values(CONST.SEARCH.TRANSACTION_TYPE).map((value) => getUserFriendlyValue(value));
const RECEIPT_TYPE_FRIENDLY_VALUES = CONST.SEARCH.SELECTABLE_RECEIPT_TYPES.map((value) => getUserFriendlyValue(value));
const TRANSACTION_STATUS_FRIENDLY_VALUES = Object.values(CONST.SEARCH.TRANSACTION_STATUS).map((value) => getUserFriendlyValue(value));
const WITHDRAWAL_TYPE_VALUES = Object.values(CONST.SEARCH.WITHDRAWAL_TYPE);
const WITHDRAWAL_STATUS_VALUES = Object.values(CONST.SEARCH.SETTLEMENT_STATUS);
const PAID_STATUS_VALUES = Object.values(CONST.SEARCH.PAID_STATUS);
const APPROVAL_CHANGE_VALUES = Object.values(CONST.SEARCH.APPROVAL_CHANGE);
const APPROVAL_TYPE_VALUES = Object.values(CONST.SEARCH.APPROVAL_TYPE);
const BOOLEAN_VALUES = Object.values(CONST.SEARCH.BOOLEAN);
const ACTION_FILTER_VALUES = Object.values(CONST.SEARCH.ACTION_FILTERS);
const IS_VALUES_LIST = Object.values(CONST.SEARCH.IS_VALUES);
const EXPENSE_STATUS_VALUES = Object.values(CONST.SEARCH.STATUS.EXPENSE);
const EXPENSE_REPORT_STATUS_VALUES = Object.values(CONST.SEARCH.STATUS.EXPENSE_REPORT);
const INVOICE_STATUS_VALUES = Object.values(CONST.SEARCH.STATUS.INVOICE);
const TRIP_STATUS_VALUES = Object.values(CONST.SEARCH.STATUS.TRIP);
const TRIP_ROOM_STATUS_VALUES = CONST.SEARCH.TRIP_FILTER_STATUSES;
const TASK_STATUS_VALUES = Object.values(CONST.SEARCH.STATUS.TASK);
const DEFAULT_STATUS_VALUES = Object.values({
    ...CONST.SEARCH.STATUS.EXPENSE,
    ...CONST.SEARCH.STATUS.INVOICE,
    ...CONST.SEARCH.STATUS.TRIP,
    ...CONST.SEARCH.STATUS.TASK,
});
const TRAVEL_TYPE_VALUES = Object.values(CONST.SEARCH.TRAVEL_TYPE);
const TRAVEL_PLATFORM_VALUES = Object.values(CONST.SEARCH.TRAVEL_PLATFORM);

/**
 * Suggests values from a fixed list by their display names, matching what the user typed against either the name or the stored value.
 * Values already in the query are skipped, and each suggestion carries its stored value so the query searches on it rather than on the name.
 */
function getNamedValueSuggestions(
    values: readonly string[],
    getDisplayName: (value: string) => string,
    filterKey: UserFriendlyKey,
    mapKey: SearchFilterKey,
    autocompleteValue: string,
    alreadyAutocompletedKeys: Set<string>,
): AutocompleteItemData[] {
    const searchValue = autocompleteValue.toLowerCase();

    return values
        .map((value) => ({value, displayName: getDisplayName(value)}))
        .filter(
            ({value, displayName}) =>
                (displayName.toLowerCase().includes(searchValue) || value.toLowerCase().includes(searchValue)) &&
                !alreadyAutocompletedKeys.has(displayName.toLowerCase()) &&
                !alreadyAutocompletedKeys.has(value.toLowerCase()),
        )
        .map(({value, displayName}) => ({filterKey, text: displayName, autocompleteID: value, mapKey}));
}

/**
 * Computes autocomplete suggestions for the search router.
 *
 * Guards all expensive derived computations behind the autocomplete key so that
 * on initial open (empty query) none of the heavy data processing runs.
 */
function useAutocompleteSuggestions({
    autocompleteQueryValue,
    allCards = CONST.EMPTY_OBJECT,
    allFeeds,
    options,
    getReportByID,
    draftComments,
    isDefaultRoomsBetaEnabled,
    isTravelApprovalBetaEnabled,
    isBillPayBetaEnabled = false,
    countryCode,
    loginList,
    policies,
    visibleReportActionsData,
    reportAttributesDerived,
    currentUserAccountID,
    currentUserEmail,
    personalDetails,
    feedKeysWithCards,
    translate,
    autocompleteSubstitutions,
}: UseAutocompleteSuggestionsParams): AutocompleteItemData[] {
    const {localeCompare, dateFnsLocale, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const accountIDToName = useAccountIDToNameMap();
    const [allPolicyCategories] = useOnyx(ONYXKEYS.COLLECTION.POLICY_CATEGORIES);
    const [allRecentCategories] = useOnyx(ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES);
    const [recentCurrencyAutocompleteList] = useOnyx(ONYXKEYS.RECENTLY_USED_CURRENCIES);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [allPoliciesTags] = useOnyx(ONYXKEYS.COLLECTION.POLICY_TAGS);
    const [allRecentTags] = useOnyx(ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const sortedReportActionsData = useSortedReportActionsData();
    const sortedActions = sortedReportActionsData?.sortedActions;
    const transactionThreadIDs = sortedReportActionsData?.transactionThreadIDs;
    const lastActions = sortedReportActionsData?.lastActions;
    const {currencyList} = useCurrencyListState();
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});

    const parsedQuery = parseForAutocomplete(autocompleteQueryValue);
    const {autocomplete, ranges = []} = parsedQuery ?? {};
    const {policyFilter: typedPolicyFilter, selectedPolicyIDs} = getAutocompletePolicyData(autocompleteQueryValue, ranges, policies, autocompleteSubstitutions);
    const {exportedToFilterOptions} = useExportedToFilterOptions(typedPolicyFilter);

    let autocompleteKey = autocomplete?.key;
    let autocompleteValue = autocomplete?.value ?? '';

    if (!autocomplete && ranges.length > 0) {
        const lastRange = ranges.at(ranges.length - 1);
        if (lastRange && CONTINUATION_DETECTION_SEARCH_FILTER_KEYS.some((key) => key === lastRange.key)) {
            const afterLastRange = autocompleteQueryValue.substring(lastRange.start + lastRange.length);
            const continuationMatch = afterLastRange.match(/^\s+(\w+)/);

            if (continuationMatch) {
                autocompleteKey = lastRange.key;
                autocompleteValue = `${lastRange.value} ${continuationMatch[1]}`;
            }
        }
    }

    // The search parser applies repeated `type:` filters in order, so the last one decides the query type.
    const typeFilter = parsedQuery?.ranges?.findLast((range) => range.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE);
    const rawType = typeFilter?.value ?? CONST.SEARCH.DATA_TYPES.EXPENSE;
    // Syntax checks ignore case. Suggestion lookups keep the parser's exact spelling to preserve mixed-case results.
    const currentType = DATA_TYPE_BY_VALUE.get(rawType);
    const shouldReturnTripRooms = currentType === CONST.SEARCH.DATA_TYPES.TRIP && isTravelApprovalBetaEnabled;

    const isCategorySupported = !typeFilter || isSyntaxFilterSupported(CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY, rawType, shouldReturnTripRooms);
    const shouldLoadCategoryData =
        isCategorySupported && (autocompleteKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY || ranges.some((range) => range.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY));
    useLoadSearchCategoryData({shouldLoad: shouldLoadCategoryData});

    if (!autocompleteKey) {
        // Returns the same array reference on every render, so the consumer's `sections` memo stays valid and the list doesn't re-render.
        return getEmptyArray<AutocompleteItemData>();
    }

    // Only suppress unsupported filter suggestions when an explicit `type:` is present (bare filters like `in:` still suggest),
    // and allow root keys since `isSyntaxFilterSupported` only validates filter keys.
    if (typeFilter && !SYNTAX_ROOT_KEY_VALUES.has(autocompleteKey) && !isSyntaxFilterSupported(autocompleteKey, rawType, shouldReturnTripRooms)) {
        return getEmptyArray<AutocompleteItemData>();
    }

    const alreadyAutocompletedKeys = new Set(
        ranges
            .filter((range) => {
                return autocompleteKey && range.key === autocompleteKey;
            })
            .map((range) => range.value.toLowerCase()),
    );

    switch (autocompleteKey) {
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG: {
            const tagAutocompleteList = getAutocompleteTags(allPoliciesTags);
            const recentTagsAutocompleteList = getAutocompleteRecentTags(allRecentTags);
            const autocompleteList = autocompleteValue ? tagAutocompleteList : (recentTagsAutocompleteList ?? []);
            const filteredTags = autocompleteList
                .filter((tag) => getCleanedTagName(tag).toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(getCleanedTagName(tag).toLowerCase()))
                .sort()
                .slice(0, 10);

            return filteredTags.map((tagName) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TAG,
                text: getCleanedTagName(tagName),
                autocompleteID: tagName,
                mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY: {
            const categoryAutocompleteList = getAutocompleteCategories(allPolicyCategories);
            const recentCategoriesAutocompleteList = getAutocompleteRecentCategories(allRecentCategories);
            const autocompleteList = autocompleteValue ? categoryAutocompleteList : recentCategoriesAutocompleteList;
            const filteredCategories = autocompleteList
                .filter((category) => category?.toLowerCase()?.includes(autocompleteValue?.toLowerCase()) && !alreadyAutocompletedKeys.has(category?.toLowerCase()))
                .sort()
                .slice(0, 10);

            return filteredCategories.map((categoryName) => {
                const decodedCategoryName = getDecodedCategoryName(categoryName);
                return {
                    filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.CATEGORY,
                    text: decodedCategoryName,
                };
            });
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY: {
            const currencyAutocompleteList = Object.keys(currencyList).filter((currency) => !currencyList[currency]?.retired);
            const autocompleteList = autocompleteValue ? currencyAutocompleteList : (recentCurrencyAutocompleteList ?? []);
            const filteredCurrencies = autocompleteList
                .filter((currency) => currency.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(currency.toLowerCase()))
                .sort()
                .slice(0, 10);

            const friendlyKey = getUserFriendlyKey(autocompleteKey);
            return filteredCurrencies.map((currencyName) => ({
                filterKey: friendlyKey,
                text: currencyName,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE: {
            const taxRates = getAllTaxRates(policies);
            const taxAutocompleteList = getAutocompleteTaxList(taxRates);
            const filteredTaxRates = taxAutocompleteList
                .filter((tax) => tax.taxRateName.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(tax.taxRateName.toLowerCase()))
                .sort()
                .slice(0, 10);

            return filteredTaxRates.map((tax) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TAX_RATE,
                text: tax.taxRateName,
                autocompleteID: tax.taxRateIds.join(','),
                mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TO:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PAYER:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTER: {
            // Soft-exclude Expensify-team logins (current and former AMs/Guides) from user filter suggestions. Users can still type any email manually because the search bar accepts free text.
            const memberExclusions = getExpensifyTeamExclusions(personalDetails, policies, currentUserEmail);

            const participants = getSearchOptions({
                dateFnsLocale,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                options,
                draftComments,
                isDefaultRoomsBetaEnabled,
                isUsedInChatFinder: true,
                includeReadOnly: true,
                searchQuery: autocompleteValue,
                maxResults: 10,
                includeUserToInvite: false,
                includeRecentReports: false,
                includeCurrentUser: true,
                countryCode,
                loginList,
                shouldShowGBR: true,
                visibleReportActionsData,
                policyCollection: policies,
                currentUserAccountID,
                currentUserEmail,
                personalDetails,
                reportAttributesDerived,
                currentUserLogin: currentUserEmail,
                sortedActions,
                transactionThreadIDs,
                lastActions,
                localeCompare,
                formatPhoneNumber,
                conciergeReportID,
                excludeFromSuggestionsOnly: memberExclusions,
                allPolicyTags: allPoliciesTags,
                isTrackIntentUser,
                translate,
                getReportByID,
                rules,
                accountIDToName,
                bankAccountList,
            }).options.personalDetails.filter((participant) => participant.text && !alreadyAutocompletedKeys.has(participant.text.toLowerCase()));

            return participants.map((participant) => ({
                filterKey: getUserFriendlyKey(autocompleteKey),
                text: participant.login === currentUserEmail ? CONST.SEARCH.ME : (participant.text ?? ''),
                autocompleteID: String(participant.accountID),
                mapKey: autocompleteKey,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.IN: {
            // `in:` only works for types that support it (chat, task). A bare `in:` with no explicit type resolves to `type:chat`, so keep suggesting in that case.
            if (typeFilter && (!currentType || !isFilterSupported(CONST.SEARCH.SYNTAX_FILTER_KEYS.IN, currentType))) {
                return getEmptyArray<AutocompleteItemData>();
            }

            // If autocompleteValue is empty or just whitespace and we have already completed keys,
            // return empty array to hide suggestion list (consistent with group-by behavior)
            if (!autocompleteValue.trim() && alreadyAutocompletedKeys.size > 0) {
                return [];
            }

            const filteredReports = getSearchOptions({
                dateFnsLocale,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                options,
                draftComments,
                isDefaultRoomsBetaEnabled,
                isUsedInChatFinder: true,
                includeReadOnly: true,
                searchQuery: autocompleteValue,
                maxResults: 10,
                includeUserToInvite: false,
                includeRecentReports: true,
                includeCurrentUser: false,
                countryCode,
                loginList,
                shouldShowGBR: true,
                visibleReportActionsData,
                policyCollection: policies,
                currentUserAccountID,
                currentUserEmail,
                personalDetails,
                reportAttributesDerived,
                currentUserLogin: currentUserEmail,
                sortedActions,
                transactionThreadIDs,
                lastActions,
                localeCompare,
                formatPhoneNumber,
                conciergeReportID,
                allPolicyTags: allPoliciesTags,
                isTrackIntentUser,
                translate,
                getReportByID,
                rules,
                accountIDToName,
                bankAccountList,
            }).options.recentReports.filter((chat) => {
                if (!chat.text) {
                    return false;
                }
                return !alreadyAutocompletedKeys.has(chat.text.toLowerCase());
            });

            return filteredReports.map((chat) => {
                // For reports owned by a workspace (rooms, policy expense chats, etc.) the first icon is the workspace
                // avatar. We surface it on the row so identically named rooms (e.g. #admins) in different workspaces can
                // be told apart. DMs/groups have an avatar-type first icon, so they naturally get no workspace icon.
                const firstIcon = chat.icons?.at(0);
                return {
                    filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.IN,
                    text: chat.text ?? '',
                    autocompleteID: chat.reportID,
                    mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.IN,
                    workspaceIcon: firstIcon?.type === CONST.ICON_TYPE_WORKSPACE ? firstIcon : undefined,
                };
            });
        }
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE: {
            const lowerAutocompleteValue = autocompleteValue.toLowerCase();
            const filteredTypes = DATA_TYPE_VALUES.filter(
                (type) =>
                    (isBillPayBetaEnabled || type !== CONST.SEARCH.DATA_TYPES.BILL) &&
                    type.toLowerCase().includes(lowerAutocompleteValue) &&
                    !alreadyAutocompletedKeys.has(type.toLowerCase()),
            ).sort();

            return filteredTypes.map((type) => ({filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TYPE, text: type}));
        }
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY: {
            const groupByAutocompleteList = (() => {
                switch (currentType) {
                    case CONST.SEARCH.DATA_TYPES.EXPENSE:
                    case CONST.SEARCH.DATA_TYPES.INVOICE:
                        return GROUP_BY_FRIENDLY_VALUES;
                    case CONST.SEARCH.DATA_TYPES.TRIP:
                        return isTravelApprovalBetaEnabled ? [] : GROUP_BY_FRIENDLY_VALUES;
                    default:
                        return [];
                }
            })();
            const shouldShowViolationGroupBy = getHasOptionAvailability(policies).shouldShowViolations;
            const filteredGroupBy = groupByAutocompleteList.filter(
                (groupByValue) =>
                    (groupByValue !== VIOLATION_GROUP_BY_FRIENDLY_VALUE || shouldShowViolationGroupBy) &&
                    groupByValue.toLowerCase().includes(autocompleteValue.toLowerCase()) &&
                    !alreadyAutocompletedKeys.has(groupByValue.toLowerCase()),
            );
            return filteredGroupBy.map((groupByValue) => ({filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.GROUP_BY, text: groupByValue}));
        }
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW: {
            const filteredViews = VIEW_FRIENDLY_VALUES.filter(
                (viewValue) => viewValue.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(viewValue.toLowerCase()),
            );
            return filteredViews.map((viewValue) => ({filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.VIEW, text: viewValue}));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS: {
            const statusAutocompleteList = (() => {
                let suggestedStatuses;
                switch (currentType) {
                    case CONST.SEARCH.DATA_TYPES.EXPENSE:
                        suggestedStatuses = EXPENSE_STATUS_VALUES;
                        break;
                    case CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT:
                        suggestedStatuses = EXPENSE_REPORT_STATUS_VALUES;
                        break;
                    case CONST.SEARCH.DATA_TYPES.INVOICE:
                        suggestedStatuses = INVOICE_STATUS_VALUES;
                        break;
                    case CONST.SEARCH.DATA_TYPES.TRIP:
                        suggestedStatuses = isTravelApprovalBetaEnabled ? TRIP_ROOM_STATUS_VALUES : TRIP_STATUS_VALUES;
                        break;
                    case CONST.SEARCH.DATA_TYPES.TASK:
                        suggestedStatuses = TASK_STATUS_VALUES;
                        break;
                    default:
                        suggestedStatuses = DEFAULT_STATUS_VALUES;
                }
                return suggestedStatuses.map(getUserFriendlyValue);
            })();
            const filteredStatuses = statusAutocompleteList
                .filter((status) => status.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(status))
                .sort()
                .slice(0, 10);

            return filteredStatuses.map((status) => ({filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.STATUS, text: status}));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE: {
            const filteredExpenseTypes = EXPENSE_TYPE_FRIENDLY_VALUES.filter(
                (expenseType) => expenseType.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(expenseType),
            ).sort();

            return filteredExpenseTypes.map((expenseType) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.EXPENSE_TYPE,
                text: expenseType,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE: {
            const filteredReceiptTypes = RECEIPT_TYPE_FRIENDLY_VALUES.filter(
                (receiptType) => receiptType.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(receiptType),
            ).sort();

            return filteredReceiptTypes.map((receiptType) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.RECEIPT_TYPE,
                text: receiptType,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION: {
            if (!getHasOptionAvailability(policies).shouldShowViolations) {
                return getEmptyArray<AutocompleteItemData>();
            }

            const getViolationName = (violationName: string) => getViolationDisplayName(violationName, translate);
            const violationNamesInOrder = [...VIOLATION_FILTER_VALUES].sort((first, second) => localeCompare(getViolationName(first), getViolationName(second)));
            return getNamedValueSuggestions(
                violationNamesInOrder,
                getViolationName,
                CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.VIOLATION,
                CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION,
                autocompleteValue,
                alreadyAutocompletedKeys,
            );
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE: {
            return getNamedValueSuggestions(
                TRAVEL_TYPE_VALUES,
                (travelType) => getTravelTypeDisplayName(travelType, translate),
                CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TRAVEL_TYPE,
                CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE,
                autocompleteValue,
                alreadyAutocompletedKeys,
            );
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM: {
            return getNamedValueSuggestions(
                TRAVEL_PLATFORM_VALUES,
                (travelPlatform) => getTravelPlatformDisplayName(travelPlatform, translate),
                CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TRAVEL_PLATFORM,
                CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM,
                autocompleteValue,
                alreadyAutocompletedKeys,
            );
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS: {
            const filteredTransactionStatuses = TRANSACTION_STATUS_FRIENDLY_VALUES.filter(
                (transactionStatus) => transactionStatus.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(transactionStatus),
            ).sort();

            return filteredTransactionStatuses.map((transactionStatus) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.TRANSACTION_STATUS,
                text: transactionStatus,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE: {
            const filteredWithdrawalTypes = WITHDRAWAL_TYPE_VALUES.filter(
                (withdrawalType) => withdrawalType.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(withdrawalType),
            ).sort();

            return filteredWithdrawalTypes.map((withdrawalType) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.WITHDRAWAL_TYPE,
                text: withdrawalType,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS: {
            const filteredWithdrawalStatuses = WITHDRAWAL_STATUS_VALUES.filter(
                (withdrawalStatus) => withdrawalStatus.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(withdrawalStatus),
            ).sort();

            return filteredWithdrawalStatuses.map((withdrawalStatus) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.WITHDRAWAL_STATUS,
                text: withdrawalStatus,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS: {
            const filteredPaidStatuses = PAID_STATUS_VALUES.filter((paidStatus) => paidStatus.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(paidStatus)).sort();

            return filteredPaidStatuses.map((paidStatus) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.PAID_STATUS,
                text: paidStatus,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE: {
            const searchValue = autocompleteValue.toLowerCase();
            const filteredApprovalChanges = APPROVAL_CHANGE_VALUES.filter((approvalChange) => approvalChange.includes(searchValue) && !alreadyAutocompletedKeys.has(approvalChange)).sort();

            return filteredApprovalChanges.map((approvalChange) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.APPROVAL_CHANGE,
                text: approvalChange,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE: {
            const searchValue = autocompleteValue.toLowerCase();
            const filteredApprovalTypes = APPROVAL_TYPE_VALUES.filter((approvalType) => approvalType.includes(searchValue) && !alreadyAutocompletedKeys.has(approvalType)).sort();

            return filteredApprovalTypes.map((approvalType) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.APPROVAL_TYPE,
                text: approvalType,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED: {
            // We don't want to show the "Expensify Card" feeds in the autocomplete suggestion list as they don't have real "Statements"
            // Thus passing an empty object to the `allCards` parameter.
            const feedAutoCompleteList = Object.values(getCardFeedsForDisplay(allFeeds, {}, translate, feedKeysWithCards));
            const filteredFeeds = feedAutoCompleteList
                .filter((feed) => feed.name.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(feed.name.toLowerCase()))
                .sort()
                .slice(0, 10);
            return filteredFeeds.map((feed) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.FEED,
                text: feed.name,
                autocompleteID: feed.id,
                mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID: {
            const cardAutocompleteList = Object.values(allCards);
            const filteredCards = cardAutocompleteList
                .filter((card) => isCard(card) && !isCardHiddenFromSearch(card))
                .filter(
                    (card) =>
                        (card.bank.toLowerCase().includes(autocompleteValue.toLowerCase()) || card.lastFourPAN?.includes(autocompleteValue)) &&
                        !alreadyAutocompletedKeys.has(getCardDescription(card, translate).toLowerCase()),
                )
                .sort()
                .slice(0, 10);

            return filteredCards.map((card) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.CARD_ID,
                text: getCardDescription(card, translate),
                autocompleteID: card.cardID.toString(),
                mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT: {
            const bankAccountSuggestions: Array<{id: string; label: string; accountNumber: string}> = [];
            for (const bankAccount of Object.values(bankAccountList ?? {})) {
                const bankAccountID = bankAccount?.accountData?.bankAccountID;
                if (!bankAccountID) {
                    continue;
                }
                if (!isFilterableBankAccount(bankAccount)) {
                    continue;
                }
                const accountNumber = bankAccount?.accountData?.accountNumber ?? '';
                const label = getBankAccountSearchLabel(bankAccount);
                bankAccountSuggestions.push({id: bankAccountID.toString(), label, accountNumber});
            }
            const filteredBankAccounts = bankAccountSuggestions
                .filter(
                    (item) =>
                        (item.label.toLowerCase().includes(autocompleteValue.toLowerCase()) || item.accountNumber.includes(autocompleteValue)) &&
                        !alreadyAutocompletedKeys.has(item.label.toLowerCase()),
                )
                .sort((a, b) => localeCompare(a.label, b.label))
                .slice(0, 10);

            return filteredBankAccounts.map((item) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.BANK_ACCOUNT,
                text: item.label,
                autocompleteID: item.id,
                mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD: {
            const filteredValues = BOOLEAN_VALUES.filter((value) => value.includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(value)).sort();

            return filteredValues.map((value) => ({
                filterKey: autocompleteKey,
                text: value,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID: {
            // Intentionally scoped to POLICY_ID for this fix: workspace names can collide while policy IDs remain unique.
            // Other filters currently continue to use value-based exclusion.
            const workspaceList: Array<{id: string; name: string}> = [];
            for (const singlePolicy of Object.values(policies)) {
                if (!singlePolicy || singlePolicy.isJoinRequestPending || !shouldShowPolicy(singlePolicy, false, currentUserEmail, true)) {
                    continue;
                }
                workspaceList.push({id: singlePolicy.id, name: singlePolicy.name ?? ''});
            }
            const alreadySelectedPolicyIds = autocompleteSubstitutions && new Set(selectedPolicyIDs);

            const filteredPolicies = workspaceList
                .filter((workspace) => {
                    const matchesSearch = workspace.name.toLowerCase().includes(autocompleteValue.toLowerCase());
                    if (alreadySelectedPolicyIds?.size) {
                        return matchesSearch && !alreadySelectedPolicyIds.has(workspace.id);
                    }
                    return matchesSearch && !alreadyAutocompletedKeys.has(workspace.name.toLowerCase());
                })
                .sort()
                .slice(0, 10);

            return filteredPolicies.map((workspace) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.POLICY_ID,
                text: workspace.name,
                autocompleteID: workspace.id,
                mapKey: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION: {
            const filteredActionTypes = ACTION_FILTER_VALUES.filter((actionType) => {
                return actionType.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(actionType.toLowerCase());
            });

            return filteredActionTypes.map((action) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.ACTION,
                text: action,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS: {
            // Use {} while policies load so every has: option does not flash before the collection arrives.
            const hasAutocompleteList = currentType
                ? getHasOptions(translate, currentType, {
                      policies: policies ?? {},
                  })
                : [];
            const filteredHasValues = hasAutocompleteList.filter((hasValue) => {
                return hasValue.value.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(hasValue.value.toLowerCase());
            });

            return filteredHasValues.map((hasValue) => ({
                filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.HAS,
                text: hasValue.value,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.IS: {
            const isAutocompleteList = (() => {
                switch (currentType) {
                    case CONST.SEARCH.DATA_TYPES.CHAT:
                        return IS_VALUES_LIST;
                    default:
                        return [];
                }
            })();
            const filteredIsValues = isAutocompleteList.filter((isValue) => {
                return isValue.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(isValue.toLowerCase());
            });

            return filteredIsValues.map((isValue) => ({filterKey: CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.IS, text: isValue}));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO: {
            const isTemplateFilter = autocompleteKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE;
            const selectedExports = new Set(
                ranges
                    .filter((range) => range.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO || range.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE)
                    .map((range) => getExportedToPickerValue(range.value, range.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE).toLowerCase()),
            );
            const filteredExportedTo = exportedToFilterOptions
                .filter((value) => !isTemplateFilter || value.startsWith(EXPORT_TEMPLATE_SEARCH_PREFIX))
                .filter((value) => {
                    const lowerValue = value.toLowerCase();
                    return getExportedToDisplayName(value).toLowerCase().includes(autocompleteValue.toLowerCase()) && !selectedExports.has(lowerValue);
                })
                .sort()
                .slice(0, 10);
            return filteredExportedTo.map((value) => ({
                filterKey: isTemplateFilter ? CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.EXPORTED_TO_TEMPLATE : CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.EXPORTED_TO,
                text: isTemplateFilter ? getExportedToDisplayName(value) : value,
                mapKey: isTemplateFilter ? CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE : CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO,
            }));
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.POSTED: {
            const filteredDatePresets = getDatePresets(autocompleteKey, true)
                .filter((datePreset) => datePreset.toLowerCase().includes(autocompleteValue.toLowerCase()) && !alreadyAutocompletedKeys.has(datePreset.toLowerCase()))
                .sort()
                .slice(0, 10);
            return filteredDatePresets.map((datePreset) => ({filterKey: getUserFriendlyKey(autocompleteKey), text: datePreset}));
        }
        default: {
            return [];
        }
    }
}

export default useAutocompleteSuggestions;
