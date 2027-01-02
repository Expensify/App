import type {SearchQueryJSON} from '@components/Search/types';

import getFromFilterPreview from '@libs/getFromFilterPreview';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

import createMock from '../../utils/createMock';

function query(text: string): SearchQueryJSON {
    const parsed = buildSearchQueryJSON(text);
    if (!parsed) {
        throw new Error(text);
    }
    return parsed;
}

function getResults() {
    return createMock<SearchResults>({
        search: {offset: 0, hasMoreResults: false, count: 2, total: 500},
        data: {
            [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: {reportID: '1', ownerAccountID: 1, type: CONST.REPORT.TYPE.EXPENSE},
            [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: {reportID: '2', ownerAccountID: 2, type: CONST.REPORT.TYPE.EXPENSE},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}3` as const]: {transactionID: '3', reportID: '1'},
            [`${ONYXKEYS.COLLECTION.TRANSACTION}4` as const]: {transactionID: '4', reportID: '2'},
        },
    });
}

describe('getFromFilterPreview', () => {
    it('keeps the matching report and its expenses together without changing the saved totals', () => {
        // Given reports owned by different people
        const results = getResults();

        // When the report list is narrowed to one owner
        const preview = getFromFilterPreview(query('type:expense-report'), query('type:expense-report from:2'), results, 1);

        // Then the old total is hidden and the original data is available for Reset
        expect(preview?.data).toEqual({[`${ONYXKEYS.COLLECTION.REPORT}2` as const]: results.data.report_2, [`${ONYXKEYS.COLLECTION.TRANSACTION}4` as const]: results.data.transactions_4});
        expect(preview?.search).toMatchObject({count: 1, reportCount: 1, total: undefined});
        expect(results).toEqual(getResults());
    });

    it('filters individual messages even when both senders wrote in the same chat', () => {
        // Given a chat with two senders
        const action = {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: [{type: 'COMMENT' as const, html: 'Hi', text: 'Hi'}]};
        const results = createMock<SearchResults>({
            search: {offset: 0, hasMoreResults: false},
            data: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const]: {a: {...action, reportActionID: '1', accountID: 1}, b: {...action, reportActionID: '2', accountID: 2}}},
        });

        // When the user picks one sender
        const preview = getFromFilterPreview(query('type:chat'), query('type:chat from:1'), results, 1);

        // Then the other message stays in the cache only
        expect(preview?.data.reportActions_1).toEqual({a: results.data.reportActions_1.a});
        expect(results.data.reportActions_1.b).toBeDefined();
    });

    it('waits for the server if the selected person only has a deleted message', () => {
        // Given a deleted comment that still carries the sender ID
        const results = createMock<SearchResults>({
            search: {offset: 0, hasMoreResults: false},
            data: {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const]: {a: {accountID: 2, reportActionID: '1', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, message: []}}},
        });

        // When the filter matches only that comment
        const preview = getFromFilterPreview(query('type:chat'), query('type:chat from:2'), results, 1);

        // Then the list cannot show an empty result before the response
        expect(preview).toBeUndefined();
    });

    it.each(['from:3', 'from:1,2', 'from!:1', 'from:1 category:Travel', 'from:1 group-by:category'])('waits for the server for %s', (filter) => {
        // Given a complete expense list
        const results = getResults();

        // When a filter has no local matches or needs more than one sender comparison
        const preview = getFromFilterPreview(query('type:expense'), query(`type:expense ${filter}`), results, 1);

        // Then the usual loading behavior still applies
        expect(preview).toBeUndefined();
    });

    it('skips an incomplete page and expenses whose cardholder may differ from the owner', () => {
        // Given expenses where the owner alone would appear to match
        const results = getResults();
        const previous = query('type:expense');
        const next = query('type:expense from:1');

        // When the server has more rows or the expense was paid with a card
        const partial = getFromFilterPreview(previous, next, {...results, search: {...results.search, hasMoreResults: true}}, 1);
        results.data.transactions_3.cardID = 123;
        const card = getFromFilterPreview(previous, next, results, 1);

        // Then neither list can reliably answer the new search
        expect(partial).toBeUndefined();
        expect(card).toBeUndefined();
    });
});
