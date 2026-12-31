import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {TextInputFilterContentProps} from '@components/Search/FilterComponents/AdvancedFilters/TextInputFilterContent';
import type {ListFilterContentProps} from '@components/Search/FilterComponents/ListFilterContent';
import type {
    ASTNode,
    Filter,
    QueryFilter,
    QueryFilters,
    RawQueryFilter,
    ReportFieldDateKey,
    ReportFieldNegatedKey,
    ReportFieldTextKey,
    SearchAmountFilterKeys,
    SearchDateFilterKeys,
    SearchDateKey,
    SearchDatePreset,
    SearchFilterKey,
    SearchFooterCount,
    SearchFooterTotal,
    SearchGroupBy,
    SearchQueryJSON,
    SearchQueryString,
    SearchQueryTextKey,
    SearchSortBy,
    SearchWithdrawalType,
    SelectedTransactions,
    SyntaxFilterKey,
    UserFriendlyKey,
} from '@components/Search/types';

import type {FeedKeysWithAssignedCards} from '@hooks/useFeedKeysWithAssignedCards';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import NAVIGATORS from '@src/NAVIGATORS';
import type {OnyxCollectionKey, OnyxCollectionValuesMapping} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import FILTER_KEYS, {ALLOWED_TYPE_FILTERS, AMOUNT_FILTER_KEYS, DATE_FILTER_KEYS, NEGATABLE_FILTERS} from '@src/types/form/SearchAdvancedFiltersForm';
import type {
    ExpenseTypeValue,
    HasFilterValue,
    HasFilterValues,
    IsFilterValue,
    MerchantMatchType,
    ReceiptTypeValue,
    TransactionStatusValue,
    SearchAdvancedFiltersKey,
} from '@src/types/form/SearchAdvancedFiltersForm';
import type * as OnyxTypes from '@src/types/onyx';
import type {SearchDataTypes, SearchResultDataType, SearchResultsInfo} from '@src/types/onyx/SearchResults';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {NullishDeep, OnyxCollection, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {
    addDays,
    endOfMonth,
    endOfQuarter,
    endOfWeek,
    endOfYear,
    format,
    parse,
    startOfMonth,
    startOfQuarter,
    startOfWeek,
    startOfYear,
    subDays,
    subMonths,
    subQuarters,
    subWeeks,
    subYears,
} from 'date-fns';
import cloneDeep from 'lodash/cloneDeep';
import Onyx from 'react-native-onyx';

import type {SearchFullscreenNavigatorParamList} from './Navigation/types';
import type {SearchKey} from './SearchKeyUtils';

import {EXPORT_TEMPLATE_SEARCH_PREFIX, getExportedToDisplayName, getExportedToPickerValue, getStandardExportTemplateDisplayName} from './AccountingUtils';
import {getBankAccountSearchLabel, isBankAccountPartiallySetup} from './BankAccountUtils';
import {getCardFeedsForDisplay} from './CardFeedUtils';
import {getCardDescription} from './CardUtils';
import getCollator from './CollatorUtils';
import {convertToBackendAmount, convertToFrontendAmountAsInteger} from './CurrencyUtils';
import DateUtils from './DateUtils';
import isSyntaxFilterSupported from './isSyntaxFilterSupported';
import Log from './Log';
import {validateAmount} from './MoneyRequestUtils';
import {getPreservedNavigatorState} from './Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import navigationRef from './Navigation/navigationRef';
import {getObjectKeys, hasKey, isRecord} from './ObjectUtils';
import {temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {getCleanedTagName, getValidConnectedIntegration} from './PolicyUtils';
import {getReportName} from './ReportNameUtils';
import {parseAmountFilterValue, supportsAmountFilterCurrency} from './SearchAmountFilterUtils';
import {getCustomColumns, getSortByForColumn, isColumnAvailableForViolationFilter, isCustomColumn, isReportFieldColumn} from './SearchColumnsUtils';
import {TODO_SEARCH_KEYS} from './SearchKeyUtils';
import {parse as parseSearchQuery} from './SearchParser/searchParser';
import {getPinnedColumns, getPinsOnSavedColumns} from './SearchPinnedColumnsUtils';
import {getExcludedViolationsSegment, getSearchBoxReportReferences, isKeywordReadAsReportID, sanitizeFilterValue, sanitizeSearchValue, sanitizeTagParentValue} from './SearchQueryValueUtils';
import {getTravelPlatformDisplayName, getTravelTypeDisplayName, isTravelPlatformValue, isTravelTypeValue, normalizeTravelPlatformValue, normalizeTravelTypeValue} from './SearchTravelUtils';
import StringUtils from './StringUtils';
import {hashText} from './UserUtils';
import {isValidDate} from './ValidationUtils';

type SearchRootParams = SearchFullscreenNavigatorParamList[typeof SCREENS.SEARCH.ROOT];
type NavigationRouteLike = {
    /** Unique React Navigation route identifier. */
    key?: string;
    /** Screen name as registered in the navigator. */
    name?: string;
    /** Screen-specific params passed to the route. */
    params?: Record<string, unknown>;
    /** Nested navigator state, if this route is itself a navigator. */
    state?: unknown;
};

/**
 * The outcome for one tab navigator that has Search state. `params` is `undefined` when its Search navigator is
 * mounted but has no usable root route params. Wrapping it lets that "resolved, but empty" outcome be told apart
 * from a tab navigator with no Search state at all, which returns no resolution so the walk keeps going.
 */
type TabNavigatorSearchResolution = {params: SearchRootParams | undefined};

// This map contains chars that match each operator
const operatorToCharMap = {
    [CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO]: ':' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS]: '*:' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.NOT_CONTAINS]: '*:' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN]: '<' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO]: '<=' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN]: '>' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO]: '>=' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.AND]: ',' as const,
    [CONST.SEARCH.SYNTAX_OPERATORS.OR]: ' ' as const,
};
const EXPLICIT_EQUAL_TO_OPERATOR = '=' as const;

const DEFAULT_MERCHANT_OPERATOR = CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS;

function getMerchantOperator(operator: MerchantMatchType | undefined): MerchantMatchType {
    return operator ?? DEFAULT_MERCHANT_OPERATOR;
}

/**
 * Builds the Merchant part of the query. The form has one Merchant field, so a changed condition updates every Merchant clause from flatFilters.
 */
function buildMerchantFilterQuery(
    value: string,
    prefix: string,
    isNegated: boolean,
    isMerchantNegated: boolean,
    merchantOperator: MerchantMatchType | undefined,
    flatFilters: QueryFilters | undefined,
): string {
    const merchantFilters = flatFilters?.filter((filter) => filter.key === FILTER_KEYS.MERCHANT) ?? [];
    const positiveMerchantFilters = merchantFilters.filter((filter) => !filter.filters.some((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO));
    const negativeMerchantFilters = merchantFilters.filter((filter) => filter.filters.some((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO));
    const wasMerchantNegated = negativeMerchantFilters.length > 0;
    const hasMerchantNegationChanged = wasMerchantNegated !== isMerchantNegated;
    const lastVisibleMerchantFilter = (wasMerchantNegated ? negativeMerchantFilters : positiveMerchantFilters).at(-1);
    const selectedMerchantOperator = getMerchantOperator(merchantOperator);
    const originalMerchantFilters = isNegated ? negativeMerchantFilters : positiveMerchantFilters;
    const lastMerchantFilter = hasMerchantNegationChanged ? lastVisibleMerchantFilter : originalMerchantFilters.at(-1);
    const isMerchantValueUnchanged = value === lastMerchantFilter?.filters.map((item) => item.value.toString()).join(',');
    if (lastMerchantFilter && isMerchantValueUnchanged) {
        const currentMerchantOperator = positiveMerchantFilters.at(-1)?.filters.some((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO)
            ? CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO
            : DEFAULT_MERCHANT_OPERATOR;
        const hasMerchantOperatorChanged = !isMerchantNegated && selectedMerchantOperator !== currentMerchantOperator;
        const hasMerchantConditionChanged = hasMerchantNegationChanged || hasMerchantOperatorChanged;
        const filtersToUpdate = hasMerchantConditionChanged ? merchantFilters : originalMerchantFilters;
        const updatedOperator = isNegated ? CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO : selectedMerchantOperator;
        // The single field cannot represent every clause or distinguish lists from names containing commas.
        const merchantClauses = filtersToUpdate.map((filter) => {
            const clauseFilters = hasMerchantConditionChanged ? filter.filters.map((item) => ({...item, operator: updatedOperator})) : filter.filters;
            return buildFilterValuesString(FILTER_KEYS.MERCHANT, clauseFilters).trim();
        });
        // Different operators can become identical clauses after the change.
        return [...new Set(merchantClauses)].join(' ');
    }

    let operator: ValueOf<typeof operatorToCharMap> | typeof EXPLICIT_EQUAL_TO_OPERATOR = operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO];
    if (!isNegated) {
        operator = selectedMerchantOperator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO ? EXPLICIT_EQUAL_TO_OPERATOR : operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS];
    }
    return `${prefix}${CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT}${operator}${sanitizeFilterValue(value)}`;
}

// Pre-computed validation Sets for buildFilterFormValuesFromQuery (avoids recreating per filter iteration)
const VALID_EXPENSE_TYPES = new Set<string>(Object.values(CONST.SEARCH.TRANSACTION_TYPE));
const VALID_RECEIPT_TYPES = new Set<string>(Object.values(CONST.SEARCH.RECEIPT_TYPE));
const VALID_VIOLATION_NAMES = new Set<string>(Object.values(CONST.VIOLATIONS));

// Search, Insights and the CSV export skip the cash expense notice that only Classic records, so violation filter skips it too.
// customRules and ruleViolation belong to the new rules engine, so they're left out until it ships with clearer names.
const EXCLUDED_VIOLATION_FILTER_VALUES = new Set<string>([CONST.VIOLATIONS.CASH_EXPENSE_WITH_NO_RECEIPT, CONST.VIOLATIONS.CUSTOM_RULES, CONST.VIOLATIONS.RULE_VIOLATION]);
const VIOLATION_FILTER_VALUES: OnyxTypes.ViolationName[] = Object.values(CONST.VIOLATIONS).filter((name) => !EXCLUDED_VIOLATION_FILTER_VALUES.has(name));

function isViolationName(name: string): name is OnyxTypes.ViolationName {
    return VALID_VIOLATION_NAMES.has(name);
}

/**
 * Returns the display label for a violation name.
 * Falls back to the raw identifier when no short-name translation exists.
 */
function getViolationDisplayName(violationName: string, translate: LocalizedTranslate): string {
    return isViolationName(violationName) ? translate(`violations.shortName.${violationName}`) : violationName;
}
const VALID_TRANSACTION_STATUSES = new Set<string>(Object.values(CONST.SEARCH.TRANSACTION_STATUS));
function mapFilterValue(filterValue: string | string[], mapValue: (value: string) => string): string | string[] {
    return typeof filterValue === 'string' ? mapValue(filterValue) : filterValue.map(mapValue);
}
const VALID_HAS_TYPES = new Set<string>(Object.values(CONST.SEARCH.HAS_VALUES));
const VALID_IS_TYPES = new Set<string>(Object.values(CONST.SEARCH.IS_VALUES));
const VALID_WITHDRAWAL_TYPES = new Set<string>(Object.values(CONST.SEARCH.WITHDRAWAL_TYPE));
const VALID_WITHDRAWAL_STATUSES = new Set<string>(Object.values(CONST.SEARCH.SETTLEMENT_STATUS));
const VALID_PAID_STATUSES = new Set<string>(Object.values(CONST.SEARCH.PAID_STATUS));
const VALID_APPROVAL_CHANGES = new Set<string>(Object.values(CONST.SEARCH.APPROVAL_CHANGE));
const VALID_FOOTER_COUNTS = new Set<string>(Object.values(CONST.SEARCH.FOOTER_COUNT));
const VALID_FOOTER_TOTALS = new Set<string>(Object.values(CONST.SEARCH.FOOTER_TOTAL));
const FOOTER_FILTER_KEYS = new Set<SearchFilterKey>([
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY,
]);
// Report workflow changes can affect these filters without changing a transaction.
const WORKFLOW_FILTER_KEYS = new Set<SearchFilterKey>([
    CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_SUBMISSION,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTED,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVED,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED_UNRESOLVED,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,
]);
const SERVER_MATCHED_FILTER_KEYS = new Set<SearchFilterKey>([CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED_UNRESOLVED, CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD]);
const VIOLATION_HAS_VALUES = [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION, CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION] as const;

function isFooterCount(value: string): value is SearchFooterCount {
    return VALID_FOOTER_COUNTS.has(value);
}

function isFooterTotal(value: string): value is SearchFooterTotal {
    return VALID_FOOTER_TOTALS.has(value);
}

const VALID_GROUP_BYS = new Set<string>(Object.values(CONST.SEARCH.GROUP_BY));
const SEARCH_TYPES_SUPPORTING_GROUP_BY = new Set<string>([CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.INVOICE, CONST.SEARCH.DATA_TYPES.TRIP]);
const SEARCH_TYPES_REJECTING_UNREPORTED_REPORT_ID = new Set<string>([CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.INVOICE]);

/** Group-bys only Insights queries use, because the Search command doesn't return data for them */
const INSIGHTS_ONLY_GROUP_BYS = new Set<string>([CONST.SEARCH.GROUP_BY.PAID_BY, CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE, CONST.SEARCH.GROUP_BY.HANDLED_BY]);

function isGroupBySupportedBySearch(groupBy: string | undefined): boolean {
    return !groupBy || !INSIGHTS_ONLY_GROUP_BYS.has(groupBy);
}

function isSearchGroupBy(value: string): value is SearchGroupBy {
    return VALID_GROUP_BYS.has(value);
}

function getValidGroupBy(groupBy: string | undefined): SearchGroupBy | undefined {
    // Insights-only group-bys are treated like unknown values because Search can't group by them
    return groupBy && isGroupBySupportedBySearch(groupBy) && isSearchGroupBy(groupBy) ? groupBy : undefined;
}

/**
 * Whether the table on screen can still sort and edit its columns for the search the user is on. While a new search loads, the page keeps
 * the previous results on screen. When the new search has another type, grouping or view, its table has other columns and sort options,
 * so the column actions of the table on screen don't apply.
 */
function canEditShownSearchTable(shownQueryJSON: Readonly<SearchQueryJSON>, currentSearchQueryJSON: Readonly<SearchQueryJSON>): boolean {
    return (
        shownQueryJSON.type === currentSearchQueryJSON.type &&
        getValidGroupBy(shownQueryJSON.groupBy) === getValidGroupBy(currentSearchQueryJSON.groupBy) &&
        shownQueryJSON.view === currentSearchQueryJSON.view
    );
}

const SYNTAX_FILTER_KEY_VALUES = Object.values(CONST.SEARCH.SYNTAX_FILTER_KEYS);

// Create reverse lookup maps for O(1) performance
const createKeyToUserFriendlyMap = () => {
    const map = new Map<string, UserFriendlyKey>();

    // Map SYNTAX_FILTER_KEYS values to their user-friendly names
    for (const [keyName, keyValue] of Object.entries(CONST.SEARCH.SYNTAX_FILTER_KEYS)) {
        if (!hasKey(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS, keyName)) {
            continue;
        }
        map.set(keyValue, CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS[keyName]);
    }

    // Map SYNTAX_ROOT_KEYS values to their user-friendly names
    for (const [keyName, keyValue] of Object.entries(CONST.SEARCH.SYNTAX_ROOT_KEYS)) {
        if (!hasKey(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS, keyName)) {
            continue;
        }
        map.set(keyValue, CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS[keyName]);
    }

    return map;
};

// Create the maps once at module initialization for performance
const keyToUserFriendlyMap = createKeyToUserFriendlyMap();

/**
 * Lookup a key in the keyToUserFriendlyMap and return the user-friendly key.
 *
 * @example
 * getUserFriendlyKey("taxRate") // returns "tax-rate"
 */
function getUserFriendlyKey(
    keyName: SearchFilterKey | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT,
): SearchQueryTextKey {
    const isReportField = keyName.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX);

    if (isReportField) {
        return `${CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.REPORT_FIELD}${keyName.slice(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX.length)}`;
    }

    return keyToUserFriendlyMap.get(keyName) ?? keyName;
}

/** Checks whether a value has a user-friendly spelling, ignoring inherited keys like `constructor` */
function isUserFriendlyValueKey(value: string): value is keyof typeof CONST.SEARCH.SEARCH_USER_FRIENDLY_VALUES_MAP {
    return Object.hasOwn(CONST.SEARCH.SEARCH_USER_FRIENDLY_VALUES_MAP, value);
}

/**
 * Converts a filter value from backend value to user friendly display text.
 *
 * @example
 * getUserFriendlyValues("perDiem") // returns "per-diem"
 */
function getUserFriendlyValue(value: string): string {
    return isUserFriendlyValueKey(value) ? CONST.SEARCH.SEARCH_USER_FRIENDLY_VALUES_MAP[value] : value;
}

const userFriendlyValuesByKey = new Map(Object.entries(CONST.SEARCH.SEARCH_USER_FRIENDLY_VALUES_BY_KEY).map(([key, values]) => [key, new Set(values)]));

/** Converts a value to its user-friendly spelling only for keys that read that spelling back, so a merchant named `drafts` stays `drafts` */
function getUserFriendlyValueForKey(key: string, value: string): string {
    return userFriendlyValuesByKey.get(key)?.has(value) ? getUserFriendlyValue(value) : value;
}

