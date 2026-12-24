import {act, render} from '@testing-library/react-native';

import ListFilterContent from '@components/Search/FilterComponents/ListFilterContent';
import SelectionList from '@components/SelectionList';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/MultiSelectListItem', () => jest.fn(() => null));
jest.mock('@components/ActivityIndicator', () => jest.fn(() => null));
jest.mock(
    '@components/Search/FilterComponents/ListFilterViewWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/Search/FilterComponents/NegatableFilter', () => jest.fn(({children}: React.PropsWithChildren) => children));
jest.mock('@hooks/useTheme', () => () => ({}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);

describe('Excluded violations filter', () => {
    const mockedSelectionList = jest.mocked(SelectionList);

    function getRows(): ListItem[] {
        return mockedSelectionList.mock.lastCall?.[0].data ?? [];
    }

    function toggleRow(value: string) {
        const row = getRows().find((item) => item.keyForList === value);
        if (!row) {
            throw new Error(`Missing row: ${value}`);
        }
        act(() => mockedSelectionList.mock.lastCall?.[0].onSelectRow?.(row));
    }

    function renderExcludedViolationsFilter(value: string[]) {
        function Host() {
            const [selectedValues, setSelectedValues] = React.useState(value);
            return (
                <ListFilterContent
                    baseFilterKey={CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS}
                    value={selectedValues}
                    isNegated={false}
                    policyID={undefined}
                    onChange={(newValue) => setSelectedValues(Array.isArray(newValue) ? newValue : [])}
                    onNegationChange={jest.fn()}
                />
            );
        }
        render(<Host />);
    }

    beforeEach(() => jest.clearAllMocks());

    it('keeps a violation type outside the default list after it is unchecked, so it can be checked again before applying', () => {
        // Given the picker opens with custom rules excluded, a type the default list only shows while it is selected
        renderExcludedViolationsFilter([CONST.VIOLATIONS.CUSTOM_RULES]);

        // When the user unchecks it
        toggleRow(CONST.VIOLATIONS.CUSTOM_RULES);

        // Then the row is still offered, unchecked, so the user can undo the change
        const row = getRows().find((item) => item.keyForList === CONST.VIOLATIONS.CUSTOM_RULES);
        expect(row).toBeDefined();
        expect(row?.isSelected).toBe(false);
    });
});
