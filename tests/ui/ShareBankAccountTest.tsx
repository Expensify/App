import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import ShareBankAccount from '@pages/settings/Wallet/ShareBankAccount/ShareBankAccount';

import {shareBankAccount} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/BankAccounts', () => ({
    clearShareBankAccountErrors: jest.fn(),
    getBankAccountFromID: jest.fn(),
    openBankAccountSharePage: jest.fn(),
    setShareBankAccountAdmins: jest.fn(),
    shareBankAccount: jest.fn(),
}));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();
const BANK_ACCOUNT_ID = '9876';
const CURRENT_USER_ACCOUNT_ID = 1;
const CACHED_ADMIN_ACCOUNT_ID = 2;
const CURRENT_USER_EMAIL = 'owner@example.com';
const CACHED_ADMIN_EMAIL = 'cached-admin@example.com';
const UNCACHED_ADMIN_EMAIL = 'uncached-admin@example.com';

describe('ShareBankAccount', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
    });

    it('shows and shares with an eligible admin who has no personal details in Onyx', async () => {
        // Given a workspace with two eligible admins, only one of whom has personal details in Onyx
        const policy = {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
            owner: CURRENT_USER_EMAIL,
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: undefined,
            employeeList: {
                [CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [CACHED_ADMIN_EMAIL]: {email: CACHED_ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                [UNCACHED_ADMIN_EMAIL]: {email: UNCACHED_ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
            },
        };
        await Onyx.set(ONYXKEYS.SESSION, {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL, displayName: 'Workspace Owner'},
            [CACHED_ADMIN_ACCOUNT_ID]: {accountID: CACHED_ADMIN_ACCOUNT_ID, login: CACHED_ADMIN_EMAIL, displayName: 'Cached Admin'},
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

        // When the owner opens the picker, a missing profile should still leave a usable email row
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, PersonalDetailsByLoginProvider, LocaleContextProvider]}>
                <PortalProvider>
                    <NavigationContainer>
                        <Stack.Navigator initialRouteName={SCREENS.SETTINGS.WALLET.SHARE_BANK_ACCOUNT}>
                            <Stack.Screen
                                name={SCREENS.SETTINGS.WALLET.SHARE_BANK_ACCOUNT}
                                component={ShareBankAccount}
                                initialParams={{bankAccountID: BANK_ACCOUNT_ID}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the owner can select the admin by email and share the account with that address
        expect(screen.getByText('Cached Admin')).toBeOnTheScreen();
        expect(screen.getAllByText(UNCACHED_ADMIN_EMAIL).at(0)).toBeOnTheScreen();
        fireEvent.press(screen.getByTestId(`${CONST.SELECTION_BUTTON_TEST_ID}${UNCACHED_ADMIN_EMAIL}`));
        fireEvent.press(screen.getByText('Share'));
        await waitFor(() => expect(shareBankAccount).toHaveBeenCalledWith(Number(BANK_ACCOUNT_ID), [UNCACHED_ADMIN_EMAIL]));
    });
});
