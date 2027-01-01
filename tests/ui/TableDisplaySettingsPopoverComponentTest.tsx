import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import TableDisplaySettingsPopoverComponent from '@components/Table/TableFilterBar/TableDisplaySettingsPopoverComponent';
import ThemeProvider from '@components/ThemeProvider';

import {MouseProvider} from '@hooks/useMouseContext';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';
import {initialWindowMetrics, SafeAreaProvider} from 'react-native-safe-area-context';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockUpdateSorting = jest.fn();

jest.mock('@components/Table/TableContext', () => ({
    useTableContext: () => ({
        columns: [
            {key: 'name', label: 'Name', sortable: true},
            {key: 'amount', label: 'Amount', sortable: true},
        ],
        activeSorting: {columnKey: 'name', order: 'asc'},
        initialSortColumn: 'name',
        initialSortOrder: 'asc',
        tableMethods: {updateSorting: mockUpdateSorting},
    }),
}));

describe('TableDisplaySettingsPopoverComponent', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    it('applies both the pending column and order from the Sort order popup', async () => {
        // Given a table sorted by its first column
        await Onyx.set(ONYXKEYS.SESSION, {authToken: 'test-auth-token'});
        const closeOverlay = jest.fn();
        render(
            <SafeAreaProvider initialMetrics={initialWindowMetrics}>
                <NavigationContainer>
                    <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, MouseProvider, PortalProvider]}>
                        <ThemeProvider theme={CONST.THEME.LIGHT}>
                            <TableDisplaySettingsPopoverComponent closeOverlay={closeOverlay} />
                        </ThemeProvider>
                    </ComposeProviders>
                </NavigationContainer>
            </SafeAreaProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When a second column is picked and a new order is applied from the nested popup
        fireEvent.press(screen.getByText(translateLocal('search.display.sortBy')), {});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Amount'));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('search.display.sortOrder')), {});
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('search.filters.sortOrder.desc')));
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText(translateLocal('common.apply')));
        await waitForBatchedUpdatesWithAct();

        // Then closing the overlay commits both choices, not just the new order
        expect(mockUpdateSorting).toHaveBeenCalledWith({columnKey: 'amount', order: CONST.SEARCH.SORT_ORDER.DESC});
        expect(closeOverlay).toHaveBeenCalledTimes(1);
    });
});
