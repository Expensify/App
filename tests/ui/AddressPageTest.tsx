import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import AnchorPressOverrideContext from '@components/HTMLEngineProvider/HTMLRenderers/AnchorPressOverrideContext';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import Text from '@components/Text';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import HomeAddressRequiredContent from '@pages/inbox/report/actionContents/HomeAddressRequiredContent';
import PersonalAddressPage from '@pages/settings/Profile/PersonalDetails/PersonalAddressPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {useSplashScreenState} from '@src/SplashScreenStateContext';
import type {ReportAction} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {TextInput} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockReact = React;
const mockPressable = PressableWithoutFeedback;
const mockText = Text;
const mockAnchorPressOverrideContext = AnchorPressOverrideContext;
const mockHomeAddressHref = `${CONST.NEW_EXPENSIFY_URL}${ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.route}`;
const mockLinkSentryLabel = CONST.SENTRY_LABEL.HTML_RENDERER.LINK;

jest.mock('@components/RenderHTML', () => ({
    __esModule: true,
    default: () => {
        const getOverride = mockReact.useContext(mockAnchorPressOverrideContext);
        return mockReact.createElement(
            mockPressable,
            {onPress: getOverride?.(mockHomeAddressHref), accessibilityLabel: 'home address', sentryLabel: mockLinkSentryLabel},
            mockReact.createElement(mockText, null, 'home address'),
        );
    },
}));
jest.mock('@pages/inbox/report/ReportActionItemBasicMessage', () => ({__esModule: true, default: ({children}: {children: React.ReactNode}) => children}));
jest.mock('@libs/Navigation/helpers/swapBackgroundTabForRHPTarget', () => jest.fn());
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

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it.each([
        ['home address link', 'home address'],
        ['Add address button', 'Add'],
    ])('focuses Address line 1 after opening from the %s', async (_entryPoint, label) => {
        // Given both entry points must focus the address without a focus route parameter
        jest.clearAllMocks();
        const focus = jest.spyOn(TextInput.prototype, 'focus');
        jest.mocked(useSplashScreenState).mockReturnValue({splashScreenState: CONST.BOOT_SPLASH_STATE.HIDDEN});
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(jest.fn());
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {addresses: []});
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
        });

        const action = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.HOME_ADDRESS_REQUIRED>>({actionName: CONST.REPORT.ACTIONS.TYPE.HOME_ADDRESS_REQUIRED});
        const prompt = render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
                <HomeAddressRequiredContent
                    action={action}
                    reportID="1"
                />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When either the message link or its Add address button is pressed
        fireEvent.press(screen.getByText(label));
        expect(navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_HOME_ADDRESS);
        prompt.unmount();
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
