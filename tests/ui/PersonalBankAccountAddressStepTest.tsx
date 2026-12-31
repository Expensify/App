import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AddressStep from '@pages/AddPersonalBankAccountPage/substeps/AddressStep';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/HomeAddressForm';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: jest.fn(() => false)},
}));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function AddressPage() {
    return (
        <AddressStep
            onNext={jest.fn()}
            onMove={jest.fn()}
            isEditing={false}
        />
    );
}

function AddressPageWithDraft() {
    return (
        <AddressStep
            onNext={jest.fn()}
            onMove={jest.fn()}
            isEditing={false}
            shouldSaveDraft
        />
    );
}

const mockOnValueChange = jest.fn();

function AddressPageReportingEdits() {
    return (
        <AddressStep
            onNext={jest.fn()}
            onMove={jest.fn()}
            isEditing={false}
            onValueChange={mockOnValueChange}
        />
    );
}

function renderPage(component = AddressPage) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}
                            component={component}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('Personal bank account address step', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps a manually selected country when the account has no saved address', async () => {
        // Given a new bank account with no saved address or form draft
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the country picker returns the selected country to the address form
        act(() => Navigation.setParams({country: CONST.COUNTRY.US}));
        await waitForBatchedUpdatesWithAct();

        // Then the selection remains visible instead of being reset to the empty saved address
        expect(screen.getByText('United States')).toBeOnTheScreen();
    });

    it('keeps a manually entered province instead of restoring the saved province', async () => {
        // Given a non-US address whose province is edited as text
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: [{street: '', country: 'CA', state: ''}]});
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user enters their province
        fireEvent.changeText(screen.getByLabelText('State / Province'), 'Ontario');
        await waitForBatchedUpdatesWithAct();

        // Then the controlled field retains the entered value after the step re-renders
        expect(screen.getByLabelText('State / Province')).toHaveDisplayValue('Ontario');
    });

    it('shows the saved country and state that load after the step mounts', async () => {
        // Given the step is displayed before the saved address arrives
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the address loads from Onyx
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: [{street: '', country: CONST.COUNTRY.US, state: 'CA', city: 'Mountain View', zip: '94043'}]});
        });
        await waitForBatchedUpdatesWithAct();

        // Then untouched fields derive their values from the newly available address
        expect(screen.getByText('United States')).toBeOnTheScreen();
        expect(screen.getByText('California')).toBeOnTheScreen();
    });

    it('does not overwrite local edits when the saved address refreshes', async () => {
        // Given the user has entered a province while the saved address is still loading
        renderPage();
        await waitForBatchedUpdatesWithAct();
        act(() => Navigation.setParams({country: 'CA'}));
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('State / Province'), 'Ontario');
        await waitForBatchedUpdatesWithAct();

        // When a saved address arrives from the server
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: [{street: '', country: CONST.COUNTRY.US, state: 'CA', city: 'Mountain View', zip: '94043'}]});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the explicit country/province edits and cascading clears take precedence over saved values
        expect(screen.getByText('Canada')).toBeOnTheScreen();
        expect(screen.getByLabelText('State / Province')).toHaveDisplayValue('Ontario');
        expect(screen.getByLabelText('City')).toHaveDisplayValue('');
        expect(screen.getByLabelText('Zip / Postcode')).toHaveDisplayValue('');
    });

    it('shows the second line of a saved address that keeps it in its own field', async () => {
        // Given a saved address with the apartment outside the street, which the flow would otherwise submit without it
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: [{street: '1 Main St', street2: 'Apt 2', country: CONST.COUNTRY.US, state: 'TX', city: 'Austin', zip: '73301'}]});
        });

        // When the step opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then both lines are filled in
        expect(screen.getByDisplayValue('1 Main St')).toBeOnTheScreen();
        expect(screen.getByDisplayValue('Apt 2')).toBeOnTheScreen();
    });

    it('clears the state in the draft when the country changes', async () => {
        // Given a step that saves drafts, with a saved US address
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: [{street: '1 Main St', country: CONST.COUNTRY.US, state: 'TX', city: 'Austin', zip: '73301'}]});
            await Onyx.set(ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT, {state: 'TX'});
        });
        renderPage(AddressPageWithDraft);
        await waitForBatchedUpdatesWithAct();

        // When the user picks another country
        act(() => Navigation.setParams({country: CONST.COUNTRY.CA}));
        await waitForBatchedUpdatesWithAct();

        // Then the draft loses the US state too, so reopening the step doesn't show it with the new country
        expect(await Onyx.get(ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT)).toEqual(expect.objectContaining({country: CONST.COUNTRY.CA, state: ''}));
    });

    it('reports that the state was cleared when the country changes', async () => {
        // Given a flow that keeps the edits itself, with a saved US address
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: [{street: '1 Main St', country: CONST.COUNTRY.US, state: 'TX', city: 'Austin', zip: '73301'}]});
        });
        renderPage(AddressPageReportingEdits);
        await waitForBatchedUpdatesWithAct();

        // When the user picks another country
        act(() => Navigation.setParams({country: CONST.COUNTRY.CA}));
        await waitForBatchedUpdatesWithAct();

        // Then the flow hears about the cleared state, so coming back to the step doesn't show the US state with the new country
        expect(mockOnValueChange).toHaveBeenCalledWith(CONST.COUNTRY.CA, INPUT_IDS.COUNTRY);
        expect(mockOnValueChange).toHaveBeenCalledWith('', INPUT_IDS.STATE);
    });
});
