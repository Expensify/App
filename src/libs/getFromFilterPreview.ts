/** Narrows the rows held during a From search without changing the cached search or its request. */
import type {SearchQueryJSON} from '@components/Search/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import {isMoneyRequestAction} from './ReportActionsUtils';
import {isReportEntry} from './SearchKeyUtils';
import isDefaultOwnQuery from './SearchOwnQueryUtils';
import {getReportActionsSections, isReportActionEntry, isSearchPending, isTransactionEntry} from './SearchUIUtils';

function getFromFilterPreview(previous: SearchQueryJSON, query: SearchQueryJSON, results: SearchResults, currentAccountID: number): SearchResults | undefined {
    const {search, data} = results;
    const {EXPENSE, EXPENSE_REPORT, CHAT} = CONST.SEARCH.DATA_TYPES;
    const {type} = query;
    if (type !== EXPENSE && type !== EXPENSE_REPORT && type !== CHAT) {
        return;
    }

    // A different search or a partial page can have matches outside the rows we have.
    if (previous.flatFilters.length || previous.groupBy || previous.limit || query.limit || previous.view !== CONST.SEARCH.VIEW.TABLE || query.view !== CONST.SEARCH.VIEW.TABLE) {
        return;
    }
    const accountID = Number(query.flatFilters.at(0)?.filters.at(0)?.value);
    // The unfiltered list must have finished loading before it can stand in for a new search.
    if (
        !accountID ||
        !isDefaultOwnQuery(query, previous.type, accountID) ||
        !data ||
        results.errors ||
        search.isLoading ||
        isSearchPending(results) ||
        search.hasMoreResults !== false ||
        search.offset !== 0
    ) {
        return;
    }

    const preview = {...data};
    let count = 0;
    let reportCount = 0;
    for (const key of Object.keys(data)) {
        if (type === CHAT) {
            if (!isReportActionEntry(key)) {
                continue;
            }
            const actions = Object.entries(data[key]);
            if (actions.some(([, action]) => !action.accountID || action.pendingAction)) {
                return;
            }
            const matches = actions.filter(([, action]) => action.accountID === accountID);
            preview[key] = Object.fromEntries(matches);
            count += matches.length;
            continue;
        }

        if (isReportEntry(key) && type === EXPENSE_REPORT) {
            const report = data[key];
            // Other report types can display a different sender, such as the bill sender.
            if (report.type !== CONST.REPORT.TYPE.EXPENSE || !report.ownerAccountID || report.pendingAction || report.billSenderAccountID) {
                return;
            }
            if (report.ownerAccountID === accountID) {
                reportCount++;
            } else {
                delete preview[key];
            }
        }

        if (isTransactionEntry(key)) {
            const transaction = data[key];
            const report = data[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`];
            // Unreported expenses and pending moves may have no settled owner.
            if (!report?.ownerAccountID || report.type !== CONST.REPORT.TYPE.EXPENSE || report.pendingAction || transaction.pendingAction) {
                return;
            }
            // Cardholders and the authors of money requests can differ from the report owner.
            if (type === EXPENSE && transaction.cardID) {
                return;
            }
            if (report.ownerAccountID === accountID) {
                count++;
            } else {
                delete preview[key];
            }
        }

        if (type === EXPENSE && isReportActionEntry(key)) {
            const owner = data[`${ONYXKEYS.COLLECTION.REPORT}${key.slice(ONYXKEYS.COLLECTION.REPORT_ACTIONS.length)}`]?.ownerAccountID;
            if (Object.values(data[key]).some((action) => isMoneyRequestAction(action) && action.actorAccountID !== owner)) {
                return;
            }
        }
    }

    // A sender may have only deleted messages or whispers that the signed-in user cannot see.
    if (type === CHAT && count && !getReportActionsSections(preview, undefined, currentAccountID)[0].length) {
        return;
    }

    // Only the server can confirm an empty result or the total across currencies.
    if (!(type === EXPENSE_REPORT ? reportCount : count)) {
        return;
    }
    return {...results, data: preview, orderedKeys: undefined, search: {...search, count, reportCount: type === EXPENSE_REPORT ? reportCount : undefined, total: undefined}};
}

export default getFromFilterPreview;
