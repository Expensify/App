import {act, render} from '@testing-library/react-native';

import useSubPage from '@hooks/useSubPage';

import UpdatePersonalBankAccountPage from '@pages/settings/Wallet/UpdatePersonalBankAccountPage';

import {updatePersonalBankAccountInfo} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useSubPage', () => jest.fn());
// The page renders outside a navigator here, and the discard guard has its own navigation tests
jest.mock('@hooks/usePersonalBankAccountDiscardConfirmation', () => jest.fn());
jest.mock('@userActions/BankAccounts', () => ({
    clearPersonalBankAccount: jest.fn(),
    clearPersonalBankAccountFlow: jest.fn(),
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
const OTHER_BANK_ACCOUNT_ID = 456;
const UK_COUNTRY_CODE = 44;
const US_COUNTRY_CODE = 1;
const PAGE_NAME = CONST.UPDATE_PERSONAL_BANK_ACCOUNT.PAGE_NAME;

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

    it('skips the steps the bank account already has and fills them from the account when the last step finishes', async () => {
        // Given a bank account that already has its owner name and address, and only the phone typed into the form draft
        // Another bank account in the list has a different name, so reading the wrong account would show up
        await Onyx.multiSet({
            [ONYXKEYS.PERSONAL_BANK_ACCOUNT]: {bankAccountID: BANK_ACCOUNT_ID},
            [ONYXKEYS.BANK_ACCOUNT_LIST]: createMock<BankAccountList>({
                [OTHER_BANK_ACCOUNT_ID]: {accountData: {additionalData: {firstName: 'Other', lastName: 'Owner'}}},
                [BANK_ACCOUNT_ID]: {
                    accountData: {additionalData: {firstName: 'John', lastName: 'Smith', addressStreet: '1 Main St', addressCity: 'Austin', addressState: 'TX', addressZipCode: '73301'}},
                },
            }),
            [ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT]: {phoneNumber: '5125550100'},
            [ONYXKEYS.COUNTRY_CODE]: US_COUNTRY_CODE,
        });
        render(<UpdatePersonalBankAccountPage />);
        await waitForBatchedUpdatesWithAct();

        // When the flow opens and the last step finishes and passes no address
        const subPageOptions = jest.mocked(useSubPage).mock.lastCall?.[0];
        await act(async () => {
            await subPageOptions?.onFinished?.();
        });

        // Then the flow starts at the phone step and skips the name and address steps the account already has
        expect(subPageOptions?.skipPages).toEqual([PAGE_NAME.LEGAL_NAME, PAGE_NAME.ADDRESS]);
        expect(subPageOptions?.startFrom).toBe(2);

        // And the name and address come from that bank account, with the typed phone in E.164
        expect(updatePersonalBankAccountInfo).toHaveBeenCalledWith(BANK_ACCOUNT_ID, {
            legalFirstName: 'John',
            legalLastName: 'Smith',
            addressStreet: '1 Main St',
            addressStreet2: '',
            addressCity: 'Austin',
            addressState: 'TX',
            addressZipCode: '73301',
            phoneNumber: '+15125550100',
        });
    });

    it('sends the address the address step submitted, not only the fields the user typed in', async () => {
        // Given the address step was submitted after an edit to the first line only, so the home address draft lacks the fields the user left as they were
        await Onyx.multiSet({
            [ONYXKEYS.PERSONAL_BANK_ACCOUNT]: {bankAccountID: BANK_ACCOUNT_ID},
            [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {legalFirstName: 'Jane', legalLastName: 'Doe'},
            [ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT]: {addressLine1: '2 Main St'},
            [ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT]: {
                addressStreet: '2 Main St',
                addressStreet2: 'Apt 2',
                addressCity: 'Austin',
                addressState: 'TX',
                addressZipCode: '73301',
                phoneNumber: '+15125550100',
            },
            [ONYXKEYS.COUNTRY_CODE]: US_COUNTRY_CODE,
        });
        render(<UpdatePersonalBankAccountPage />);
        await waitForBatchedUpdatesWithAct();

        // When the phone step finishes last and passes no address
        const finishLastStep = jest.mocked(useSubPage).mock.lastCall?.[0].onFinished;
        await act(async () => {
            await finishLastStep?.();
        });

        // Then the whole address is sent
        expect(updatePersonalBankAccountInfo).toHaveBeenCalledWith(
            BANK_ACCOUNT_ID,
            expect.objectContaining({addressStreet: '2 Main St', addressStreet2: 'Apt 2', addressCity: 'Austin', addressState: 'TX', addressZipCode: '73301'}),
        );
    });
});
