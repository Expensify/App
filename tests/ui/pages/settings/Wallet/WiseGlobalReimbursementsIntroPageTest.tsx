import {act, fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {READ_COMMANDS} from '@libs/API/types';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import WiseGlobalReimbursementsIntroPage from '@pages/settings/Wallet/WiseGlobalReimbursementsIntroPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {BankAccount, DismissedProductTraining} from '@src/types/onyx';
import type {BankAccountAdditionalData} from '@src/types/onyx/BankAccount';

import type ReactNative from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../../../utils/getOnyxValue';
import * as TestHelper from '../../../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

const BANK_ACCOUNT_ID = 9053192;
const OTHER_ADMIN_ACCOUNT_ID = 4471;
const PRIMARY_BUTTON_TEST_ID = 'confirmation-primary-button';

jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');

    return ({html}: {html: string}) => ReactMock.createElement(Text, null, html);
});
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/wallet'));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function createBusinessBankAccount(globalReimbursementProvider: BankAccountAdditionalData['globalReimbursementProvider'], wise: BankAccountAdditionalData['wise']): BankAccount {
    return {
        bankCurrency: CONST.CURRENCY.USD,
        bankCountry: CONST.COUNTRY.US,
        accountData: {
            bankAccountID: BANK_ACCOUNT_ID,
            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            additionalData: {currency: CONST.CURRENCY.USD, isGlobalReimbursementEnabled: false, globalReimbursementProvider, wise},
        },
    };
}

