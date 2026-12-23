import {fireEvent, render, screen} from '@testing-library/react-native';

import ColumnsSettingsList from '@components/ColumnsSettingsList';
import type {SearchCustomColumnIds} from '@components/Search/types';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';

import type * as TestHelper from '../utils/TestHelper';

// The default locale context translates every label to an empty string, and the search matches labels.
jest.mock('@hooks/useLocalize', () => {
    const {translateLocal, localeCompare} = jest.requireActual<typeof TestHelper>('../utils/TestHelper');
    return () => ({translate: translateLocal, localeCompare});
});

const ALL_COLUMNS: SearchCustomColumnIds[] = [
    CONST.SEARCH.TABLE_COLUMNS.DATE,
    CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
    CONST.SEARCH.TABLE_COLUMNS.CATEGORY,
    CONST.SEARCH.TABLE_COLUMNS.TAG,
    CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT,
];
const DEFAULT_COLUMNS: SearchCustomColumnIds[] = [CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
const GROUP_COLUMNS: SearchCustomColumnIds[] = [CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL];

type RenderColumnsListOptions = {
    onSave?: jest.Mock;
    isGrouped?: boolean;
    currentColumns?: SearchCustomColumnIds[];
    defaultSelectedColumns?: SearchCustomColumnIds[];
};

function renderColumnsList(options: RenderColumnsListOptions = {}) {
    const onSave = options.onSave ?? jest.fn();
    const isGrouped = options.isGrouped ?? false;
    // An explicit undefined means nothing is saved, so only fall back when the option is missing.
    const currentColumns = Object.hasOwn(options, 'currentColumns') ? options.currentColumns : DEFAULT_COLUMNS;
    const defaultSelectedColumns = options.defaultSelectedColumns ?? DEFAULT_COLUMNS;
    render(
        <NavigationContainer>
            <ColumnsSettingsList
                allColumns={ALL_COLUMNS}
                defaultSelectedColumns={defaultSelectedColumns}
                currentColumns={currentColumns}
                requiredColumns={new Set([CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT])}
                onSave={onSave}
                type={CONST.SEARCH.DATA_TYPES.EXPENSE}
                groupBy={isGrouped ? CONST.SEARCH.GROUP_BY.CATEGORY : undefined}
                groupColumns={isGrouped ? GROUP_COLUMNS : undefined}
                defaultGroupColumns={isGrouped ? GROUP_COLUMNS : undefined}
            />
        </NavigationContainer>,
    );
    return onSave;
}

function search(text: string) {
    fireEvent.changeText(screen.getByLabelText('Search'), text);
}

beforeAll(async () => {
    await IntlStore.load('en');
});

describe('ColumnsSettingsList search', () => {
    it('shows only the columns whose name contains the search text', () => {
        // Given the columns page with several columns
        renderColumnsList();

        // When the user searches with different casing
        search('MERCHANT');

        // Then only the matching column stays listed
        expect(screen.getByText('Merchant')).toBeOnTheScreen();
        expect(screen.queryByText('Date')).not.toBeOnTheScreen();
        expect(screen.queryByText('Category')).not.toBeOnTheScreen();
    });

    it('saves a column checked while a search hid the other columns', () => {
        // Given the columns page where Merchant starts unchecked
        const onSave = renderColumnsList();

        // When the user checks Merchant from a search, then clears the search and saves
        search('chan');
        fireEvent.press(screen.getByText('Merchant'));
        search('');
        fireEvent.press(screen.getByText('Save'));

        // Then the save keeps both the earlier selection and the one made under the search
        expect(onSave).toHaveBeenCalledWith([...DEFAULT_COLUMNS, CONST.SEARCH.TABLE_COLUMNS.MERCHANT]);
    });

    it('keeps an explicitly empty saved selection empty when saving', () => {
        // Given a picker whose saved selection contains no selectable columns, with Total still required by the view.
        const onSave = renderColumnsList({currentColumns: []});

        // When the user saves without selecting any optional columns.
        fireEvent.press(screen.getByText('Save'));

        // Then the picker reports only its required Total column instead of seeding the defaults.
        expect(onSave).toHaveBeenCalledWith([CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT]);
    });

    it('uses the default selection when no saved selection is provided', () => {
        // Given a new picker with no saved selection, which should start from its configured defaults.
        const onSave = renderColumnsList({currentColumns: undefined});

        // When the user saves without making changes.
        fireEvent.press(screen.getByText('Save'));

        // Then the default selection is saved.
        expect(onSave).toHaveBeenCalledWith(DEFAULT_COLUMNS);
    });

    it('shows a no results message when no column matches', () => {
        // Given the columns page
        renderColumnsList();

        // When the user searches for text that no column name contains
        search('zzz');

        // Then the no results message replaces the columns
        // The message is hidden from screen readers because it is announced separately.
        expect(screen.getByText('No results found', {includeHiddenElements: true})).toBeOnTheScreen();
        expect(screen.queryByText('Date')).not.toBeOnTheScreen();
    });

    it('clears the search when the columns are reset', () => {
        // Given the columns page with a changed selection, so Reset columns is shown, and an active search
        renderColumnsList();
        fireEvent.press(screen.getByText('Merchant'));
        search('date');

        // When the user resets the columns
        fireEvent.press(screen.getByText('Reset columns'), {preventDefault: jest.fn()});

        // Then the search is cleared so the full default list is visible again
        expect(screen.getByLabelText('Search').props.value).toBe('');
        expect(screen.getByText('Merchant')).toBeOnTheScreen();
    });

    it('hides a grouped section header when none of its columns match', () => {
        // Given the columns page in grouped mode, which lists group columns and expense columns in separate sections
        renderColumnsList({isGrouped: true});
        expect(screen.getByText('Group columns')).toBeOnTheScreen();

        // When the user searches for a name that only matches an expense column
        search('merchant');

        // Then only the expense section remains, so an empty group section isn't left behind
        expect(screen.queryByText('Group columns')).not.toBeOnTheScreen();
        expect(screen.getByText('Expense Columns')).toBeOnTheScreen();
        expect(screen.getByText('Merchant')).toBeOnTheScreen();
    });

    it('keeps the default expense columns of a grouped search that saved only group columns', () => {
        // Given a grouped search whose saved columns are group columns only, so its groups expand to the default expense columns
        const onSave = renderColumnsList({isGrouped: true, currentColumns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL]});

        // When the user checks Merchant and saves
        fireEvent.press(screen.getByText('Merchant'));
        fireEvent.press(screen.getByText('Save'));

        // Then the default expense columns the groups showed are saved with Merchant, instead of being dropped as if they were unchecked
        expect(onSave).toHaveBeenCalledWith([CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL, ...DEFAULT_COLUMNS, CONST.SEARCH.TABLE_COLUMNS.MERCHANT]);
    });
});

