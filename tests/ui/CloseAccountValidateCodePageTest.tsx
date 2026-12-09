import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import {WRITE_COMMANDS} from '@libs/API/types';
import {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CloseAccountValidateCodePage from '@pages/settings/Security/CloseAccount/CloseAccountValidateCodePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The magic code screen is checked through the props it gets, the screen itself has its own tests
jest.mock('@components/ValidateCodeActionModal/ValidateCodeActionContent', () => jest.fn(() => null));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE}
                            component={CloseAccountValidateCodePage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
}

describe('CloseAccountValidateCodePage', () => {
    const mockFetch = TestHelper.setupGlobalFetchMock();

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(ValidateCodeActionContent).mockClear();
        mockFetch.succeed();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM_DRAFT, {reasonForLeaving: 'Leaving'});
        });
        await TestHelper.signInWithTestUser();
        await waitForBatchedUpdatesWithAct();
    });

    it('requests the magic code with the close account reason', async () => {
        // Given a user who submitted the close account form
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the magic code screen asks for a code
        const validateCodeProps = jest.mocked(ValidateCodeActionContent).mock.lastCall?.[0];
        await act(async () => {
            validateCodeProps?.sendValidateCode();
        });
        await waitForBatchedUpdatesWithAct();

        // Then the code is requested for closing the account, because the server only accepts a close account code from that reason
        expect(validateCodeProps?.validateCodeReasonCode).toBe(COMMON_CONST.VALIDATE_CODE_REASONS.CAN_CLOSE_ACCOUNT);
        const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.RESEND_VALIDATE_CODE).at(-1)?.[1]?.body;
        expect(body instanceof FormData ? Object.fromEntries(body) : {}).toEqual(expect.objectContaining({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.CAN_CLOSE_ACCOUNT}));
    });
});
