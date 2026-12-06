import {render, screen} from '@testing-library/react-native';

import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import ImportColumn from '@components/ImportColumn';

import useOnyx from '@hooks/useOnyx';

import React from 'react';

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: (_key: string, columnName: string) => `Column ${columnName}`,
    }),
}));
jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@components/ButtonWithDropdownMenu', () => jest.fn(() => null));
jest.mock('@components/Text', () => 'Text');
jest.mock('@libs/actions/ImportSpreadsheet', () => ({
    setColumnName: jest.fn(),
}));

describe('ImportColumn header', () => {
    it.each([
        {containsHeader: true, column: ['', 'Cafe'], expected: 'Column B'},
        {containsHeader: true, column: [' \t', 'Cafe'], expected: 'Column B'},
        {containsHeader: true, column: [], expected: 'Column B'},
        {
            containsHeader: true,
            column: ['Merchant', 'Cafe'],
            expected: 'Merchant',
        },
        {
            containsHeader: true,
            column: [' Merchant ', 'Cafe'],
            expected: ' Merchant ',
        },
        {containsHeader: true, column: ['0', '12'], expected: '0'},
        {containsHeader: false, column: ['Cafe', 'Train'], expected: 'Column B'},
    ])('uses "$expected" for column $column with headers $containsHeader', ({containsHeader, column, expected}) => {
        // Given a source column whose blank title must not hide its identity or change a named header.
        jest.mocked(useOnyx).mockReturnValue([{containsHeader}, {status: 'loaded'}]);
        jest.mocked(ButtonWithDropdownMenu).mockClear();

        // When the real column card renders with its original spreadsheet position.
        render(
            <ImportColumn
                column={column}
                columnName="B"
                columnIndex={1}
            />,
        );

        // Then both the card and dropdown share the fallback, without changing the column's data.
        expect(screen.getByText(expected)).toBeTruthy();
        expect(jest.mocked(ButtonWithDropdownMenu).mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({menuHeaderText: expected}));
    });
});
