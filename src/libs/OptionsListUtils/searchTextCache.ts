/**
 * Remembers the normalized search text of reports and contacts between keystrokes, and normalizes each search term once
 * per query instead of once per row.
 *
 * A remembered value is only reused while the raw strings it was computed from are unchanged, so the cache never needs to
 * be told that something changed. The key (the Onyx object behind an option) only decides how often a value survives a
 * rebuild of the option list. Rows that depend on the translation of "You" and "Me" are never remembered.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {doesPreparedValueMatch, prepareRankingValue} from '@libs/filterArrayByMatch';
import type {PreparedRankingValue} from '@libs/filterArrayByMatch';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';
import StringUtils from '@libs/StringUtils';

import type {Report} from '@src/types/onyx';

import type {PersonalDetailFilterRankFields, SearchOption, SearchOptionData} from './types';

import {getPersonalDetailSearchDisplayName, getPersonalDetailSearchTerms} from './searchMatchUtils';
import {
    getPersonalDetailConcatSearchText,
    getReportConcatSearchText,
    getReportConcatTail,
    isGroupParticipantsTail,
    getReportMatchValues,
    getReportRankingExtra,
    normalizeReportSearchText,
} from './searchPrimitives';

/** Every form of one search term that the matchers compare against, computed once per query. */
type PreparedSearchTerm = {
    /** The term as the contact substring match compares it. */
    raw: string;

    /** The term as the contact ranked match compares it. */
    contactRanking: PreparedRankingValue;

    /** The term as the report substring match compares it. */
    reportSubstring: string;

    /** The term as the ranked report filter compares it. */
    reportFilterRanking: PreparedRankingValue;

    /**
     * The term as the ranked check compares it when the substring match missed. It is built from `reportSubstring`
     * (deburred and lowercased) and not from the raw term, because the original fallback was given the terms the
     * substring match had already normalized, and results must not change.
     */
    reportFallbackRanking: PreparedRankingValue;
};

type ReportConcatEntry = {
    text: string;
    login: string;
    tail: string;

    /** The participants the tail of a group was built from, so a group whose list was not rebuilt skips building its tail. */
    participantsList: SearchOptionData['participantsList'];
    normalized: string;
};

type ReportRankingEntry = {
    text: string | undefined;
    login: string | undefined;
    extra: string | undefined;
    values: PreparedRankingValue[];
};

type ContactConcatEntry = {
    displayName: string;
    login: string | undefined;
    text: string | undefined;
    normalized: string;
};

type ContactRankingEntry = {
    displayName: string;
    login: string | undefined;
    values: PreparedRankingValue[];
};

// The entries live as long as the Onyx object they describe, so they are dropped with it and no size limit is needed.
let reportConcatCache = new WeakMap<WeakKey, ReportConcatEntry>();
let reportRankingCache = new WeakMap<WeakKey, ReportRankingEntry>();
let contactConcatCache = new WeakMap<WeakKey, ContactConcatEntry>();
let contactRankingCache = new WeakMap<WeakKey, ContactRankingEntry>();

/** Drops everything that was remembered. */
function clearSearchTextCache() {
    reportConcatCache = new WeakMap();
    reportRankingCache = new WeakMap();
    contactConcatCache = new WeakMap();
    contactRankingCache = new WeakMap();
}

// The remembered text belongs to the signed-in account.
registerSessionCleanupCallback(clearSearchTextCache);

/**
 * Options are rebuilt on many Onyx updates while the Onyx object behind them usually is not, so that object is the better key.
 * Options without one (for example recent attendees) are keyed by themselves.
 */
function getCacheKey(option: SearchOptionData | PersonalDetailFilterRankFields): WeakKey {
    if ('item' in option && typeof option.item === 'object' && option.item !== null) {
        return option.item;
    }
    return option;
}

/** Normalizes the terms once, so that no row has to. */
function prepareSearchTerms(searchTerms: readonly string[]): PreparedSearchTerm[] {
    return searchTerms.map((term) => {
        const reportSubstring = normalizeReportSearchText(term);
        return {
            raw: term,
            contactRanking: prepareRankingValue(term),
            reportSubstring,
            reportFilterRanking: prepareRankingValue(StringUtils.normalizeForMatch(term)),
            reportFallbackRanking: prepareRankingValue(StringUtils.normalizeForMatch(reportSubstring)),
        };
    });
}

function getNormalizedReportConcat(report: SearchOption<Report>, translate: LocalizedTranslate): string {
    if (report.isSelfDM) {
        return normalizeReportSearchText(getReportConcatSearchText(report, translate));
    }

    const text = report.text ?? '';
    const login = report.login ?? '';
    const participantsList = isGroupParticipantsTail(report) ? report.participantsList : undefined;
    const key = getCacheKey(report);
    const entry = reportConcatCache.get(key);
    const hasSameTextAndLogin = entry !== undefined && entry.text === text && entry.login === login;

    // The option list builds a new participants array whenever it rebuilds, so the same array means the same participants
    if (hasSameTextAndLogin && participantsList !== undefined && entry.participantsList === participantsList) {
        return entry.normalized;
    }

    const tail = getReportConcatTail(report);
    if (hasSameTextAndLogin && entry.tail === tail) {
        entry.participantsList = participantsList;
        return entry.normalized;
    }

    // The whole string is normalized at once, not field by field, because a mark at the start of the login attaches to the end of the text.
    const normalized = normalizeReportSearchText(`${text}${login}${tail}`);
    reportConcatCache.set(key, {text, login, tail, participantsList, normalized});
    return normalized;
}

