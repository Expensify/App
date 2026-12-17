import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import CompleteVerification from '@pages/ReimbursementAccount/USD/CompleteVerification/CompleteVerification';

import {acceptACHContractForBankAccount} from '@userActions/BankAccounts';
import type * as BankAccounts from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReimbursementAccountForm} from '@src/types/form';
import type {LastPaymentMethod} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {buildAchData, OTHER_POLICY_ID, POLICY_ID} from '../../../utils/ReimbursementAccountTestUtils';
import {translateLocal} from '../../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

// The terms label is HTML, whose renderer cannot load under Jest. Its text plays no part in submitting.
jest.mock('@components/RenderHTML', () => ({__esModule: true, default: () => null}));

// The assertions are about what the step hands to the API action, not about the request it builds.
jest.mock('@userActions/BankAccounts', () => ({...jest.requireActual<typeof BankAccounts>('@userActions/BankAccounts'), acceptACHContractForBankAccount: jest.fn()}));

// Different from the shared fixture's default, so the action can only receive it from the stored account.
const BANK_ACCOUNT_ID = 9876;

// Another workspace's entry sits next to this one, so only the entry keyed by the account's policyID matches.
const LAST_PAYMENT_METHOD: LastPaymentMethod = {[POLICY_ID]: CONST.IOU.PAYMENT_TYPE.EXPENSIFY, [OTHER_POLICY_ID]: CONST.IOU.PAYMENT_TYPE.ELSEWHERE};

const ALL_AGREEMENTS_DRAFT: Partial<ReimbursementAccountForm> = {isAuthorizedToUseBankAccount: true, certifyTrueInformation: true, acceptTermsAndConditions: true};

const seedOnyx = async (draft: Partial<ReimbursementAccountForm>, acceptTerms?: boolean) => {
    await act(async () => {
        await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {
            achData: buildAchData({bankAccountID: BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.SETUP, currentStep: CONST.BANK_ACCOUNT.STEP.ACH_CONTRACT, acceptTerms}),
            isLoading: false,
        });
        await Onyx.set(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT, draft);
        await Onyx.set(ONYXKEYS.NVP_LAST_PAYMENT_METHOD, LAST_PAYMENT_METHOD);
        await waitForBatchedUpdatesWithAct();
    });
};

const submitAgreements = async (goToNextStep: () => void = jest.fn()) => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <CompleteVerification
                onBackButtonPress={jest.fn()}
                onSubmit={goToNextStep}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();

    fireEvent.press(screen.getByText(translateLocal('common.saveAndContinue')));
    await waitForBatchedUpdatesWithAct();
};

describe('CompleteVerification submit', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('sends the stored agreements, account, workspace and its last payment method to the ACH contract action', async () => {
        // Given every agreement was already ticked and saved to the draft, so the form validates and the stored values are what gets submitted
        await seedOnyx(ALL_AGREEMENTS_DRAFT);

        // When the user confirms the agreements
        await submitAgreements();

        // Then the action gets the stored bank account ID, the three agreements, the account's workspace and that workspace's last payment method,
        // because the backend accepts the contract for that exact account and the payment method is restored for the workspace being connected
        await waitFor(() =>
            expect(acceptACHContractForBankAccount).toHaveBeenCalledWith(
                BANK_ACCOUNT_ID,
                {
                    isAuthorizedToUseBankAccount: true,
                    certifyTrueInformation: true,
                    acceptTermsAndConditions: true,
                },
                POLICY_ID,
                CONST.IOU.PAYMENT_TYPE.EXPENSIFY,
            ),
        );
    });

    it('counts terms the account already accepted when the draft has no answer for them', async () => {
        // Given the draft holds only the two other agreements while the stored account says the terms were accepted before
        await seedOnyx({isAuthorizedToUseBankAccount: true, certifyTrueInformation: true}, true);

        // When the user confirms the agreements
        await submitAgreements();

        // Then the terms reach the action as accepted, since the user is not asked to accept them again
        await waitFor(() => expect(jest.mocked(acceptACHContractForBankAccount).mock.lastCall?.[1].acceptTermsAndConditions).toBe(true));
    });

    it('moves to the next step only after the ACH contract request has settled', async () => {
        // Given every agreement was already ticked and saved to the draft
        await seedOnyx(ALL_AGREEMENTS_DRAFT);
        const goToNextStep = jest.fn();

        // When the user confirms the agreements and the request starts
        await submitAgreements(goToNextStep);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isLoading: true});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the step stays put while the request is in flight, so the next step never opens on an unsent contract
        expect(goToNextStep).not.toHaveBeenCalled();

        // When the request succeeds
        await act(async () => {
            await Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {isLoading: false});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the flow moves on once
        expect(goToNextStep).toHaveBeenCalledTimes(1);
    });
});
