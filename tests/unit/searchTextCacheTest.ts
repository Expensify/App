/* cspell:disable -- the names and queries are deliberately non-English: they are the strings that have broken matching before */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {translate as translateWithLocale} from '@libs/Localize';
import {
    doesPersonalDetailMatchPreparedTerms,
    doesReportMatchPreparedTerms,
    clearSearchTextCache,
    filterPersonalDetailsByPreparedTerms,
    filterReportsByPreparedTerms,
    prepareSearchTerms,
} from '@libs/OptionsListUtils/searchTextCache';
import type {PersonalDetailFilterRankFields, SearchOption, SearchOptionData} from '@libs/OptionsListUtils/types';
import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {PersonalDetails, Report} from '@src/types/onyx';

import deburr from 'lodash/deburr';

import {legacyFilterArrayByMatch} from '../utils/legacyFilterArrayByMatch';

const CURRENT_USER_ACCOUNT_ID = 7;

const translateEnglish: LocalizedTranslate = (path, ...parameters) => translateWithLocale(CONST.LOCALES.EN, path, ...parameters);

// A second locale proves that the rows that read the translation are not served from a cache filled under the first one.
const translateOther: LocalizedTranslate = (path, ...parameters) => translateWithLocale(CONST.LOCALES.ES, path, ...parameters);

/**
 * Frozen copies of the matchers as they were before the search text was cached. They are the oracle that the cached
 * matchers have to agree with for every row and every query.
 */
