import {act, render} from '@testing-library/react-native';

import useSubPage from '@hooks/useSubPage';

import {addPersonalBankAccount} from '@libs/actions/BankAccounts';

import AddBankAccount from '@pages/EnablePayments/Wallet/AddBankAccount/AddBankAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type PlaidBankAccount from '@src/types/onyx/PlaidBankAccount';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useSubPage', () => jest.fn());
jest.mock('@libs/actions/BankAccounts', () => ({
    addPersonalBankAccount: jest.fn(),
    clearPersonalBankAccount: jest.fn(),
}));
jest.mock('@navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@components/HeaderWithBackButton', () => jest.fn(() => null));
jest.mock('@components/PlaidLink', () => jest.fn(() => null));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

const PLAID_ACCESS_TOKEN = 'plaid-access-token';
const PERSONAL_POLICY_ID = 'personalPolicy123';

const OTHER_PLAID_ACCOUNT: PlaidBankAccount = {
    plaidAccountID: 'plaidAccount1',
    accountNumber: '1111',
    routingNumber: '011000015',
    mask: '1111',
    plaidAccessToken: '',
    bankName: 'Other Bank',
};

// The account has no token of its own, so the token stored next to the Plaid account list is used
const SELECTED_PLAID_ACCOUNT: PlaidBankAccount = {
    plaidAccountID: 'plaidAccount2',
    accountNumber: '2222',
    routingNumber: '021000021',
    mask: '2222',
    plaidAccessToken: '',
    bankName: 'Chosen Bank',
};

describe('EnablePayments AddBankAccount', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        jest.mocked(useSubPage).mockReturnValue(createMock<ReturnType<typeof useSubPage>>({CurrentPage: () => null}));
    });

    it('adds the chosen Plaid account with the stored owner details and personal policy when the last step finishes', async () => {
        // Given the user picked the second of two Plaid accounts, and each owner value is stored in a different place:
        // the first name in the wallet draft, the last name in the saved wallet details and the address in the private profile
        await Onyx.multiSet({
            [ONYXKEYS.PLAID_DATA]: {plaidAccessToken: PLAID_ACCESS_TOKEN, bankAccounts: [OTHER_PLAID_ACCOUNT, SELECTED_PLAID_ACCOUNT]},
            [ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT]: {setupType: CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID, plaidAccountID: SELECTED_PLAID_ACCOUNT.plaidAccountID},
            [ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS_DRAFT]: {legalFirstName: 'Jane'},
            [ONYXKEYS.WALLET_ADDITIONAL_DETAILS]: {legalLastName: 'Doe'},
            [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {addresses: [{street: '1 Main St', city: 'Austin', state: 'TX', zip: '73301', country: CONST.COUNTRY.US, current: true}]},
            [ONYXKEYS.PERSONAL_POLICY_ID]: PERSONAL_POLICY_ID,
        });
        render(<AddBankAccount />);
        await waitForBatchedUpdatesWithAct();

        // When the user confirms on the last step
        const finishLastStep = jest.mocked(useSubPage).mock.lastCall?.[0].onFinished;
        await act(async () => {
            await finishLastStep?.();
        });

        // Then the stored Plaid account the draft points at still reaches addPersonalBankAccount with the stored Plaid token and the draft's setup type,
        // together with the owner name and address from the wallet draft, saved wallet details and private profile, and the stored personal policy ID
        expect(addPersonalBankAccount).toHaveBeenCalledWith(
            {
                ...SELECTED_PLAID_ACCOUNT,
                plaidAccessToken: PLAID_ACCESS_TOKEN,
                setupType: CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID,
                legalFirstName: 'Jane',
                legalLastName: 'Doe',
                addressStreet: '1 Main St',
                addressStreet2: '',
                addressCity: 'Austin',
                addressState: 'TX',
                addressZipCode: '73301',
                country: CONST.COUNTRY.US,
            },
            PERSONAL_POLICY_ID,
        );
    });
});