function sanitizeSearchValuePreservingEscapes(str: string) {
    let escaped = '';

    for (let index = 0; index < str.length; index++) {
        const char = str.at(index) ?? '';
        if (char !== '\\') {
            escaped += /["“”]/.test(char) ? `\\${char}` : char;
            continue;
        }

        let nextIndex = index;
        while (str.at(nextIndex) === '\\') {
            nextIndex++;
        }

        const backslashCount = nextIndex - index;
        const nextChar = str.at(nextIndex);
        if (nextChar === ',') {
            escaped += `${'\\'.repeat(backslashCount)}${nextChar}`;
            index = nextIndex;
            continue;
        }

        if (nextChar && /["“”]/.test(nextChar)) {
            escaped += `${'\\'.repeat(backslashCount + (backslashCount % 2 === 0 ? 1 : 0))}${nextChar}`;
            index = nextIndex;
            continue;
        }

        escaped += '\\'.repeat(backslashCount + (backslashCount % 2));
        index = nextIndex - 1;
    }

    if (escaped.includes(' ') || escaped.includes(`\xA0`) || escaped.includes(',')) {
        return `"${escaped}"`;
    }

    return escaped;
}

const syntaxKeyPattern = `-?(?:${Object.values(CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS).join('|')}|report-?field(?:-[^\\s:><=]+)+)`;
const syntaxOperatorPattern = '\\*?:|[<>]=?|=';
const syntaxValuePattern = '"(?:\\\\.|[^"\\\\])*"|[^\\s]+';
const syntaxSpanRegex = new RegExp(`(^|\\s)(${syntaxKeyPattern})\\s*(${syntaxOperatorPattern})\\s*(${syntaxValuePattern})`, 'gi');
const syntaxWithoutValueRegex = new RegExp(`^${syntaxKeyPattern}\\s*(?:${syntaxOperatorPattern})$`, 'i');

function quoteSyntaxSpans(segment: string) {
    return segment.replace(syntaxSpanRegex, (match: string, prefix: string) => {
        const syntaxValue = match.slice(prefix.length).trim();
        const sanitizedSyntaxValue = sanitizeSearchValuePreservingEscapes(syntaxValue);
        return `${prefix}${sanitizedSyntaxValue.startsWith('"') ? sanitizedSyntaxValue : `"${sanitizedSyntaxValue}"`}`;
    });
}

function isEscaped(str: string, index: number) {
    let backslashCount = 0;
    for (let i = index - 1; i >= 0 && str.at(i) === '\\'; i--) {
        backslashCount++;
    }
    return backslashCount % 2 === 1;
}

function isQuoteChar(char: string | undefined) {
    return char === '"' || char === '“' || char === '”';
}

function isCompleteQuotedValue(str: string) {
    return isQuoteChar(str.at(0)) && str.length > 1 && isQuoteChar(str.at(-1)) && !isEscaped(str, str.length - 1);
}

function hasUnescapedQuote(str: string) {
    for (let index = 0; index < str.length; index++) {
        if (isQuoteChar(str.at(index)) && !isEscaped(str, index)) {
            return true;
        }
    }

    return false;
}

function hasClosingQuote(str: string, openingQuoteIndex: number) {
    for (let index = openingQuoteIndex + 1; index < str.length; index++) {
        if (isQuoteChar(str.at(index)) && !isEscaped(str, index)) {
            return true;
        }
    }

    return false;
}

function tokenizeKeywordSegments(keywords: string) {
    const segments: string[] = [];
    let index = 0;

    while (index < keywords.length) {
        while (index < keywords.length && /\s/.test(keywords.at(index) ?? '')) {
            index++;
        }

        if (index >= keywords.length) {
            break;
        }

        const start = index;
        const startsWithQuote = isQuoteChar(keywords.at(index)) && hasClosingQuote(keywords, index);
        let insideQuote = startsWithQuote;
        if (startsWithQuote) {
            index++;
        }

        while (index < keywords.length) {
            const char = keywords.at(index);

            if (!insideQuote && /\s/.test(char ?? '')) {
                break;
            }

            if (char === '\\') {
                // Match the search parser's escapedChar rule: a backslash does not escape whitespace.
                index += /[,"“”\\]/.test(keywords.at(index + 1) ?? '') ? 2 : 1;
                continue;
            }

            if (isQuoteChar(char)) {
                if (insideQuote) {
                    index++;
                    if (startsWithQuote) {
                        break;
                    }
                    insideQuote = false;
                    continue;
                }

                if (hasClosingQuote(keywords, index) && !syntaxWithoutValueRegex.test(keywords.slice(start, index))) {
                    insideQuote = true;
                }
            }

            index++;
        }

        segments.push(keywords.slice(start, index));
    }

    return segments;
}

const groupByWithoutValueRegex = new RegExp(`^${CONST.SEARCH.SEARCH_USER_FRIENDLY_KEYS.GROUP_BY}\\s*(?:${syntaxOperatorPattern})$`, 'i');

function getGroupByValueForValidation(segment: string) {
    const valueWithoutTrailingCommas = segment.replaceAll(/,+$/g, '');
    return isCompleteQuotedValue(valueWithoutTrailingCommas) ? valueWithoutTrailingCommas.slice(1, -1) : valueWithoutTrailingCommas;
}

function getUnclosedQuotedGroupByValue(segment: string | undefined) {
    if (!segment || !isQuoteChar(segment.at(0)) || hasClosingQuote(segment, 0)) {
        return;
    }

    const value = segment.slice(1);
    return VALID_GROUP_BYS.has(value.toLowerCase()) ? value : undefined;
}

function shouldCombineKeywordSegments(segment: string, nextSegment: string | undefined) {
    if (!nextSegment || !syntaxWithoutValueRegex.test(segment)) {
        return false;
    }

    const nextSegmentValue = getGroupByValueForValidation(nextSegment);
    return syntaxWithoutValueRegex.test(nextSegment) || (groupByWithoutValueRegex.test(segment) && !VALID_GROUP_BYS.has(nextSegmentValue.toLowerCase()));
}

function sanitizeIncompleteQuotedValue(str: string) {
    const sanitized = sanitizeSearchValue(str);
    return sanitized.startsWith('"') ? sanitized : `"${sanitized}"`;
}
/**
 * Escapes each keyword that would otherwise be re-interpreted as query syntax by wrapping it in quotes.
 * A keyword that looks like a filter (e.g. `type:expense`) becomes `"type:expense"` so it is matched as a
 * keyword instead of being parsed as the `type` filter. Plain keywords (e.g. `foo`) are left untouched.
 */
function escapeKeyword(keywords: string) {
    const segments = tokenizeKeywordSegments(keywords);
    let skipNextSegment = false;

    return segments
        .map((segment, index) => {
            if (skipNextSegment) {
                skipNextSegment = false;
                return '';
            }

            const nextSegment = segments.at(index + 1);
            const unclosedGroupByValue = groupByWithoutValueRegex.test(segment) ? getUnclosedQuotedGroupByValue(nextSegment) : undefined;
            if (unclosedGroupByValue) {
                skipNextSegment = true;
                return `${segment}${unclosedGroupByValue}`;
            }

            skipNextSegment = shouldCombineKeywordSegments(segment, nextSegment);
            const q = skipNextSegment ? `${segment} ${nextSegment}` : segment;

            if (isQuoteChar(q.at(0))) {
                return isCompleteQuotedValue(q) ? q : sanitizeIncompleteQuotedValue(q);
            }

            // A quoted span embedded in an ordinary token is one keyword; syntax inside it is literal text.
            if (/\s/.test(segment) && hasUnescapedQuote(segment)) {
                return sanitizeSearchValuePreservingEscapes(q);
            }

            const quotedSyntax = quoteSyntaxSpans(q).trim();
            if (quotedSyntax !== q) {
                return quotedSyntax;
            }

            return hasUnescapedQuote(q) || q.includes('\\') ? sanitizeSearchValuePreservingEscapes(q) : q;
        })
        .filter(Boolean)
        .join(' ');
}

function getRangeQueryValue(from?: string, to?: string) {
    if (from && to) {
        return `${from},${to}`;
    }
    if (from) {
        return from;
    }
    if (to) {
        return `,${to}`;
    }
    return '';
}

function getInclusiveRangeBoundary(date?: string, dayOffset = 0) {
    const validDate = date ?? '';
    if (!isValidDate(validDate)) {
        return undefined;
    }

    return format(addDays(parse(validDate, 'yyyy-MM-dd', new Date()), dayOffset), 'yyyy-MM-dd');
}

function getRangeBoundariesFromFormValue(rangeValue?: string, fallbackAfter?: string, fallbackBefore?: string) {
    const parsedRange = parseRangeQueryValue(rangeValue);
    if (rangeValue && (parsedRange.from || parsedRange.to)) {
        return parsedRange;
    }

    const from = getInclusiveRangeBoundary(fallbackAfter, 1);
    const to = getInclusiveRangeBoundary(fallbackBefore, -1);

    if (from && to && from > to) {
        return {
            from: undefined,
            to: undefined,
        };
    }

    return {
        from,
        to,
    };
}

function getDateRangeDisplayValueFromFormValue(
    dateFnsLocale: DateFnsLocale | undefined,
    rangeValue?: string,
    fallbackAfter?: string,
    fallbackBefore?: string,
    shouldOmitCurrentYear = false,
) {
    if (!rangeValue) {
        return '';
    }

    const rangeBoundaries = getRangeBoundariesFromFormValue(rangeValue, fallbackAfter, fallbackBefore);
    if (rangeBoundaries.from && rangeBoundaries.to) {
        const shouldShowFullYear = !shouldOmitCurrentYear || DateUtils.doesDateBelongToAPastYear(rangeBoundaries.from) || DateUtils.doesDateBelongToAPastYear(rangeBoundaries.to);
        return DateUtils.getFormattedDateRangeForSearch(rangeBoundaries.from, rangeBoundaries.to, dateFnsLocale, shouldShowFullYear, shouldOmitCurrentYear);
    }

    const singleBoundary = rangeBoundaries.from ?? rangeBoundaries.to;
    return singleBoundary ? DateUtils.formatToReadableString(singleBoundary, dateFnsLocale) : '';
}

function parseRangeQueryValue(rangeValue?: string) {
    if (!rangeValue) {
        return {
            from: undefined,
            to: undefined,
        };
    }

    const [rawFrom = '', rawTo = ''] = rangeValue.split(',', 2);
    const from = isValidDate(rawFrom) ? rawFrom : undefined;
    const to = isValidDate(rawTo) ? rawTo : undefined;

    return {
        from,
        to,
    };
}

/**
 * @private
 * Returns date filter value for QueryString.
 */
function buildDateFilterQuery(filterValues: Partial<SearchAdvancedFiltersForm>, filterKey: SearchDateFilterKeys) {
    const negatedDate = filterValues[`${filterKey}${CONST.SEARCH.NOT_MODIFIER}`];
    const dateOn = filterValues[`${filterKey}${CONST.SEARCH.DATE_MODIFIERS.ON}`];
    const dateAfter = filterValues[`${filterKey}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`];
    const dateBefore = filterValues[`${filterKey}${CONST.SEARCH.DATE_MODIFIERS.BEFORE}`];
    const dateRange = filterValues[`${filterKey}${CONST.SEARCH.DATE_MODIFIERS.RANGE}`];
    const rangeBoundaries = parseRangeQueryValue(dateRange);
    const hasRange = !!(rangeBoundaries.from ?? rangeBoundaries.to);

    const dateFilters = [];

    if (dateOn) {
        dateFilters.push(`${filterKey}:${dateOn}`);
    }
    if (hasRange) {
        if (rangeBoundaries.from) {
            dateFilters.push(`${filterKey}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO]}${rangeBoundaries.from}`);
        }
        if (rangeBoundaries.to) {
            dateFilters.push(`${filterKey}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO]}${rangeBoundaries.to}`);
        }
    }
    if (dateAfter) {
        dateFilters.push(`${filterKey}>${dateAfter}`);
    }
    if (dateBefore) {
        dateFilters.push(`${filterKey}<${dateBefore}`);
    }
    if (negatedDate) {
        dateFilters.push(`-${filterKey}:${negatedDate}`);
    }

    return dateFilters.join(' ');
}

/**
 * @private
 * Returns amount filter value for QueryString.
 */
function buildAmountFilterQuery(filterKey: SearchAmountFilterKeys, filterValues: Partial<SearchAdvancedFiltersForm>) {
    const negatedAmount = filterValues[`${filterKey}${CONST.SEARCH.NOT_MODIFIER}`];
    const equalTo = filterValues[`${filterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO}`];
    const lessThan = filterValues[`${filterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN}`];
    const greaterThan = filterValues[`${filterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN}`];
    const greaterThanOrEqualTo = filterValues[`${filterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO}`];
    const lessThanOrEqualTo = filterValues[`${filterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO}`];

    const amountStrings = [];

    if (equalTo) {
        amountStrings.push(`${filterKey}:${sanitizeSearchValue(equalTo)}`);
    }

    if (greaterThan) {
        amountStrings.push(`${filterKey}>${sanitizeSearchValue(greaterThan)}`);
    }

    if (lessThan) {
        amountStrings.push(`${filterKey}<${sanitizeSearchValue(lessThan)}`);
    }

    if (greaterThanOrEqualTo) {
        amountStrings.push(`${filterKey}>=${sanitizeSearchValue(greaterThanOrEqualTo)}`);
    }

    if (lessThanOrEqualTo) {
        amountStrings.push(`${filterKey}<=${sanitizeSearchValue(lessThanOrEqualTo)}`);
    }

    if (negatedAmount) {
        amountStrings.push(`-${filterKey}:${sanitizeSearchValue(negatedAmount)}`);
    }

    return amountStrings.join(' ');
}

/**
 * @private
 * Returns string of correctly formatted filter values from QueryFilters object.
 */
function buildFilterValuesString(filterName: string, queryFilters: QueryFilter[], searchType?: SearchQueryJSON['type']) {
    const delimiter = filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD ? ' ' : ',';
    const allowedOps = new Set<string>([CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO]);
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT) {
        allowedOps.add(CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS);
    }

    let filterValueString = '';
    for (const [index, queryFilter] of queryFilters.entries()) {
        const previousValueHasSameOp = allowedOps.has(queryFilter.operator) && queryFilters?.at(index - 1)?.operator === queryFilter.operator;
        const nextValueHasSameOp = allowedOps.has(queryFilter.operator) && queryFilters?.at(index + 1)?.operator === queryFilter.operator;

        // If the previous queryFilter has the same operator and that operator supports comma-delimited values, append the current value
        if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD && isKeywordReadAsReportID(queryFilter.value.toString(), searchType)) {
            filterValueString += `${delimiter}${CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD}:${queryFilter.value.toString()}`;
        } else if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD) {
            filterValueString += `${delimiter}${escapeKeyword(sanitizeSearchValue(queryFilter.value.toString()))}`;
        } else if (index !== 0 && (previousValueHasSameOp || nextValueHasSameOp)) {
            filterValueString += `${delimiter}${sanitizeFilterValue(queryFilter.value.toString())}`;
        } else if (queryFilter.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
            filterValueString += ` ${CONST.SEARCH.NOT_PREFIX}${filterName}:${sanitizeFilterValue(queryFilter.value.toString())}`;
        } else if (queryFilter.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_CONTAINS) {
            filterValueString += ` ${CONST.SEARCH.NOT_PREFIX}${filterName}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.NOT_CONTAINS]}${sanitizeFilterValue(queryFilter.value.toString())}`;
        } else if (queryFilter.operator === CONST.SEARCH.SYNTAX_OPERATORS.RANGE) {
            const rangeBoundaries = parseRangeQueryValue(queryFilter.value.toString());
            if (rangeBoundaries.from) {
                filterValueString += ` ${filterName}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO]}${sanitizeSearchValue(rangeBoundaries.from)}`;
            }
            if (rangeBoundaries.to) {
                filterValueString += ` ${filterName}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO]}${sanitizeSearchValue(rangeBoundaries.to)}`;
            }
        } else {
            const operatorChar =
                filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT && queryFilter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO
                    ? EXPLICIT_EQUAL_TO_OPERATOR
                    : operatorToCharMap[queryFilter.operator];
            if (!operatorChar) {
                continue;
            }
            filterValueString += ` ${filterName}${operatorChar}${sanitizeFilterValue(queryFilter.value.toString())}`;
        }
    }

    return filterValueString;
}

/**
 * @private
 * Traverses the AST and returns filters as a QueryFilters object.
 */
function getFilters(queryJSON: SearchQueryJSON) {
    const filters: QueryFilters = [];

    function traverse(node: ASTNode) {
        if (!node.operator) {
            return;
        }

        if (typeof node.left === 'object' && node.left) {
            traverse(node.left);
        }

        if (typeof node.right === 'object' && node.right && !Array.isArray(node.right)) {
            traverse(node.right);
        }

        // Only process if its a leaf
        if (typeof node.left !== 'string') {
            return;
        }

        const nodeKey = node.left;

        if (!SYNTAX_FILTER_KEY_VALUES.includes(nodeKey) && !nodeKey.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX)) {
            return;
        }

        const filterArray: QueryFilter[] = [];
        if (!Array.isArray(node.right)) {
            if (typeof node.right !== 'string' && typeof node.right !== 'number') {
                return;
            }
            filterArray.push({
                operator: node.operator,
                value: node.right,
            });
        } else {
            for (const element of node.right) {
                filterArray.push({
                    operator: node.operator,
                    value: element,
                });
            }
        }
        filters.push({key: nodeKey, filters: filterArray});
    }

    if (queryJSON.filters) {
        traverse(queryJSON.filters);
    }

    return filters;
}

function getFilterFromQuery(queryJSON: SearchQueryJSON | undefined, filterKey: SearchAdvancedFiltersKey): Filter {
    const filters = queryJSON?.flatFilters?.find((filter) => filter.key === filterKey)?.filters;
    const isNegated = filters?.at(0)?.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO;
    const value = filters?.map((filter) => filter.value.toString());

    return {value, isNegated};
}

/**
 * The Spend footer's display selections, read off the query the footer is showing. A value the footer cannot render is
 * dropped rather than displayed, so a hand-typed one behaves like no selection at all. The currency is upper-cased so
 * `footer-currency:eur` and `footer-currency:EUR` are one selection rather than two.
 */
function getFooterSelectionFromQuery(queryJSON: SearchQueryJSON | undefined) {
    const count = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT).value?.at(0);
    const total = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL).value?.at(0);
    const currency = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY).value?.at(0);

    return {
        footerCount: count && isFooterCount(count) ? count : undefined,
        footerTotal: total && isFooterTotal(total) ? total : undefined,
        footerCurrency: currency ? currency.toUpperCase() : undefined,
    };
}

/** The query without its group-by, and without the group sort that came with it, for searches that can't be grouped. */
function getQueryWithoutGroupBy(queryJSON: SearchQueryJSON | Readonly<SearchQueryJSON>) {
    const isGroupSort = queryJSON.sortBy.startsWith(CONST.SEARCH.GROUP_COLUMN_PREFIX);
    return buildSearchQueryString({
        ...queryJSON,
        groupBy: undefined,
        sortBy: isGroupSort ? CONST.SEARCH.TABLE_COLUMNS.DATE : queryJSON.sortBy,
        sortOrder: isGroupSort ? CONST.SEARCH.SORT_ORDER.DESC : queryJSON.sortOrder,
    });
}

/**
 * Trip rooms can't be grouped, so a group-by from a saved or typed trip query is dropped.
 */
function getQueryJSONWithoutTripGroupBy(queryJSON: SearchQueryJSON | undefined, shouldReturnTripRooms: boolean, rawQuery?: string) {
    return shouldReturnTripRooms && queryJSON?.groupBy ? buildSearchQueryJSON(getQueryWithoutGroupBy(queryJSON), rawQuery) : queryJSON;
}

/**
 * The query the Spend footer's selections produce, built from the query the footer is showing. Only `footerTotal`
 * changes what the backend returns. The other two ride along so the selection is restored with the search.
 */
/** Returns whether the search lists reports, one row per report. Bills use the expense report table. */
function isReportSearchType(type?: SearchDataTypes): boolean {
    return type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT || type === CONST.SEARCH.DATA_TYPES.BILL;
}

/** The count a footer with no selection shows: reports on expense-report and bill searches, expenses everywhere else. */
function getDefaultFooterCount(type: SearchDataTypes | undefined): SearchFooterCount {
    return isReportSearchType(type) ? CONST.SEARCH.FOOTER_COUNT.REPORTS : CONST.SEARCH.FOOTER_COUNT.EXPENSES;
}

function getQueryWithFooterSelection(
    queryJSON: SearchQueryJSON | Readonly<SearchQueryJSON>,
    selection: {footerCount?: SearchFooterCount; footerTotal?: SearchFooterTotal; footerCurrency?: string},
) {
    const flatFilters = queryJSON.flatFilters.filter((filter) => !FOOTER_FILTER_KEYS.has(filter.key));
    const nextSelection = {...getFooterSelectionFromQuery(queryJSON), ...selection};

    for (const [key, value] of [
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT, nextSelection.footerCount],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL, nextSelection.footerTotal],
        [CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY, nextSelection.footerCurrency],
    ] as const) {
        // The plain total and the type's own count are what a query with no selection already shows, so they are left
        // out rather than spelled out: going back to them returns the query to what it was before the footer was
        // touched, in the URL and in a saved search alike.
        const isDefaultSelection =
            (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL && value === CONST.SEARCH.FOOTER_TOTAL.TOTAL) ||
            (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT && value === getDefaultFooterCount(queryJSON.type));
        if (!value || isDefaultSelection) {
            continue;
        }
        flatFilters.push({key, filters: [{operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value}]});
    }

    return buildSearchQueryString({...queryJSON, flatFilters});
}

/**
 * Whether the query includes a positive `has:submitted-violation` or `has:approved-violation` filter.
 * Used so the Violations column and CSV export only appear when those filters are active. Normal
 * search snapshots can still include FORWARDED actions with violation data.
 */
function queryHasViolationFilter(queryJSON: SearchQueryJSON | undefined): boolean {
    return queryHasHasFilter(queryJSON, VIOLATION_HAS_VALUES);
}

/**
 * Whether the query includes a `has:` filter for any of the given values. Negated filters only count when `shouldIncludeNegated` is set.
 */
function queryHasHasFilter(queryJSON: SearchQueryJSON | undefined, hasValues: ReadonlyArray<ValueOf<typeof CONST.SEARCH.HAS_VALUES>>, shouldIncludeNegated = false): boolean {
    const hasFilterGroups = queryJSON?.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS) ?? [];
    if (hasFilterGroups.length === 0) {
        return false;
    }

    return hasFilterGroups.some((group) =>
        group.filters.some((filter) => {
            if (!shouldIncludeNegated && filter.operator !== CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                return false;
            }
            const value = filter.value.toString();
            return hasValues.some((hasValue) => hasValue === value);
        }),
    );
}

function isHasFilterValue(value: string): value is HasFilterValue {
    return VALID_HAS_TYPES.has(value);
}

/**
 * Returns the `has` values the query includes, leaving out negated ones such as `-has:submitted-violation`.
 */
function getPositiveHasFilterValues(queryJSON: SearchQueryJSON | undefined): HasFilterValues {
    const hasValues: HasFilterValues = [];
    for (const filterGroup of queryJSON?.flatFilters ?? []) {
        if (filterGroup.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS) {
            continue;
        }
        for (const filter of filterGroup.filters) {
            const value = filter.value.toString();
            if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && isHasFilterValue(value)) {
                hasValues.push(value);
            }
        }
    }
    return hasValues;
}

