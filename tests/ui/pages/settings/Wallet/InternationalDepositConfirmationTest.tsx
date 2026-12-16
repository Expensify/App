import {act, render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';
import type {FormOnyxValues} from '@components/Form/types';

import Confirmation from '@pages/settings/Wallet/InternationalDepositAccount/subPages/Confirmation';

import {createCorpayBankAccountForWalletFlow} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';
import type {CorpayFields} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Form/FormProvider', () => jest.fn(() => null));
jest.mock('@components/CollapsibleHeaderOnKeyboard/GroupMember', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@userActions/BankAccounts', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/BankAccounts'),
    createCorpayBankAccountForWalletFlow: jest.fn(),
    hideBankAccountErrors: jest.fn(),
    clearReimbursementAccountBankCreation: jest.fn(),
}));

const CLASSIFICATION = 'Business';
const DESTINATION_COUNTRY = 'DE';
const PREFERRED_METHOD = 'E';

describe('International deposit account Confirmation', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it('sends the stored corpay fields and the merged form values to createCorpayBankAccountForWalletFlow on submit', async () => {
        // Given the corpay fields stored in Onyx hold a classification, destination country and preferred method that differ from the empty defaults
        await Onyx.set(ONYXKEYS.CORPAY_FIELDS, createMock<CorpayFields>({classification: CLASSIFICATION, destinationCountry: DESTINATION_COUNTRY, preferredMethod: PREFERRED_METHOD}));
        await waitForBatchedUpdatesWithAct();

        // And the page got the values from earlier steps, one of which the form submits again with a newer value
        const formValues = {bankCountry: 'DE', bankCurrency: 'EUR', accountNumber: 'old-number'};
        render(
            <Confirmation
                isEditing={false}
                onNext={jest.fn()}
                onMove={jest.fn()}
                formValues={createMock<React.ComponentProps<typeof Confirmation>['formValues']>(formValues)}
                fieldsMap={createMock<React.ComponentProps<typeof Confirmation>['fieldsMap']>({})}
            />,
        );

        // When the user submits the confirmation form
        const submittedValues = createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM>>({accountNumber: 'new-number'});
        await act(async () => {
            await jest.mocked(FormProvider).mock.lastCall?.[0].onSubmit(submittedValues);
        });

        // Then the stored corpay fields still reach the action, with the form values merged over the earlier steps' values
        expect(createCorpayBankAccountForWalletFlow).toHaveBeenCalledWith({...formValues, accountNumber: 'new-number'}, CLASSIFICATION, DESTINATION_COUNTRY, PREFERRED_METHOD);
    });
});
