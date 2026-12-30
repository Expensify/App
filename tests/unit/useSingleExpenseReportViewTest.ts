/** Coverage for reading the saved single-expense report view. */
import {renderHook} from '@testing-library/react-native';

import {BetasContext} from '@components/OnyxListItemProvider';

import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

import type {Beta} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';

let mockStoredView: string | undefined;

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [mockStoredView],
}));

/** Renders the hook as the app does, under the provider that holds the account's betas */
function renderWithBetas(betas: Beta[] | undefined) {
    return renderHook(useSingleExpenseReportView, {wrapper: ({children}: {children: ReactNode}) => React.createElement(BetasContext.Provider, {value: betas}, children)});
}

describe('useSingleExpenseReportView', () => {
    beforeEach(() => {
        mockStoredView = undefined;
    });

    it('uses the table view once the user saves it', () => {
        // Given the user chose the table view for single-expense reports
        mockStoredView = 'table';

        // When the effective view is read
        const {result} = renderWithBetas([]);

        // Then single-expense reports show the table
        expect(result.current.singleExpenseReportView).toBe('table');
        expect(result.current.shouldUseSingleExpenseTableView).toBe(true);
    });

    it.each([undefined, 'expense', 'unknown'])('defaults to expense view for the stored value %s', (storedView) => {
        // Given no table preference
        mockStoredView = storedView;

        // When the effective view is read
        const {result} = renderWithBetas([]);

        // Then expense view remains the default
        expect(result.current.shouldUseSingleExpenseTableView).toBe(false);
    });

    it.each([
        {betas: undefined, isLoading: true},
        {betas: [], isLoading: false},
    ])('reports loading=$isLoading when the betas are $betas', ({betas, isLoading}) => {
        // Given the account data, which brings the saved view along with the betas, has or hasn't arrived. It hasn't
        // on a fresh sign-in or right after switching to a copilot account.

        // When the effective view is read
        const {result} = renderWithBetas(betas);

        // Then screens wait until it arrives, since the user may have chosen the table view
        expect(result.current.isLoading).toBe(isLoading);
    });
});
