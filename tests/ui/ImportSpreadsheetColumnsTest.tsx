import {render} from '@testing-library/react-native';

import ImportColumn from '@components/ImportColumn';
import ImportSpreadsheetColumns from '@components/ImportSpreadsheetColumns';

import type {PropsWithChildren} from 'react';

import React from 'react';

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));
jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));
jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [{containsHeader: true}],
}));
jest.mock('@libs/actions/ImportSpreadsheet', () => ({
    setContainsHeader: jest.fn(),
}));
jest.mock('@components/ImportColumn', () => jest.fn(() => null));
jest.mock('@components/FixedFooter', () => 'FixedFooter');
jest.mock('@components/OfflineWithFeedback', () => 'OfflineWithFeedback');
jest.mock('@components/ScrollView', () => 'ScrollView');
jest.mock('@components/Switch', () => 'Switch');
jest.mock('@components/Text', () => 'Text');
jest.mock('@components/TextLink', () => 'TextLink');
jest.mock('@components/Button', () => ({
    __esModule: true,
    default: Object.assign(({children}: PropsWithChildren) => children, {
        KeyboardShortcut: () => null,
        Text: ({children}: PropsWithChildren) => children,
    }),
}));

describe('ImportSpreadsheetColumns', () => {
    beforeEach(() => {
        jest.mocked(ImportColumn).mockClear();
    });

    it('does not mount empty cards for gaps before a far-right populated column', () => {
        // Given a column-major worksheet with data in XFD and thousands of entirely empty columns before it.
        const spreadsheetColumns = Array.from({length: 16384}, () => ['', '']);
        spreadsheetColumns[0] = ['Date', '2026-11-30'];
        spreadsheetColumns[1] = ['Merchant', 'Cafe'];
        spreadsheetColumns[2] = ['Amount', '12.34'];
        spreadsheetColumns[16383] = ['', '99'];

        // When the mapping preview renders.
        render(
            <ImportSpreadsheetColumns
                spreadsheetColumns={spreadsheetColumns}
                columnNames={Array.from({length: 16384}, (_, index) => String(index))}
                importFunction={jest.fn()}
            />,
        );

        // Then only populated cards mount, and their source indexes remain unchanged for saved mappings.
        expect(jest.mocked(ImportColumn).mock.calls.map(([props]) => props.columnIndex)).toEqual([0, 1, 2, 16383]);
    });

    it('keeps named empty columns and unnamed columns containing zero while hiding whitespace-only columns', () => {
        // Given a named column with no values, an unnamed zero amount, and an entirely blank column.
        const spreadsheetColumns = [
            ['Merchant', ''],
            ['', '0'],
            [' ', '\t'],
        ];

        // When the mapping preview renders without compacting the spreadsheet.
        render(
            <ImportSpreadsheetColumns
                spreadsheetColumns={spreadsheetColumns}
                columnNames={['A', 'B', 'C']}
                importFunction={jest.fn()}
            />,
        );

        // Then useful columns remain selectable with their original names and data, but the blank card is omitted.
        const props = jest.mocked(ImportColumn).mock.calls.map(([columnProps]) => columnProps);
        expect(props.map(({columnIndex}) => columnIndex)).toEqual([0, 1]);
        expect(props.at(1)?.column).toEqual(['', '0']);
        expect(props.at(1)?.columnName).toBe('B');
    });
});
