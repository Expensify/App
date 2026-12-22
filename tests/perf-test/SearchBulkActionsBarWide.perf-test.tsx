/** Measure the background Search bar while a report owns the selection. */
import {act} from '@testing-library/react-native';

import SearchBulkActionsBarWide from '@components/Search/SearchBulkActionsBarWide';
import SearchBulkActionsButton from '@components/Search/SearchBulkActionsButton';
import {useSearchSelectionActions} from '@components/Search/SearchContext';
import {SearchSelectionProvider} from '@components/Search/SearchSelectionProvider';
import type {SearchSelectionActionsValue} from '@components/Search/types';

import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import React, {createRef, useImperativeHandle} from 'react';
import {measureRenders} from 'reassure';

jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: false}));
jest.mock('@components/Search/SearchBulkActionsButton', () => jest.fn(() => null));

const SELECTION_CYCLES = 10;

test('[SearchBulkActionsBarWide] selecting expenses inside a report leaves the Search actions unmounted', async () => {
    // Given a report open over a wide Reports search with no Search rows selected
    const queryJSON = buildSearchQueryJSON('type:expense-report');
    if (!queryJSON) {
        throw new Error('Expected a valid report search');
    }

    const actions = createRef<SearchSelectionActionsValue>();

    function ReportSelectionDriver() {
        const selectionActions = useSearchSelectionActions();
        useImperativeHandle(actions, () => selectionActions, [selectionActions]);
        return null;
    }

    function Wrapper({children}: React.PropsWithChildren) {
        return (
            <SearchSelectionProvider>
                <ReportSelectionDriver />
                {children}
            </SearchSelectionProvider>
        );
    }

    // When the report repeatedly enters and exits selection mode
    await measureRenders(<SearchBulkActionsBarWide queryJSON={queryJSON} />, {
        wrapper: Wrapper,
        scenario: async () => {
            const selection = actions.current;
            if (!selection) {
                throw new Error('Expected the report selection actions to be available');
            }
            for (let index = 0; index < SELECTION_CYCLES; index++) {
                act(() => selection.setSelectedTransactions(['tx_1']));
                act(() => selection.clearSelectedTransactions(true));
            }
        },
    });

    // Then context updates can reach the wrapper without rendering Search's own actions
    expect(SearchBulkActionsButton).not.toHaveBeenCalled();
});
