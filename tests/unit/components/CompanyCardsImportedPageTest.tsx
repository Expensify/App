/** Verify invalid CSV dates remain correctable on the company-card mapping page. */
import {act, render} from '@testing-library/react-native';

import ImportSpreadsheetColumns from '@components/ImportSpreadsheetColumns';

import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';

import CompanyCardsImportedPage from '@pages/workspace/companyCards/addNew/CompanyCardsImportedPage';

import {importCSVCompanyCards} from '@userActions/CompanyCards';

import mockOnyxKeys from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {ImportedSpreadsheet} from '@src/types/onyx';

import React from 'react';

import createMock from '../../utils/createMock';

let mockSpreadsheet: ImportedSpreadsheet;

jest.mock('@components/ImportSpreadsheetColumns', () => jest.fn(() => null));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@hooks/useOnyx', () => (key: string) => [key === mockOnyxKeys.IMPORTED_SPREADSHEET ? mockSpreadsheet : {data: {companyCardLayoutName: 'Test layout'}}]);
jest.mock('@hooks/usePolicy', () => () => ({policyAccountID: 1}));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string, field?: string) => (field ? `${key}:${field}` : key),
}));
jest.mock('@hooks/useCloseImportPage', () => () => ({
    setIsClosing: jest.fn(),
}));
jest.mock('@hooks/useImportSpreadsheetConfirmModal', () => () => jest.fn(() => Promise.resolve(false)));
jest.mock('@libs/actions/ImportSpreadsheet', () => ({
    applyCompanyCardColumnMappings: jest.fn(),
}));
jest.mock('@libs/CardUtils', () => ({getCSVFeedType: () => 'csv1'}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@libs/PolicyUtils', () => ({goBackFromInvalidPolicy: jest.fn()}));
jest.mock('@userActions/CompanyCards', () => ({
    importCSVCompanyCards: jest.fn(() => Promise.resolve({})),
}));

type ScreenProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARDS_IMPORTED>;

function renderMappingPage() {
    render(
        <CompanyCardsImportedPage
            navigation={createMock<ScreenProps['navigation']>({})}
            route={createMock<ScreenProps['route']>({
                name: SCREENS.WORKSPACE.COMPANY_CARDS_IMPORTED,
                params: {policyID: '1'},
            })}
        />,
    );
    const props = jest.mocked(ImportSpreadsheetColumns).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected the mapping page');
    }
    return props;
}

describe('CompanyCardsImportedPage date validation', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSpreadsheet = createMock<ImportedSpreadsheet>({
            containsHeader: true,
            columns: Object.fromEntries(['cardNumber', 'postedDate', 'merchant', 'amount', 'currency', 'originalTransactionDate'].map((role, index) => [index, role])),
            data: [['Card'], ['Posted date'], ['Merchant'], ['Amount'], ['Currency'], ['Original date']],
        });
    });

    it.each(['0000-00-00', '0000-00-00 00:00:00', '00/00/0000', '0000/00/00', '0000-00-00T00:00:00Z', '0000-00-00 00:00:00.000', '0000-00-00T00:00:00.000+00:00'])(
        'allows the optional zero-date placeholder %s but rejects it as a posted date',
        (zeroDate) => {
            // Given a valid required date and a no-date placeholder in the optional original-date column.
            const row = ['1234', '02/28/2026', 'Test merchant', '-5', 'USD', zeroDate];
            for (const [index, column] of (mockSpreadsheet.data ?? []).entries()) {
                column.push(row.at(index) ?? '');
            }
            // When the mapping page validates the optional field, then backend validation remains reachable.
            expect(renderMappingPage().errors?.invalidDate).toBeUndefined();
            // When that placeholder is instead in the required posted-date field, then the existing error remains.
            mockSpreadsheet.data?.at(1)?.splice(1, 1, zeroDate);
            expect(renderMappingPage().errors?.invalidDate).toContain('csvColumns.postedDate');
        },
    );

    it.each(['Jan 2026, 10:00', 'February 2026, 10:00 AM', 'Jan 2026 GMT+0000', 'Feb 2024 GMT+0800', 'Jan 2026 UTC+00:00', 'Jan 2026 (GMT+0800)'])(
        'allows month/year suffixes on the mapping page: %s',
        (date) => {
            // Given a legacy timestamp in both mapped date fields.
            const row = ['1234', date, 'Test merchant', '-5', 'USD', date];
            for (const [index, column] of (mockSpreadsheet.data ?? []).entries()) {
                column.push(row.at(index) ?? '');
            }
            // When validating the mapping page, then a supported clock or timezone suffix must not block the file.
            expect(renderMappingPage().errors?.invalidDate).toBeUndefined();
        },
    );

    it.each([
        [1, 'workspace.companyCards.addNewCard.csvColumns.postedDate'],
        [5, 'workspace.companyCards.addNewCard.csvColumns.originalTransactionDate'],
    ])('blocks an impossible date in column %s without discarding mappings', async (columnIndex, label) => {
        // Given a mapped file whose last data row has an impossible date.
        const row = ['1234', '02/28/2026', 'Test merchant', '-5', 'USD', '02/27/2026'];
        row[columnIndex] = '02/30/2026';
        for (const [index, column] of (mockSpreadsheet.data ?? []).entries()) {
            column.push(row.at(index) ?? '');
        }
        const originalMappings = {...mockSpreadsheet.columns};

        // When validation runs and the import handler is invoked directly.
        const props = renderMappingPage();
        await act(async () => props.importFunction());

        // Then the column-specific error stays on the mapping page and no import is attempted.
        expect(props.errors?.invalidDate).toBe(`common.error.invalidField:${label}`);
        expect(importCSVCompanyCards).not.toHaveBeenCalled();
        expect(mockSpreadsheet.columns).toEqual(originalMappings);
    });

    it.each([
        ['02/28/2026', ''],
        ['15 Okt 2024', '15 Mai 2024'],
        ['Feb 29th 2024', 'Jan 2026 10:00'],
    ])('does not reject valid or backend-handled formats (%s, %s)', (postedDate, originalDate) => {
        // Given a valid required date and an optional date that is blank, valid or left to backend validation.
        const row = ['1234', postedDate, 'Test merchant', '-5', 'USD', originalDate];
        for (const [index, column] of (mockSpreadsheet.data ?? []).entries()) {
            column.push(row.at(index) ?? '');
        }

        // When the mapping page validates both mapped date columns.
        const props = renderMappingPage();

        // Then no date error blocks the user.
        expect(props.errors?.invalidDate).toBeUndefined();
    });

    it('validates the first data row when the file has no header', () => {
        // Given a file without a header and an impossible posted date in its first row.
        mockSpreadsheet.containsHeader = false;
        mockSpreadsheet.data = [['1234'], ['02/30/2026'], ['Merchant'], ['-5'], ['USD'], ['']];

        // When the mapping page validates the file.
        const props = renderMappingPage();

        // Then the first row is not mistaken for a header and skipped.
        expect(props.errors?.invalidDate).toContain('csvColumns.postedDate');
    });

    it('ignores an unmapped date column', () => {
        // Given an optional original-date column that the user has chosen not to import.
        if (!mockSpreadsheet.columns) {
            throw new Error('Expected mapped columns');
        }
        mockSpreadsheet.columns['5'] = 'ignore';
        const row = ['1234', '02/28/2026', 'Merchant', '-5', 'USD', '02/30/2026'];
        for (const [index, column] of (mockSpreadsheet.data ?? []).entries()) {
            column.push(row.at(index) ?? '');
        }

        // When the mapping page validates only the selected roles.
        const props = renderMappingPage();

        // Then ignored source cells cannot prevent import.
        expect(props.errors?.invalidDate).toBeUndefined();
    });
});