/**
 * Whether the query's results depend on report state that only report actions reveal, so adding a workflow action must refetch it: grouping by
 * approver or violation, a filter in WORKFLOW_FILTER_KEYS, or a `submitted-violation` or `approved-violation` filter. Violation groups count the
 * violations saved when a report is submitted or approved, so those actions change them even with no `has:` filter. Negated filters count too,
 * because submitting or approving a report moves its expenses out of a `-has:submitted-violation` or `-has:approved-violation` search.
 */
function shouldRefetchSearchOnReportActionChange(queryJSON: SearchQueryJSON): boolean {
    return (
        queryJSON.groupBy === CONST.SEARCH.GROUP_BY.APPROVER ||
        queryJSON.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION ||
        queryJSON.flatFilters.some((filter) => WORKFLOW_FILTER_KEYS.has(filter.key)) ||
        queryHasHasFilter(queryJSON, VIOLATION_HAS_VALUES, true)
    );
}

/** Server-matched filters can gain expenses outside the current snapshot, so any transaction write must refetch them. */
function shouldRefetchSearchOnAnyTransactionWrite(queryJSON: SearchQueryJSON): boolean {
    return queryJSON.flatFilters.some((filter) => SERVER_MATCHED_FILTER_KEYS.has(filter.key));
}

/**
 * Same meaning as queryHasViolationFilter, for the advanced-filters form `has` array rather than parsed query JSON.
 */
function hasValuesIncludeViolationFilter(hasValues: readonly string[] | undefined): boolean {
    return VIOLATION_HAS_VALUES.some((violationHasValue) => !!hasValues?.includes(violationHasValue));
}

/**
 * Returns the column the rows are sorted by on the client. Like the backend, it sorts by violations only for expense
 * searches with a positive `has:*-violation` filter, since only those rows carry violation labels, and by date otherwise.
 */
function getEffectiveSortBy(queryJSON: SearchQueryJSON | undefined): SearchSortBy | undefined {
    if (queryJSON?.sortBy !== CONST.SEARCH.TABLE_COLUMNS.VIOLATIONS) {
        return queryJSON?.sortBy;
    }

    if (queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE && queryHasViolationFilter(queryJSON)) {
        return queryJSON.sortBy;
    }

    return CONST.SEARCH.TABLE_COLUMNS.DATE;
}

/**
 * Resolves a typed workspace name to its ID. Names are not unique, so an ambiguous one is left alone rather than
 * guessing which workspace was meant.
 */
function resolvePolicyIDFromName(value: string, policies: OnyxCollection<OnyxTypes.Policy>) {
    if (policies?.[`${ONYXKEYS.COLLECTION.POLICY}${value}`]) {
        return value;
    }

    const lowerCaseValue = value.toLowerCase();
    const matches = Object.values(policies ?? {}).filter((policy) => policy?.name?.toLowerCase() === lowerCaseValue);
    return matches.length === 1 ? (matches.at(0)?.id ?? value) : value;
}

/**
 * @private
 * Returns an updated filter value for some query filters.
 * - for `AMOUNT` it formats value to "backend" amount
 * - for personal filters it tries to substitute any user emails with accountIDs
 * - for `POLICY_ID` it tries to substitute an unambiguous workspace name with its ID
 */
function getUpdatedFilterValue(filterName: SyntaxFilterKey, filterValue: string | string[], shouldSkipAmountConversion = false, policies?: OnyxCollection<OnyxTypes.Policy>) {
    if (AMOUNT_FILTER_KEYS.some((key) => key === filterName)) {
        if (shouldSkipAmountConversion) {
            return filterValue;
        }
        if (typeof filterValue === 'string') {
            const backendAmount = convertToBackendAmount(Number(filterValue));
            return Number.isNaN(backendAmount) ? filterValue : backendAmount.toString();
        }
        return filterValue.map((amount) => {
            const backendAmount = convertToBackendAmount(Number(amount));
            return Number.isNaN(backendAmount) ? amount : backendAmount.toString();
        });
    }

    // Auth matches travel values exactly, so a value typed in another case is sent with its stored spelling
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE) {
        return mapFilterValue(filterValue, normalizeTravelTypeValue);
    }

    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM) {
        return mapFilterValue(filterValue, normalizeTravelPlatformValue);
    }

    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID) {
        if (typeof filterValue === 'string') {
            return resolvePolicyIDFromName(filterValue, policies);
        }
        return filterValue.map((value) => resolvePolicyIDFromName(value, policies));
    }

    if (
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_ID ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID
    ) {
        const cleanIDs = (value: string) =>
            value
                .split(',')
                .map((id) => id.trim())
                .filter((id) => id.length > 0)
                .join(',');

        if (typeof filterValue === 'string') {
            return cleanIDs(filterValue);
        }
        return filterValue.map(cleanIDs);
    }

    return filterValue;
}

/**
 * @private
 * This is a custom collator only for getQueryHashes function.
 * The reason for this is that the computation of hashes should not depend on the locale.
 * This is used to ensure that hashes stay consistent.
 */
const customCollator = getCollator(CONST.LOCALES.EN);

/**
 * Runs the generated search parser. Its result holds the parsed fields only: inputQuery, flatFilters and the hashes are
 * filled in by getCachedSearchQueryJSON, and filters is null for an empty query.
 */
function parseSearchQueryJSON(query: SearchQueryString): SearchQueryJSON {
    // The parser is generated JavaScript with no types, and nothing checks the shape of its output at runtime.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    return parseSearchQuery(query) as SearchQueryJSON;
}

let defaultSearchQueryJSON: SearchQueryJSON | undefined;

function getDefaultSearchQueryJSON() {
    if (defaultSearchQueryJSON) {
        return defaultSearchQueryJSON;
    }

    defaultSearchQueryJSON = parseSearchQueryJSON('');
    return defaultSearchQueryJSON;
}

function wasViewExplicitlySet(queryJSON?: SearchQueryJSON | Readonly<SearchQueryJSON>) {
    if (!queryJSON?.view) {
        return false;
    }

    if (queryJSON.rawFilterList?.some((filter) => filter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW)) {
        return true;
    }

    if (queryJSON.isViewExplicitlySet) {
        return true;
    }

    if (queryJSON.view !== getDefaultSearchQueryJSON()?.view) {
        return true;
    }

    return false;
}

function getQueryHashWithoutFilters(query: SearchQueryJSON, exclude: ReadonlySet<SearchFilterKey>) {
    let orderedQuery = getExcludedViolationsSegment(query.excludedViolations?.toSorted());
    const flatFilters = query.flatFilters
        .map((filter) => {
            const filterKey = filter.key;
            const filters = cloneDeep(filter.filters).map((queryFilter) =>
                canFilterValueBeDatePreset(filterKey, queryFilter.operator) ? {...queryFilter, value: normalizeDatePreset(queryFilter.value.toString())} : queryFilter,
            );
            filters.sort((a, b) => customCollator.compare(a.value.toString(), b.value.toString()));
            return {filterString: buildFilterValuesString(filterKey, filters), filterKey};
        })
        .sort((a, b) => customCollator.compare(a.filterString, b.filterString));

    for (const {filterString, filterKey} of flatFilters) {
        if (exclude.has(filterKey)) {
            continue;
        }

        orderedQuery += ` ${filterString}`;
    }

    const primaryHash = hashText(orderedQuery, 2 ** 32);

    return primaryHash;
}

/**
 * @private
 * Computes and returns a numerical hash for a given queryJSON.
 * Sorts the query keys and values to ensure that hashes stay consistent.
 */
function getQueryHashes(query: SearchQueryJSON) {
    let orderedQuery = '';
    orderedQuery += `${CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE}:${query.type}`;

    const status = getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS);
    orderedQuery += ` ${status.isNegated ? CONST.SEARCH.NOT_PREFIX : ''}${CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS}:${status.value?.join(',') ?? ''}`;

    orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY}:${query.groupBy}`;
    if (query.tagLevel !== undefined) {
        orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_LEVEL}:${query.tagLevel}`;
    }
    if (query.tagParent !== undefined) {
        orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT}:${JSON.stringify(query.tagParent)}`;
    }
    const excludedViolationsSegment = getExcludedViolationsSegment(query.excludedViolations?.toSorted());
    orderedQuery += excludedViolationsSegment ? ` ${excludedViolationsSegment}` : '';

    const policyID = getFilterFromQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
    if (policyID.value) {
        orderedQuery += ` ${policyID.isNegated ? CONST.SEARCH.NOT_PREFIX : ''}${CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID}:${policyID.value.join(',')} `;
    }

    const filterSet = new Set<string>(orderedQuery);
    if (query.tagLevel !== undefined) {
        filterSet.add(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_LEVEL}:${query.tagLevel}`);
    }
    if (query.tagParent !== undefined) {
        filterSet.add(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT}:${JSON.stringify(query.tagParent)}`);
    }
    if (excludedViolationsSegment) {
        filterSet.add(CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS);
    }

    // Certain filters shouldn't affect whether two searchers are similar or not, since they dont
    // actually filter out results
    const similarSearchIgnoredFilters = new Set<SearchFilterKey>([
        CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY,
        CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED,
        CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
        CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
        CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
    ]);

    // Certain filters' values are significant in deciding which search we are on, so we want to include
    // their value when computing the similarSearchHash
    const similarSearchValueBasedFilters = new Set<SearchFilterKey>([CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION, CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS]);

    const flatFilters = query.flatFilters
        .map((filter) => {
            const filterKey = filter.key;
            const filters = cloneDeep(filter.filters);
            filters.sort((a, b) => customCollator.compare(a.value.toString(), b.value.toString()));
            return {filterString: buildFilterValuesString(filterKey, filters), filterKey};
        })
        .sort((a, b) => customCollator.compare(a.filterString, b.filterString));

    for (const {filterString, filterKey} of flatFilters) {
        // Skip the status and policyID filter because we already handle it above
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS || filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID) {
            continue;
        }

        // The Spend footer's selections ride along as filters but match no rows, so they must not make a query look
        // like a different (or a less similar) search, or key a snapshot of its own.
        if (FOOTER_FILTER_KEYS.has(filterKey)) {
            continue;
        }

        if (!similarSearchIgnoredFilters.has(filterKey)) {
            filterSet.add(filterKey);
        }

        if (similarSearchValueBasedFilters.has(filterKey)) {
            filterSet.add(filterString.trim());
        }

        orderedQuery += ` ${filterString}`;
    }

    const similarSearchHash = hashText(Array.from(filterSet).join(''), 2 ** 32);
    const recentSearchHash = hashText(orderedQuery, 2 ** 32);

    if (query.groupBy && wasViewExplicitlySet(query)) {
        orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW}:${query.view}`;
    }

    orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY}:${query.sortBy}`;
    orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER}:${query.sortOrder}`;
    // A report field column is named after its field, so a comma in its name must not read as two columns. A single column is parsed as a string.
    const columns = query.columns && [query.columns].flat();
    orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.COLUMNS}:${columns?.map((column) => sanitizeSearchValue(column)).join(',')}`;

    if (query.limit !== undefined) {
        orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT}:${query.limit}`;
    }

    if (query.compare) {
        orderedQuery += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.COMPARE}:${query.compare}`;
    }
    const primaryHash = hashText(orderedQuery, 2 ** 32);

    return {primaryHash, recentSearchHash, similarSearchHash};
}

/** Wide, flat expense sorts share a mounted list; scoped Insights snapshots keep their negative hashes. */
function getWideSearchResultsKey(query: SearchQueryJSON): number {
    const shouldReuseList = query.type === CONST.SEARCH.DATA_TYPES.EXPENSE && !query.groupBy && query.hash >= 0;
    return shouldReuseList ? getQueryHashes({...query, sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE, sortOrder: CONST.SEARCH.SORT_ORDER.DESC}).primaryHash : query.hash;
}

/**
 * Returns whether a given string is a date preset (e.g. Last month)
 */
function isSearchDatePreset(date: string | undefined): date is SearchDatePreset {
    return Object.values(CONST.SEARCH.DATE_PRESETS).some((datePreset) => datePreset === date);
}

/**
 * Maps the deprecated Year to date preset to This year, which the date picker lists in its place
 */
function normalizeDatePreset(date: string): string {
    return date === CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE ? CONST.SEARCH.DATE_PRESETS.THIS_YEAR : date;
}

/**
 * Whether a filter value can hold a date preset. The filter form reads equal-to report field values as dates and negated ones as text.
 */
function canFilterValueBeDatePreset(filterKey: string, operator: ASTNode['operator']) {
    return DATE_FILTER_KEYS.some((key) => key === filterKey) || (filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX) && operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);
}

/**
 * Maps the deprecated Year to date preset to This year in a filter value that can hold a date preset
 */
function normalizeDatePresetFilterValue(filterKey: SyntaxFilterKey, filterValue: string | string[], operator: ASTNode['operator']): string | string[] {
    if (!canFilterValueBeDatePreset(filterKey, operator)) {
        return filterValue;
    }
    return Array.isArray(filterValue) ? filterValue.map(normalizeDatePreset) : normalizeDatePreset(filterValue);
}

/**
 * Maps the deprecated Year to date preset to This year in a query, so a search saved with it opens and saves with This year
 */
function normalizeDatePresetsInQuery(query: SearchQueryString): SearchQueryString {
    const queryJSON = query ? buildSearchQueryJSON(query) : undefined;
    const hasYearToDate = queryJSON?.flatFilters.some((filter) => filter.filters.some((queryFilter) => queryFilter.value === CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE));
    if (!queryJSON || !hasYearToDate) {
        return query;
    }

    return buildSearchQueryString(traverseAndUpdatedQuery(queryJSON, normalizeDatePresetFilterValue));
}

/**
 * Returns whether a given search filter is supported in a given search data type
 */
function isFilterSupported(filter: SearchAdvancedFiltersKey | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE, type: SearchDataTypes) {
    if (filter === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE) {
        return isFilterSupported(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO, type);
    }
    const supportedTypeFilters = ALLOWED_TYPE_FILTERS[type];
    if (!supportedTypeFilters) {
        return false;
    }
    if (supportedTypeFilters.has(filter)) {
        return true;
    }
    if (filter.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX)) {
        return supportedTypeFilters.has(CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD);
    }
    return false;
}

/**
 * Parses a given search query string into a structured `SearchQueryJSON` format.
 * This format of query is most commonly shared between components and also sent to backend to retrieve search results.
 *
 * In a way this is the reverse of buildSearchQueryString()
 */
function getRawFilterListFromQuery(rawQuery: SearchQueryString) {
    try {
        const rawResult = parseSearchQueryJSON(rawQuery);
        const sanitizedFilters = getSanitizedRawFilters(rawResult);
        return sanitizedFilters;
    } catch (error) {
        Log.warn('[Search] Failed to parse raw query for raw filters', {error, rawQuery});
    }

    return undefined;
}

// Cache for buildSearchQueryJSON to avoid re-running the PEG parser for identical queries.
// Cached values are shallow-frozen; callers needing to change fields must spread into a new object first.
// This is a pure function called from 64+ sites — many fire during the same render cycle
// with identical query strings, each running the full parser from scratch.
const buildSearchQueryJSONCache = new Map<string, Readonly<SearchQueryJSON> | undefined>();
const BUILD_SEARCH_QUERY_JSON_CACHE_MAX_SIZE = 50;
const BUILD_SEARCH_QUERY_JSON_CACHE_KEY_SEPARATOR = '\x00'; // Null byte prevents collisions if query/rawQuery contain arbitrary strings

function getBuildSearchQueryJSONCacheKey(query: SearchQueryString, rawQuery?: SearchQueryString) {
    return rawQuery ? `${query}${BUILD_SEARCH_QUERY_JSON_CACHE_KEY_SEPARATOR}${rawQuery}` : query;
}

function getCachedSearchQueryJSON(query: SearchQueryString, rawQuery?: SearchQueryString): Readonly<SearchQueryJSON> | undefined {
    const cacheKey = getBuildSearchQueryJSONCacheKey(query, rawQuery);
    if (buildSearchQueryJSONCache.has(cacheKey)) {
        return buildSearchQueryJSONCache.get(cacheKey);
    }

    try {
        const result = parseSearchQueryJSON(query);
        const flatFilters = getFilters(result);
        const rawFilterList = rawQuery ? getRawFilterListFromQuery(rawQuery) : result.rawFilterList;

        // Add the full input and hash to the results
        result.inputQuery = query;
        result.flatFilters = flatFilters;

        result.isViewExplicitlySet = rawFilterList?.some((filter) => filter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW) ?? false;

        // Normalize limit before computing hashes to ensure invalid values don't affect hash
        if (result.limit !== undefined) {
            const num = Number(result.limit);
            result.limit = Number.isInteger(num) && num > 0 ? num : undefined;
        }

        if (result.tagLevel !== undefined) {
            const tagLevel = Number(result.tagLevel);
            result.tagLevel = Number.isSafeInteger(tagLevel) && tagLevel > 0 ? tagLevel : undefined;
        }
        if (result.tagParent !== undefined && (result.tagLevel === undefined || typeof result.tagParent !== 'string')) {
            result.tagParent = undefined;
        }

        // The parser returns a single value as a string rather than a list
        const excludedViolations = result.excludedViolations && [result.excludedViolations].flat().filter((name) => typeof name === 'string' && name.length > 0);
        result.excludedViolations = excludedViolations?.length ? excludedViolations : undefined;
        // Normalize compare before computing hashes so invalid values don't affect hash
        if (result.compare !== undefined && !Object.values(CONST.SEARCH.COMPARE).includes(result.compare)) {
            result.compare = undefined;
        }

        const {primaryHash, recentSearchHash, similarSearchHash} = getQueryHashes(result);
        result.hash = primaryHash;
        result.recentSearchHash = recentSearchHash;
        result.similarSearchHash = similarSearchHash;

        delete result.rawFilterList;
        if (rawQuery) {
            result.rawFilterList = rawFilterList;
        }

        if (buildSearchQueryJSONCache.size >= BUILD_SEARCH_QUERY_JSON_CACHE_MAX_SIZE) {
            const firstKey = buildSearchQueryJSONCache.keys().next().value;
            if (firstKey !== undefined) {
                buildSearchQueryJSONCache.delete(firstKey);
            }
        }
        const frozen = Object.freeze(result);
        buildSearchQueryJSONCache.set(cacheKey, frozen);

        return frozen;
    } catch (e) {
        console.error(`Error when parsing SearchQuery: "${query}"`, e);
    }
}

/** Parses {@link query} (and optionally {@link rawQuery}) into JSON. Repeated calls share the same cached object identity for referential stability. */
function buildSearchQueryJSON(query: SearchQueryString, rawQuery?: SearchQueryString): Readonly<SearchQueryJSON> | undefined {
    return getCachedSearchQueryJSON(query, rawQuery);
}

/** Returns the validation error for this query from the matching snapshot or from client checks. */
function getSearchQueryError(
    queryJSON: Readonly<SearchQueryJSON>,
    search?: Pick<SearchResultsInfo, 'hash' | 'responseJsonCode' | 'errorTranslationKey'>,
    shouldReturnTripRooms = false,
    isBillPayBetaEnabled = true,
): TranslationPaths | undefined {
    if (search?.hash === queryJSON.hash && search.responseJsonCode === CONST.JSON_CODE.INVALID_SEARCH_QUERY) {
        return search.errorTranslationKey ?? 'errorPage.wrongTypeSubtitle';
    }

    // The parser can return an array for `type:expense,invoice`, but Auth requires one search type. Bill searches are invalid without the newDotBillPay beta.
    const type = typeof queryJSON.type === 'string' ? queryJSON.type.toLowerCase() : undefined;
    if (!type || (type === CONST.SEARCH.DATA_TYPES.BILL && !isBillPayBetaEnabled)) {
        return 'errorPage.wrongTypeSubtitle';
    }
    // Auth only groups expense, invoice and trip searches. Insights-only group-bys are skipped because the Search
    // action drops them from the request, so Auth never sees them.
    if (queryJSON.groupBy && isGroupBySupportedBySearch(queryJSON.groupBy) && !SEARCH_TYPES_SUPPORTING_GROUP_BY.has(type)) {
        return 'search.searchResults.unsupportedGrouping';
    }

    for (const filter of queryJSON.flatFilters) {
        if (filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD && filter.filters.length > CONST.SEARCH.MAX_KEYWORD_TOKENS) {
            return 'search.searchResults.tooManyKeywords';
        }
        if (filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.IS && type !== CONST.SEARCH.DATA_TYPES.CHAT) {
            return 'search.searchResults.unsupportedFilter';
        }
        if (!isSyntaxFilterSupported(filter.key, type, shouldReturnTripRooms)) {
            return 'search.searchResults.unsupportedFilterForType';
        }
        if (
            filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID &&
            SEARCH_TYPES_REJECTING_UNREPORTED_REPORT_ID.has(type) &&
            filter.filters.some(({value}) => String(value) === CONST.REPORT.UNREPORTED_REPORT_ID)
        ) {
            return 'search.searchResults.invalidReportID';
        }
    }

    return undefined;
}

/**
 * Formats a given `SearchQueryJSON` object into the string version of query.
 * This format of query is the most basic string format and is used as the query param `q` in search URLs.
 *
 * In a way this is the reverse of buildSearchQueryJSON()
 */
function buildSearchQueryString(queryJSON?: SearchQueryJSON | Readonly<SearchQueryJSON>) {
    const queryParts: string[] = [];
    const defaultQueryJSON = buildSearchQueryJSON('');
    const isViewExplicitlySet = wasViewExplicitlySet(queryJSON);

    for (const [, key] of Object.entries(CONST.SEARCH.SYNTAX_ROOT_KEYS)) {
        if (key === CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT && queryJSON?.tagParent !== undefined) {
            queryParts.push(`${key}:${sanitizeTagParentValue(queryJSON.tagParent)}`);
            continue;
        }
        if (key === CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS) {
            queryParts.push(...[getExcludedViolationsSegment(queryJSON?.excludedViolations)].filter(Boolean));
            continue;
        }
        if (key === CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW && (!isViewExplicitlySet || !queryJSON?.groupBy)) {
            continue;
        }

        const existingFieldValue = queryJSON?.[key];
        const queryFieldValue = existingFieldValue ?? defaultQueryJSON?.[key];

        // Report field columns are named after their fields, so a column or sort value can hold a comma or a space
        if (queryFieldValue) {
            const fieldValues = Array.isArray(queryFieldValue) ? queryFieldValue : [queryFieldValue];
            queryParts.push(`${key}:${fieldValues.map((value) => sanitizeSearchValue(String(value))).join(',')}`);
        }
    }

    if (!queryJSON) {
        return queryParts.join(' ');
    }

    const filters = queryJSON.flatFilters;

    for (const filter of filters) {
        const filterValueString = buildFilterValuesString(filter.key, filter.filters, queryJSON.type).trim();
        queryParts.push(filterValueString);
    }

    return queryParts.join(' ');
}

// Filters that are not row filters, so they neither light up the Reset button nor get cleared by it. The Spend footer's
// selections belong here for the same reason the group currency does: they change what the footer displays, not which
// rows the search matches.
const NON_FILTER_CHIP_KEYS = new Set<SearchFilterKey>([
    CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY,
]);
function buildQueryStringWithResetFilters(currentQueryJSON: SearchQueryJSON, defaultQueryJSON: SearchQueryJSON | undefined) {
    const resetFilters = (defaultQueryJSON?.flatFilters ?? []).filter((filter) => !NON_FILTER_CHIP_KEYS.has(filter.key));
    const keptFilters = currentQueryJSON.flatFilters.filter((filter) => NON_FILTER_CHIP_KEYS.has(filter.key));
    const resetQueryJSON: SearchQueryJSON = {
        ...currentQueryJSON,
        type: defaultQueryJSON?.type ?? currentQueryJSON.type,
        flatFilters: [...resetFilters, ...keptFilters],
        excludedViolations: defaultQueryJSON?.excludedViolations,
    };

    // The filters UI pairs the violation grouping with a violation has value (see useUpdateFilterQuery), so resetting
    // the Has pill away also drops the grouping, along with the sorting, columns and group currency that only exist for it.
    if (
        currentQueryJSON.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION &&
        queryHasHasFilter(currentQueryJSON, VIOLATION_HAS_VALUES) &&
        !queryHasHasFilter(resetQueryJSON, VIOLATION_HAS_VALUES)
    ) {
        return buildSearchQueryString({
            ...resetQueryJSON,
            flatFilters: resetQueryJSON.flatFilters.filter((filter) => filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY),
            groupBy: undefined,
            excludedViolations: undefined,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            columns: undefined,
        });
    }

    // The reverse case: clearing a saved violation grouping's Has pill dropped the grouping, so bringing the Has pill back
    // also brings back the grouping with the rest of the saved display (sorting, columns, chart view). Otherwise the
    // search still differs from the saved one and keeps offering Save. A grouping chosen after clearing the Has pill is
    // the user's own choice, so it stays.
    if (
        !currentQueryJSON.groupBy &&
        defaultQueryJSON?.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION &&
        !queryHasHasFilter(currentQueryJSON, VIOLATION_HAS_VALUES) &&
        queryHasHasFilter(resetQueryJSON, VIOLATION_HAS_VALUES)
    ) {
        return buildQueryStringWithResetDisplay(resetQueryJSON, defaultQueryJSON);
    }

    return buildSearchQueryString(resetQueryJSON);
}

function getDisplayDefaultQueryJSON(currentQueryJSON: SearchQueryJSON, defaultQueryJSON: SearchQueryJSON | undefined) {
    return defaultQueryJSON ?? buildSearchQueryJSON(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE}:${currentQueryJSON.type}`);
}

