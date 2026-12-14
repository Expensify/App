/**
 * Pure text helpers behind the search matchers: which fields a report or contact is searched by, and how that text is
 * normalized. The plain matchers and the cached ones both read these helpers, so they cannot disagree about what is searchable.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import StringUtils from '@libs/StringUtils';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import deburr from 'lodash/deburr';

import type {PersonalDetailFilterRankFields, SearchOption, SearchOptionData} from './types';

import {getPersonalDetailSearchTerms} from './searchMatchUtils';

/**
 * Lowercases with the host locale (not the app locale), like the substring match has always done, and folds diacritics.
 * Do not swap `toLocaleLowerCase` for `toLowerCase`: they differ for Turkish and Lithuanian casing, and results must not change.
 */
function normalizeReportSearchText(value: string): string {
    return deburr(StringUtils.normalizeForMatch(value).toLocaleLowerCase());
}

/** Whether the tail of a report is built from its group participants, which is the only tail that is costly to build. */
function isGroupParticipantsTail(report: SearchOption<Report>): boolean {
    return !report.isThread && !report.isChatRoom && !report.isPolicyExpenseChat && report.item.chatType === CONST.REPORT.CHAT_TYPE.GROUP;
}

/**
 * The text a report adds after its text and login to the string the substring match runs on. It depends on the kind
 * of report, so the first branch that applies wins.
 */
function getReportConcatTail(report: SearchOption<Report>): string {
    if (report.isThread) {
        return report.alternateText ?? '';
    }
    if (report.isChatRoom) {
        return report.subtitle ?? '';
    }
    if (report.isPolicyExpenseChat) {
        return `${report.subtitle ?? ''}${report.item.policyName ?? ''}`;
    }
    if (isGroupParticipantsTail(report)) {
        return report.participantsList?.map((participant) => [participant.displayName, participant.login].filter(Boolean).join(' ')).join(' ') ?? '';
    }
    return '';
}

/**
 * The raw string the report substring match runs on. The text and the login are deliberately joined without a
 * separator, so a term can match across the boundary between them.
 */
function getReportConcatSearchText(report: SearchOption<Report>, translate: LocalizedTranslate): string {
    let searchText = `${report.text ?? ''}${report.login ?? ''}${getReportConcatTail(report)}`;
    // The self DM is also found by the localized "You" and "Me", like the current user's contact row
    if (report.isSelfDM) {
        searchText += `${translate('common.you')} ${translate('common.me')}`;
    }
    return searchText;
}

/** The one field besides text and login that the ranked match reads from a report, which depends on its kind. */
function getReportRankingExtra(item: SearchOptionData): string | undefined {
    if (item.isThread) {
        return item.alternateText;
    }
    if (item.isChatRoom || item.isPolicyExpenseChat) {
        return item.subtitle;
    }
    return undefined;
}

/** The values a report is ranked by, before the ranked match normalizes them once more. */
function getReportMatchValues(item: SearchOptionData, translate: LocalizedTranslate): string[] {
    const values: string[] = [];
    if (item.text) {
        const text = StringUtils.normalizeForMatch(item.text);
        values.push(text);
        values.push(text.replaceAll(/['-]/g, ''));
    }

    if (item.login) {
        values.push(StringUtils.normalizeForMatch(item.login));
        values.push(StringUtils.normalizeForMatch(item.login.replace(CONST.EMAIL_SEARCH_REGEX, '')));
    }

    const extra = getReportRankingExtra(item);
    if (extra) {
        values.push(StringUtils.normalizeForMatch(extra));
    }

    // Let the current user find their self DM by the localized "You"/"Me", like their own contact row
    if (item.isSelfDM) {
        values.push(StringUtils.normalizeForMatch(translate('common.you')));
        values.push(StringUtils.normalizeForMatch(translate('common.me')));
    }

    return [...new Set(values)];
}

/** The text the contact substring match runs on: its search terms and its display text, lowercased with the host locale and deburred. */
function getPersonalDetailConcatSearchText(item: PersonalDetailFilterRankFields, currentUserAccountID: number, translate: LocalizedTranslate): string {
    const terms = getPersonalDetailSearchTerms(item, currentUserAccountID, translate).join(' ');
    return deburr(`${terms.toLocaleLowerCase()} ${(item.text ?? '').toLocaleLowerCase()}`);
}

export {normalizeReportSearchText, isGroupParticipantsTail, getReportConcatTail, getReportConcatSearchText, getReportRankingExtra, getReportMatchValues, getPersonalDetailConcatSearchText};
