import {renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContext';

import useExpenseTableEditMode from '@hooks/useExpenseTableEditMode';

import {startExpenseTableEdit} from '@libs/actions/ExpenseTableEdit';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {ReactNode} from 'react';

import React, {useContext, useState} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/usePermissions', () => jest.fn(() => ({isBetaEnabled: () => true})));
jest.mock('@hooks/useIsInlineEditLayout', () => jest.fn(() => true));

function renderForQuery(query: string) {
    function Wrapper({children}: {children: ReactNode}) {
        const defaultSearchQueryContext = useContext(SearchQueryContext);
        const [searchQueryContext] = useState(() => ({...defaultSearchQueryContext, currentSearchQueryJSON: buildSearchQueryJSON(query)}));
        return <SearchQueryContext.Provider value={searchQueryContext}>{children}</SearchQueryContext.Provider>;
    }
    return renderHook(() => useExpenseTableEditMode(), {wrapper: Wrapper});
}

describe('useExpenseTableEditMode', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, ramOnlyKeys: [ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT]});
    });

    beforeEach(async () => {
        await Onyx.clear();
        startExpenseTableEdit();
        await waitForBatchedUpdates();
    });

    it('is active on a flat list of expenses once started', () => {
        // Given edit mode was started
        // When the Spend page shows a flat list of expenses
        const {result} = renderForQuery('type:expense');

        // Then its rows and toolbar are in edit mode
        expect(result.current).toEqual({isAvailable: true, isActive: true});
    });

    it('stays inactive on grouped expenses and on reports, without ending the session', async () => {
        // Given edit mode was started on the flat list
        // When the user switches to expenses grouped by submitter and to the Reports list
        const grouped = renderForQuery('type:expense group-by:from');
        const reports = renderForQuery('type:expense-report');

        // Then nothing there is editable and their toolbars offer no edit mode, while the started session is kept for the flat list
        expect(grouped.result.current).toEqual({isAvailable: false, isActive: false});
        expect(reports.result.current).toEqual({isAvailable: false, isActive: false});
        expect((await Onyx.get(ONYXKEYS.RAM_ONLY_EXPENSE_TABLE_EDIT))?.isActive).toBe(true);
    });
});
