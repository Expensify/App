import {act, render} from '@testing-library/react-native';

import useSubPage from '@hooks/useSubPage';

import UpdatePersonalBankAccountPage from '@pages/settings/Wallet/UpdatePersonalBankAccountPage';

import {updatePersonalBankAccountInfo} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useSubPage', () => jest.fn());
jest.mock('@userActions/BankAccounts', () => ({
    clearPersonalBankAccount: jest.fn(),
    clearPersonalBankAccountErrors: jest.fn(),
    updatePersonalBankAccountInfo: jest.fn(),
}));
jest.mock('@navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

const BANK_ACCOUNT_ID = 123;
const UK_COUNTRY_CODE = 44;

describe('UpdatePersonalBankAccountPage', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        jest.mocked(useSubPage).mockReturnValue(createMock<ReturnType<typeof useSubPage>>({CurrentPage: () => null}));
    });

    it('sends the stored drafts, personal details and country code when the last step finishes', async () => {
        // Given each value is stored in a different place: the first name in the bank account form draft, the last name and phone in the private personal details, and the address in the home address draft
        // The phone has no calling code, so the stored country code decides it
        await Onyx.multiSet({
            [ONYXKEYS.PERSONAL_BANK_ACCOUNT]: {bankAccountID: BANK_ACCOUNT_ID},
            [ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT]: {legalFirstName: 'Jane'},
            [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {legalLastName: 'Doe', phoneNumber: '2071838750'},
            [ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT]: {addressLine1: '10 Downing St', addressLine2: 'Flat 2', city: 'London', state: 'LND', zipPostCode: 'SW1A 2AA'},
            [ONYXKEYS.COUNTRY_CODE]: UK_COUNTRY_CODE,
        });
        render(<UpdatePersonalBankAccountPage />);
        await waitForBatchedUpdatesWithAct();

        // When the last step finishes and passes no address
        const finishLastStep = jest.mocked(useSubPage).mock.lastCall?.[0].onFinished;
        await act(async () => {
            await finishLastStep?.();
        });

        // Then every value comes from the store, and the phone gets the UK calling code
        expect(updatePersonalBankAccountInfo).toHaveBeenCalledWith(BANK_ACCOUNT_ID, {
            legalFirstName: 'Jane',
            legalLastName: 'Doe',
            addressStreet: '10 Downing St',
            addressStreet2: 'Flat 2',
            addressCity: 'London',
            addressState: 'LND',
            addressZipCode: 'SW1A 2AA',
            phoneNumber: '+442071838750',
        });
    });
});
