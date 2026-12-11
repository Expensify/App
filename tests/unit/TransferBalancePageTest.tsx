import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';

import TransferBalancePage from '@pages/settings/Wallet/TransferBalancePage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccount} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native');
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({__esModule: true, default: () => ({didScreenTransitionEnd: true})}));

describe('TransferBalancePage payment method row', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });
    afterEach(async () => {
        jest.restoreAllMocks();
        await act(async () => Onyx.clear());
    });

    it.each([1, 2])('preserves ACH selection with %s eligible accounts', async (accountCount) => {
        // Given an eligible wallet and personal US bank accounts.
        const accounts = Object.fromEntries(
            Array.from({length: accountCount}, (_, index) => {
                const methodID = index + 1;
                return [
                    String(methodID),
                    createMock<BankAccount>({
                        methodID,
                        isDefault: index === 0,
                        title: `Personal bank ${methodID}`,
                        accountType: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
                        accountData: {
                            bankAccountID: methodID,
                            accountNumber: '1234567890',
                            type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                            state: CONST.BANK_ACCOUNT.STATE.OPEN,
                            additionalData: {country: CONST.COUNTRY.US},
                        },
                    }),
                ];
            }),
        );
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.USER_WALLET, {tierName: CONST.WALLET.TIER_NAME.GOLD, currentBalance: 10000});
            await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, accounts);
        });
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
                <TransferBalancePage />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the ACH tile is pressed.
        expect(screen.getByText(translateLocal('transferAmountPage.achSummary'))).toBeOnTheScreen();
        fireEvent.press(screen.getByText(translateLocal('transferAmountPage.ach')), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then a single account is selected directly, while multiple accounts open the chooser.
        expect(screen.queryByText(translateLocal('transferAmountPage.instant'))).not.toBeOnTheScreen();
        const transfer = await Onyx.get(ONYXKEYS.WALLET_TRANSFER);
        expect(transfer?.filterPaymentMethodType).toBe(CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT);
        expect(transfer?.selectedAccountID).toBe('1');
        if (accountCount === 1) {
            expect(navigate).not.toHaveBeenCalled();
        } else {
            expect(navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_WALLET_CHOOSE_TRANSFER_ACCOUNT);
        }
    });
});
