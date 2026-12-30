/**
 * A frozen copy of getMatchRanking and filterArrayByMatch as they were before the prepared forms existed. Tests use it
 * as the oracle, so a change to the production matcher cannot move the expected results along with it.
 */
import StringUtils from '@libs/StringUtils';

const LEGACY_RANK = {CASE_SENSITIVE_EQUAL: 6, EQUAL: 5, STARTS_WITH: 4, WORD_STARTS_WITH: 3, CONTAINS: 2, MATCHES: 1, NO_MATCH: 0} as const;

function legacyGetMatchRanking(testStringParam: string, stringToRankParam: string): number {
    const testString = StringUtils.normalizeForMatch(testStringParam);
    const stringToRank = StringUtils.normalizeForMatch(stringToRankParam);
    if (stringToRank.length > testString.length) {
        return LEGACY_RANK.NO_MATCH;
    }
    if (testString === stringToRank) {
        return LEGACY_RANK.CASE_SENSITIVE_EQUAL;
    }
    const lowercaseTestString = testString.toLowerCase();
    const lowercaseStringToRank = stringToRank.toLowerCase();
    if (lowercaseTestString === lowercaseStringToRank) {
        return LEGACY_RANK.EQUAL;
    }
    if (lowercaseTestString.startsWith(lowercaseStringToRank)) {
        return LEGACY_RANK.STARTS_WITH;
    }
    if (lowercaseTestString.includes(` ${lowercaseStringToRank}`)) {
        return LEGACY_RANK.WORD_STARTS_WITH;
    }
    if (lowercaseTestString.includes(lowercaseStringToRank)) {
        return LEGACY_RANK.CONTAINS;
    }
    if (lowercaseStringToRank.length === 1) {
        return LEGACY_RANK.NO_MATCH;
    }
    let matchingInOrderCharCount = 0;
    let charNumber = 0;
    for (const char of stringToRank) {
        charNumber = lowercaseTestString.indexOf(char, charNumber) + 1;
        if (!charNumber) {
            return LEGACY_RANK.NO_MATCH;
        }
        matchingInOrderCharCount++;
    }
    const spread = charNumber - lowercaseTestString.indexOf(stringToRank[0]);
    const spreadPercentage = 1 / spread;
    const inOrderPercentage = matchingInOrderCharCount / stringToRank.length;
    return LEGACY_RANK.MATCHES + inOrderPercentage * spreadPercentage;
}

function doesLegacyMatch(value: string, term: string): boolean {
    return legacyGetMatchRanking(value, term) >= LEGACY_RANK.MATCHES + 1;
}

function legacyFilterArrayByMatch<T>(items: readonly T[], searchValue: string, extractRankableValuesFromItem: (item: T) => string[]): T[] {
    const filteredItems = [];
    for (const item of items) {
        let itemRank: number = LEGACY_RANK.NO_MATCH;
        for (const value of extractRankableValuesFromItem(item)) {
            const rank = legacyGetMatchRanking(value, searchValue);
            if (rank > itemRank) {
                itemRank = rank;
            }
        }
        if (itemRank >= LEGACY_RANK.MATCHES + 1) {
            filteredItems.push(item);
        }
    }
    return filteredItems;
}

export {doesLegacyMatch, legacyFilterArrayByMatch};
