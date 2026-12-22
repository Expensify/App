import {act, render} from '@testing-library/react-native';

import useSubPage from '@hooks/useSubPage';

import Navigation from '@libs/Navigation/Navigation';

import PersonalInfoPage from '@pages/EnablePayments/Wallet/PersonalInfo/PersonalInfo';

import {updatePersonalDetails} from '@userActions/Wallet';

import ONYXKEYS from '@src/ONYXKEYS';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useSubPage', () => jest.fn());
jest.mock('@components/InteractiveStepWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@userActions/Wallet', () => ({updatePersonalDetails: jest.fn(), setAdditionalDetailsQuestions: jest.fn(), updateCurrentStep: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));

// The stored phone keeps its country code, while the form holds it without.
const STORED_PHONE_NUMBER = '+12025550123';
const FORM_PHONE_NUMBER = '2025550123';
const WALLET_DRAFT = {
    legalFirstName: 'Alberta',
    legalLastName: 'Charleson',
    addressStreet: '123 Main St',
    addressCity: 'City',
    addressState: 'CA',
    addressZipCode: '90001',
    dob: '2000-08-08',
    ssn: '6789',
    phoneNumber: FORM_PHONE_NUMBER,
};

describe('Wallet PersonalInfoPage', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        jest.mocked(useSubPage).mockReturnValue(createMock<ReturnType<typeof useSubPage>>({CurrentPage: () => null, isRedirecting: false}));
    });

    it('submits the details without a validateCode when the phone is the one already stored', async () => {
        // Given every detail in the wallet draft and the same phone number already stored on the account
        await Onyx.multiSet({[ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS_DRAFT]: WALLET_DRAFT, [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {phoneNumber: STORED_PHONE_NUMBER}});
        render(<PersonalInfoPage />);
        await waitForBatchedUpdatesWithAct();

        // When the user presses Confirm on the last sub page, which finishes the sub page flow
        expect(useSubPage).toHaveBeenCalled();
        const subPageConfig = jest.mocked(useSubPage).mock.lastCall;
        await act(async () => {
            await subPageConfig?.[0].onFinished();
        });

        // Then the stored phone is compared with the submitted one, so the unchanged phone goes straight to the API
        expect(updatePersonalDetails).toHaveBeenCalledWith(expect.objectContaining({phoneNumber: FORM_PHONE_NUMBER}));
        // And the validateCode screen stays closed, because there is no phone change to protect
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
