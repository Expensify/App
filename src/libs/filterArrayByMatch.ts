/**
 * This file is a slim version of match-sorter library (https://github.com/kentcdodds/match-sorter) adjusted to the needs.
   Use `threshold` option with one of the rankings defined below to control the strictness of the match.
*/
import type {ValueOf} from 'type-fest';

import StringUtils from './StringUtils';

const MATCH_RANK = {
    CASE_SENSITIVE_EQUAL: 6,
    EQUAL: 5,
    STARTS_WITH: 4,
    WORD_STARTS_WITH: 3,
    CONTAINS: 2,
    MATCHES: 1,
    NO_MATCH: 0,
} as const;

type Ranking = ValueOf<typeof MATCH_RANK>;

/** A string with the two forms the ranking compares, so a value that is compared many times is only normalized once. */
type PreparedRankingValue = {
    /** The string without diacritics and zero-width characters, with its case untouched. */
    normalized: string;

    /** The normalized string in lowercase. */
    lowercase: string;
};

function prepareRankingValue(value: string): PreparedRankingValue {
    const normalized = StringUtils.normalizeForMatch(value);
    return {normalized, lowercase: normalized.toLowerCase()};
}

/**
 * Gives a rankings score based on how well the two prepared strings match.
 * @param testValue - the string to test against
 * @param valueToRank - the string to rank
 * @returns the ranking for how well valueToRank matches testValue
 */
function getMatchRankingOfPrepared(testValue: PreparedRankingValue, valueToRank: PreparedRankingValue): Ranking {
    const testString = testValue.normalized;
    const stringToRank = valueToRank.normalized;
    // too long
    if (stringToRank.length > testString.length) {
        return MATCH_RANK.NO_MATCH;
    }

    // case sensitive equals
    if (testString === stringToRank) {
        return MATCH_RANK.CASE_SENSITIVE_EQUAL;
    }

    const lowercaseTestString = testValue.lowercase;
    const lowercaseStringToRank = valueToRank.lowercase;

    // case insensitive equals
    if (lowercaseTestString === lowercaseStringToRank) {
        return MATCH_RANK.EQUAL;
    }

    // starts with
    if (lowercaseTestString.startsWith(lowercaseStringToRank)) {
        return MATCH_RANK.STARTS_WITH;
    }

    // word starts with
    if (lowercaseTestString.includes(` ${lowercaseStringToRank}`)) {
        return MATCH_RANK.WORD_STARTS_WITH;
    }

    // contains
    if (lowercaseTestString.includes(lowercaseStringToRank)) {
        return MATCH_RANK.CONTAINS;
    }
    if (lowercaseStringToRank.length === 1) {
        return MATCH_RANK.NO_MATCH;
    }

    // will return a number between rankings.MATCHES and rankings.MATCHES + 1 depending  on how close of a match it is.
    let matchingInOrderCharCount = 0;
    let charNumber = 0;
    for (const char of stringToRank) {
        charNumber = lowercaseTestString.indexOf(char, charNumber) + 1;
        if (!charNumber) {
            return MATCH_RANK.NO_MATCH;
        }
        matchingInOrderCharCount++;
    }

    // Calculate ranking based on character sequence and spread
    const spread = charNumber - lowercaseTestString.indexOf(stringToRank[0]);
    const spreadPercentage = 1 / spread;
    const inOrderPercentage = matchingInOrderCharCount / stringToRank.length;
    const ranking = MATCH_RANK.MATCHES + inOrderPercentage * spreadPercentage;

    return ranking as Ranking;
}

/** Whether the ranking of the two prepared strings is high enough for filterArrayByMatch to keep the item. */
function doesPreparedValueMatch(testValue: PreparedRankingValue, valueToRank: PreparedRankingValue): boolean {
    return getMatchRankingOfPrepared(testValue, valueToRank) >= MATCH_RANK.MATCHES + 1;
}

/**
 * Takes an array of items and a value and returns a new array with the items that match the given value
 * @param items - the items to filter
 * @param searchValue - the value to use for ranking
 * @param extractRankableValuesFromItem - an array of functions
 * @returns the new filtered array
 */
function filterArrayByMatch<T = string>(items: readonly T[], searchValue: string, extractRankableValuesFromItem: (item: T) => string[]): T[] {
    const filteredItems = [];
    const preparedSearchValue = prepareRankingValue(searchValue);
    for (const item of items) {
        const valuesToRank = extractRankableValuesFromItem(item);
        let itemRank: Ranking = MATCH_RANK.NO_MATCH;
        for (const value of valuesToRank) {
            const rank = getMatchRankingOfPrepared(prepareRankingValue(value), preparedSearchValue);
            if (rank > itemRank) {
                itemRank = rank;
            }
        }

        if (itemRank >= MATCH_RANK.MATCHES + 1) {
            filteredItems.push(item);
        }
    }
    return filteredItems;
}

export default filterArrayByMatch;
export {doesPreparedValueMatch, prepareRankingValue};
export type {PreparedRankingValue};
