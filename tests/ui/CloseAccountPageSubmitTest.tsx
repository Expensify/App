import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import CloseAccountPage from '@pages/settings/Security/CloseAccount/CloseAccountPage';

import {calculateBillNewDot} from '@userActions/Policy/Policy';
import type * as PolicyActions from '@userActions/Policy/Policy';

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

const mockShowConfirmModal = jest.fn();

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({
        showConfirmModal: mockShowConfirmModal,
        closeModal: jest.fn(),
    }),
}));

jest.mock('@userActions/Policy/Policy', () => {
    const actual = jest.requireActual<typeof PolicyActions>('@userActions/Policy/Policy');
    return {
        ...actual,
        calculateBillNewDot: jest.fn(),
    };
});

jest.mock('@libs/Navigation/Navigation', () => {
    const actualNavigation = jest.requireActual<{default: Record<string, unknown>}>('@libs/Navigation/Navigation');
    return {
        __esModule: true,
        default: {...actualNavigation.default, navigate: jest.fn(), goBack: jest.fn()},
    };
});

const USER_EMAIL = 'closer@example.com';

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const getCloseAccountLabel = () => TestHelper.translateLocal('closeAccountPage.closeAccount');

// A loading button drops its accessible name, so it's found by the text it still renders under the spinner.
const getSubmitButton = () => {
    const submitButton = screen.getAllByRole(CONST.ROLE.BUTTON).find((button) => within(button).queryByText(getCloseAccountLabel()));
    if (!submitButton) {
        throw new Error('The Close account button is not rendered');
    }
    return submitButton;
};

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.SETTINGS.CLOSE}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.CLOSE}
                            component={CloseAccountPage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );

const submitCloseAccountForm = async (canDowngrade: boolean) => {
    await Onyx.merge(ONYXKEYS.SESSION, {email: USER_EMAIL, accountID: 1});
    await Onyx.merge(ONYXKEYS.ACCOUNT, {canDowngrade});
    await waitForBatchedUpdatesWithAct();
    renderPage();
    await waitForBatchedUpdatesWithAct();

    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('closeAccountPage.enterMessageHere')), 'Moving to another tool');
    fireEvent.changeText(screen.getByLabelText(TestHelper.translateLocal('closeAccountPage.enterDefaultContact')), USER_EMAIL);
    fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: getCloseAccountLabel()}));
    await waitForBatchedUpdatesWithAct();
};

describe('CloseAccountPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        // The user confirms the warning that closing the account deletes their data
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        // The page is still mounted here, so clearing its Onyx data re-renders it.
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('checks for a final bill before closing an account that owns a paid workspace', async () => {
        // Given CalculateBillNewDot is still checking whether the user's last paid workspace has a bill due
        jest.mocked(calculateBillNewDot).mockImplementation(() => {
            Onyx.merge(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE, true);
        });

        // When a user who can downgrade a paid workspace submits the Close account form
        await submitCloseAccountForm(true);

        // Then the bill is checked first, with the button loading meanwhile, rather than going straight to the code step
        expect(calculateBillNewDot).toHaveBeenCalledTimes(1);
        await waitFor(() => {
            expect(within(getSubmitButton()).UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
        });
        expect(getSubmitButton()).toBeDisabled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('goes straight to the code step when the user has no paid workspace to bill', async () => {
        // Given a user with no paid workspace that could have a final bill

        // When they submit the Close account form
        await submitCloseAccountForm(false);

        // Then no bill is checked and they move on to confirm closing the account
        expect(calculateBillNewDot).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE);
    });
});