function buildQueryStringWithResetDisplay(currentQueryJSON: SearchQueryJSON, searchDefaultQueryJSON: SearchQueryJSON | undefined) {
    const defaultQueryJSON = getDisplayDefaultQueryJSON(currentQueryJSON, searchDefaultQueryJSON);
    if (!defaultQueryJSON) {
        return buildSearchQueryString(currentQueryJSON);
    }

    const defaultGroupCurrencyFilters = defaultQueryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY);
    const keptFilters = currentQueryJSON.flatFilters.filter((filter) => filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY);

    return buildSearchQueryString({
        ...currentQueryJSON,
        sortBy: defaultQueryJSON.sortBy,
        sortOrder: defaultQueryJSON.sortOrder,
        groupBy: defaultQueryJSON.groupBy,
        view: defaultQueryJSON.view,
        isViewExplicitlySet: defaultQueryJSON.isViewExplicitlySet,
        rawFilterList: undefined,
        limit: defaultQueryJSON.limit,
        columns: defaultQueryJSON.columns,
        leftPinnedColumns: defaultQueryJSON.leftPinnedColumns,
        rightPinnedColumns: defaultQueryJSON.rightPinnedColumns,
        flatFilters: [...keptFilters, ...defaultGroupCurrencyFilters],
        // Excluded violation types only leave rows out of the violation grouping, so they go when the reset drops it
        excludedViolations: defaultQueryJSON.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION ? currentQueryJSON.excludedViolations : undefined,
    });
}

function hasFiltersChangedFromDefault(currentQueryJSON: SearchQueryJSON, defaultQueryJSON: SearchQueryJSON, ignoredFilterKeys: ReadonlySet<SearchFilterKey> = NON_FILTER_CHIP_KEYS) {
    return getQueryHashWithoutFilters(currentQueryJSON, ignoredFilterKeys) !== getQueryHashWithoutFilters(defaultQueryJSON, ignoredFilterKeys);
}

function getSanitizedRawFilters(queryJSON: SearchQueryJSON): RawQueryFilter[] | undefined {
    if (!queryJSON.rawFilterList || queryJSON.rawFilterList.length === 0) {
        return undefined;
    }

    const sanitizedFilters = queryJSON.rawFilterList.reduce<RawQueryFilter[]>((accumulator, rawFilter) => {
        if (!rawFilter) {
            return accumulator;
        }

        if (rawFilter.isDefault) {
            accumulator.push(rawFilter);
            return accumulator;
        }

        const rawValue = rawFilter.value;
        const filterKey = rawFilter.key;
        const syntaxFilterKey = SYNTAX_FILTER_KEY_VALUES.find((key) => key === filterKey);
        let updatedValue: string | string[] = Array.isArray(rawValue) ? rawValue.map((value) => value?.toString() ?? '') : (rawValue?.toString() ?? '');

        if (syntaxFilterKey) {
            updatedValue = getUpdatedFilterValue(syntaxFilterKey, updatedValue);
        }

        accumulator.push({
            ...rawFilter,
            value: updatedValue,
        });
        return accumulator;
    }, []);

    const seenKeys = new Set<string>();

    for (let index = sanitizedFilters.length - 1; index >= 0; index -= 1) {
        const filter = sanitizedFilters.at(index);

        if (!filter) {
            continue;
        }

        const filterKey = filter.key;

        if (seenKeys.has(filterKey) && filter.isDefault) {
            sanitizedFilters.splice(index, 1);
            continue;
        }

        seenKeys.add(filterKey);
    }

    return sanitizedFilters;
}

function getUnchangedRepeatedExportClauses(values: string[], flatFilters: QueryFilters | undefined): string | undefined {
    const {EXPORTED_TO, EXPORTED_TO_TEMPLATE} = CONST.SEARCH.SYNTAX_FILTER_KEYS;
    const originalClauses = flatFilters?.filter(
        ({key, filters}) => (key === EXPORTED_TO || key === EXPORTED_TO_TEMPLATE) && filters.at(0)?.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
    );
    if (!originalClauses || originalClauses.length === new Set(originalClauses.map(({key}) => key)).size) {
        return;
    }

    const originalValues = new Set(originalClauses.flatMap(({key, filters}) => filters.map(({value}) => getExportedToPickerValue(value.toString(), key === EXPORTED_TO_TEMPLATE))));
    if (originalValues.size !== values.length || !values.every((value) => originalValues.has(value))) {
        return;
    }

    // The picker stores one list, so rebuilding it would turn separate AND clauses into an OR list.
    return originalClauses.map(({key, filters}) => buildFilterValuesString(key, filters).trim()).join(' ');
}

type BuildQueryStringOptions = {
    sortBy?: string;
    sortOrder?: string;
    limit?: number;
    /** Original query filters, including predicates that cannot fit in a single form field. */
    flatFilters?: QueryFilters;
};

/**
 * Formats a given object with search filter values into the string version of the query.
 * Main usage is to consume data format that comes from AdvancedFilters Onyx Form Data, and generate query string.
 *
 * Reverse operation of buildFilterFormValuesFromQuery()
 */
