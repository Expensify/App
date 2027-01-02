import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {READ_COMMANDS} from '@libs/API/types';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import {getDateRangeForPreset} from '@libs/SearchQueryUtils';
import {downloadTravelBillingStatementPDF, getTravelBillingStatementCacheKey} from '@libs/TravelBillingUtils';
import type * as TravelBillingUtils from '@libs/TravelBillingUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import WorkspaceTravelBillingExportPage from '@pages/workspace/travel/WorkspaceTravelBillingExportPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import {getGlobalFetchMock, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'testPolicy123';
const REFUSED_MESSAGE = "You don't have access to this Consolidated Travel Billing statement. Ask a domain admin to export it.";
const REFUSED_RESPONSE = {jsonCode: 403, message: REFUSED_MESSAGE, UUID: 'refused-statement'};

jest.mock('@libs/localFileDownload', () => jest.fn());
jest.mock('@libs/TravelBillingUtils', () => ({
    ...jest.requireActual<typeof TravelBillingUtils>('@libs/TravelBillingUtils'),
    downloadTravelBillingStatementPDF: jest.fn(() => Promise.resolve()),
}));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const renderPage = async () => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.WORKSPACE.TRAVEL_EXPORT}>
                        <Stack.Screen
                            name={SCREENS.WORKSPACE.TRAVEL_EXPORT}
                            component={WorkspaceTravelBillingExportPage}
                            initialParams={{policyID: POLICY_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
};

const pressExport = async (label: 'exportToPDF' | 'exportToCSV') => {
    fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal(`workspace.moreFeatures.travel.travelBilling.${label}`)}));
    await waitForBatchedUpdatesWithAct();
};

describe('WorkspaceTravelBillingExportPage', () => {
    const originalFetch = global.fetch;
    let mockFetch: MockFetch;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.mocked(downloadTravelBillingStatementPDF).mockClear();
        mockFetch = getGlobalFetchMock({headers: new Headers([['content-type', 'application/json']])});
        global.fetch = mockFetch;
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    afterAll(() => {
        global.fetch = originalFetch;
    });

    it.each([
        ['CSV', 'exportToCSV', READ_COMMANDS.EXPORT_TRAVEL_BILLING_STATEMENT_CSV],
        ['PDF', 'exportToPDF', READ_COMMANDS.GET_TRAVEL_BILLING_STATEMENT_PDF],
    ] as const)('shows why a %s export was refused, until the next try', async (_format, label, command) => {
        // Given a user who can't access the statement
        mockFetch.mockAPICommand(command, () => REFUSED_RESPONSE);
        await renderPage();

        // When they export it and the server answers after the page shows that the export is running
        mockFetch.pause();
        await pressExport(label);
        await act(async () => {
            await mockFetch.resume();
        });

        // Then the page shows the server's reason
        expect(await screen.findByText(REFUSED_MESSAGE)).toBeOnTheScreen();

        // When they try again and the server hasn't answered yet
        mockFetch.pause();
        await pressExport(label);

        // Then the old reason is gone, so it can't be mistaken for the new export's result
        expect(screen.queryByText(REFUSED_MESSAGE)).not.toBeOnTheScreen();
    });

    it('clears the reason when the user picks other dates', async () => {
        // Given an export that was refused
        mockFetch.mockAPICommand(READ_COMMANDS.EXPORT_TRAVEL_BILLING_STATEMENT_CSV, () => REFUSED_RESPONSE);
        await renderPage();
        await pressExport('exportToCSV');
        expect(await screen.findByText(REFUSED_MESSAGE)).toBeOnTheScreen();

        // When the user picks another period
        fireEvent.press(screen.getByText(translateLocal('search.filters.date.presets.last-month')));
        await waitForBatchedUpdatesWithAct();

        // Then the reason is gone, because it was about the dates that were exported
        expect(screen.queryByText(REFUSED_MESSAGE)).not.toBeOnTheScreen();
    });

    it('downloads nothing when a PDF export is refused after an earlier one of the same dates worked', async () => {
        // Given the file name of an earlier export of this month, which is the page's default selection
        const {start, end} = getDateRangeForPreset(CONST.SEARCH.DATE_PRESETS.THIS_MONTH);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.TRAVEL_BILLING_STATEMENT, {[getTravelBillingStatementCacheKey(POLICY_ID, start, end)]: 'earlier.pdf'});
        });
        mockFetch.mockAPICommand(READ_COMMANDS.GET_TRAVEL_BILLING_STATEMENT_PDF, () => REFUSED_RESPONSE);
        await renderPage();

        // When the user exports it again and is refused
        mockFetch.pause();
        await pressExport('exportToPDF');
        await act(async () => {
            await mockFetch.resume();
        });

        // Then they see the reason, and the earlier file isn't downloaded in place of the refused one
        expect(await screen.findByText(REFUSED_MESSAGE)).toBeOnTheScreen();
        expect(downloadTravelBillingStatementPDF).not.toHaveBeenCalled();
    });

    it('downloads nothing when the user picks dates they exported before while a refused PDF export is running', async () => {
        // Given the file name of an earlier export of last month
        const {start, end} = getDateRangeForPreset(CONST.SEARCH.DATE_PRESETS.LAST_MONTH);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.TRAVEL_BILLING_STATEMENT, {[getTravelBillingStatementCacheKey(POLICY_ID, start, end)]: 'last-month.pdf'});
        });
        mockFetch.mockAPICommand(READ_COMMANDS.GET_TRAVEL_BILLING_STATEMENT_PDF, () => REFUSED_RESPONSE);
        await renderPage();

        // When the user exports this month, picks last month before the server answers, and is refused
        mockFetch.pause();
        await pressExport('exportToPDF');
        fireEvent.press(screen.getByText(translateLocal('search.filters.date.presets.last-month')));
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await mockFetch.resume();
        });

        // Then they see the reason, and last month's file isn't downloaded in place of the refused one
        expect(await screen.findByText(REFUSED_MESSAGE)).toBeOnTheScreen();
        expect(downloadTravelBillingStatementPDF).not.toHaveBeenCalled();
    });

    it('does not show an error from an earlier visit', async () => {
        // Given an export that was refused on another workspace, whose error is still in Onyx
        await act(async () => {
            await Onyx.merge(ONYXKEYS.TRAVEL_BILLING_STATEMENT, {errors: {[Date.now() * 1000]: REFUSED_MESSAGE}});
        });

        // When the user opens the page
        await renderPage();

        // Then the page has no error, since nothing was exported yet
        expect(screen.queryByText(REFUSED_MESSAGE)).not.toBeOnTheScreen();
    });
});