describe('ColumnsSettingsList reset link', () => {
    it('hides Reset columns while the selection matches the defaults', () => {
        // Given the columns page showing the default columns, with unchecked columns listed between them in the full column order
        renderColumnsList();

        // Then there is nothing to reset, so the link is hidden
        expect(screen.queryByText('Reset columns')).not.toBeOnTheScreen();
    });

    it('resets to the defaults in the order they were given', () => {
        // Given defaults in a different order than the full column list, as the report passes the columns its table shows
        const tableColumns: SearchCustomColumnIds[] = [CONST.SEARCH.TABLE_COLUMNS.TAG, CONST.SEARCH.TABLE_COLUMNS.DATE, CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT];
        const onSave = renderColumnsList({currentColumns: tableColumns, defaultSelectedColumns: tableColumns});
        expect(screen.queryByText('Reset columns')).not.toBeOnTheScreen();

        // When the user unchecks Tag, then resets the columns and saves
        fireEvent.press(screen.getByText('Tag'));
        fireEvent.press(screen.getByText('Reset columns'), {preventDefault: jest.fn()});
        fireEvent.press(screen.getByText('Save'));

        // Then the reset brings back the defaults in their order and hides the link, so saving keeps the table as it was
        expect(screen.queryByText('Reset columns')).not.toBeOnTheScreen();
        expect(onSave).toHaveBeenCalledWith(tableColumns);
    });
});