function buildQueryStringFromFilterFormValues(filterValues: Partial<SearchAdvancedFiltersForm>, options?: BuildQueryStringOptions) {
    const supportedFilterValues = {...filterValues};

    // When switching types/setting the type, ensure we aren't polluting our query with filters that are
    // only available for the previous type. Remove all filters that are not allowed for the new type
    // Date ranges need no special case: every type that supports a date's After or Before filter also supports its Range filter.
    for (const filter of getObjectKeys(supportedFilterValues)) {
        // Form state, not a filter
        if (filter === 'isLoading' || filter === 'errors' || filter === 'errorFields') {
            supportedFilterValues[filter] = undefined;
            continue;
        }

        if (isFilterSupported(filter, supportedFilterValues.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE)) {
            continue;
        }

        supportedFilterValues[filter] = undefined;
    }

    // We separate type and status filters from other filters to maintain hashes consistency for saved searches
    const {
        type,
        groupBy,
        view,
        columns,
        leftPinnedColumns,
        rightPinnedColumns,
        limit,
        tagLevel,
        tagParent,
        footerCount,
        footerTotal,
        footerCurrency,
        [FILTER_KEYS.MERCHANT_OPERATOR]: merchantOperator,
        ...otherFilters
    } = supportedFilterValues;
    const filtersString: string[] = [];

    if (options?.sortBy) {
        filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY}:${sanitizeSearchValue(options.sortBy)}`);
    }
    if (options?.sortOrder) {
        filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER}:${options.sortOrder}`);
    }

    if (type) {
        const sanitizedType = sanitizeSearchValue(type);
        filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE}:${sanitizedType}`);
    }

    if (groupBy) {
        const sanitizedGroupBy = sanitizeSearchValue(groupBy);
        filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY}:${sanitizedGroupBy}`);
    }
    const level = Number(tagLevel);
    if (tagLevel !== undefined && Number.isSafeInteger(level) && level > 0) {
        filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_LEVEL}:${level}`);
        if (tagParent !== undefined) {
            filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT}:${sanitizeTagParentValue(tagParent)}`);
        }
    }

    // View is only valid when groupBy is set
    if (view && groupBy) {
        const sanitizedView = sanitizeSearchValue(view);
        filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.VIEW}:${sanitizedView}`);
    }

    if (columns?.length) {
        const hasViolationFilter = hasValuesIncludeViolationFilter(supportedFilterValues.has);
        const filterValueArray = [...new Set<string>(columns)].filter((column) => isColumnAvailableForViolationFilter(column, hasViolationFilter));
        if (filterValueArray.length) {
            filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.COLUMNS}:${filterValueArray.map((value) => sanitizeSearchValue(value)).join(',')}`);
        }
    }

    const pinnedColumns = getPinsOnSavedColumns(getPinnedColumns({leftPinnedColumns, rightPinnedColumns}), {
        type,
        columns,
        hasViolationFilter: hasValuesIncludeViolationFilter(supportedFilterValues.has),
    });
    for (const [key, pinnedColumnsToSave] of [
        [CONST.SEARCH.SYNTAX_ROOT_KEYS.LEFT_PINNED_COLUMNS, pinnedColumns.left],
        [CONST.SEARCH.SYNTAX_ROOT_KEYS.RIGHT_PINNED_COLUMNS, pinnedColumns.right],
    ] as const) {
        if (pinnedColumnsToSave.length) {
            filtersString.push(`${key}:${pinnedColumnsToSave.map((value) => sanitizeSearchValue(value)).join(',')}`);
        }
    }

    // The Spend footer's display selections. They are filters as far as the query goes, because that is where the
    // backend reads them, but they match no rows. Only `footerTotal` changes anything, by swapping the total returned.
    if (footerCount) {
        filtersString.push(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT}:${sanitizeSearchValue(footerCount)}`);
    }

    if (footerTotal) {
        filtersString.push(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL}:${sanitizeSearchValue(footerTotal)}`);
    }

    if (footerCurrency) {
        filtersString.push(`${CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY}:${sanitizeSearchValue(footerCurrency)}`);
    }

    const mappedFilters = Object.entries(otherFilters)
        .map(([filterKey, filterValue]) => {
            const isNegated = filterKey.endsWith(CONST.SEARCH.NOT_MODIFIER);

            if (isNegated) {
                // eslint-disable-next-line no-param-reassign
                filterKey = filterKey.replace(CONST.SEARCH.NOT_MODIFIER, '');
            }

            const prefix = isNegated ? CONST.SEARCH.NOT_PREFIX : '';

            if (
                (filterKey === FILTER_KEYS.MERCHANT ||
                    filterKey === FILTER_KEYS.DESCRIPTION ||
                    filterKey === FILTER_KEYS.REIMBURSABLE ||
                    filterKey === FILTER_KEYS.BILLABLE ||
                    filterKey === FILTER_KEYS.DECLINED ||
                    filterKey === FILTER_KEYS.DECLINED_UNRESOLVED ||
                    filterKey === FILTER_KEYS.HELD ||
                    filterKey === FILTER_KEYS.TITLE ||
                    filterKey === FILTER_KEYS.SUBMITTER_USER_ID ||
                    filterKey === FILTER_KEYS.SUBMITTER_PAYROLL_ID ||
                    filterKey === FILTER_KEYS.ORDER_DEAL_NUMBERS ||
                    filterKey === FILTER_KEYS.PAYER ||
                    filterKey === FILTER_KEYS.GROUP_CURRENCY ||
                    filterKey === FILTER_KEYS.WITHDRAWAL_TYPE ||
                    filterKey === FILTER_KEYS.TRANSACTION_STATUS ||
                    filterKey === FILTER_KEYS.ACTION) &&
                typeof filterValue === 'string' &&
                filterValue
            ) {
                const syntaxFilterKey = SYNTAX_FILTER_KEY_VALUES.find((key) => key === filterKey);
                if (syntaxFilterKey) {
                    if (filterKey === FILTER_KEYS.MERCHANT) {
                        return buildMerchantFilterQuery(filterValue, prefix, isNegated, !!supportedFilterValues.merchantNot, merchantOperator, options?.flatFilters);
                    }
                    return `${prefix}${syntaxFilterKey}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO]}${sanitizeFilterValue(filterValue)}`;
                }
            }
            if (
                (filterKey === FILTER_KEYS.REPORT_ID || filterKey === FILTER_KEYS.TRANSACTION_ID || filterKey === FILTER_KEYS.WITHDRAWAL_ID) &&
                typeof filterValue === 'string' &&
                filterValue
            ) {
                const reportIDs = filterValue
                    .split(',')
                    .map((id) => sanitizeSearchValue(id.trim()))
                    .filter((id) => id.length > 0);

                const syntaxFilterKey = SYNTAX_FILTER_KEY_VALUES.find((key) => key === filterKey);
                if (syntaxFilterKey && reportIDs.length > 0) {
                    return `${prefix}${syntaxFilterKey}:${reportIDs.join(',')}`;
                }
            }

            if (filterKey === FILTER_KEYS.KEYWORD && typeof filterValue === 'string' && filterValue) {
                return `${escapeKeyword(filterValue)}`;
            }

            if (filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX) && typeof filterValue === 'string' && filterValue) {
                const value = sanitizeFilterValue(filterValue);
                const isFieldNegated = filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.NOT_PREFIX);
                const isTextBasedReportField = filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX) || isNegated;
                const fieldPrefix = isFieldNegated ? '-' : '';
                const isRangeDateField = filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX);

                if (isTextBasedReportField) {
                    return `${fieldPrefix}${filterKey}:${value}`;
                }

                const isOnDateField = filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.ON_PREFIX);
                const isAfterDateField = filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX);
                const isBeforeDateField = filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX);

                if (isOnDateField) {
                    const key = filterKey.replace(CONST.SEARCH.REPORT_FIELD.ON_PREFIX, CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX);
                    return `${key}:${value}`;
                }

                if (isRangeDateField) {
                    const suffix = filterKey.replace(CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX, '');
                    const key = `${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}${suffix}`;
                    const rangeBoundaries = parseRangeQueryValue(filterValue);
                    const rangeFilters: string[] = [];
                    if (rangeBoundaries.from) {
                        rangeFilters.push(`${key}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO]}${rangeBoundaries.from}`);
                    }
                    if (rangeBoundaries.to) {
                        rangeFilters.push(`${key}${operatorToCharMap[CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO]}${rangeBoundaries.to}`);
                    }

                    if (rangeFilters.length === 0) {
                        return undefined;
                    }

                    return rangeFilters.join(' ');
                }

                if (isAfterDateField) {
                    const key = filterKey.replace(CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX, CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX);
                    return `${key}>${value}`;
                }

                if (isBeforeDateField) {
                    const key = filterKey.replace(CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX, CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX);
                    return `${key}<${value}`;
                }
            }

            if (
                (filterKey === FILTER_KEYS.CATEGORY ||
                    filterKey === FILTER_KEYS.CARD_ID ||
                    filterKey === FILTER_KEYS.BANK_ACCOUNT ||
                    filterKey === FILTER_KEYS.TAX_RATE ||
                    filterKey === FILTER_KEYS.EXPENSE_TYPE ||
                    filterKey === FILTER_KEYS.RECEIPT_TYPE ||
                    filterKey === FILTER_KEYS.TRAVEL_TYPE ||
                    filterKey === FILTER_KEYS.TRAVEL_PLATFORM ||
                    filterKey === FILTER_KEYS.VIOLATION ||
                    filterKey === FILTER_KEYS.TAG ||
                    filterKey === FILTER_KEYS.VENDOR ||
                    filterKey === FILTER_KEYS.CURRENCY ||
                    filterKey === FILTER_KEYS.PURCHASE_CURRENCY ||
                    filterKey === FILTER_KEYS.FROM ||
                    filterKey === FILTER_KEYS.APPROVER ||
                    filterKey === FILTER_KEYS.TO ||
                    filterKey === FILTER_KEYS.PAID_BY ||
                    filterKey === FILTER_KEYS.FEED ||
                    filterKey === FILTER_KEYS.IN ||
                    filterKey === FILTER_KEYS.ASSIGNEE ||
                    filterKey === FILTER_KEYS.POLICY_ID ||
                    filterKey === FILTER_KEYS.HAS ||
                    filterKey === FILTER_KEYS.IS ||
                    filterKey === FILTER_KEYS.EXPORTER ||
                    filterKey === FILTER_KEYS.EXPORTED_TO ||
                    filterKey === FILTER_KEYS.ATTENDEE ||
                    filterKey === FILTER_KEYS.COLUMNS ||
                    filterKey === FILTER_KEYS.STATUS ||
                    filterKey === FILTER_KEYS.WITHDRAWAL_STATUS ||
                    filterKey === FILTER_KEYS.PAID_STATUS ||
                    filterKey === FILTER_KEYS.APPROVAL_CHANGE) &&
                Array.isArray(filterValue) &&
                filterValue.length > 0
            ) {
                const filterValueArray = [...new Set<string>(filterValue)];
                if (filterKey === FILTER_KEYS.EXPORTED_TO) {
                    const originalClauses = isNegated ? undefined : getUnchangedRepeatedExportClauses(filterValueArray, options?.flatFilters);
                    if (originalClauses) {
                        return originalClauses;
                    }
                    const literals = filterValueArray.filter((value) => !value.startsWith(EXPORT_TEMPLATE_SEARCH_PREFIX));
                    const templates = filterValueArray.filter((value) => value.startsWith(EXPORT_TEMPLATE_SEARCH_PREFIX)).map(getExportedToDisplayName);
                    return [
                        literals.length ? `${prefix}${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO}:${literals.map(sanitizeFilterValue).join(',')}` : '',
                        templates.length ? `${prefix}${CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE}:${templates.map(sanitizeFilterValue).join(',')}` : '',
                    ]
                        .filter(Boolean)
                        .join(' ');
                }

                const syntaxFilterKey = SYNTAX_FILTER_KEY_VALUES.find((key) => key === filterKey);

                if (syntaxFilterKey) {
                    return `${prefix}${syntaxFilterKey}:${filterValueArray.map((value) => sanitizeFilterValue(value)).join(',')}`;
                }
            }

            return undefined;
        })
        .filter((filter): filter is string => !!filter);

    filtersString.push(...mappedFilters);

    for (const dateKey of DATE_FILTER_KEYS) {
        const dateFilter = buildDateFilterQuery(supportedFilterValues, dateKey);
        filtersString.push(dateFilter);
    }

    for (const filterKey of AMOUNT_FILTER_KEYS) {
        const amountFilter = buildAmountFilterQuery(filterKey, supportedFilterValues);
        filtersString.push(amountFilter);
    }

    const limitValue = limit ?? options?.limit;
    if (limitValue) {
        const num = Number(limitValue);
        if (Number.isInteger(num) && num > 0) {
            filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT}:${num}`);
        }
    }

    // compare is a root key with no dedicated filter UI, so it is carried through from the original form values
    // rather than the type-stripped set to avoid dropping it when other filters change.
    const compareValue = filterValues.compare;
    const validCompareModes: string[] = Object.values(CONST.SEARCH.COMPARE);
    if (compareValue && validCompareModes.includes(compareValue)) {
        filtersString.push(`${CONST.SEARCH.SYNTAX_ROOT_KEYS.COMPARE}:${sanitizeSearchValue(compareValue)}`);
    }

    filtersString.push(getExcludedViolationsSegment(supportedFilterValues.excludedViolations));

    return filtersString.filter(Boolean).join(' ').trim();
}

function isPolicyCollection(key: OnyxCollectionKey, data: unknown): data is OnyxCollection<OnyxTypes.Policy> {
    if (key !== ONYXKEYS.COLLECTION.POLICY) {
        return false;
    }
    return !!data;
}

function getAllPolicyValues<TValue>(policyID: Filter | undefined, key: OnyxCollectionKey, policyData: OnyxCollection<TValue>, policies?: OnyxCollection<OnyxTypes.Policy>): TValue[] {
    if (!policyData || !policyID || !policyID.value) {
        return Object.values(policyData ?? {}).filter((data): data is NonNullable<typeof data> => !!data);
    }

    const policiesForResolution = policies ?? (isPolicyCollection(key, policyData) ? policyData : undefined);
    const resolvedValues = policiesForResolution ? policyID.value.map((id) => resolvePolicyIDFromName(id, policiesForResolution)) : policyID.value;

    if (policyID.isNegated) {
        return Object.keys(policyData).reduce<TValue[]>((acc, curr) => {
            const id = curr.replace(key, '');
            if (!resolvedValues.includes(id) && policyData[curr]) {
                acc.push(policyData[curr]);
            }
            return acc;
        }, []);
    }

    return resolvedValues.map((id) => policyData?.[`${key}${id}`]).filter((data): data is NonNullable<typeof data> => !!data);
}

function getAllPolicyValuesMap<T extends OnyxCollectionKey>(
    policyID: Filter | undefined,
    key: T,
    policyData: OnyxCollection<OnyxCollectionValuesMapping[T]>,
    policies?: OnyxCollection<OnyxTypes.Policy>,
): OnyxCollection<OnyxCollectionValuesMapping[T]> {
    if (!policyData || !policyID || !policyID.value) {
        return {};
    }

    const policiesForResolution = policies ?? (isPolicyCollection(key, policyData) ? policyData : undefined);
    const resolvedValues = policiesForResolution ? policyID.value.map((id) => resolvePolicyIDFromName(id, policiesForResolution)) : policyID.value;

    if (policyID.isNegated) {
        return Object.keys(policyData).reduce<Exclude<OnyxCollection<OnyxCollectionValuesMapping[T]>, undefined>>((acc, curr) => {
            const id = curr.replace(key, '');
            if (!resolvedValues.includes(id) && policyData[curr]) {
                acc[curr] = policyData[curr];
            }
            return acc;
        }, {});
    }

    return resolvedValues.reduce<Exclude<OnyxCollection<OnyxCollectionValuesMapping[T]>, undefined>>((acc, curr) => {
        if (policyData?.[`${key}${curr}`]) {
            acc[`${key}${curr}`] = policyData?.[`${key}${curr}`];
        }
        return acc;
    }, {});
}

/**
 * Returns a set of connected integration names for the given policies.
 * @param policies - Collection of policies to get connected integrations.
 * @param policyIDs - Policy IDs to filter by. When provided, only integrations from these policies are included.
 */
function getConnectedIntegrationNamesForPolicies(policies: OnyxCollection<OnyxTypes.Policy> | undefined, policyID: Filter | undefined): Set<string> {
    if (!policies) {
        return new Set();
    }

    const connectedIntegrationNames = new Set<string>();
    const policiesToCheck = getAllPolicyValues(policyID, ONYXKEYS.COLLECTION.POLICY, policies);

    for (const policy of policiesToCheck) {
        const connectedIntegration = getValidConnectedIntegration(policy, CONST.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES);
        if (connectedIntegration) {
            connectedIntegrationNames.add(connectedIntegration);
        }
    }

    return connectedIntegrationNames;
}

function getEarlierDate(someDate: string | undefined, otherDate: string | undefined) {
    if (someDate && otherDate) {
        return someDate < otherDate ? someDate : otherDate;
    }
    return someDate ?? otherDate;
}

function getLaterDate(someDate: string | undefined, otherDate: string | undefined) {
    if (someDate && otherDate) {
        return someDate > otherDate ? someDate : otherDate;
    }
    return someDate ?? otherDate;
}

type DateFilterRange = {
    start?: string;
    end?: string;
};

/**
 * Extracts the effective start and end dates from a search query's filters on the given date, the expense date by default.
 */
function getDateFilterRange(queryJSON: SearchQueryJSON, dateFilterKey: SearchDateFilterKeys = CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE): DateFilterRange {
    const dateFilters = queryJSON.flatFilters.filter((filter) => filter.key === dateFilterKey).flatMap((filter) => filter.filters);
    let start: string | undefined;
    let end: string | undefined;

    const equalToFilter = dateFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO);
    if (equalToFilter) {
        const equalToValue = equalToFilter.value.toString();
        if (isSearchDatePreset(equalToValue)) {
            const presetRange = getDateRangeForPreset(equalToValue);
            start = presetRange.start;
            end = presetRange.end;
        } else {
            start = getInclusiveRangeBoundary(equalToValue);
            end = start;
        }
    }

    // Typed dates can drop leading zeros, like 2026-1-5, so each boundary is zero-padded before it is compared with other dates
    const greaterThanOrEqualToFilter = dateFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO);
    if (greaterThanOrEqualToFilter) {
        start = getLaterDate(start, getInclusiveRangeBoundary(greaterThanOrEqualToFilter.value.toString()));
    }

    const greaterThanFilter = dateFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN);
    if (greaterThanFilter) {
        start = getLaterDate(start, getInclusiveRangeBoundary(greaterThanFilter.value.toString(), 1));
    }

    const lowerThanOrEqualToFilter = dateFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO);
    if (lowerThanOrEqualToFilter) {
        end = getEarlierDate(end, getInclusiveRangeBoundary(lowerThanOrEqualToFilter.value.toString()));
    }

    const lowerThanFilter = dateFilters.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN);
    if (lowerThanFilter) {
        end = getEarlierDate(end, getInclusiveRangeBoundary(lowerThanFilter.value.toString(), -1));
    }

    return {start, end};
}

/**
 * Returns whether the search query's date filters fall entirely or partially before violation snapshots were available.
 */
function isSearchBeforeViolationsSnapshotStarted(queryJSON: SearchQueryJSON | undefined, violationSnapshotStartedAt: string | undefined): boolean {
    if (!violationSnapshotStartedAt || !queryJSON) {
        return false;
    }

    const {start, end} = getDateFilterRange(queryJSON);

    if (start && start < violationSnapshotStartedAt) {
        return true;
    }

    if (end && end < violationSnapshotStartedAt) {
        return true;
    }

    return false;
}

/**
 * Returns the start and end date range for a date preset.
 */
function getDateRangeForPreset(preset: SearchDatePreset, now = new Date()): {start: string; end: string} {
    let start: Date;
    let end: Date;
    const lastWeek = subWeeks(now, 1);
    const lastMonth = subMonths(now, 1);
    const lastQuarter = subQuarters(now, 1);
    const lastYear = subYears(now, 1);

    // Weeks start on Sunday regardless of locale, matching the week buckets of group-by:week.
    const weekOptions = {weekStartsOn: 0} as const;

    switch (preset) {
        case CONST.SEARCH.DATE_PRESETS.THIS_WEEK:
            start = startOfWeek(now, weekOptions);
            end = endOfWeek(now, weekOptions);
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_WEEK:
            start = startOfWeek(lastWeek, weekOptions);
            end = endOfWeek(lastWeek, weekOptions);
            break;
        case CONST.SEARCH.DATE_PRESETS.THIS_MONTH:
            start = startOfMonth(now);
            end = endOfMonth(now);
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_MONTH:
            start = startOfMonth(lastMonth);
            end = endOfMonth(lastMonth);
            break;
        case CONST.SEARCH.DATE_PRESETS.THIS_QUARTER:
            start = startOfQuarter(now);
            end = endOfQuarter(now);
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_QUARTER:
            start = startOfQuarter(lastQuarter);
            end = endOfQuarter(lastQuarter);
            break;
        // Year to date is deprecated and kept as an alias of this year, so saved searches and links still resolve.
        case CONST.SEARCH.DATE_PRESETS.THIS_YEAR:
        case CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE:
            start = startOfYear(now);
            end = endOfYear(now);
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_YEAR:
            start = startOfYear(lastYear);
            end = endOfYear(lastYear);
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS:
            start = subDays(now, 29);
            end = now;
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS:
            start = subDays(now, 89);
            end = now;
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS:
            start = startOfMonth(subMonths(now, 5));
            end = endOfMonth(now);
            break;
        case CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS:
            start = startOfMonth(subMonths(now, 11));
            end = endOfMonth(now);
            break;
        default:
            return {start: '', end: ''};
    }

    return {
        start: format(start, 'yyyy-MM-dd'),
        end: format(end, 'yyyy-MM-dd'),
    };
}

/**
 * Generates object with search filter values, in a format that can be consumed by SearchAdvancedFiltersForm.
 * Main usage of this is to generate the initial values for AdvancedFilters from existing query.
 *
 * Reverse operation of buildQueryStringFromFilterFormValues()
 */
// Adds bankAccountList and currentUserAccountID for the new bank account and from:me filters. Refactoring this to a params object would touch every call site and is out of scope here.
function buildFilterFormValuesFromQuery(
    queryJSON: SearchQueryJSON,
    policyCategories: OnyxCollection<Record<string, Pick<OnyxTypes.PolicyCategory, 'name'>>>,
    currencyList: OnyxTypes.CurrencyList,
    personalDetails: OnyxTypes.PersonalDetailsList | undefined,
    cardList: OnyxTypes.CardList | undefined,
    reports: OnyxCollection<OnyxTypes.Report>,
    taxRates: Record<string, string[]>,
    currentUserAccountID?: number,
    bankAccountList?: OnyxTypes.BankAccountList,
) {
    const filters = queryJSON.flatFilters;
    const filtersForm: Partial<SearchAdvancedFiltersForm> = {};
    const policyID = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);

    // Pre-compute dynamic validation Sets once (avoids recreating per filter iteration)
    const validCurrencies = new Set(Object.keys(currencyList));
    const allTaxRateKeys = new Set(Object.values(taxRates).flat());

    for (const queryFilter of filters) {
        const filterList = queryFilter.filters;
        const filterKey = queryFilter.key;
        const filterValues = filterList.map((item) => item.value.toString());

        const isNegated = filterList.some((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO);

        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID || filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues;
        }
        if (
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_ID
        ) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.join(',');
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT || filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION || filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TITLE) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.join(',');
            if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT && !isNegated) {
                filtersForm[FILTER_KEYS.MERCHANT_OPERATOR] = filterList.some((item) => item.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO)
                    ? CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO
                    : DEFAULT_MERCHANT_OPERATOR;
            }
        }
        if (
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_USER_ID ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.SUBMITTER_PAYROLL_ID ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.ORDER_DEAL_NUMBERS
        ) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.join(',');
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION) {
            const actionValue = filterValues.join(',');
            filtersForm[addNegation(filterKey, isNegated)] = Object.values(CONST.SEARCH.ACTION_FILTERS).find((action) => action === actionValue);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((expenseType): expenseType is ExpenseTypeValue => VALID_EXPENSE_TYPES.has(expenseType));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE) {
            const receiptTypeValues = filterValues.filter((receiptType): receiptType is ReceiptTypeValue => VALID_RECEIPT_TYPES.has(receiptType));
            if (isNegated) {
                filtersForm[FILTER_KEYS.RECEIPT_TYPE_NOT] = receiptTypeValues;
            } else {
                filtersForm[FILTER_KEYS.RECEIPT_TYPE] = receiptTypeValues;
            }
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.map(normalizeTravelTypeValue).filter(isTravelTypeValue);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.map(normalizeTravelPlatformValue).filter(isTravelPlatformValue);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION) {
            const violationNames = filterValues.filter(isViolationName);
            if (isNegated) {
                filtersForm[FILTER_KEYS.VIOLATION_NOT] = violationNames;
            } else {
                filtersForm[FILTER_KEYS.VIOLATION] = violationNames;
            }
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.find((transactionStatus): transactionStatus is TransactionStatusValue =>
                VALID_TRANSACTION_STATUSES.has(transactionStatus),
            );
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter(isHasFilterValue);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.IS) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((isType): isType is IsFilterValue => VALID_IS_TYPES.has(isType));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.find((withdrawalType): withdrawalType is SearchWithdrawalType => VALID_WITHDRAWAL_TYPES.has(withdrawalType));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((withdrawalStatus): withdrawalStatus is ValueOf<typeof CONST.SEARCH.SETTLEMENT_STATUS> =>
                VALID_WITHDRAWAL_STATUSES.has(withdrawalStatus),
            );
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((status): status is ValueOf<typeof CONST.SEARCH.PAID_STATUS> => VALID_PAID_STATUSES.has(status));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((change): change is ValueOf<typeof CONST.SEARCH.APPROVAL_CHANGE> => VALID_APPROVAL_CHANGES.has(change));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((card) => cardList?.[card]);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT) {
            // Drop unknown IDs and partially-setup accounts (SETUP/VERIFYING/PENDING). The filter looks backward at
            // withdrawals that already paid expenses, so a saved search should survive an account changing state
            // (BUSINESS -> LOCKED, etc), but a partially-setup account has paid no expenses and can never match -
            // keeping its ID would leave the chip visible while the picker hides it. When bankAccountList is still
            // loading (undefined), keep the saved IDs as-is so useSearchFilterSync does not record an empty signature
            // and skip the re-sync once Onyx hydrates.
            filtersForm[addNegation(filterKey, isNegated)] = bankAccountList
                ? filterValues.filter((bankAccountID) => {
                      const bankAccount = bankAccountList[bankAccountID];
                      return !!bankAccount && !isBankAccountPartiallySetup(bankAccount.accountData?.state);
                  })
                : filterValues;
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((feed) => feed);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((tax) => allTaxRateKeys.has(tax));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.IN) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((id) => reports?.[`${ONYXKEYS.COLLECTION.REPORT}${id}`]?.reportID);
        }
        if (
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TO ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTER ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY
        ) {
            const resolvedValues = filterValues.map((id) => (id === CONST.SEARCH.ME && currentUserAccountID ? currentUserAccountID.toString() : id));
            filtersForm[addNegation(filterKey, isNegated)] = resolvedValues.filter((id) => personalDetails?.[id]);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE) {
            // Don't filter attendee values by personalDetails - they can be accountIDs OR display names for name-only attendees
            filtersForm[addNegation(filterKey, isNegated)] = filterValues;
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO || queryFilter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE) {
            const isTemplate = queryFilter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO_TEMPLATE;
            const values = filterValues.map((value) => getExportedToPickerValue(value, isTemplate));
            const formKey = addNegation(CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO, isNegated);
            // A saved destination can be missing from the current picker options.
            filtersForm[formKey] = [...new Set([...(filtersForm[formKey] ?? []), ...values])];
        }

        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.PAYER) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.find((id) => personalDetails?.[id]);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY || filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY) {
            filtersForm[addNegation(filterKey, isNegated)] = filterValues.filter((currency) => validCurrencies.has(currency));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.GROUP_CURRENCY) {
            filtersForm[filterKey] = filterValues.find((currency) => validCurrencies.has(currency));
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG) {
            // Tag values are kept as-is: with server-side tag pagination the local tag data is never complete, so validating against it would silently drop valid tags
            filtersForm[addNegation(filterKey, isNegated)] = filterValues;
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY) {
            const uniqueCategories = new Set<string>();
            const categoryLists = getAllPolicyValues(policyID, ONYXKEYS.COLLECTION.POLICY_CATEGORIES, policyCategories);
            for (const item of categoryLists) {
                for (const category of Object.values(item ?? {})) {
                    uniqueCategories.add(category.name);
                }
            }
            const hasEmptyCategoriesInFilter = filterValues.includes(CONST.SEARCH.CATEGORY_EMPTY_VALUE);
            // If empty categories are found, append the CATEGORY_EMPTY_VALUE to filtersForm.
            filtersForm[addNegation(filterKey, isNegated)] = filterValues
                .filter((name) => uniqueCategories.has(name))
                .concat(hasEmptyCategoriesInFilter ? [CONST.SEARCH.CATEGORY_EMPTY_VALUE] : []);
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR) {
            // Vendor names are matched by text on the server and the synced vendor lists load lazily, so the typed values are kept as-is.
            filtersForm[addNegation(filterKey, isNegated)] = filterValues;
        }
        if (filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD) {
            filtersForm[filterKey] = filterValues
                ?.map((filter) => {
                    // A short report reference is quoted too, since the parser reads a bare one in an expense search as a report filter,
                    // and the form can switch the search to expenses before it is saved
                    if (filter.includes(' ') || isKeywordReadAsReportID(filter, CONST.SEARCH.DATA_TYPES.EXPENSE)) {
                        return `"${filter}"`;
                    }
                    return filter;
                })
                .join(' ');
        }

        const dateFilterKey = DATE_FILTER_KEYS.find((key: string) => key === filterKey);
        if (dateFilterKey) {
            const negatedKey = `${dateFilterKey}${CONST.SEARCH.NOT_MODIFIER}` as const;
            const beforeKey = `${dateFilterKey}${CONST.SEARCH.DATE_MODIFIERS.BEFORE}` as const;
            const afterKey = `${dateFilterKey}${CONST.SEARCH.DATE_MODIFIERS.AFTER}` as const;
            const onKey = `${dateFilterKey}${CONST.SEARCH.DATE_MODIFIERS.ON}` as const;
            const rangeKey = `${dateFilterKey}${CONST.SEARCH.DATE_MODIFIERS.RANGE}` as const;

            const beforeFilter = filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN && isValidDate(filter.value.toString()));
            const afterFilter = filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN && isValidDate(filter.value.toString()));
            const rangeStartFilter = filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO && isValidDate(filter.value.toString()));
            const rangeEndFilter = filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO && isValidDate(filter.value.toString()));

            // The `On` and `Not on` filter could be either a date or a date preset (e.g. Last month)
            const negatedFilter = filterList.find((filter) => {
                return filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO && (isValidDate(filter.value.toString()) || isSearchDatePreset(filter.value.toString()));
            });
            const onFilter = filterList.find((filter) => {
                return filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && (isValidDate(filter.value.toString()) || isSearchDatePreset(filter.value.toString()));
            });
            const existingRangeBoundaries = parseRangeQueryValue(filtersForm[rangeKey]);
            const rangeValue = getRangeQueryValue(
                getLaterDate(rangeStartFilter?.value.toString(), existingRangeBoundaries.from),
                getEarlierDate(rangeEndFilter?.value.toString(), existingRangeBoundaries.to),
            );

            filtersForm[beforeKey] = getEarlierDate(beforeFilter?.value.toString(), filtersForm[beforeKey]);
            filtersForm[afterKey] = getLaterDate(afterFilter?.value.toString(), filtersForm[afterKey]);
            filtersForm[onKey] = onFilter ? normalizeDatePreset(onFilter.value.toString()) : filtersForm[onKey];
            filtersForm[negatedKey] = negatedFilter ? normalizeDatePreset(negatedFilter.value.toString()) : filtersForm[negatedKey];

            if (rangeValue) {
                filtersForm[rangeKey] = rangeValue;
                continue;
            }
            filtersForm[rangeKey] = undefined;
        }

        const amountFilterKey = AMOUNT_FILTER_KEYS.find((key: string) => key === filterKey);
        if (amountFilterKey) {
            const negatedKey = `${amountFilterKey}${CONST.SEARCH.NOT_MODIFIER}` as const;
            const equalToKey = `${amountFilterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO}` as const;
            const lessThanKey = `${amountFilterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN}` as const;
            const greaterThanKey = `${amountFilterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN}` as const;
            const greaterThanOrEqualToKey = `${amountFilterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO}` as const;
            const lessThanOrEqualToKey = `${amountFilterKey}${CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO}` as const;

            const isValidAmount = (value: string) => {
                const parsed = parseAmountFilterValue(value);
                if (parsed.currency && !supportsAmountFilterCurrency(filterKey)) {
                    return false;
                }

                // Bare amounts use integer hundredths, so they need two extra digits and no decimals.
                // Amounts with a currency use decimals, such as "12.00 USD".
                return validateAmount(parsed.amount, parsed.currency ? CONST.DEFAULT_CURRENCY_DECIMALS : 0, CONST.IOU.AMOUNT_MAX_LENGTH + (parsed.currency ? 0 : 2), true);
            };

            filtersForm[equalToKey] =
                filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && isValidAmount(filter.value.toString()))?.value.toString() ??
                filtersForm[equalToKey];
            filtersForm[lessThanKey] =
                filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN && isValidAmount(filter.value.toString()))?.value.toString() ??
                filtersForm[lessThanKey];
            filtersForm[greaterThanKey] =
                filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN && isValidAmount(filter.value.toString()))?.value.toString() ??
                filtersForm[greaterThanKey];
            filtersForm[greaterThanOrEqualToKey] =
                filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO && isValidAmount(filter.value.toString()))?.value.toString() ??
                filtersForm[greaterThanOrEqualToKey];
            filtersForm[lessThanOrEqualToKey] =
                filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO && isValidAmount(filter.value.toString()))?.value.toString() ??
                filtersForm[lessThanOrEqualToKey];
            filtersForm[negatedKey] =
                filterList.find((filter) => filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO && isValidAmount(filter.value.toString()))?.value.toString() ??
                filtersForm[negatedKey];
        }

        if (
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED_UNRESOLVED ||
            filterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD
        ) {
            const validBooleanTypes = Object.values(CONST.SEARCH.BOOLEAN);
            filtersForm[addNegation(filterKey, isNegated)] = validBooleanTypes.find((value) => filterValues.at(0) === value);
        }

        if (filterKey.startsWith(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX)) {
            const suffix = filterKey.replace(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX, '');

            const textKey: ReportFieldTextKey = `${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}${suffix}`;
            const negatedKey: ReportFieldNegatedKey = `${CONST.SEARCH.REPORT_FIELD.NOT_PREFIX}${suffix}`;
            const dateOnKey: ReportFieldDateKey = `${CONST.SEARCH.REPORT_FIELD.ON_PREFIX}${suffix}`;
            const dateBeforeKey: ReportFieldDateKey = `${CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX}${suffix}`;
            const dateAfterKey: ReportFieldDateKey = `${CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX}${suffix}`;
            const dateRangeKey: ReportFieldDateKey = `${CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX}${suffix}`;

            let dateBeforeFilter;
            let dateAfterFilter;
            let dateOnFilter;
            let dateRangeStartFilter;
            let dateRangeEndFilter;
            let negatedFilter;
            let textFilter;

            for (const filter of filterList) {
                if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN && isValidDate(filter.value.toString())) {
                    dateBeforeFilter = filter;
                } else if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN && isValidDate(filter.value.toString())) {
                    dateAfterFilter = filter;
                } else if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO && isValidDate(filter.value.toString())) {
                    dateRangeStartFilter = filter;
                } else if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO && isValidDate(filter.value.toString())) {
                    dateRangeEndFilter = filter;
                } else if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && (isValidDate(filter.value.toString()) || isSearchDatePreset(filter.value.toString()))) {
                    dateOnFilter = filter;
                } else if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                    negatedFilter = filter;
                } else if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && !isValidDate(filter.value.toString()) && !isSearchDatePreset(filter.value.toString())) {
                    textFilter = filter;
                }
            }

            const existingRangeBoundaries = parseRangeQueryValue(filtersForm[dateRangeKey]);
            const rangeValue = getRangeQueryValue(
                getLaterDate(dateRangeStartFilter?.value.toString(), existingRangeBoundaries.from),
                getEarlierDate(dateRangeEndFilter?.value.toString(), existingRangeBoundaries.to),
            );

            filtersForm[textKey] = textFilter?.value.toString() ?? filtersForm[textKey];
            filtersForm[negatedKey] = negatedFilter?.value.toString() ?? filtersForm[negatedKey];
            filtersForm[dateOnKey] = dateOnFilter ? normalizeDatePreset(dateOnFilter.value.toString()) : filtersForm[dateOnKey];
            filtersForm[dateBeforeKey] = getEarlierDate(dateBeforeFilter?.value.toString(), filtersForm[dateBeforeKey]);
            filtersForm[dateAfterKey] = getLaterDate(dateAfterFilter?.value.toString(), filtersForm[dateAfterKey]);

            if (rangeValue) {
                filtersForm[dateRangeKey] = rangeValue;
                continue;
            }
            filtersForm[dateRangeKey] = undefined;
        }
    }

    // The UI doesn't combine date presets with other date modifiers, but a raw query string can.
    // When that happens, we resolve the preset to a date range, merge with the explicit constraints,
    // and store as one range.
    for (const dateKey of DATE_FILTER_KEYS) {
        const onKey = `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.ON}` as const;
        const rangeKey = `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.RANGE}` as const;
        const beforeKey = `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.BEFORE}` as const;
        const afterKey = `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.AFTER}` as const;

        if (!isSearchDatePreset(filtersForm[onKey]) || !(filtersForm[rangeKey] ?? filtersForm[beforeKey] ?? filtersForm[afterKey])) {
            continue;
        }

        const presetRange = getDateRangeForPreset(filtersForm[onKey]);
        if (!presetRange.start || !presetRange.end) {
            continue;
        }

        const existingRange = parseRangeQueryValue(filtersForm[rangeKey]);
        const newRangeStart = getLaterDate(getLaterDate(presetRange.start, existingRange.from), getInclusiveRangeBoundary(filtersForm[afterKey], 1));
        const newRangeEnd = getEarlierDate(getEarlierDate(presetRange.end, existingRange.to), getInclusiveRangeBoundary(filtersForm[beforeKey], -1));

        filtersForm[rangeKey] = getRangeQueryValue(newRangeStart, newRangeEnd);
        filtersForm[onKey] = undefined;
        filtersForm[beforeKey] = undefined;
        filtersForm[afterKey] = undefined;
    }

    const typeValue = Object.values(CONST.SEARCH.DATA_TYPES).find((value) => value === queryJSON.type);
    filtersForm[FILTER_KEYS.TYPE] = typeValue ? queryJSON.type : CONST.SEARCH.DATA_TYPES.EXPENSE;

    if (queryJSON.groupBy) {
        filtersForm[FILTER_KEYS.GROUP_BY] = queryJSON.groupBy;

        // View is only allowed when groupBy is set
        if (queryJSON.view) {
            filtersForm[FILTER_KEYS.VIEW] = queryJSON.view;
        }
    }

    if (queryJSON.columns) {
        const columns = [queryJSON.columns].flat();
        filtersForm[FILTER_KEYS.COLUMNS] = columns;
    }

    if (queryJSON.leftPinnedColumns) {
        filtersForm[FILTER_KEYS.LEFT_PINNED_COLUMNS] = [queryJSON.leftPinnedColumns].flat();
    }

    if (queryJSON.rightPinnedColumns) {
        filtersForm[FILTER_KEYS.RIGHT_PINNED_COLUMNS] = [queryJSON.rightPinnedColumns].flat();
    }

    if (queryJSON.limit !== undefined) {
        filtersForm[FILTER_KEYS.LIMIT] = queryJSON.limit.toString();
    }
    if (queryJSON.tagLevel !== undefined) {
        filtersForm[FILTER_KEYS.TAG_LEVEL] = queryJSON.tagLevel.toString();
        if (queryJSON.tagParent !== undefined) {
            filtersForm[FILTER_KEYS.TAG_PARENT] = queryJSON.tagParent;
        }
    }

    const footerSelection = getFooterSelectionFromQuery(queryJSON);
    if (footerSelection.footerCount) {
        filtersForm[FILTER_KEYS.FOOTER_COUNT] = footerSelection.footerCount;
    }

    if (footerSelection.footerTotal) {
        filtersForm[FILTER_KEYS.FOOTER_TOTAL] = footerSelection.footerTotal;
    }

    if (footerSelection.footerCurrency) {
        filtersForm[FILTER_KEYS.FOOTER_CURRENCY] = footerSelection.footerCurrency;
    }

    if (queryJSON.compare) {
        filtersForm[FILTER_KEYS.COMPARE] = queryJSON.compare;
    }

    filtersForm[FILTER_KEYS.EXCLUDED_VIOLATIONS] = queryJSON.excludedViolations;

    return filtersForm;
}

/**
 * Returns the policy name for a given policy ID.
 * First checks the policies collection, then falls back to cached names in reports (policyName or oldPolicyName).
 * This ensures workspace names remain visible even after a user is removed from the workspace.
 */
function getPolicyNameWithFallback(policyID: string, policies: OnyxCollection<OnyxTypes.Policy>, reports?: OnyxCollection<OnyxTypes.Report>): string {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}`;
    const policy = policies?.[policyKey];

    if (policy?.name) {
        return policy.name;
    }

    // Fallback: find cached name from reports that reference this policy
    if (!reports) {
        return policyID;
    }

    const reportWithPolicyName = Object.values(reports).find((report) => report?.policyID === policyID && (report?.policyName ?? report?.oldPolicyName));

    return reportWithPolicyName?.policyName ?? reportWithPolicyName?.oldPolicyName ?? policyID;
}

