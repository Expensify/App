import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions, ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CloseAccountPage from '@pages/settings/Security/CloseAccount/CloseAccountPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const TEST_LOGIN = 'test@user.com';

const mockShowConfirmModal = jest.fn();

jest.mock('@hooks/useConfirmModal', () =>
    jest.fn().mockImplementation(() => ({
        showConfirmModal: mockShowConfirmModal,
        closeModal: jest.fn(),
    })),
);

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer ref={navigationRef}>
                        <Stack.Navigator>
                            <Stack.Screen
                                name={SCREENS.SETTINGS.CLOSE}
                                component={CloseAccountPage}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>,
    );
}

/** Fills in the reason and the default contact method, then submits the form and confirms the warning. */
async function submitCloseAccountForm() {
    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('closeAccountPage.enterMessageHere')), 'Leaving');
    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('closeAccountPage.enterDefaultContact')), TEST_LOGIN);
    await waitForBatchedUpdatesWithAct();

    fireEvent.press(
        screen.getByRole(CONST.ROLE.BUTTON, {
            name: TestHelper.translateLocal('closeAccountPage.closeAccount'),
        }),
    );
    await waitForBatchedUpdatesWithAct();
}

describe('CloseAccountPage', () => {
    const mockFetch = TestHelper.setupGlobalFetchMock();
    let navigateSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        mockFetch.succeed();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await TestHelper.signInWithTestUser(1, TEST_LOGIN);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
    });

    it('asks a validated account for a magic code before closing', async () => {
        // Given a validated account, which must prove it owns its login before closing
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits the form and confirms the warning
        await submitCloseAccountForm();

        // Then the magic code page opens and the account is not closed yet
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE);
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.CLOSE_ACCOUNT)).toHaveLength(0);
    });

    it('closes an unvalidated account without a magic code', async () => {
        // Given an unvalidated account, which has no confirmed login to send a magic code to
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user submits the form and confirms the warning
        await submitCloseAccountForm();

        // Then the account closes right away with an empty code instead of opening the magic code page
        expect(navigateSpy).not.toHaveBeenCalled();
        const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.CLOSE_ACCOUNT).at(-1)?.[1]?.body;
        expect(body instanceof FormData ? Object.fromEntries(body) : {}).toEqual(expect.objectContaining({message: 'Leaving', validateCode: ''}));
    });
});
