import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import PersonalAddressPage from '@pages/settings/Profile/PersonalDetails/PersonalAddressPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@rnmapbox/maps', () => ({default: jest.fn(), MarkerView: jest.fn(), setAccessToken: jest.fn()}));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function renderPage(fieldToFocus?: string) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer
                    ref={navigationRef}
                    initialState={{routes: [{name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS, params: {fieldToFocus}}]}}
                >
                    <Stack.Navigator initialRouteName={SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}
                            component={PersonalAddressPage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('Home address focus', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('only focuses Address line 1 when requested', async () => {
        // Given message links opt in to focus, unlike ordinary Preferences navigation
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: []});
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        });

        // When the page opens with an explicit focus request
        const {unmount} = renderPage('addressLine1');
        await waitForBatchedUpdatesWithAct();

        // Then Address line 1 receives focus
        expect(screen.getByLabelText('Address line 1').props.autoFocus).toBe(true);

        // When the page opens without a focus request
        unmount();
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then ordinary Preferences navigation does not request focus
        expect(screen.getByLabelText('Address line 1').props.autoFocus).toBe(false);
    });
});