type GetFilterDisplayValueParams = {
    filterName: string;
    filterValue: string;
    personalDetails: OnyxTypes.PersonalDetailsList | undefined;
    reports: OnyxCollection<OnyxTypes.Report>;
    cardList: OnyxTypes.CardList | undefined;
    cardFeeds: OnyxCollection<OnyxTypes.CardFeeds>;
    policies: OnyxCollection<OnyxTypes.Policy>;
    currentUserAccountID: number;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    reportAttributes?: OnyxTypes.ReportAttributesDerivedValue['reports'];
    feedKeysWithCards?: FeedKeysWithAssignedCards;
    bankAccountList?: OnyxTypes.BankAccountList;
};

/**
 * Returns the human-readable "pretty" string for a specified filter value.
 */
function getFilterDisplayValue({
    filterName,
    filterValue,
    personalDetails,
    reports,
    cardList,
    cardFeeds,
    policies,
    currentUserAccountID,
    translate,
    formatPhoneNumber,
    reportAttributes,
    feedKeysWithCards,
    bankAccountList,
}: GetFilterDisplayValueParams) {
    if (
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TO ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.PAYER ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTER ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE
    ) {
        if (filterValue === CONST.SEARCH.ME) {
            return CONST.SEARCH.ME;
        }
        return filterValue === currentUserAccountID.toString()
            ? CONST.SEARCH.ME
            : temporaryGetDisplayNameOrDefault({
                  passedPersonalDetails: personalDetails?.[filterValue],
                  defaultValue: filterValue,
                  shouldFallbackToHidden: false,
                  translate,
                  formatPhoneNumber,
              });
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID) {
        const cardID = parseInt(filterValue, 10);
        if (Number.isNaN(cardID)) {
            return filterValue;
        }
        return getCardDescription(cardList?.[cardID], translate) || filterValue;
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT) {
        const bankAccount = bankAccountList?.[filterValue];
        if (!bankAccount) {
            return filterValue;
        }
        return getBankAccountSearchLabel(bankAccount);
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.IN) {
        const filterReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${filterValue}`];
        return getReportName(filterReport, filterReport?.reportID ? reportAttributes?.[filterReport.reportID]?.reportName : undefined) || filterValue;
    }
    if (
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TOTAL ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.CONVERTED_AMOUNT ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_AMOUNT ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_DEBITED ||
        filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT_REIMBURSED
    ) {
        // Added 2 here as this is the maximum number of decimals an amount can have. So, we can run a search with 2 decimals here.
        const frontendAmount = convertToFrontendAmountAsInteger(Number(filterValue), 2);
        return Number.isNaN(frontendAmount) ? filterValue : frontendAmount.toString();
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG) {
        return getCleanedTagName(filterValue);
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED) {
        const cardFeedsForDisplay = getCardFeedsForDisplay(cardFeeds, cardList, translate, feedKeysWithCards);
        return cardFeedsForDisplay[filterValue]?.name ?? filterValue;
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID) {
        return getPolicyNameWithFallback(filterValue, policies, reports);
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION) {
        return getViolationDisplayName(filterValue, translate);
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE) {
        return getTravelTypeDisplayName(filterValue, translate);
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM) {
        return getTravelPlatformDisplayName(filterValue, translate);
    }
    if (filterName === CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO) {
        // A query can carry a standard template's ID, so display the label the backend records for it. Custom template names are returned as-is.
        return getStandardExportTemplateDisplayName(filterValue);
    }
    return filterValue;
}

// eslint-disable-next-line @typescript-eslint/max-params
function getDisplayQueryFiltersForKey(
    key: string,
    queryFilter: QueryFilter[],
    personalDetails: OnyxTypes.PersonalDetailsList | undefined,
    reports: OnyxCollection<OnyxTypes.Report>,
    taxRates: Record<string, string[]>,
    cardList: OnyxTypes.CardList | undefined,
    cardFeeds: OnyxCollection<OnyxTypes.CardFeeds>,
    policies: OnyxCollection<OnyxTypes.Policy>,
    currentUserAccountID: number,
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAttributes?: OnyxTypes.ReportAttributesDerivedValue['reports'],
    feedKeysWithCards?: FeedKeysWithAssignedCards,
    bankAccountList?: OnyxTypes.BankAccountList,
) {
    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE) {
        const operator = queryFilter.at(0)?.operator ?? CONST.SEARCH.SYNTAX_OPERATORS.AND;
        const taxRateEntries = Object.entries(taxRates);
        const taxRateNames = queryFilter.flatMap((filter) => {
            const taxRateID = filter.value.toString();
            const names = taxRateEntries.filter(([, taxRateIDs]) => taxRateIDs.includes(taxRateID)).map(([name]) => name);
            return names.length > 0 ? names : taxRateID;
        });

        return Array.from(new Set(taxRateNames), (value) => ({operator, value}));
    }

    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED) {
        const cardFeedsForDisplay = getCardFeedsForDisplay(cardFeeds, cardList, translate, feedKeysWithCards);
        return queryFilter.reduce<QueryFilter[]>((acc, filter) => {
            const feedKey = filter.value.toString();
            const plaidFeedName = feedKey?.split(CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID)?.at(1);
            if (plaidFeedName) {
                const idPrefix = feedKey?.split('_')?.at(0) ?? CONST.DEFAULT_NUMBER_ID;
                const plaidValue = cardFeedsForDisplay[`${idPrefix}_${CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID}${plaidFeedName}`]?.name;
                if (plaidValue) {
                    acc.push({operator: filter.operator, value: plaidValue});
                }
                return acc;
            }
            const value = cardFeedsForDisplay[feedKey]?.name ?? feedKey;
            acc.push({operator: filter.operator, value});

            return acc;
        }, []);
    }

    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID) {
        return queryFilter.reduce<QueryFilter[]>((acc, filter) => {
            const cardValue = filter.value.toString();
            const cardID = parseInt(cardValue, 10);
            const descriptionCandidate = Number.isNaN(cardID) ? undefined : getCardDescription(cardList?.[cardID], translate);
            const cardDescription = descriptionCandidate === '' ? undefined : descriptionCandidate;
            acc.push({operator: filter.operator, value: cardDescription ?? cardValue});
            return acc;
        }, []);
    }

    if (key === CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT) {
        return queryFilter.map((filter) => ({
            operator: filter.operator,
            value: getFilterDisplayValue({
                filterName: key,
                filterValue: filter.value.toString(),
                personalDetails,
                reports,
                cardList,
                cardFeeds,
                policies,
                currentUserAccountID,
                translate,
                formatPhoneNumber,
                reportAttributes,
                feedKeysWithCards,
                bankAccountList,
            }),
        }));
    }

    return queryFilter.map((filter) => ({
        operator: filter.operator,
        value: getFilterDisplayValue({
            filterName: key,
            filterValue: getUserFriendlyValueForKey(key, filter.value.toString()),
            personalDetails,
            reports,
            cardList,
            cardFeeds,
            policies,
            currentUserAccountID,
            translate,
            formatPhoneNumber,
            reportAttributes,
            feedKeysWithCards,
            bankAccountList,
        }),
    }));
}

function formatDefaultRawFilterSegment(rawFilter: RawQueryFilter, policies: OnyxCollection<OnyxTypes.Policy>, reports?: OnyxCollection<OnyxTypes.Report>) {
    if (rawFilter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT && typeof rawFilter.value === 'string') {
        return `${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT}:${sanitizeTagParentValue(rawFilter.value)}`;
    }

    const rawValues = Array.isArray(rawFilter.value) ? rawFilter.value : [rawFilter.value];
    const cleanedValues = rawValues.map((val) => (typeof val === 'string' ? val.trim() : '')).filter((val) => val.length > 0);

    if (cleanedValues.length === 0) {
        return;
    }

    if (rawFilter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID) {
        const workspaceValues = cleanedValues.map((id) => {
            const policyName = getPolicyNameWithFallback(id, policies, reports);
            return sanitizeSearchValue(policyName);
        });

        if (workspaceValues.length === 0) {
            return;
        }

        return `${getUserFriendlyKey(CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID)}:${workspaceValues.join(',')}`;
    }

    if (rawFilter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY || rawFilter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER) {
        return;
    }

    let userFriendlyKey: SearchQueryTextKey;
    switch (rawFilter.key) {
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE:
            userFriendlyKey = getUserFriendlyKey(CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE);
            break;
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS:
            userFriendlyKey = getUserFriendlyKey(CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS);
            break;
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY:
            userFriendlyKey = getUserFriendlyKey(CONST.SEARCH.SYNTAX_ROOT_KEYS.GROUP_BY);
            break;
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.COLUMNS:
            userFriendlyKey = getUserFriendlyKey(CONST.SEARCH.SYNTAX_ROOT_KEYS.COLUMNS);
            break;
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT:
            userFriendlyKey = getUserFriendlyKey(CONST.SEARCH.SYNTAX_ROOT_KEYS.LIMIT);
            break;
        default:
            userFriendlyKey = getUserFriendlyKey(rawFilter.key);
            break;
    }

    const formattedValues = cleanedValues.map((val) => sanitizeSearchValue(getUserFriendlyValueForKey(rawFilter.key, val)));

    if (!formattedValues.length) {
        return;
    }

    return `${userFriendlyKey}:${formattedValues.join(',')}`;
}

/**
 * Formats a given `SearchQueryJSON` object into the human-readable string version of query.
 * This format of query is the one which we want to display to users.
 * We try to replace every numeric id value with a display version of this value,
 * So: user IDs get turned into emails, report ids into report names etc.
 */
type BuildUserReadableQueryStringParams = {
    queryJSON: SearchQueryJSON;
    PersonalDetails: OnyxTypes.PersonalDetailsList | undefined;
    reports: OnyxCollection<OnyxTypes.Report>;
    taxRates: Record<string, string[]>;
    cardList: OnyxTypes.CardList | undefined;
    cardFeeds: OnyxCollection<OnyxTypes.CardFeeds>;
    policies: OnyxCollection<OnyxTypes.Policy>;
    currentUserAccountID: number;
    autoCompleteWithSpace: boolean;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    feedKeysWithCards?: FeedKeysWithAssignedCards;
    reportAttributes: OnyxTypes.ReportAttributesDerivedValue['reports'] | undefined;
    bankAccountList?: OnyxTypes.BankAccountList;
};

function buildUserReadableQueryString({
    queryJSON,
    PersonalDetails,
    reports,
    taxRates,
    cardList,
    cardFeeds,
    policies,
    currentUserAccountID,
    autoCompleteWithSpace = false,
    translate,
    formatPhoneNumber,
    feedKeysWithCards,
    reportAttributes,
    bankAccountList,
}: BuildUserReadableQueryStringParams) {
    const {type, groupBy, view, columns, leftPinnedColumns, rightPinnedColumns, rawFilterList, flatFilters: filters = [], limit, tagLevel, tagParent, excludedViolations} = queryJSON;

    if (rawFilterList && rawFilterList.length > 0) {
        const segments: string[] = [];

        for (const rawFilter of rawFilterList) {
            if (!rawFilter) {
                continue;
            }

            if (rawFilter.isDefault) {
                const defaultSegment = formatDefaultRawFilterSegment(rawFilter, policies, reports);
                if (defaultSegment) {
                    segments.push(defaultSegment);
                }
                continue;
            }

            const rawValues = Array.isArray(rawFilter.value) ? rawFilter.value : [rawFilter.value];
            const queryFilters = rawValues
                .map((val) => (val ?? '').toString())
                .filter((val) => val.length > 0)
                .map((val) => ({
                    operator: rawFilter.operator,
                    value: val,
                }));

            if (!queryFilters.length) {
                continue;
            }

            const displayQueryFilters = getDisplayQueryFiltersForKey(
                rawFilter.key,
                queryFilters,
                PersonalDetails,
                reports,
                taxRates,
                cardList,
                cardFeeds,
                policies,
                currentUserAccountID,
                translate,
                formatPhoneNumber,
                reportAttributes,
                feedKeysWithCards,
                bankAccountList,
            );

            if (!displayQueryFilters.length) {
                continue;
            }

            const segment = buildFilterValuesString(getUserFriendlyKey(rawFilter.key), displayQueryFilters, type).trim();

            if (segment) {
                segments.push(segment);
            }
        }

        if (segments.length > 0) {
            return segments.join(' ');
        }
    }

    let title = `type:${getUserFriendlyValue(type)}`;

    if (groupBy) {
        title += ` group-by:${getUserFriendlyValue(groupBy)}`;
    }

    if (view && groupBy && wasViewExplicitlySet(queryJSON)) {
        title += ` view:${getUserFriendlyValue(view)}`;
    }

    if (tagLevel !== undefined) {
        title += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_LEVEL}:${tagLevel}`;
        if (tagParent !== undefined) {
            title += ` ${CONST.SEARCH.SYNTAX_ROOT_KEYS.TAG_PARENT}:${sanitizeTagParentValue(tagParent)}`;
        }
    }

    title += excludedViolations?.length ? ` ${getExcludedViolationsSegment(excludedViolations)}` : '';
    for (const [key, columnsValue] of [
        [CONST.SEARCH.SYNTAX_ROOT_KEYS.COLUMNS, columns],
        [CONST.SEARCH.SYNTAX_ROOT_KEYS.LEFT_PINNED_COLUMNS, leftPinnedColumns],
        [CONST.SEARCH.SYNTAX_ROOT_KEYS.RIGHT_PINNED_COLUMNS, rightPinnedColumns],
    ] as const) {
        const columnList = [columnsValue ?? []].flat();
        if (columnList.length > 0) {
            // A report field column is named after its field, so a comma or quote in its name must not change how the query is parsed
            title += ` ${getUserFriendlyKey(key)}:${columnList.map((column) => sanitizeFilterValue(getUserFriendlyValue(column))).join(',')}`;
        }
    }

    for (const filterObject of filters) {
        const key = filterObject.key;
        const displayQueryFilters = getDisplayQueryFiltersForKey(
            key,
            filterObject.filters,
            PersonalDetails,
            reports,
            taxRates,
            cardList,
            cardFeeds,
            policies,
            currentUserAccountID,
            translate,
            formatPhoneNumber,
            reportAttributes,
            feedKeysWithCards,
            bankAccountList,
        );

        if (!displayQueryFilters.length) {
            continue;
        }

        title += buildFilterValuesString(getUserFriendlyKey(key), displayQueryFilters, type);
    }

    if (limit !== undefined) {
        title += ` limit:${limit}`;
    }

    if (autoCompleteWithSpace && !title.endsWith(' ')) {
        title += ' ';
    }

    return title;
}