function getReportRankingValues(item: SearchOptionData, translate: LocalizedTranslate): PreparedRankingValue[] {
    if (item.isSelfDM) {
        return getReportMatchValues(item, translate).map(prepareRankingValue);
    }

    const extra = getReportRankingExtra(item);
    const key = getCacheKey(item);
    const entry = reportRankingCache.get(key);
    if (entry !== undefined && entry.text === item.text && entry.login === item.login && entry.extra === extra) {
        return entry.values;
    }

    const values = getReportMatchValues(item, translate).map(prepareRankingValue);
    reportRankingCache.set(key, {text: item.text, login: item.login, extra, values});
    return values;
}

/** `termForm` names the form of each term to rank with, so no array of terms has to be mapped for every row. */
function doesReportMatchRankedTerms(item: SearchOptionData, terms: PreparedSearchTerm[], termForm: 'reportFilterRanking' | 'reportFallbackRanking', translate: LocalizedTranslate): boolean {
    const values = getReportRankingValues(item, translate);
    return terms.every((term) => values.some((value) => doesPreparedValueMatch(value, term[termForm])));
}

/**
 * Whether a report matches every term. The substring check is cheap. The ranked check also finds apostrophes, hyphens,
 * zero-width characters, diacritics and emails searched without their dots, and only runs when the substring check misses.
 * The ranked check does not read group participants or the policy name, so narrowing the substring check would drop those matches.
 */
function doesReportMatchPreparedTerms(report: SearchOption<Report>, terms: PreparedSearchTerm[], translate: LocalizedTranslate): boolean {
    if (terms.length === 0) {
        return true;
    }

    const normalizedText = getNormalizedReportConcat(report, translate);
    if (terms.every((term) => normalizedText.includes(term.reportSubstring))) {
        return true;
    }

    return doesReportMatchRankedTerms(report, terms, 'reportFallbackRanking', translate);
}

/** Keeps the reports that match every term, in their original order. Returns the same array when there are no terms. */
function filterReportsByPreparedTerms<T extends SearchOptionData>(reports: T[], terms: PreparedSearchTerm[], translate: LocalizedTranslate): T[] {
    if (terms.length === 0) {
        return reports;
    }

    return reports.filter((report) => doesReportMatchRankedTerms(report, terms, 'reportFilterRanking', translate));
}

function getNormalizedContactConcat(item: PersonalDetailFilterRankFields, currentUserAccountID: number, translate: LocalizedTranslate): string {
    if (item.accountID === currentUserAccountID) {
        return getPersonalDetailConcatSearchText(item, currentUserAccountID, translate);
    }

    const displayName = getPersonalDetailSearchDisplayName(item);
    const key = getCacheKey(item);
    const entry = contactConcatCache.get(key);
    if (entry !== undefined && entry.displayName === displayName && entry.login === item.login && entry.text === item.text) {
        return entry.normalized;
    }

    const normalized = getPersonalDetailConcatSearchText(item, currentUserAccountID, translate);
    contactConcatCache.set(key, {displayName, login: item.login, text: item.text, normalized});
    return normalized;
}

function getContactRankingValues(item: PersonalDetailFilterRankFields, currentUserAccountID: number, translate: LocalizedTranslate): PreparedRankingValue[] {
    if (item.accountID === currentUserAccountID) {
        return [...new Set(getPersonalDetailSearchTerms(item, currentUserAccountID, translate))].map(prepareRankingValue);
    }

    const displayName = getPersonalDetailSearchDisplayName(item);
    const key = getCacheKey(item);
    const entry = contactRankingCache.get(key);
    if (entry !== undefined && entry.displayName === displayName && entry.login === item.login) {
        return entry.values;
    }

    const values = [...new Set(getPersonalDetailSearchTerms(item, currentUserAccountID, translate))].map(prepareRankingValue);
    contactRankingCache.set(key, {displayName, login: item.login, values});
    return values;
}

function doesContactMatchRankedTerms(item: PersonalDetailFilterRankFields, terms: PreparedSearchTerm[], currentUserAccountID: number, translate: LocalizedTranslate): boolean {
    const values = getContactRankingValues(item, currentUserAccountID, translate);
    return terms.every((term) => values.some((value) => doesPreparedValueMatch(value, term.contactRanking)));
}

/**
 * Whether a contact matches every term, by the ranked match or else by the substring match. The substring match also
 * finds the display text, which the ranked match does not read.
 */
function doesPersonalDetailMatchPreparedTerms(item: PersonalDetailFilterRankFields, terms: PreparedSearchTerm[], currentUserAccountID: number, translate: LocalizedTranslate): boolean {
    if (terms.length === 0) {
        return true;
    }

    if (doesContactMatchRankedTerms(item, terms, currentUserAccountID, translate)) {
        return true;
    }

    const normalizedText = getNormalizedContactConcat(item, currentUserAccountID, translate);
    return terms.every((term) => normalizedText.includes(term.raw));
}

/** Keeps the contacts that match every term by the ranked match, in their original order. Returns the same array when there are no terms. */
function filterPersonalDetailsByPreparedTerms<T extends PersonalDetailFilterRankFields>(
    personalDetails: T[],
    terms: PreparedSearchTerm[],
    currentUserAccountID: number,
    translate: LocalizedTranslate,
): T[] {
    if (terms.length === 0) {
        return personalDetails;
    }

    return personalDetails.filter((personalDetail) => doesContactMatchRankedTerms(personalDetail, terms, currentUserAccountID, translate));
}

export {clearSearchTextCache, doesPersonalDetailMatchPreparedTerms, doesReportMatchPreparedTerms, filterPersonalDetailsByPreparedTerms, filterReportsByPreparedTerms, prepareSearchTerms};
