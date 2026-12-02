import {renderHook} from '@testing-library/react-native';

import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';
import {FlatNavLastItemKeysProvider, useFlatNavLastItemKeys} from '@libs/Navigation/FlatNav/FlatNavLastItemKeysContext';
import type {SearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';

import React from 'react';

const {SEARCH_KEYS} = CONST.SEARCH;

// The wrapper takes no props of its own, so the account and search key it passes down are read from here on every render.
let accountID = 1;
let currentSearchKey: SearchKey | undefined;

function renderLastItemKeys(initialSearchKey: SearchKey | undefined) {
    accountID = 1;
    currentSearchKey = initialSearchKey;
    const result = renderHook(() => useFlatNavLastItemKeys(), {
        wrapper: ({children}: {children: React.ReactNode}) => (
            <FlatNavLastItemKeysProvider
                accountID={accountID}
                currentSearchKey={currentSearchKey}
            >
                {children}
            </FlatNavLastItemKeysProvider>
        ),
    });
    const openSearch = (searchKey: SearchKey | undefined, nextAccountID = accountID) => {
        accountID = nextAccountID;
        currentSearchKey = searchKey;
        result.rerender({});
    };
    return {result: result.result, openSearch};
}

describe('FlatNavLastItemKeysProvider', () => {
    it('should remember the last search of each section as the user moves between sections', () => {
        // Given the user opened Card accruals in Accounting
        const {result, openSearch} = renderLastItemKeys(SEARCH_KEYS.UNAPPROVED_CARD);

        // When they move on to Needs approval in Reports, then to a search no section lists
        openSearch(SEARCH_KEYS.APPROVE);
        openSearch(SEARCH_KEYS.TOP_SPENDERS);

        // Then each section keeps the search the user left it on, so returning to it reopens that search
        expect(result.current).toEqual({
            [FLAT_NAV.SECTION.ACCOUNTING]: SEARCH_KEYS.UNAPPROVED_CARD,
            [FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.APPROVE,
        });
    });

    it('should replace the search a section remembers when another search of that section opens', () => {
        // Given the user had Needs approval open in Reports
        const {result, openSearch} = renderLastItemKeys(SEARCH_KEYS.APPROVE);

        // When they open My reports
        openSearch(SEARCH_KEYS.REPORTS);

        // Then Reports remembers My reports
        expect(result.current).toEqual({[FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.REPORTS});
    });

    it('should forget the searches of the previous account when another account signs in', () => {
        // Given account 1 left Reports on Needs approval and Accounting on Card accruals
        const {result, openSearch} = renderLastItemKeys(SEARCH_KEYS.APPROVE);
        openSearch(SEARCH_KEYS.UNAPPROVED_CARD);

        // When account 2, e.g. a copilot, takes over with Expenses open
        openSearch(SEARCH_KEYS.EXPENSES, 2);

        // Then only the search of account 2 is remembered, so its rows do not open searches account 1 picked
        expect(result.current).toEqual({[FLAT_NAV.SECTION.EXPENSES]: SEARCH_KEYS.EXPENSES});
    });
});