/**
 * Returns properly built QueryString for a canned query, with the optional policyID.
 */
function buildCannedSearchQuery({
    type = CONST.SEARCH.DATA_TYPES.EXPENSE,
    policyID,
    cardID,
    groupBy,
}: {
    type?: SearchDataTypes;
    policyID?: string;
    cardID?: string;
    groupBy?: string;
} = {}): SearchQueryString {
    let queryString = `type:${type}`;

    if (groupBy) {
        queryString += ` group-by:${groupBy}`;
    }

    if (policyID) {
        queryString += ` policyID:${policyID}`;
    }

    if (cardID) {
        queryString += ` expense-type:card card:${cardID}`;
    }

    // Parse the query to fill all default query fields with values
    const normalizedQueryJSON = buildSearchQueryJSON(queryString);
    return buildSearchQueryString(normalizedQueryJSON);
}

function hasNonFooterFilters(queryJSON: SearchQueryJSON | Readonly<SearchQueryJSON>) {
    return !!queryJSON.filters && queryJSON.flatFilters.some((filter) => !FOOTER_FILTER_KEYS.has(filter.key));
}

function isDefaultExpensesQuery(queryJSON: SearchQueryJSON | Readonly<SearchQueryJSON>) {
    return queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE && !hasNonFooterFilters(queryJSON) && !queryJSON.groupBy;
}

function isDefaultExpenseReportsQuery(queryJSON: SearchQueryJSON | Readonly<SearchQueryJSON>) {
    return queryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT && !hasNonFooterFilters(queryJSON) && !queryJSON.groupBy;
}

/**
 * Always show `No category` and `No tag` as the first option
 */
const sortOptionsWithEmptyValue = (a: string, b: string, localeCompare: LocaleContextProps['localeCompare']) => {
    if (a === CONST.SEARCH.CATEGORY_EMPTY_VALUE || a === CONST.SEARCH.TAG_EMPTY_VALUE) {
        return -1;
    }
    if (b === CONST.SEARCH.CATEGORY_EMPTY_VALUE || b === CONST.SEARCH.TAG_EMPTY_VALUE) {
        return 1;
    }
    return localeCompare(a, b);
};

/**
 *  Given a search query, this function will standardize the query by replacing display values with their corresponding IDs.
 */
function traverseAndUpdatedQuery(
    queryJSON: SearchQueryJSON | Readonly<SearchQueryJSON>,
    computeNodeValue: (left: SyntaxFilterKey, right: string | string[], operator: ASTNode['operator']) => string | string[],
) {
    const standardQuery: SearchQueryJSON = cloneDeep(queryJSON);
    const filters = standardQuery.filters;
    const traverse = (node: ASTNode) => {
        if (!node.operator) {
            return;
        }
        if (typeof node.left === 'object') {
            traverse(node.left);
        }
        if (typeof node.right === 'object' && !Array.isArray(node.right)) {
            traverse(node.right);
        }

        if (typeof node.left !== 'object' && (Array.isArray(node.right) || typeof node.right === 'string')) {
            // eslint-disable-next-line no-param-reassign
            node.right = computeNodeValue(node.left, node.right, node.operator);
        }
    };

    if (filters) {
        traverse(filters);
    }

    standardQuery.flatFilters = getFilters(standardQuery);
    return standardQuery;
}

function getKeywordQueryWithCurrentSearchContext(queryString: SearchQueryString, currentQueryJSON: Readonly<SearchQueryJSON>): SearchQueryString {
    // The search box shows the report references it turned into a report filter, so the typed text replaces them too
    const ownedKeys = new Set<string>([
        CONST.SEARCH.SYNTAX_FILTER_KEYS.KEYWORD,
        ...(getSearchBoxReportReferences(currentQueryJSON).length ? [CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID] : []),
    ]);
    const currentFiltersWithoutKeywords = currentQueryJSON.flatFilters.filter((filter) => !ownedKeys.has(filter.key));
    const currentQueryString = buildSearchQueryString({...currentQueryJSON, flatFilters: currentFiltersWithoutKeywords});
    return `${currentQueryString} ${escapeKeyword(queryString)}`;
}

/**
 * Returns new string query, after parsing it and traversing to update some filter values.
 * If there are any personal emails, it will try to substitute them with accountIDs
 * The deprecated Year to date preset is mapped to This year
 * An expense query grouped by violation with no violation has value gets both violation has values
 */
function getQueryWithUpdatedValues(query: string, shouldSkipAmountConversion = false, policies?: OnyxCollection<OnyxTypes.Policy>) {
    const queryJSON = buildSearchQueryJSON(query);

    if (!queryJSON) {
        Log.alert(`${CONST.ERROR.ENSURE_BUG_BOT} user query failed to parse`, {}, false);
        return;
    }

    const computeNodeValue = (left: SyntaxFilterKey, right: string | string[], operator: ASTNode['operator']) =>
        normalizeDatePresetFilterValue(left, getUpdatedFilterValue(left, right, shouldSkipAmountConversion, policies), operator);
    const standardizedQuery = traverseAndUpdatedQuery(queryJSON, computeNodeValue);
    const rawFilterList = getRawFilterListFromQuery(query);
    const hasInFilter = rawFilterList?.some((filter) => !filter.isDefault && filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.IN) ?? false;
    const hasExplicitType = rawFilterList?.some((filter) => filter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.TYPE) ?? false;

    if (hasInFilter && !hasExplicitType) {
        standardizedQuery.type = CONST.SEARCH.DATA_TYPES.CHAT;
    }

    // A typed violation grouping gets both violation has values, the same as choosing it in the filters UI (see
    // useUpdateFilterQuery), so the Has pill shows which stages the groups count. A typed violation has value, even a
    // negated one, already picks the stages, so the query is left alone then.
    if (
        standardizedQuery.type === CONST.SEARCH.DATA_TYPES.EXPENSE &&
        standardizedQuery.groupBy === CONST.SEARCH.GROUP_BY.VIOLATION &&
        !queryHasHasFilter(standardizedQuery, VIOLATION_HAS_VALUES, true)
    ) {
        const violationHasFilters = VIOLATION_HAS_VALUES.map((value) => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, value}));
        // Values next to a negated one are written into its `-has:` list, so they only join a group with no negated values
        const hasFilterGroup = standardizedQuery.flatFilters.find(
            (filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS && filter.filters.every((hasFilter) => hasFilter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO),
        );
        if (hasFilterGroup) {
            hasFilterGroup.filters.push(...violationHasFilters);
        } else {
            standardizedQuery.flatFilters.push({key: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS, filters: violationHasFilters});
        }
    }

    return buildSearchQueryString(standardizedQuery);
}

function isSearchRootParams(params: unknown): params is SearchRootParams {
    return (
        !!params &&
        typeof params === 'object' &&
        'q' in params &&
        typeof params.q === 'string' &&
        (!('rawQuery' in params) || params.rawQuery === undefined || typeof params.rawQuery === 'string')
    );
}

function isUnknownArray(value: unknown): value is unknown[] {
    return Array.isArray(value);
}

function getParamsState(params: unknown): unknown {
    return isRecord(params) ? params.state : undefined;
}

function getRoutes(state: unknown): unknown[] | undefined {
    if (!isRecord(state) || !isUnknownArray(state.routes)) {
        return undefined;
    }
    return state.routes;
}

function getLastRouteByName(state: unknown, routeName: string): NavigationRouteLike | undefined {
    const routes = getRoutes(state);
    const route = routes?.findLast((candidate) => isRecord(candidate) && candidate.name === routeName);
    return isRecord(route) ? route : undefined;
}

function getSearchRootParamsFromNestedNavigatorParams(params: unknown): SearchRootParams | undefined {
    if (!params || typeof params !== 'object') {
        return undefined;
    }

    const screen = 'screen' in params ? params.screen : undefined;
    const nestedParams = 'params' in params ? params.params : undefined;
    if (screen === SCREENS.SEARCH.ROOT) {
        return isSearchRootParams(nestedParams) ? nestedParams : undefined;
    }

    if (screen === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR) {
        return getSearchRootParamsFromNestedNavigatorParams(nestedParams);
    }

    return undefined;
}

function getSearchRootParamsFromSearchNavigatorState(state: unknown): SearchRootParams | undefined {
    const searchRootRoute = getLastRouteByName(state, SCREENS.SEARCH.ROOT);
    const searchRootParams = searchRootRoute?.params;
    return isSearchRootParams(searchRootParams) ? searchRootParams : undefined;
}

function getSearchRootParamsFromTabState(state: unknown): SearchRootParams | undefined {
    const searchNavigatorRoute = getLastRouteByName(state, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
    return getSearchRootParamsFromNestedNavigatorParams(searchNavigatorRoute?.params) ?? getSearchRootParamsFromSearchNavigatorState(searchNavigatorRoute?.state);
}

function getSearchQueryJSONFromRouteParams(params: unknown) {
    if (!isSearchRootParams(params)) {
        return undefined;
    }

    return buildSearchQueryJSON(params.q, params.rawQuery);
}

function isTabNavigatorRoute(route: unknown): route is NavigationRouteLike {
    return isRecord(route) && route.name === NAVIGATORS.TAB_NAVIGATOR;
}

/**
 * Returns the Search root params a single tab navigator resolves to, or `undefined` when it has no Search state.
 *
 * Nested route params are only consulted when `shouldUseNestedParams` is set, which the caller does for the newest
 * tab navigator only. For an older navigator they are the params it was first opened with, and the user may have
 * changed the query since, so they can be stale. The live or preserved Search state is always current.
 */
function getSearchRootParamsFromTabNavigator(tabNavigator: NavigationRouteLike, shouldUseNestedParams: boolean): TabNavigatorSearchResolution | undefined {
    const tabStateFromParams = getParamsState(tabNavigator.params);
    const tabState = tabNavigator.state ?? (tabNavigator.key ? getPreservedNavigatorState(tabNavigator.key) : undefined) ?? tabStateFromParams;
    const searchNavigator = getLastRouteByName(tabState, NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR);
    const searchNavigatorState = searchNavigator?.state ?? (searchNavigator?.key ? getPreservedNavigatorState(searchNavigator.key) : undefined);

    if (searchNavigatorState) {
        return {params: getSearchRootParamsFromSearchNavigatorState(searchNavigatorState)};
    }

    if (!shouldUseNestedParams) {
        return undefined;
    }

    // When the SearchFullscreenNavigator has never been mounted (e.g. lazy tab not yet visited),
    // neither .state nor the preserved state map will have an entry. Use nested route params when
    // React Navigation provided them and they parse.
    const nestedSearchRootParams =
        getSearchRootParamsFromNestedNavigatorParams(searchNavigator?.params) ??
        getSearchRootParamsFromNestedNavigatorParams(tabNavigator.params) ??
        getSearchRootParamsFromTabState(tabStateFromParams);
    if (nestedSearchRootParams && getSearchQueryJSONFromRouteParams(nestedSearchRootParams)) {
        return {params: nestedSearchRootParams};
    }

    return undefined;
}

/**
 * Resolves the params of the Search root route that the app is currently showing (or would return to),
 * from a navigation state tree.
 *
 * This deliberately does NOT look at the focused route: when an RHP (e.g. a report) is stacked on top of
 * the Search tab, the focused route is the RHP and carries no `q`, but the Search root route underneath
 * still does. It also does not walk only the live tree. A non-focused tab navigator has its nested state
 * dropped from the tree, so the preserved-state map is consulted as well (see `usePreserveNavigatorState`).
 *
 * Tab navigators are walked from newest to oldest and the first one with Search state wins, like the tab bar's
 * `getLastRoute`. A cross-tab push such as "Go to room" adds a newer tab navigator without Search state, so the
 * older Spend tab keeps providing the query. Only the newest one may use nested route params, since an older
 * one's can be stale.
 *
 * Note: the preserved-state map has no subscription, so a `useRootNavigationState` selector built on this
 * only re-reads it on navigation events. Call `getCurrentSearchQueryJSON` imperatively where you need the
 * value at an arbitrary moment (e.g. right after a delegate switch, which clears the map without navigating).
 *
 * Pass `shouldFallBackToDefaultQuery: false` to get `undefined` instead of the default query when no tab
 * navigator has Search state. Reactive readers use this to keep their last real query.
 */
function getSearchRootParamsFromRootState(rootState: unknown, shouldFallBackToDefaultQuery = true): SearchRootParams | undefined {
    const tabNavigators = (getRoutes(rootState) ?? []).filter(isTabNavigatorRoute);
    const newestTabNavigator = tabNavigators.at(-1);

    // Walk newest to oldest. `??` short-circuits, so older tab navigators are not resolved once one has Search state.
    const resolution = tabNavigators.reduceRight<TabNavigatorSearchResolution | undefined>(
        (found, tabNavigator) => found ?? getSearchRootParamsFromTabNavigator(tabNavigator, tabNavigator === newestTabNavigator),
        undefined,
    );

    if (resolution) {
        return resolution.params;
    }

    return shouldFallBackToDefaultQuery ? {q: buildSearchQueryString()} : undefined;
}

function getCurrentSearchQueryJSON() {
    return getSearchQueryJSONFromRouteParams(getSearchRootParamsFromRootState(navigationRef.getRootState()));
}

/**
 * Extracts the query text without the filter parts.
 * This is used to determine if a user's core search terms have changed,
 * ignoring any filter modifications.
 *
 * @param searchQuery - The complete search query string
 * @returns The query without filters (core search terms only)
 */
function getQueryWithoutFilters(searchQuery: string) {
    const queryJSON = buildSearchQueryJSON(searchQuery);
    if (!queryJSON) {
        return '';
    }

    const keywordFilter = queryJSON.flatFilters.find((filter) => filter.key === 'keyword');

    return keywordFilter?.filters.map((filter) => filter.value).join(' ') ?? '';
}

function shouldHighlight(referenceText: string, searchText: string) {
    if (!referenceText || !searchText) {
        return false;
    }

    const escapedText = StringUtils.normalizeForMatch(searchText)
        .toLowerCase()
        .trim()
        .replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|\\s)${escapedText}(?=\\s|$)`, 'i');

    return pattern.test(StringUtils.normalizeForMatch(referenceText).toLowerCase());
}

const TIME_BASED_GROUP_BYS = new Set<string>([CONST.SEARCH.GROUP_BY.DAY, CONST.SEARCH.GROUP_BY.MONTH, CONST.SEARCH.GROUP_BY.WEEK, CONST.SEARCH.GROUP_BY.YEAR, CONST.SEARCH.GROUP_BY.QUARTER]);

/**
 * Grouping changes require new sort defaults because each grouping has its own columns and order.
 */
function shouldResetSort({newGroupBy, oldGroupBy}: {newGroupBy: string | undefined; oldGroupBy: string | undefined}): boolean {
    return newGroupBy !== oldGroupBy;
}

/**
 * Returns true when the view change requires resetting sort for proper display.
 * For time-based groupBys (month/week/year/quarter):
 * - Line charts need chronological (asc) order for left-to-right readability
 * - Table view defaults to desc (most recent first)
 * - Bar/Pie charts can display data in any order
 *
 * Reset occurs when:
 * - Switching TO line view (needs chronological asc order)
 * - Switching TO table view (needs default desc order)
 * Preserve sort when switching TO bar/pie (any order is fine).
 */
function shouldResetSortForViewChange({newView, oldView, groupBy}: {newView: string | undefined; oldView: string | undefined; groupBy: string | undefined}): boolean {
    if (newView === oldView || !groupBy) {
        return false;
    }
    if (!TIME_BASED_GROUP_BYS.has(groupBy)) {
        return false;
    }
    const isLineView = (view: string | undefined) => view === CONST.SEARCH.VIEW.LINE;
    const isTableView = (view: string | undefined) => view === CONST.SEARCH.VIEW.TABLE;
    // Reset when switching to line (asc) or table (desc) - both need their specific defaults
    // Preserve when switching to bar/pie - they can display any order
    return isLineView(newView) || isTableView(newView);
}

/**
 * Builds a query string from filter form values, preserving compatible columns and
 * non-default directions when grouping changes so user choices are not lost.
 * When only the view changes between table and chart with a time-based groupBy,
 * both sortBy and sortOrder are reset to allow the parser to apply the appropriate
 * defaults (e.g., groupMonth asc for charts, groupMonth desc for tables).
 *
 * Returns undefined if the parser round-trip fails.
 */
function buildFilterQueryWithSortDefaults(
    filterValues: Partial<SearchAdvancedFiltersForm>,
    previousState: Pick<Partial<SearchAdvancedFiltersForm>, 'view' | 'groupBy'>,
    currentQueryOptions: BuildQueryStringOptions,
    policies?: OnyxCollection<OnyxTypes.Policy>,
): string | undefined {
    const resetSort = shouldResetSort({
        newGroupBy: filterValues.groupBy,
        oldGroupBy: previousState.groupBy,
    });

    const resetSortForViewChange =
        !resetSort &&
        shouldResetSortForViewChange({
            newView: filterValues.view,
            oldView: previousState.view,
            groupBy: filterValues.groupBy,
        });

    let {sortBy, sortOrder} = currentQueryOptions;
    if (resetSort) {
        // The parser already remaps date and group default columns. Only custom columns need a compatibility check.
        const queryWithSortBy = buildSearchQueryJSON(buildQueryStringFromFilterFormValues(filterValues, {sortBy}));
        const isSortByRemapped = queryWithSortBy && queryWithSortBy.sortBy !== sortBy;
        const sortByTable = filterValues.groupBy ?? filterValues.type ?? CONST.SEARCH.DATA_TYPES.EXPENSE;
        // Report field columns are named after each workspace's fields, so the fixed column lists in CONST can't hold them.
        const isCustomSortBySupported =
            (!!sortBy && isReportFieldColumn(sortBy) && isCustomColumn(sortBy, sortByTable)) || getCustomColumns(sortByTable).some((column) => getSortByForColumn(column) === sortBy);

        // A surviving custom column keeps its chosen direction even when it matches the old grouping's default.
        // Otherwise, parse without sorting to distinguish the old defaults from a user's chosen direction, including chart defaults.
        const previousDefaults = buildSearchQueryJSON(buildQueryStringFromFilterFormValues({type: filterValues.type, ...previousState}));
        if ((isSortByRemapped || !isCustomSortBySupported) && sortOrder === previousDefaults?.sortOrder) {
            sortOrder = undefined;
        }

        if (!isSortByRemapped && !isCustomSortBySupported) {
            sortBy = undefined;
        }
    }

    const queryString = buildQueryStringFromFilterFormValues(filterValues, {
        sortBy: resetSortForViewChange ? undefined : sortBy,
        sortOrder: resetSortForViewChange ? undefined : sortOrder,
        flatFilters: currentQueryOptions.flatFilters,
    });

    if (!resetSort && !resetSortForViewChange) {
        return queryString;
    }

    return getQueryWithUpdatedValues(queryString, true, policies);
}

/**
 * Restores sorting omitted from readable search input unless the user specifies sorting
 * or changes the search type, grouping, or view in a way that requires new defaults.
 * rawQuery must be the submitted input before normalization adds default sort fields.
 */
function getQueryWithPreservedSort(query: SearchQueryString, previousQuery: Readonly<SearchQueryJSON>, rawQuery: SearchQueryString): SearchQueryString {
    // Clearing the input starts a fresh search rather than editing the saved filters.
    if (!rawQuery.trim()) {
        return query;
    }

    const queryJSON = buildSearchQueryJSON(query, rawQuery);
    if (!queryJSON || queryJSON.type !== previousQuery.type) {
        return query;
    }

    const hasExplicitSort = queryJSON.rawFilterList?.some((filter) => filter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_BY || filter.key === CONST.SEARCH.SYNTAX_ROOT_KEYS.SORT_ORDER);
    if (
        hasExplicitSort ||
        shouldResetSort({newGroupBy: queryJSON.groupBy, oldGroupBy: previousQuery.groupBy}) ||
        shouldResetSortForViewChange({newView: queryJSON.view, oldView: previousQuery.view, groupBy: queryJSON.groupBy})
    ) {
        return query;
    }

    return buildSearchQueryString({...queryJSON, sortBy: previousQuery.sortBy, sortOrder: previousQuery.sortOrder});
}

/**
 * Builds an optimistic Snapshot update to ensure offline data for Tasks and Chat messages appears in Search.
 */
function buildOptimisticSnapshotData(
    type: SearchDataTypes,
    data: NullishDeep<SearchResultDataType>,
): Extract<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>, {onyxMethod: typeof Onyx.METHOD.MERGE}> | undefined {
    const searchQuery = buildCannedSearchQuery({type});
    const searchQueryJSON = buildSearchQueryJSON(searchQuery);
    if (!searchQueryJSON) {
        return;
    }
    return {
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${searchQueryJSON.hash}`,
        value: {
            data,
        },
    };
}