function legacyFilterReports(reports: SearchOptionData[], searchTerms: string[], translate: LocalizedTranslate): SearchOptionData[] {
    const normalizedSearchTerms = searchTerms.map((term) => StringUtils.normalizeForMatch(term));
    return normalizedSearchTerms.reduceRight(
        (items, term) =>
            legacyFilterArrayByMatch(items, term, (item) => {
                const values: string[] = [];
                if (item.text) {
                    values.push(StringUtils.normalizeForMatch(item.text));
                    values.push(StringUtils.normalizeForMatch(item.text).replaceAll(/['-]/g, ''));
                }
                if (item.login) {
                    values.push(StringUtils.normalizeForMatch(item.login));
                    values.push(StringUtils.normalizeForMatch(item.login.replace(CONST.EMAIL_SEARCH_REGEX, '')));
                }
                if (item.isThread) {
                    if (item.alternateText) {
                        values.push(StringUtils.normalizeForMatch(item.alternateText));
                    }
                } else if (!!item.isChatRoom || !!item.isPolicyExpenseChat) {
                    if (item.subtitle) {
                        values.push(StringUtils.normalizeForMatch(item.subtitle));
                    }
                }
                if (item.isSelfDM) {
                    values.push(StringUtils.normalizeForMatch(translate('common.you')));
                    values.push(StringUtils.normalizeForMatch(translate('common.me')));
                }
                return [...new Set(values)];
            }),
        reports,
    );
}

function legacyDoesReportMatch(report: SearchOption<Report>, searchTerms: string[], translate: LocalizedTranslate): boolean {
    const normalizeSearchText = (value: string) => deburr(StringUtils.normalizeForMatch(value).toLocaleLowerCase());
    const normalizedSearchTerms = searchTerms.map(normalizeSearchText);
    let searchText = `${report.text ?? ''}${report.login ?? ''}`;
    if (report.isThread) {
        searchText += report.alternateText ?? '';
    } else if (report.isChatRoom) {
        searchText += report.subtitle ?? '';
    } else if (report.isPolicyExpenseChat) {
        searchText += `${report.subtitle ?? ''}${report.item.policyName ?? ''}`;
    } else if (report.item.chatType === CONST.REPORT.CHAT_TYPE.GROUP) {
        searchText += report.participantsList?.map((participant) => [participant.displayName, participant.login].filter(Boolean).join(' ')).join(' ') ?? '';
    }
    if (report.isSelfDM) {
        searchText += `${translate('common.you')} ${translate('common.me')}`;
    }
    searchText = normalizeSearchText(searchText);
    return normalizedSearchTerms.every((term) => searchText.includes(term)) || legacyFilterReports([report], normalizedSearchTerms, translate).length > 0;
}

function legacyGetPersonalDetailSearchTerms(item: PersonalDetailFilterRankFields, currentUserAccountID: number, translate: LocalizedTranslate): string[] {
    if (item.accountID === currentUserAccountID) {
        return [item.text ?? item.displayName ?? '', item.login ?? '', item.login?.replace(CONST.EMAIL_SEARCH_REGEX, '') ?? '', translate('common.you'), translate('common.me')];
    }
    return [item.participantsList?.[0]?.displayName ?? item.displayName ?? '', item.login ?? '', item.login?.replace(CONST.EMAIL_SEARCH_REGEX, '') ?? ''];
}

function legacyFilterPersonalDetails<T extends PersonalDetailFilterRankFields>(items: T[], searchTerms: string[], currentUserAccountID: number, translate: LocalizedTranslate): T[] {
    return searchTerms.reduceRight(
        (remaining, term) => legacyFilterArrayByMatch(remaining, term, (item) => [...new Set(legacyGetPersonalDetailSearchTerms(item, currentUserAccountID, translate))]),
        items,
    );
}

function legacyDoesContactMatch(item: PersonalDetailFilterRankFields, searchTerms: string[], currentUserAccountID: number, translate: LocalizedTranslate): boolean {
    if (searchTerms.length > 0 && legacyFilterPersonalDetails([item], searchTerms, currentUserAccountID, translate).length > 0) {
        return true;
    }
    const terms = legacyGetPersonalDetailSearchTerms(item, currentUserAccountID, translate).join(' ');
    const searchText = deburr(`${terms.toLocaleLowerCase()} ${(item.text ?? '').toLocaleLowerCase()}`);
    return searchTerms.every((term) => searchText.includes(term));
}

type ReportOverrides = Partial<SearchOptionData> & {item?: Partial<Report>};

function createReportOption(overrides: ReportOverrides = {}): SearchOption<Report> {
    const {item, ...fields} = overrides;
    return {reportID: '1', keyForList: '1', text: 'Report', ...fields, item: {reportID: '1', ...item}};
}

function createContact(overrides: Partial<SearchOptionData> & {personalDetail?: Partial<PersonalDetails>} = {}): PersonalDetailFilterRankFields {
    const {personalDetail, ...fields} = overrides;
    return {
        accountID: 100,
        text: 'Contact',
        login: 'contact@example.com',
        participantsList: [{accountID: 100, displayName: 'Contact', login: 'contact@example.com', ...personalDetail}],
        ...fields,
    };
}

// A small seeded generator keeps the fuzz reproducible.
function createRandom(seed: number) {
    let state = seed;
    return () => {
        state = (state * 1664525 + 1013904223) % 4294967296;
        return state / 4294967296;
    };
}

// Names that have broken matching before: diacritics, a dotted capital I, apostrophes and hyphens, zero-width characters and non-breaking spaces.
const NAMES = [
    'Vít Novak',
    'İsmail Çelik',
    'Zoë Øster',
    "Mary-Jane O'Brien",
    'José Núñez',
    'ZWJ 👨\u200D👩\u200D👧 family',
    'a\u200Bb c',
    'non\u00A0breaking',
    'Ana',
    'ana',
    'You',
    'Straße',
    '',
];
const LOGINS = ['vit.novak@example.com', 'ismail+tag@example.com', 'josenunez@example.com', 'jose.nunez@example.com', '+15550006@expensify.sms', 'ana@x.io', ''];
const SUBTITLES = ['Acme Workspace', 'İstanbul room', '', 'submits to Vít'];
const QUERIES = [
    'vit',
    'víT',
    'ismail',
    'i\u0307smail',
    'obrien',
    "o'brien",
    'maryjane',
    'josenunez',
    'jose nunez',
    '@example',
    'ana',
    'you',
    'yo',
    'tú',
    'xyz',
    'a',
    'novakvit',
    'workspace',
    'ab',
    '5550006',
    'straße',
    'strasse',
];

function pick(random: () => number, items: readonly string[]): string {
    return items.at(Math.floor(random() * items.length)) ?? '';
}

function createRandomReport(random: () => number): SearchOption<Report> {
    const kind = Math.floor(random() * 6);
    return createReportOption({
        text: pick(random, NAMES),
        login: pick(random, LOGINS),
        alternateText: pick(random, SUBTITLES),
        subtitle: pick(random, SUBTITLES),
        isThread: kind === 0,
        isChatRoom: kind === 1,
        isPolicyExpenseChat: kind === 2,
        isSelfDM: kind === 3 && random() < 0.5,
        participantsList: [{accountID: 1, displayName: pick(random, NAMES), login: pick(random, LOGINS)}],
        item: {chatType: kind === 4 ? CONST.REPORT.CHAT_TYPE.GROUP : undefined, policyName: pick(random, SUBTITLES)},
    });
}

function createRandomContact(random: () => number): PersonalDetailFilterRankFields {
    const name = pick(random, NAMES);
    const login = pick(random, LOGINS);
    return createContact({
        accountID: random() < 0.1 ? CURRENT_USER_ACCOUNT_ID : Math.floor(random() * 50),
        text: random() < 0.5 ? name : pick(random, NAMES),
        login,
        participantsList: random() < 0.7 ? [{accountID: 1, displayName: name, login}] : [],
        displayName: random() < 0.5 ? name : undefined,
    });
}

function randomQuery(random: () => number): string[] {
    const termCount = Math.floor(random() * 3);
    return Array.from({length: termCount}, () => deburr(pick(random, QUERIES)).toLowerCase());
}

describe('searchTextCache', () => {
    beforeAll(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        await IntlStore.load(CONST.LOCALES.ES);
    });

    beforeEach(() => {
        clearSearchTextCache();
    });

    afterEach(() => {
        // Restored here and not at the end of a test, so a failing expect does not leave a spy on for the rest of the file
        jest.restoreAllMocks();
    });

    it('matches the original report matchers for every row and query, cold, warm and after the row changed in place', () => {
        // Given many random reports and queries, and the original matchers as the oracle
        const random = createRandom(1);
        const reports = Array.from({length: 150}, () => createRandomReport(random));
        const queries = Array.from({length: 40}, () => randomQuery(random));
        const mismatches: string[] = [];
        const compareAll = (translate: LocalizedTranslate, label: string) => {
            for (const searchTerms of queries) {
                const prepared = prepareSearchTerms(searchTerms);
                for (const report of reports) {
                    if (doesReportMatchPreparedTerms(report, prepared, translate) !== legacyDoesReportMatch(report, searchTerms, translate)) {
                        mismatches.push(`${label} substring ${JSON.stringify([report.text, report.login, searchTerms])}`);
                    }
                }
                const expected = legacyFilterReports(reports, searchTerms, translate);
                const actual = filterReportsByPreparedTerms(reports, prepared, translate);
                if (actual.length !== expected.length || actual.some((report, index) => report !== expected.at(index))) {
                    mismatches.push(`${label} ranked ${JSON.stringify(searchTerms)}`);
                }
            }
        };

        // When the same rows are evaluated cold, evaluated again from the cache, and evaluated after their fields changed in place and under another locale
        compareAll(translateEnglish, 'cold');
        compareAll(translateEnglish, 'warm');
        for (const report of reports) {
            report.text = pick(random, NAMES);
            report.subtitle = pick(random, SUBTITLES);
            report.participantsList = [{accountID: 1, displayName: pick(random, NAMES), login: pick(random, LOGINS)}];
        }
        compareAll(translateEnglish, 'mutated');
        compareAll(translateOther, 'other locale');

        // Then the cache never changed an answer, because every cached text is checked against the fields it came from
        expect(mismatches).toEqual([]);
    });

    it('matches the original contact matchers for every row and query, including the current user', () => {
        // Given many random contacts, some of them the current user, and the original matchers as the oracle
        const random = createRandom(2);
        const contacts = Array.from({length: 200}, () => createRandomContact(random));
        const queries = Array.from({length: 40}, () => randomQuery(random));
        const mismatches: string[] = [];
        const compareAll = (translate: LocalizedTranslate, label: string) => {
            for (const searchTerms of queries) {
                const prepared = prepareSearchTerms(searchTerms);
                for (const contact of contacts) {
                    if (
                        doesPersonalDetailMatchPreparedTerms(contact, prepared, CURRENT_USER_ACCOUNT_ID, translate) !==
                        legacyDoesContactMatch(contact, searchTerms, CURRENT_USER_ACCOUNT_ID, translate)
                    ) {
                        mismatches.push(`${label} substring ${JSON.stringify([contact.text, contact.login, searchTerms])}`);
                    }
                }
                const expected = legacyFilterPersonalDetails(contacts, searchTerms, CURRENT_USER_ACCOUNT_ID, translate);
                const actual = filterPersonalDetailsByPreparedTerms(contacts, prepared, CURRENT_USER_ACCOUNT_ID, translate);
                if (actual.length !== expected.length || actual.some((contact, index) => contact !== expected.at(index))) {
                    mismatches.push(`${label} ranked ${JSON.stringify(searchTerms)}`);
                }
            }
        };

        // When the same contacts are evaluated cold, from the cache, after changes in place, and under another locale
        compareAll(translateEnglish, 'cold');
        compareAll(translateEnglish, 'warm');
        for (const contact of contacts) {
            contact.text = pick(random, NAMES);
            contact.login = pick(random, LOGINS);
            contact.participantsList = [{accountID: 1, displayName: pick(random, NAMES), login: contact.login}];
        }
        compareAll(translateEnglish, 'mutated');
        compareAll(translateOther, 'other locale');

        // Then the answers never changed
        expect(mismatches).toEqual([]);
    });

    it('finds a report after a participant of its group was renamed while the Onyx report object stayed the same', () => {
        // Given a group report that was searched once, so its text is cached under its Onyx report object
        const item = {reportID: '9', chatType: CONST.REPORT.CHAT_TYPE.GROUP};
        const report = createReportOption({text: 'Team', participantsList: [{accountID: 1, displayName: 'Alice', login: 'alice@example.com'}], item});
        expect(doesReportMatchPreparedTerms(report, prepareSearchTerms(['alice']), translateEnglish)).toBe(true);

        // When the participant is renamed. Onyx did not touch the report, but the option was rebuilt with the new name
        const rebuilt: SearchOption<Report> = {...report, participantsList: [{accountID: 1, displayName: 'Bob', login: 'bob@example.com'}]};
        expect(rebuilt.item).toBe(report.item);

        // Then the new name is found and the old one is not, because the cache is checked against the raw fields and not trusted by identity
        expect(doesReportMatchPreparedTerms(rebuilt, prepareSearchTerms(['bob']), translateEnglish)).toBe(true);
        expect(doesReportMatchPreparedTerms(rebuilt, prepareSearchTerms(['alice']), translateEnglish)).toBe(false);
    });

    it('does not rebuild the participants text of a group whose participants list was not rebuilt', () => {
        // Given a group report that was searched once
        const report = createReportOption({
            text: 'Team',
            participantsList: [{accountID: 1, displayName: 'Alice', login: 'alice@example.com'}],
            item: {chatType: CONST.REPORT.CHAT_TYPE.GROUP},
        });
        const participantsList = report.participantsList ?? [];
        const mapSpy = jest.spyOn(participantsList, 'map');
        expect(doesReportMatchPreparedTerms(report, prepareSearchTerms(['alice']), translateEnglish)).toBe(true);
        const mapCallsForFirstKeystroke = mapSpy.mock.calls.length;

        // When it is searched again with the same participants list
        const matches = doesReportMatchPreparedTerms(report, prepareSearchTerms(['alic']), translateEnglish);

        // Then the participants are not joined again, because the option list builds a new array whenever the participants change
        expect(matches).toBe(true);
        expect(mapCallsForFirstKeystroke).toBe(1);
        expect(mapSpy).toHaveBeenCalledTimes(1);
    });

    it('matches a term that spans the boundary between the text and the login', () => {
        // Given a report whose text ends and whose login starts with the two halves of the query
        const report = createReportOption({text: 'Team', login: 'lead@example.com'});

        // When searching for the two halves as one term
        const matches = doesReportMatchPreparedTerms(report, prepareSearchTerms(['teamlead']), translateEnglish);

        // Then it matches, because the text and the login are joined without a separator before they are normalized
        expect(matches).toBe(true);
    });

    it('finds the self DM by the word of the active locale after the locale changed', () => {
        // Given a self DM that was searched under the first locale
        const selfDM = createReportOption({text: 'Alex', isSelfDM: true});
        expect(doesReportMatchPreparedTerms(selfDM, prepareSearchTerms(['yo']), translateOther)).toBe(true);

        // When the same option is searched under the other locale
        const matchesOtherLocaleWord = doesReportMatchPreparedTerms(selfDM, prepareSearchTerms(['tú']), translateEnglish);
        const matchesOwnWord = doesReportMatchPreparedTerms(selfDM, prepareSearchTerms(['you']), translateEnglish);

        // Then only the word of the active locale matches, because rows that read the translation are never cached
        expect(matchesOtherLocaleWord).toBe(false);
        expect(matchesOwnWord).toBe(true);
    });

    it('does not cache the current user contact, so a change of the current user is respected', () => {
        // Given a contact that is not the current user, searched by "you"
        const contact = createContact({accountID: 5, text: 'Sam', login: 'sam@example.com'});
        expect(doesPersonalDetailMatchPreparedTerms(contact, prepareSearchTerms(['you']), CURRENT_USER_ACCOUNT_ID, translateEnglish)).toBe(false);

        // When the signed-in account becomes this contact
        const matches = doesPersonalDetailMatchPreparedTerms(contact, prepareSearchTerms(['you']), 5, translateEnglish);

        // Then the contact is found by "you", because the current user is read from the translation every time
        expect(matches).toBe(true);
    });

    it('returns the same array when there are no terms, like the original filters', () => {
        // Given arrays of reports and contacts
        const reports: SearchOptionData[] = [createReportOption()];
        const contacts = [createContact()];

        // When filtering with no terms
        const filteredReports = filterReportsByPreparedTerms(reports, prepareSearchTerms([]), translateEnglish);
        const filteredContacts = filterPersonalDetailsByPreparedTerms(contacts, prepareSearchTerms([]), CURRENT_USER_ACCOUNT_ID, translateEnglish);

        // Then the inputs come back as they are, because callers may compare the arrays by reference
        expect(filteredReports).toBe(reports);
        expect(filteredContacts).toBe(contacts);
    });

    it('normalizes a row once and not again for later keystrokes', () => {
        // Given the number of normalizations that preparing a query costs on its own
        const spy = jest.spyOn(StringUtils, 'normalizeForMatch');
        prepareSearchTerms(['zzzz']);
        const callsForTermsAlone = spy.mock.calls.length;
        spy.mockClear();

        // And rows that were searched once
        const reports = Array.from({length: 20}, (_, index) => createReportOption({text: `Name ${index}`, login: `name${index}@example.com`}));
        const firstKeystrokeTerms = prepareSearchTerms(['zzz']);
        for (const report of reports) {
            doesReportMatchPreparedTerms(report, firstKeystrokeTerms, translateEnglish);
        }
        const callsForFirstKeystroke = spy.mock.calls.length;
        spy.mockClear();

        // When the same rows are searched again with a longer query
        const secondKeystrokeTerms = prepareSearchTerms(['zzzz']);
        for (const report of reports) {
            doesReportMatchPreparedTerms(report, secondKeystrokeTerms, translateEnglish);
        }

        // Then only the term is normalized again, which is what makes the later keystrokes cheaper
        expect(callsForFirstKeystroke).toBeGreaterThan(reports.length * 4);
        expect(spy.mock.calls.length).toBe(callsForTermsAlone);
    });
});
