import {act, cleanup, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as API from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import EnableGlobalReimbursementsBusinessPage from '@pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsBusinessPage';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const BANK_ACCOUNT_ID = '1';

// The page reads the root navigation state to learn which tab opened it. The test has no root app navigator, so it gives
// the page the state it has when opened from the Wallet page in the Settings tab.
const mockRootState = {
    routes: [{name: NAVIGATORS.TAB_NAVIGATOR, state: {index: 0, routes: [{name: NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR}]}}],
};
jest.mock('@hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: (selector: (state: unknown) => unknown) => selector(mockRootState),
}));

const apiReadSpy = jest.spyOn(API, 'read').mockImplementation(() => {});
const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function renderBusinessPage(bankCountry: string) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.SETTINGS.WALLET.ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.WALLET.ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS}
                            component={EnableGlobalReimbursementsBusinessPage}
                            initialParams={{
                                bankAccountID: BANK_ACCOUNT_ID,
                                subPage: CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.REGISTRATION_NUMBER,
                                bankCountry,
                                bankCurrency: CONST.CURRENCY.GBP,
                            }}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('EnableGlobalReimbursementsBusinessPage', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('shows Not Found for a link whose bankCountry is not a country code, sends no Corpay request, and Back returns to Wallet', async () => {
        // Given a Wallet link to the business info step whose bankCountry is not a country code
        renderBusinessPage('XX');
        await waitForBatchedUpdatesWithAct();

        // Then the page shows Not Found instead of the form, and the Corpay fields are not requested for the unknown country
        expect(screen.getByText(TestHelper.translateLocal('notFound.notHere'))).toBeOnTheScreen();
        expect(apiReadSpy.mock.calls.filter(([command]) => command === READ_COMMANDS.GET_CORPAY_ONBOARDING_FIELDS)).toHaveLength(0);

        // When the user presses Back
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.back')));

        // Then the flow closes back to the Wallet page
        expect(goBackSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET);
    });
});