async function renderPage(bankAccount: BankAccount) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.WISE_REIMBURSEMENTS]);
        await Onyx.set(ONYXKEYS.IS_LOADING_PAYMENT_METHODS, false);
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: bankAccount});
    });
    render(
        <OnyxListItemProvider>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator initialRouteName={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_GLOBAL_REIMBURSEMENTS_INTRO}>
                    <Stack.Screen
                        name={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_GLOBAL_REIMBURSEMENTS_INTRO}
                        component={WiseGlobalReimbursementsIntroPage}
                        initialParams={{bankAccountID: String(BANK_ACCOUNT_ID)}}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('WiseGlobalReimbursementsIntroPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        globalThis.fetch = TestHelper.getGlobalFetchMock();
        await act(async () => {
            await Onyx.clear();
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([
        ['starts the onboarding with Get started for an account that has not started', undefined, undefined, 'walletPage.wiseGlobalReimbursementsIntro.getStarted', '/business-onboarding'],
        ['continues the onboarding the admin left before Submit', CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE, undefined, 'common.continue', '/business-onboarding'],
        [
            'continues to the status page when Wise needs more info',
            CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE,
            {status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED},
            'common.continue',
            '/status',
        ],
        [
            'continues to the status page while Wise reviews the business',
            CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE,
            {status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW},
            'common.continue',
            '/status',
        ],
    ])('%s', async (_label, globalReimbursementProvider, wise, buttonText, pageSuffix) => {
        // Given the intro for a bank account at some point of its Wise onboarding
        await renderPage(createBusinessBankAccount(globalReimbursementProvider, wise));

        // When the admin presses the intro's button
        expect(screen.getByTestId(PRIMARY_BUTTON_TEST_ID)).toHaveTextContent(buttonText);
        fireEvent.press(screen.getByTestId(PRIMARY_BUTTON_TEST_ID));

        // Then the button names what it does, and it opens the page where the admin left off, or the onboarding's first page for a new setup
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`${pageSuffix}$`)));
    });

    it('names the admin who is already setting up the shared bank account instead of offering the setup', async () => {
        // Given a shared bank account whose business details name the admin setting up their own copy of it
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await act(async () => {
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OTHER_ADMIN_ACCOUNT_ID]: {accountID: OTHER_ADMIN_ACCOUNT_ID, displayName: 'Sam Carter', firstName: 'Sam'}});
            await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {bankAccountID: BANK_ACCOUNT_ID, wise: {sharedOnboardingAccountID: OTHER_ADMIN_ACCOUNT_ID}}});
        });

        // When its intro opens
        await renderPage(createBusinessBankAccount(undefined, undefined));

        // Then the admin is told the setup is in progress and can message that admin or leave, since a second setup would be refused
        expect(screen.getByText('walletPage.wiseOnboarding.setupInProgress.heading')).toBeOnTheScreen();
        expect(screen.getByText('walletPage.wiseOnboarding.setupInProgress.description')).toBeOnTheScreen();
        expect(screen.getByText('walletPage.wiseOnboarding.setupInProgress.messageAdmin')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseGlobalReimbursementsIntro.getStarted')).not.toBeOnTheScreen();
        fireEvent.press(screen.getByTestId(PRIMARY_BUTTON_TEST_ID));
        expect(Navigation.goBack).toHaveBeenCalledWith('settings/wallet');
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('opens a chat with the admin setting up the shared bank account when the message button is pressed', async () => {
        // Given the intro naming the admin who is setting up their own copy of the shared bank account
        await act(async () => {
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OTHER_ADMIN_ACCOUNT_ID]: {accountID: OTHER_ADMIN_ACCOUNT_ID, displayName: 'Sam Carter', firstName: 'Sam'}});
            await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {bankAccountID: BANK_ACCOUNT_ID, wise: {sharedOnboardingAccountID: OTHER_ADMIN_ACCOUNT_ID}}});
        });
        await renderPage(createBusinessBankAccount(undefined, undefined));

        // When the message button is pressed
        fireEvent.press(screen.getByText('walletPage.wiseOnboarding.setupInProgress.messageAdmin'));
        await waitForBatchedUpdatesWithAct();

        // Then one chat with that admin exists
        const reports = await getOnyxValue(ONYXKEYS.COLLECTION.REPORT);
        const chatsWithAdmin = Object.values(reports ?? {}).filter((report) => !!report?.participants?.[OTHER_ADMIN_ACCOUNT_ID]);
        expect(chatsWithAdmin).toHaveLength(1);
    });

    it('says another admin is setting up the shared bank account when that admin is unknown on this device', async () => {
        // Given business details that name an admin whose personal details this device does not have
        await act(async () => {
            await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {bankAccountID: BANK_ACCOUNT_ID, wise: {sharedOnboardingAccountID: OTHER_ADMIN_ACCOUNT_ID}}});
        });

        // When the intro opens
        await renderPage(createBusinessBankAccount(undefined, undefined));

        // Then the screen does not name anyone or offer to message them, since there is no name to show
        expect(screen.getByText('walletPage.wiseOnboarding.setupInProgress.descriptionWithoutAdmin')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.setupInProgress.messageAdmin')).not.toBeOnTheScreen();
    });

    it('keeps the status of a submitted onboarding when older business details name another admin', async () => {
        // Given a submitted bank account, with business details from before it was submitted that name another admin
        await act(async () => {
            await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {bankAccountID: BANK_ACCOUNT_ID, wise: {sharedOnboardingAccountID: OTHER_ADMIN_ACCOUNT_ID}}});
        });

        // When the intro opens
        await renderPage(createBusinessBankAccount(CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE, {status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW}));

        // Then it continues to the status, since a submitted account stops reading the details that named the admin
        expect(screen.getByTestId(PRIMARY_BUTTON_TEST_ID)).toHaveTextContent('common.continue');
        expect(screen.queryByText('walletPage.wiseOnboarding.setupInProgress.heading')).not.toBeOnTheScreen();
    });

    it('keeps offering the setup when the business details read is for another bank account', async () => {
        // Given business details left on the device by another bank account that an admin is already setting up
        await act(async () => {
            await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {bankAccountID: BANK_ACCOUNT_ID + 1, wise: {sharedOnboardingAccountID: OTHER_ADMIN_ACCOUNT_ID}}});
        });

        // When the intro opens for a bank account nobody is setting up
        await renderPage(createBusinessBankAccount(undefined, undefined));

        // Then it offers the setup, since the other account's details say nothing about this one
        expect(screen.getByTestId(PRIMARY_BUTTON_TEST_ID)).toHaveTextContent('walletPage.wiseGlobalReimbursementsIntro.getStarted');
    });

    it.each([
        ['reads the business details when the intro opens for an account that has not started', undefined, undefined, 1],
        ['reads the business details when the intro opens for onboarding left before Submit', CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE, undefined, 1],
        ['does not read the business details once the onboarding is submitted', CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE, {status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW}, 0],
    ])('%s', async (_label, globalReimbursementProvider, wise, expectedReads) => {
        // Given a bank account at some point of its Wise onboarding

        // When its intro opens
        await renderPage(createBusinessBankAccount(globalReimbursementProvider, wise));

        // Then the details the onboarding form prefills from are read only while the form can still open
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.OPEN_REIMBURSEMENT_ACCOUNT_PAGE, expectedReads);
        let readBankAccountID: OnyxEntry<number>;
        await TestHelper.getOnyxData({
            key: ONYXKEYS.RAM_ONLY_WISE_INTRO_READ_BANK_ACCOUNT_ID,
            callback: (value) => {
                readBankAccountID = value;
            },
        });
        expect(readBankAccountID).toBe(expectedReads ? BANK_ACCOUNT_ID : undefined);
    });

    it.each([
        [
            'leaves the banners alone when Continue opens the status page of a submitted onboarding',
            CONST.GLOBAL_REIMBURSEMENT_PROVIDER.WISE,
            {status: CONST.WISE.ONBOARDING_STATUS.IN_REVIEW},
        ],
        ['leaves the banners alone when Get started opens the form', undefined, undefined],
    ])('%s', async (_label, globalReimbursementProvider, wise) => {
        // Given the intro for a bank account at some point of its Wise onboarding
        await renderPage(createBusinessBankAccount(globalReimbursementProvider, wise));

        // When the admin presses the intro's button
        fireEvent.press(screen.getByTestId(PRIMARY_BUTTON_TEST_ID));
        await waitForBatchedUpdatesWithAct();

        // Then neither banner is dismissed, since they hide on their own once any account has a saved Wise setup
        let dismissedProductTraining: OnyxEntry<DismissedProductTraining>;
        await TestHelper.getOnyxData({
            key: ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING,
            callback: (value) => {
                dismissedProductTraining = value;
            },
        });
        expect(dismissedProductTraining?.[CONST.WISE_GLOBAL_REIMBURSEMENTS_WALLET_BANNER]).toBeUndefined();
        expect(dismissedProductTraining?.[CONST.WISE_GLOBAL_REIMBURSEMENTS_WORKSPACE_BANNER]).toBeUndefined();
    });
});
