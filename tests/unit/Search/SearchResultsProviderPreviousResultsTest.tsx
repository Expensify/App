/** Verify the results that the Spend table keeps showing while another sort loads. */
import {act, renderHook} from '@testing-library/react-native';

import {SearchResultsContext} from '@components/Search/SearchContextDefinitions';
import SearchResultsProvider from '@components/Search/SearchResultsProvider';

import {buildSearchQueryJSON, buildSearchQueryString} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, SearchResults} from '@src/types/onyx';

import React, {use} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 1;

const suggestedSearches = getSuggestedSearches(CURRENT_USER_ACCOUNT_ID);
const readyToPayQueryJSON = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY].searchQueryJSON;
const sortedQueryJSON =
    readyToPayQueryJSON && buildSearchQueryJSON(buildSearchQueryString({...readyToPayQueryJSON, sortBy: CONST.SEARCH.TABLE_COLUMNS.TOTAL, sortOrder: CONST.SEARCH.SORT_ORDER.ASC}));

const mockQueryContext = {
    currentSearchHash: readyToPayQueryJSON?.hash ?? CONST.DEFAULT_NUMBER_ID,
    currentSearchKey: CONST.SEARCH.SEARCH_KEYS.BILLS_PAY,
    currentSearchQueryJSON: readyToPayQueryJSON,
    suggestedSearches,
};
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => mockQueryContext,
}));

const buildApprovedBill = (reportID: string): Report =>
    createMock<Report>({
        reportID,
        type: CONST.REPORT.TYPE.BILL,
        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        total: -5000,
        currency: CONST.CURRENCY.USD,
    });

const PAID_BILL_KEY = `${ONYXKEYS.COLLECTION.REPORT}paidBill` as const;
const UNPAID_BILL_KEY = `${ONYXKEYS.COLLECTION.REPORT}unpaidBill` as const;

describe('SearchResultsProvider previous results', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('keeps a bill that was just paid out of Ready to pay while another sort loads', async () => {
        // Given Ready to pay with two bills, one of which the user then pays, so only the stored results still hold it
        const paidBill = buildApprovedBill('paidBill');
        const unpaidBill = buildApprovedBill('unpaidBill');
        await Onyx.set(PAID_BILL_KEY, paidBill);
        await Onyx.set(UNPAID_BILL_KEY, unpaidBill);
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.SNAPSHOT}${mockQueryContext.currentSearchHash}`,
            createMock<SearchResults>({
                search: {
                    hash: mockQueryContext.currentSearchHash,
                    offset: 0,
                    type: CONST.SEARCH.DATA_TYPES.BILL,
                    sortBy: readyToPayQueryJSON?.sortBy,
                    sortOrder: readyToPayQueryJSON?.sortOrder,
                    hasMoreResults: false,
                    hasResults: true,
                    isLoading: false,
                },
                data: {[PAID_BILL_KEY]: paidBill, [UNPAID_BILL_KEY]: unpaidBill},
            }),
        );
        const {result, rerender} = renderHook(() => use(SearchResultsContext), {
            wrapper: ({children}: {children: React.ReactNode}) => <SearchResultsProvider>{children}</SearchResultsProvider>,
        });
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(PAID_BILL_KEY, {statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED});
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current.shownSearchResults?.data).not.toHaveProperty(PAID_BILL_KEY);

        // When the user sorts the table, whose new results haven't arrived yet
        mockQueryContext.currentSearchQueryJSON = sortedQueryJSON;
        mockQueryContext.currentSearchHash = sortedQueryJSON?.hash ?? CONST.DEFAULT_NUMBER_ID;
        rerender({});
        await waitForBatchedUpdatesWithAct();

        // Then the table keeps the previous rows without the paid bill, because showing it again would invite a second payment
        expect(result.current.currentSearchResults?.data).toBeUndefined();
        expect(result.current.shownSearchResults?.data).toHaveProperty(UNPAID_BILL_KEY);
        expect(result.current.shownSearchResults?.data).not.toHaveProperty(PAID_BILL_KEY);
    });
});
