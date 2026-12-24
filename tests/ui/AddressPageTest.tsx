import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import PrivatePersonalDetailsPage from '@pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import {useSplashScreenState} from '@src/SplashScreenStateContext';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {TextInput} from 'react-native';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@src/SplashScreenStateContext', () => ({useSplashScreenState: jest.fn()}));
jest.mock('@libs/isWindowReadyToFocus', () => () => Promise.resolve());

jest.mock('@rnmapbox/maps', () => ({default: jest.fn(), MarkerView: jest.fn(), setAccessToken: jest.fn()}));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer
                    ref={navigationRef}
                    initialState={{routes: [{name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}]}}
                >
                    <Stack.Navigator initialRouteName={SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS}
                            component={PrivatePersonalDetailsPage}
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

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('focuses Address line 1 after the page transition without validating the empty field', async () => {
        // Given autofocus belongs to the destination, regardless of which entry point opened it
        jest.clearAllMocks();
        const focus = jest.spyOn(TextInput.prototype, 'focus');
        jest.mocked(useSplashScreenState).mockReturnValue({splashScreenState: CONST.BOOT_SPLASH_STATE.HIDDEN});
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: []});
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        });

        // When the home address page opens
        jest.useFakeTimers();
        renderPage();
        await act(async () => {
            await Promise.resolve();
        });

        // Then the destination defers focus instead of focusing during its mounting transition
        const input = screen.getByLabelText('Address line 1');
        expect(input.props.autoFocus).not.toBe(true);
        expect(focus).not.toHaveBeenCalled();
        expect(screen.queryByText('This field is required')).toBeNull();
        await act(async () => {
            jest.advanceTimersByTime(CONST.SCREEN_TRANSITION_END_TIMEOUT);
        });
        expect(focus).toHaveBeenCalled();
        expect(focus.mock.contexts.at(-1)).toHaveProperty('props.accessibilityLabel', 'Address line 1');
        expect(screen.queryByText('This field is required')).toBeNull();
    });
});
