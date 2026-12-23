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

    it('sends the signer draft and email stored when the confirmation sub page finishes, not the ones stored when the page opened', async () => {
        // Given the page opened with an earlier draft and another signed-in email
        await Onyx.multiSet({
            [ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM_DRAFT]: {[INPUT_IDS.SIGNER_FULL_NAME]: 'Stale Signer', [INPUT_IDS.SIGNER_JOB_TITLE]: 'Stale Title'},
            [ONYXKEYS.SESSION]: {email: 'stale@company.com'},
        });
        render(
            <EnterSignerInfo
                {...createMock<React.ComponentProps<typeof EnterSignerInfo>>({route: {params: {policyID: 'ABC123', bankAccountID: String(BANK_ACCOUNT_ID), isCompleted: 'false'}}})}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        expect(useSubPage).toHaveBeenCalled();
        const firstRenderConfig = jest.mocked(useSubPage).mock.calls.at(0);

        // When the signer details typed into the sub pages and the signed-in email change after the page opened, and the user presses Confirm on the last sub page
        // through the callback from the first render, which would still hold the old values if it had captured them
        await act(async () => {
            await Onyx.multiSet({[ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM_DRAFT]: SIGNER_DRAFT, [ONYXKEYS.SESSION]: {email: SIGNER_EMAIL}});
        });
        await act(async () => {
            await firstRenderConfig?.[0].onFinished();
        });

        // Then the director information is saved for the bank account from the route, so it lands on the account being set up
        expect(saveCorpayOnboardingDirectorInformation).toHaveBeenCalledWith(expect.objectContaining({bankAccountID: BANK_ACCOUNT_ID}));

        // And the inputs carry the draft values stored at that moment, the address joined into one line, and the signed-in email as the signer email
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
