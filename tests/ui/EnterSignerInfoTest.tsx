import {act, render} from '@testing-library/react-native';

import useSubPage from '@hooks/useSubPage';

import EnterSignerInfo from '@pages/ReimbursementAccount/EnterSignerInfo';

import {saveCorpayOnboardingDirectorInformation} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/EnterSignerInfoForm';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useSubPage', () => jest.fn());
jest.mock('@userActions/BankAccounts', () => ({clearEnterSignerInformationFormSave: jest.fn(), saveCorpayOnboardingDirectorInformation: jest.fn()}));
jest.mock('@components/InteractiveStepWrapper', () => jest.fn(({children}: PropsWithChildren) => children));

const BANK_ACCOUNT_ID = 123;
const SIGNER_EMAIL = 'signer@company.com';
const SIGNER_DRAFT = {
    [INPUT_IDS.SIGNER_FULL_NAME]: 'Jane Doe',
    [INPUT_IDS.SIGNER_JOB_TITLE]: 'Director',
    [INPUT_IDS.SIGNER_DATE_OF_BIRTH]: '1990-01-15',
    [INPUT_IDS.SIGNER_STREET]: '10 Downing St',
    [INPUT_IDS.SIGNER_CITY]: 'London',
    [INPUT_IDS.SIGNER_STATE]: 'LND',
    [INPUT_IDS.SIGNER_ZIP_CODE]: 'SW1A 2AA',
};

describe('EnterSignerInfo', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        jest.mocked(useSubPage).mockReturnValue(createMock<ReturnType<typeof useSubPage>>({CurrentPage: () => null}));
    });

    it('sends the stored signer draft, the signed-in email and the route bank account when the confirmation sub page finishes', async () => {
        // Given the signer details typed into the earlier sub pages are only in the form draft, and the signer is signed in with their own email
        await Onyx.multiSet({[ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM_DRAFT]: SIGNER_DRAFT, [ONYXKEYS.SESSION]: {email: SIGNER_EMAIL}});
        render(
            <EnterSignerInfo
                {...createMock<React.ComponentProps<typeof EnterSignerInfo>>({route: {params: {policyID: 'ABC123', bankAccountID: String(BANK_ACCOUNT_ID), isCompleted: 'false'}}})}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses Confirm on the last sub page, which finishes the sub page flow
        expect(useSubPage).toHaveBeenCalled();
        const subPageConfig = jest.mocked(useSubPage).mock.lastCall;
        await act(async () => {
            await subPageConfig?.[0].onFinished();
        });

        // Then the director information is saved for the bank account from the route, so it lands on the account being set up
        expect(saveCorpayOnboardingDirectorInformation).toHaveBeenCalledWith(expect.objectContaining({bankAccountID: BANK_ACCOUNT_ID}));

        // And the inputs carry the stored draft values, the address joined into one line, and the signed-in email as the signer email
        const inputs = jest.mocked(saveCorpayOnboardingDirectorInformation).mock.lastCall?.[0].inputs ?? '{}';
        expect(JSON.parse(inputs)).toEqual({
            [INPUT_IDS.SIGNER_FULL_NAME]: 'Jane Doe',
            [INPUT_IDS.SIGNER_JOB_TITLE]: 'Director',
            [INPUT_IDS.SIGNER_DATE_OF_BIRTH]: '1990-01-15',
            [INPUT_IDS.SIGNER_COMPLETE_RESIDENTIAL_ADDRESS]: '10 Downing St, London, LND, SW1A 2AA',
            [INPUT_IDS.SIGNER_EMAIL]: SIGNER_EMAIL,
        });
    });
});
