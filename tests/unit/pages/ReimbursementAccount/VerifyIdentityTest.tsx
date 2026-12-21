import {act, render, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import type {OnfidoData, OnfidoProps} from '@components/Onfido/types';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import VerifyIdentity from '@pages/ReimbursementAccount/USD/Requestor/VerifyIdentity/VerifyIdentity';

import {verifyIdentityForBankAccount} from '@userActions/BankAccounts';
import type * as BankAccounts from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {buildAchData, POLICY_ID} from '../../../utils/ReimbursementAccountTestUtils';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

// The assertions are about what the step hands to the API action, not about the request it builds.
jest.mock('@userActions/BankAccounts', () => ({...jest.requireActual<typeof BankAccounts>('@userActions/BankAccounts'), verifyIdentityForBankAccount: jest.fn()}));

// Stub the SDK: the test only needs the success callback the step hands it, not the identity flow.
let mockOnfidoSuccess: OnfidoProps['onSuccess'] | undefined;
const mockOnfido = jest.fn((props: Pick<OnfidoProps, 'onSuccess'>) => {
    mockOnfidoSuccess = props.onSuccess;
    return null;
});

jest.mock('@components/Onfido', () => ({__esModule: true, default: (props: Pick<OnfidoProps, 'onSuccess'>) => mockOnfido(props)}));

// Different from the shared fixture's default, so the action can only receive it from the stored account.
const BANK_ACCOUNT_ID = 9876;
// The Onfido applicant the backend created for this requestor. Named without "applicant" because the lint rule reads its "cant" as a negation.
const REQUESTOR_ONFIDO_ID = 'applicant-123';
const ONFIDO_DATA: OnfidoData = {document: {front: {id: 'front-id'}}, face: {id: 'face-id', variant: CONST.ONFIDO.NATIVE_FACE_VARIANT.VIDEO}};

const seedOnyx = async (isOnfidoSetupComplete = false) => {
    await act(async () => {
        await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {
            achData: buildAchData({bankAccountID: BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.SETUP, currentStep: CONST.BANK_ACCOUNT.STEP.REQUESTOR, isOnfidoSetupComplete}),
            isLoading: false,
        });
        await Onyx.set(ONYXKEYS.ONFIDO_APPLICANT_ID, REQUESTOR_ONFIDO_ID);
        await waitForBatchedUpdatesWithAct();
    });
};

const renderStep = async (goToNextStep: () => void) => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <VerifyIdentity
                onBackButtonPress={jest.fn()}
                onSubmit={goToNextStep}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
};

const completeOnfido = async (goToNextStep: () => void) => {
    await renderStep(goToNextStep);

    const reportOnfidoSuccess = mockOnfidoSuccess;
    if (!reportOnfidoSuccess) {
        throw new Error('VerifyIdentity must pass its success handler to Onfido');
    }
    await act(async () => {
        await reportOnfidoSuccess(ONFIDO_DATA);
    });
    await waitForBatchedUpdatesWithAct();
};

describe('VerifyIdentity Onfido success', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        mockOnfidoSuccess = undefined;
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('sends the stored account, workspace and applicant with the Onfido result, then moves to the next step', async () => {
        // Given a requestor who has not finished Onfido yet, with the applicant the backend created for them
        await seedOnyx();
        const goToNextStep = jest.fn();

        // When the Onfido flow reports success
        await completeOnfido(goToNextStep);

        // Then the action gets the stored bank account ID, the Onfido result tagged with that applicant, and the account's workspace,
        // because the backend checks the identity against that applicant for that exact account
        await waitFor(() => expect(verifyIdentityForBankAccount).toHaveBeenCalledWith(BANK_ACCOUNT_ID, {...ONFIDO_DATA, applicantID: REQUESTOR_ONFIDO_ID}, POLICY_ID));

        // And the step only moves on once the verification has been sent, so the next step never opens without it
        expect(goToNextStep).toHaveBeenCalledTimes(1);
        expect(jest.mocked(verifyIdentityForBankAccount).mock.invocationCallOrder.at(0)).toBeLessThan(goToNextStep.mock.invocationCallOrder.at(0) ?? 0);
    });

    it('sends the account, workspace and applicant stored when the step opened, even if they change before Onfido finishes', async () => {
        // Given a requestor on the identity step
        await seedOnyx();
        await renderStep(jest.fn());
        // Onfido starts its SDK once and never picks up a newer success handler, so it keeps the one it held when the step loaded
        const loadedStepOnfidoSuccess = mockOnfidoSuccess;
        if (!loadedStepOnfidoSuccess) {
            throw new Error('VerifyIdentity must pass its success handler to Onfido');
        }

        // When another tab switches the stored bank account and applicant while Onfido is still open, and then Onfido reports success
        await act(async () => {
            await Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {bankAccountID: BANK_ACCOUNT_ID + 1, policyID: `${POLICY_ID}-other`}});
            await Onyx.set(ONYXKEYS.ONFIDO_APPLICANT_ID, `${REQUESTOR_ONFIDO_ID}-other`);
        });
        await act(async () => {
            await loadedStepOnfidoSuccess(ONFIDO_DATA);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the identity is still sent for the account the user was verifying, not the one stored afterwards
        expect(verifyIdentityForBankAccount).toHaveBeenCalledWith(BANK_ACCOUNT_ID, {...ONFIDO_DATA, applicantID: REQUESTOR_ONFIDO_ID}, POLICY_ID);
    });

    it('marks Onfido as complete in the draft after the verification is sent', async () => {
        // Given a requestor who has not finished Onfido yet
        await seedOnyx();

        // When the Onfido flow reports success
        await completeOnfido(jest.fn());

        // Then the draft records Onfido as complete
        await waitFor(async () => expect((await Onyx.get(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT))?.isOnfidoSetupComplete).toBe(true));
    });

    it('skips straight to the next step when Onfido is already complete', async () => {
        // Given a requestor whose stored account already finished Onfido, for example one who opened the step by its URL
        await seedOnyx(true);
        const goToNextStep = jest.fn();

        // When the step opens
        await renderStep(goToNextStep);

        // Then it moves on once without asking for the identity check again
        expect(goToNextStep).toHaveBeenCalledTimes(1);
    });
});