/**
 * Derives the four Onyx form keys used by a date filter from its base `dateKey`.
 *
 * - For report-field date keys (starting with `CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX`)
 *   the prefix is swapped to produce `reportFieldOn-`, `reportFieldBefore-`, etc.
 * - For standard date-filter keys (e.g. `"date"`, `"submittedDate"`) the modifier
 *   is appended: `"dateOn"`, `"dateBefore"`, etc.
 */
function getDateFilterKeys(dateKey: SearchDateFilterKeys): {
    dateOnKey: SearchDateKey;
    dateBeforeKey: SearchDateKey;
    dateAfterKey: SearchDateKey;
    dateRangeKey: SearchDateKey;
} {
    if (dateKey.startsWith(CONST.SEARCH.REPORT_FIELD.GLOBAL_PREFIX)) {
        const suffix = dateKey.replace(CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX, '');
        return {
            dateOnKey: `${CONST.SEARCH.REPORT_FIELD.ON_PREFIX}${suffix}`,
            dateBeforeKey: `${CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX}${suffix}`,
            dateAfterKey: `${CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX}${suffix}`,
            dateRangeKey: `${CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX}${suffix}`,
        };
    }
    return {
        dateOnKey: `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.ON}`,
        dateBeforeKey: `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.BEFORE}`,
        dateAfterKey: `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.AFTER}`,
        dateRangeKey: `${dateKey}${CONST.SEARCH.DATE_MODIFIERS.RANGE}`,
    };
}

/** All four date modifier values keyed by their modifier name. */
type SearchDateValues = Record<ValueOf<typeof CONST.SEARCH.DATE_MODIFIERS>, string | undefined>;

/** Returns a fresh object where all four date modifiers are undefined. */
function getEmptyDateValues(): SearchDateValues {
    return {
        [CONST.SEARCH.DATE_MODIFIERS.ON]: undefined,
        [CONST.SEARCH.DATE_MODIFIERS.BEFORE]: undefined,
        [CONST.SEARCH.DATE_MODIFIERS.AFTER]: undefined,
        [CONST.SEARCH.DATE_MODIFIERS.RANGE]: undefined,
    };
}

/**
 * Fields where `eq` should still be sent to the backend as `contains`.
 * Merchant is excluded because the parser preserves legacy `merchant:` as contains and uses `merchant=` for exact matches.
 */
function isTextSearchField(key: string): key is SearchFilterKey {
    return key === CONST.SEARCH.SYNTAX_FILTER_KEYS.DESCRIPTION;
}

/**
 * Recursively traverses a search AST and replaces the `eq` operator with `contains`
 * for fields that still use partial matching on the backend (description).
 * Merchant is excluded because its parser output already distinguishes legacy contains from explicit exact matches.
 */
function applyContainsOperatorToTextFields(node: ASTNode): ASTNode {
    if (typeof node.left === 'string' && isTextSearchField(node.left) && node.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
        return {...node, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS};
    }

    return {
        ...node,
        left: typeof node.left === 'object' && node.left ? applyContainsOperatorToTextFields(node.left) : node.left,
        right: typeof node.right === 'object' && !Array.isArray(node.right) && node.right ? applyContainsOperatorToTextFields(node.right) : node.right,
    };
}

/**
 * Returns the display title for the date modifier sub-screen header.
 * Falls back to `fallbackTitle` when no modifier is selected.
 */
function getDateModifierTitle(modifier: ValueOf<typeof CONST.SEARCH.DATE_MODIFIERS> | null, fallbackTitle: string, translate: LocalizedTranslate): string {
    if (modifier === CONST.SEARCH.DATE_MODIFIERS.RANGE) {
        return translate('search.filters.date.customRange');
    }
    if (modifier) {
        return translate('search.filters.date.customDate');
    }
    return fallbackTitle;
}

/**
 * Serializes a query object to a JSON string for backend commands (Search, export, CSV).
 * Applies text-field operator normalization (`eq` → `contains`) for `description` so all backend
 * commands use consistent partial-match semantics, while preserving parsed merchant operators. Excluded violations are sent as `insightsExcludedViolationNames`, the name the backend reads.
 * Do NOT use for saving/persisting query definitions (e.g. saveSearch), where the original operators must be preserved.
 */
function serializeQueryJSONForBackend<T extends {filters?: ASTNode | null; rawFilterList?: RawQueryFilter[]; excludedViolations?: string[]}>(queryData: T): string {
    const normalizedFilters = queryData.filters ? applyContainsOperatorToTextFields(queryData.filters) : queryData.filters;
    const normalizedRawFilterList = queryData.rawFilterList
        ? queryData.rawFilterList.map((filter) => {
              if (isTextSearchField(filter.key) && filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
                  return {...filter, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS};
              }
              return filter;
          })
        : queryData.rawFilterList;
    const {excludedViolations: insightsExcludedViolationNames, ...rest} = queryData;
    return JSON.stringify({...rest, filters: normalizedFilters, rawFilterList: normalizedRawFilterList, insightsExcludedViolationNames});
}

function addNegation<T extends string>(filterKey: T, isNegated: boolean): T | `${T}${typeof CONST.SEARCH.NOT_MODIFIER}` {
    return isNegated ? `${filterKey}${CONST.SEARCH.NOT_MODIFIER}` : filterKey;
}

type RemoveNegation<T extends string> = T extends `${infer S}${typeof CONST.SEARCH.NOT_MODIFIER}` ? S : T;

function removeNegation<T extends string>(filterKey: T): RemoveNegation<T>;
function removeNegation(filterKey: string): string {
    return filterKey.endsWith(CONST.SEARCH.NOT_MODIFIER) ? filterKey.slice(0, -CONST.SEARCH.NOT_MODIFIER.length) : filterKey;
}

function isFilterNegatable(key: SearchAdvancedFiltersKey) {
    const negatableFilters: ReadonlySet<string> = NEGATABLE_FILTERS;
    return negatableFilters.has(removeNegation(key));
}

function isFilterNegated(filterKey: SearchAdvancedFiltersKey) {
    return filterKey.endsWith(CONST.SEARCH.NOT_MODIFIER);
}

function getFilterFormValues<K extends ListFilterContentProps['baseFilterKey'] | TextInputFilterContentProps['baseFilterKey']>(
    baseFilterKey: K,
    value: SearchAdvancedFiltersForm[K] | undefined,
    isNegated: boolean,
): Partial<SearchAdvancedFiltersForm> {
    const update: Partial<Record<K | `${K}${typeof CONST.SEARCH.NOT_MODIFIER}`, SearchAdvancedFiltersForm[K]>> = {};
    const negatedFilterKey = addNegation(baseFilterKey, true);
    update[negatedFilterKey] = isNegated ? value : undefined;
    update[baseFilterKey] = isNegated ? undefined : value;
    return update;
}

/**
 * Builds the Merchant filter form values. A negated Merchant filter always uses the not-equal operator, so its match type is cleared.
 */
function getMerchantFilterFormValues(value: string | undefined, isNegated: boolean, merchantOperator: MerchantMatchType): Partial<SearchAdvancedFiltersForm> {
    return {
        ...getFilterFormValues(CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT, value, isNegated),
        [FILTER_KEYS.MERCHANT_OPERATOR]: isNegated ? undefined : merchantOperator,
    };
}

/**
 * Checks whether a query still matches a default query: it contains all of the default query's filter keys and has the same type.
 * Used to detect when a query no longer represents a given default/suggested search (e.g. a filter was removed).
 */
function doesQueryMatchDefaultFilterKeysAndType(queryJSON: SearchQueryJSON | undefined, defaultQueryJSON: SearchQueryJSON | undefined) {
    if (!queryJSON || !defaultQueryJSON) {
        return true;
    }

    const queryFilterKeys = new Set(queryJSON.flatFilters.map((filter) => filter.key));
    // The Spend footer's keys pick what the footer shows, not which rows match, and a default choice is left out of the
    // query. So they never decide whether a last query still belongs to its default one.
    const defaultQueryFilterKeys = new Set(defaultQueryJSON.flatFilters.map((filter) => filter.key).filter((key) => !FOOTER_FILTER_KEYS.has(key)));

    return [...defaultQueryFilterKeys].every((value) => queryFilterKeys.has(value)) && queryJSON.type === defaultQueryJSON.type;
}

/** Whether both queries filter by exactly the same people in From, ignoring order. A query without a From filter matches none. */
function haveSameFromFilter(queryJSON: SearchQueryJSON | undefined, otherQueryJSON: SearchQueryJSON | undefined) {
    const from = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
    const otherFrom = getFilterFromQuery(otherQueryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
    if (!from.value?.length || from.isNegated || otherFrom.isNegated || from.value.length !== otherFrom.value?.length) {
        return false;
    }
    return from.value.every((value) => otherFrom.value?.includes(value));
}

function getActionFilters(searchQueryJSON: SearchQueryJSON) {
    return searchQueryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.ACTION).flatMap((filter) => filter.filters);
}

/**
 * Checks whether filter edits still belong to an explicitly selected search.
 * Submit, Approve, Pay, and Export deliberately use only their type and a single matching positive action,
 * so defaults like to:, from:, and payer: may be removed through advanced filters, as agreed in https://github.com/Expensify/App/issues/102448.
 * Removing to: from Approve broadens it beyond the current recipient to all matching reports the user can access.
 * Every other search keeps the stricter default-filter-keys check.
 */
function doesQueryMatchSearchContext(queryJSON: SearchQueryJSON | undefined, defaultQueryJSON: SearchQueryJSON | undefined, searchKey?: SearchKey) {
    // The From filter is what makes these searches the user's own, so another person in it is a different search.
    if (searchKey === CONST.SEARCH.SEARCH_KEYS.MY_EXPENSES || searchKey === CONST.SEARCH.SEARCH_KEYS.MY_REPORTS) {
        return doesQueryMatchDefaultFilterKeysAndType(queryJSON, defaultQueryJSON) && haveSameFromFilter(queryJSON, defaultQueryJSON);
    }

    if (!searchKey || !TODO_SEARCH_KEYS.has(searchKey)) {
        return doesQueryMatchDefaultFilterKeysAndType(queryJSON, defaultQueryJSON);
    }

    if (!queryJSON || !defaultQueryJSON || queryJSON.type !== defaultQueryJSON.type) {
        return false;
    }

    const actionFilters = getActionFilters(queryJSON);
    const defaultActionFilters = getActionFilters(defaultQueryJSON);
    return (
        actionFilters.length === 1 &&
        defaultActionFilters.length === 1 &&
        actionFilters[0].operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO &&
        defaultActionFilters[0].operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO &&
        actionFilters[0].value === defaultActionFilters[0].value
    );
}

function getValidLastQuery(lastQuery: string | undefined, defaultQuery: string, searchKey?: SearchKey) {
    if (!lastQuery) {
        return defaultQuery;
    }

    const lastQueryJSON = buildSearchQueryJSON(lastQuery);

    if (!lastQueryJSON) {
        return defaultQuery;
    }

    const defaultQueryJSON = buildSearchQueryJSON(defaultQuery);

    if (!defaultQueryJSON) {
        return defaultQuery;
    }

    if (!doesQueryMatchSearchContext(lastQueryJSON, defaultQueryJSON, searchKey)) {
        return defaultQuery;
    }

    return lastQuery;
}

function getAllMatchingReportQuery(queryJSON: SearchQueryJSON, excludedTransactions: SelectedTransactions): SearchQueryJSON | undefined {
    const excludedEntries = Object.values(excludedTransactions);
    if (excludedEntries.some((transaction) => !transaction.reportID)) {
        return undefined;
    }
    const excludedReportIDs = [...new Set(excludedEntries.map((transaction) => transaction.reportID).filter((reportID): reportID is string => !!reportID))];
    if (excludedReportIDs.length === 0) {
        return queryJSON;
    }

    const flatFilters = queryJSON.flatFilters.map((filter) => ({...filter, filters: [...filter.filters]}));
    flatFilters.push({
        key: CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_ID,
        filters: excludedReportIDs.map((reportID) => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO, value: reportID})),
    });

    return buildSearchQueryJSON(buildSearchQueryString({...queryJSON, flatFilters}));
}

export {
    canEditShownSearchTable,
    getValidGroupBy,
    getAllMatchingReportQuery,
    getQueryJSONWithoutTripGroupBy,
    getDateRangeDisplayValueFromFormValue,
    getRangeBoundariesFromFormValue,
    getRangeQueryValue,
    getQueryHashWithoutFilters,
    getQueryHashes,
    getWideSearchResultsKey,
    getDefaultFooterCount,
    getFooterSelectionFromQuery,
    getQueryWithFooterSelection,
    getQueryWithoutGroupBy,
    isGroupBySupportedBySearch,
    hasFiltersChangedFromDefault,
    isSearchDatePreset,
    normalizeDatePreset,
    normalizeDatePresetsInQuery,
    getDateRangeForPreset,
    getDateFilterRange,
    isSearchBeforeViolationsSnapshotStarted,
    isFilterSupported,
    isReportSearchType,
    buildSearchQueryJSON,
    getSearchQueryError,
    buildSearchQueryString,
    buildQueryStringWithResetFilters,
    buildQueryStringWithResetDisplay,
    getDisplayDefaultQueryJSON,
    buildUserReadableQueryString,
    buildFilterValuesString,
    getDisplayQueryFiltersForKey,
    getExcludedViolationsSegment,
    getFilterDisplayValue,
    getPolicyNameWithFallback,
    buildQueryStringFromFilterFormValues,
    buildFilterFormValuesFromQuery,
    buildCannedSearchQuery,
    resolvePolicyIDFromName,
    sanitizeSearchValue,
    sanitizeFilterValue,
    sanitizeTagParentValue,
    getQueryWithUpdatedValues,
    getQueryWithPreservedSort,
    getKeywordQueryWithCurrentSearchContext,
    getCurrentSearchQueryJSON,
    getSearchRootParamsFromRootState,
    getQueryWithoutFilters,
    isDefaultExpensesQuery,
    isDefaultExpenseReportsQuery,
    FOOTER_FILTER_KEYS,
    sortOptionsWithEmptyValue,
    shouldHighlight,
    getAllPolicyValues,
    getAllPolicyValuesMap,
    getConnectedIntegrationNamesForPolicies,
    getUserFriendlyValue,
    getUserFriendlyKey,
    shouldResetSort,
    shouldResetSortForViewChange,
    buildFilterQueryWithSortDefaults,
    buildOptimisticSnapshotData,
    getDateFilterKeys,
    getEmptyDateValues,
    getDateModifierTitle,
    applyContainsOperatorToTextFields,
    serializeQueryJSONForBackend,
    getLastRouteByName,
    getParamsState,
    getRoutes,
    isSearchRootParams,
    isFilterNegated,
    isFilterNegatable,
    removeNegation,
    getFilterFormValues,
    getMerchantFilterFormValues,
    getFilterFromQuery,
    getValidLastQuery,
    haveSameFromFilter,
    doesQueryMatchDefaultFilterKeysAndType,
    doesQueryMatchSearchContext,
    queryHasViolationFilter,
    getPositiveHasFilterValues,
    hasValuesIncludeViolationFilter,
    getEffectiveSortBy,
    VIOLATION_HAS_VALUES,
    shouldRefetchSearchOnReportActionChange,
    shouldRefetchSearchOnAnyTransactionWrite,
    getViolationDisplayName,
    VIOLATION_FILTER_VALUES,
};

export type {BuildUserReadableQueryStringParams};

export type {SearchDateValues};
