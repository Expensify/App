import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MoneyRequestReportNavigation from '@components/MoneyRequestReportView/MoneyRequestReportNavigation';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Search/SearchContext', () => ({
    useSearchResultsContext: () => ({sortedReportIDs: ['1', '2', '3']}),
}));

const queryJSON = buildSearchQueryJSON('type:expense-report');

const Stack = createPlatformStackNavigator<{Report: undefined}>();

function ReportScreen() {
    return (
        <MoneyRequestReportNavigation
            reportID="2"
            shouldDisplayNarrowVersion={false}
        />
    );
}

function renderNavigation() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <NavigationContainer>
                <Stack.Navigator>
                    <Stack.Screen
                        name="Report"
                        component={ReportScreen}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
}

describe('MoneyRequestReportNavigation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        const reports: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = Object.fromEntries(
            [1, 2, 3].map((index) => [`${ONYXKEYS.COLLECTION.REPORT}${index}`, {...createRandomReport(index), reportID: String(index)}]),
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON?.hash}`, {data: reports, search: {isLoading: false}});
        await Onyx.set(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {queryJSON, offset: 0, searchKey: undefined, hasMoreResults: false});
    });

    it('counts its own list and never writes the shared search params', async () => {
        // Given the shared search params, which every open browser tab reads and syncs
        const setSpy = jest.spyOn(Onyx, 'set');

        // When this tab renders the navigation for a 3-report list
        renderNavigation();
        await waitForBatchedUpdatesWithAct();

        // Then the counter uses this tab's own list, and nothing is written back, because two tabs writing their own count to the shared key overwrote each other forever
        expect(screen.getAllByText('2 of 3').length).toBeGreaterThan(0);
        expect(setSpy).not.toHaveBeenCalledWith(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, expect.anything());
        setSpy.mockRestore();
    });

    it('shows the pagination counter for a bill search with multiple bills', async () => {
        // Given a bill search snapshot with three bills in the list
        const billQueryJSON = buildSearchQueryJSON('type:bill');
        const bills: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = Object.fromEntries(
            [1, 2, 3].map((index) => [`${ONYXKEYS.COLLECTION.REPORT}${index}`, {...createRandomReport(index), reportID: String(index)}]),
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${billQueryJSON?.hash}`, {data: bills, search: {isLoading: false}});
        await Onyx.set(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {queryJSON: billQueryJSON, offset: 0, searchKey: undefined, hasMoreResults: false});

        // When the report navigation renders for the second bill
        renderNavigation();
        await waitForBatchedUpdatesWithAct();

        // Then the counter shows the current position out of the total bills
        expect(screen.getAllByText('2 of 3').length).toBeGreaterThan(0);
    });

    it('hides the pagination counter for a bill search with only one bill', async () => {
        // Given a bill search snapshot containing only the currently open bill
        const billQueryJSON = buildSearchQueryJSON('type:bill');
        const singleBill: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}2`]: {...createRandomReport(2), reportID: '2'},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${billQueryJSON?.hash}`, {data: singleBill, search: {isLoading: false}});
        await Onyx.set(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {queryJSON: billQueryJSON, offset: 0, searchKey: undefined, hasMoreResults: false});

        // When the report navigation renders for that single bill
        renderNavigation();
        await waitForBatchedUpdatesWithAct();

        // Then no pagination counter is shown because there is no other bill to page to
        expect(screen.queryByText(/of/)).toBeNull();
    });

    it('hides the pagination counter for expense searches', async () => {
        // Given an expense search snapshot rather than a report search
        const expenseQueryJSON = buildSearchQueryJSON('type:expense');
        const reports: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = Object.fromEntries(
            [1, 2, 3].map((index) => [`${ONYXKEYS.COLLECTION.REPORT}${index}`, {...createRandomReport(index), reportID: String(index)}]),
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.SNAPSHOT}${expenseQueryJSON?.hash}`, {data: reports, search: {isLoading: false}});
        await Onyx.set(ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY, {queryJSON: expenseQueryJSON, offset: 0, searchKey: undefined, hasMoreResults: false});

        // When the report navigation renders for a report from that snapshot
        renderNavigation();
        await waitForBatchedUpdatesWithAct();

        // Then no report pagination counter is shown for transaction searches
        expect(screen.queryByText(/of/)).toBeNull();
    });
});
