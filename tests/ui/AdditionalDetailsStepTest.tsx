import {act, render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';
import type {FormOnyxValues} from '@components/Form/types';

import Navigation from '@libs/Navigation/Navigation';

import AdditionalDetailsStep from '@pages/EnablePayments/Pay/AdditionalDetails/AdditionalDetailsStep';

import {updatePersonalDetails} from '@userActions/Wallet';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Form/FormProvider', () => jest.fn(() => null));
jest.mock('@userActions/Wallet', () => ({
    updatePersonalDetails: jest.fn(),
    setAdditionalDetailsQuestions: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));

const STORED_PHONE_NUMBER_WITH_COUNTRY_CODE = '+12025550123';
const OLD_STORED_PHONE_NUMBER = '+12025559999';

const FORM_VALUES = createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS>>({
    legalFirstName: 'Alberta',
    legalLastName: 'Charleson',
    addressStreet: '123 Main St',
    addressCity: 'City',
    addressState: 'CA',
    addressZipCode: '90001',
    dob: '2000-08-08',
    ssn: '6789',
    phoneNumber: '2025550123',
});

describe('AdditionalDetailsStep', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it('submits the details without a validateCode when the submitted phone matches the stored one', async () => {
        // Given the screen mounted while a different phone number was on file
        await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {phoneNumber: OLD_STORED_PHONE_NUMBER});
        render(<AdditionalDetailsStep />);
        await waitForBatchedUpdatesWithAct();
        const submit = jest.mocked(FormProvider).mock.lastCall?.[0].onSubmit;

        // And the stored phone then changed to the submitted number (kept with its country code, while the form holds it without)
        await act(async () => {
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {phoneNumber: STORED_PHONE_NUMBER_WITH_COUNTRY_CODE});
        });

        // When the user submits through the handler from the first render
        await act(async () => {
            await submit?.(FORM_VALUES);
        });

        // Then the stored phone is read at submit time, so the unchanged phone goes straight to the API without the validateCode screen
        expect(updatePersonalDetails).toHaveBeenCalledWith(expect.objectContaining({phoneNumber: '2025550123'}));
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
