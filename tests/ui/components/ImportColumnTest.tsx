import {render, screen} from '@testing-library/react-native';

import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import ImportColumn from '@components/ImportColumn';

import useOnyx from '@hooks/useOnyx';

import CONST from '@src/CONST';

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
    it.each([CONST.CSV_IMPORT_COLUMNS.IGNORE, CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER])('masks the first value and dropdown title for a file without headers when mapped as %s', (role) => {
        // Given a CSV without headers initially previewed with the default header setting.
        const columnIndex = 0;
        jest.mocked(useOnyx).mockReturnValue([{containsHeader: true, columns: {[columnIndex]: role}}, {status: 'loaded'}]);
        jest.mocked(ButtonWithDropdownMenu).mockClear();

        // When its first card number is displayed as the column title.
        render(
            <ImportColumn
                column={['4111111111111111', '4242424242424242']}
                columnName="A"
                columnIndex={columnIndex}
            />,
        );

        // Then both title surfaces are masked independently of the mapping role.
        expect(screen.getByText('4111111111111111').props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);
        expect(jest.mocked(ButtonWithDropdownMenu).mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({forwardedFSClass: CONST.FULLSTORY.CLASS.MASK}));
    });

    it.each([
        {containsHeader: true, role: CONST.CSV_IMPORT_COLUMNS.IGNORE},
        {containsHeader: true, role: CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER},
        {containsHeader: false, role: CONST.CSV_IMPORT_COLUMNS.IGNORE},
    ])('masks raw preview values with headers $containsHeader and role $role', ({containsHeader, role}) => {
        // Given a raw CSV column that may contain sensitive data even when its mapping is Ignore.
        const columnIndex = 0;
        jest.mocked(useOnyx).mockReturnValue([{containsHeader, columns: {[columnIndex]: role}}, {status: 'loaded'}]);

        // When its preview renders with or without a header.
        render(
            <ImportColumn
                column={containsHeader ? ['Card number', '4111111111111111'] : ['4111111111111111']}
                columnName="A"
                columnIndex={columnIndex}
            />,
        );

        // Then the actual value display carries the FullStory mask independently of its selected role.
        expect(screen.getByText('4111111111111111').props.fsClass).toBe(CONST.FULLSTORY.CLASS.MASK);
    });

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
