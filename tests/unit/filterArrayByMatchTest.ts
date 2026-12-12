/* cspell:disable -- the corpus is deliberately non-English: it holds the strings that have broken matching before */
import filterArrayByMatch, {doesPreparedValueMatch, prepareRankingValue} from '@libs/filterArrayByMatch';
import StringUtils from '@libs/StringUtils';

/**
 * A frozen copy of getMatchRanking and of the filter threshold as they were before the prepared forms existed.
 * It is the oracle: the prepared matcher has to agree with it for every pair, whatever the strings contain.
 */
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

// Strings that have broken matching before: diacritics, case folding that changes the length, invisible characters,
// separators inside a word, astral characters and empty or one-character input.
const CORPUS = [
    '',
    'a',
    'A',
    'v',
    'Vít',
    'vit',
    'VIT',
    'İsmail',
    'i̇smail',
    'ısmail',
    'ISMAIL',
    'Straße',
    'strasse',
    'Øster',
    'oster',
    'José Núñez',
    'jose nunez',
    'josenunez',
    "Mary-Jane O'Brien",
    'maryjane obrien',
    'obrien',
    'a​b',
    'ab',
    'a‍b',
    'éclair',
    'éclair',
    'ZWJ 👨‍👩‍👧 family',
    '👨‍👩‍👧',
    '😀',
    'a b',
    'a b',
    'john.doe@example.com',
    'johndoe@example.com',
    '@example.com',
    '+15550006',
    '5550006',
    'x'.repeat(50),
    'xx',
];

// A small seeded generator keeps the fuzz reproducible.
function createRandom(seed: number) {
    let state = seed;
    return () => {
        state = (state * 1664525 + 1013904223) % 4294967296;
        return state / 4294967296;
    };
}

const ALPHABET = ['a', 'b', 'A', 'B', 'i', 'I', 'İ', 'ı', 'é', 'e', '́', ' ', '-', "'", '@', '.', '​', '‍', ' ', 'ß', '😀', 'ø', 'x'];

function randomString(random: () => number): string {
    const length = Math.floor(random() * 8);
    let result = '';
    for (let i = 0; i < length; i++) {
        result += ALPHABET.at(Math.floor(random() * ALPHABET.length)) ?? '';
    }
    return result;
}

describe('filterArrayByMatch prepared forms', () => {
    it('matches exactly the pairs that the original ranking accepts', () => {
        // Given every pair of strings from a corpus of strings that have broken matching before
        const mismatches: string[] = [];

        // When the prepared matcher and the original ranking are asked about each pair
        for (const value of CORPUS) {
            for (const term of CORPUS) {
                if (doesPreparedValueMatch(prepareRankingValue(value), prepareRankingValue(term)) !== doesLegacyMatch(value, term)) {
                    mismatches.push(JSON.stringify([value, term]));
                }
            }
        }

        // Then they agree on all of them, because the cached search relies on it to keep results identical
        expect(mismatches).toEqual([]);
    });

    it('matches exactly the pairs that the original ranking accepts for random strings', () => {
        // Given many random pairs built from characters that are special to matching
        const random = createRandom(20241);
        const mismatches: string[] = [];

        // When the prepared matcher and the original ranking are asked about each pair
        for (let i = 0; i < 20000; i++) {
            const value = randomString(random);
            const term = randomString(random);
            if (doesPreparedValueMatch(prepareRankingValue(value), prepareRankingValue(term)) !== doesLegacyMatch(value, term)) {
                mismatches.push(JSON.stringify([value, term]));
            }
        }

        // Then they agree on all of them
        expect(mismatches).toEqual([]);
    });

    it('keeps filterArrayByMatch returning the items the original ranking accepts', () => {
        // Given the corpus as items and a term
        const term = 'jose';

        // When filtering through the public function
        const filtered = filterArrayByMatch(CORPUS, term, (item) => [item]);

        // Then it keeps exactly the items that the original ranking accepts, so the refactor did not move the generic matcher
        expect(filtered).toEqual(CORPUS.filter((item) => doesLegacyMatch(item, term)));
    });

    it('prepares the normalized and the lowercase form of a value', () => {
        // Given a value with a diacritic, an invisible character and capitals
        const value = 'Ví​t Ü';

        // When it is prepared
        const prepared = prepareRankingValue(value);

        // Then the diacritics and the invisible character are removed from both forms and only one form is lowercased
        expect(prepared.normalized).toBe('Vit U');
        expect(prepared.lowercase).toBe('vit u');
    });
});
