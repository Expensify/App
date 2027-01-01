import {getVerify3dsSubscriptionSourceData, makeDefaultPaymentMethod} from '@libs/actions/PaymentMethods';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createMockPaymentMethod from '../utils/collections/paymentMethods';
import createRandomPolicy from '../utils/collections/policies';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const ACCOUNT_ID = 1;
const BANK_ACCOUNT_ID = 1234;
const PAYMENTS_ON_POLICY_ID = 'paymentsOn';
const PAYMENTS_OFF_POLICY_ID = 'paymentsOff';
const MEMBER_POLICY_ID = 'member';

function buildPolicy(id: string, role: Policy['role'], reimbursementChoice: Policy['reimbursementChoice']): Policy {
    return {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), id, role, reimbursementChoice};
}

describe('actions/PaymentMethods', () => {
    let mockFetch: MockFetch;

    const policies = {
        [`${ONYXKEYS.COLLECTION.POLICY}${PAYMENTS_ON_POLICY_ID}`]: buildPolicy(PAYMENTS_ON_POLICY_ID, CONST.POLICY.ROLE.ADMIN, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL),
        [`${ONYXKEYS.COLLECTION.POLICY}${PAYMENTS_OFF_POLICY_ID}`]: buildPolicy(PAYMENTS_OFF_POLICY_ID, CONST.POLICY.ROLE.ADMIN, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO),
        [`${ONYXKEYS.COLLECTION.POLICY}${MEMBER_POLICY_ID}`]: buildPolicy(MEMBER_POLICY_ID, CONST.POLICY.ROLE.USER, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL),
    };
    const previousBankAccount = {hasBankAccount: true, bankName: CONST.BANK_NAMES.CHASE, bankAccountLastFour: '1111'};
    const policyMemberBankAccounts = {
        [`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_ON_POLICY_ID}`]: {[ACCOUNT_ID]: previousBankAccount},
    };
    const newDefault = createMockPaymentMethod({
        methodID: BANK_ACCOUNT_ID,
        accountData: {bankAccountID: BANK_ACCOUNT_ID, accountNumber: 'XXXXXX5678', additionalData: {bankName: CONST.BANK_NAMES.CITIBANK}},
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockFetch = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetch;
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_ON_POLICY_ID}`, {[ACCOUNT_ID]: previousBankAccount});
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        mockFetch?.resume?.();
    });

    describe('makeDefaultPaymentMethod', () => {
        test("shows the admin's new default bank account on the Members page of workspaces with payments on", async () => {
            // Given the request is held so the optimistic state can be observed
            mockFetch.pause?.();

            // When an admin makes a different bank account their default
            makeDefaultPaymentMethod(BANK_ACCOUNT_ID, 0, undefined, newDefault, policies, policyMemberBankAccounts, ACCOUNT_ID);
            await waitForBatchedUpdates();

            // Then the workspace they admin with payments on shows the new last four right away
            const paymentsOn = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_ON_POLICY_ID}`);
            expect(paymentsOn?.[ACCOUNT_ID]).toEqual({hasBankAccount: true, isCollectOnly: false, bankName: CONST.BANK_NAMES.CITIBANK, bankAccountLastFour: '5678'});

            // And workspaces where they aren't an admin, or payments are off, are left alone since they don't show the column
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_OFF_POLICY_ID}`)).toBeUndefined();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${MEMBER_POLICY_ID}`)).toBeUndefined();
        });

        test('restores the previous bank account when the request fails', async () => {
            // Given the backend rejects the change
            mockFetch.fail?.();

            // When an admin makes a different bank account their default
            makeDefaultPaymentMethod(BANK_ACCOUNT_ID, 0, undefined, newDefault, policies, policyMemberBankAccounts, ACCOUNT_ID);
            await waitForBatchedUpdates();

            // Then the Members page goes back to the account the backend still has as the default
            const paymentsOn = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_ON_POLICY_ID}`);
            expect(paymentsOn?.[ACCOUNT_ID]).toEqual(previousBankAccount);
        });

        test('removes the new bank name and last four when the request fails and the previous bank account had none', async () => {
            // Given the previous bank account was sent without its bank name and last four, and the backend rejects the change
            const previousBankAccountWithoutDetails = {hasBankAccount: true};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_ON_POLICY_ID}`, {[ACCOUNT_ID]: previousBankAccountWithoutDetails});
            mockFetch.fail?.();

            // When an admin makes a different bank account their default
            makeDefaultPaymentMethod(
                BANK_ACCOUNT_ID,
                0,
                undefined,
                newDefault,
                policies,
                {[`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_ON_POLICY_ID}`]: {[ACCOUNT_ID]: previousBankAccountWithoutDetails}},
                ACCOUNT_ID,
            );
            await waitForBatchedUpdates();

            // Then the Members page goes back to a bank account without details, instead of keeping the new one's
            const paymentsOn = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${PAYMENTS_ON_POLICY_ID}`);
            expect(paymentsOn?.[ACCOUNT_ID]).toEqual(previousBankAccountWithoutDetails);
        });
    });

    describe('getVerify3dsSubscriptionSourceData', () => {
        it('marks a card setup challenge as not coming from retry payment', () => {
            // Given a card setup that can open a 3DS challenge from Subscription
            // When its source data is built
            const updates = getVerify3dsSubscriptionSourceData(SCREENS.SETTINGS.SUBSCRIPTION.ROOT);

            // Then the retry payment flag is cleared with the source, so a flag left by an earlier retry payment does not make the challenge page verify a Payment Intent
            expect(updates).toEqual([
                {onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_SOURCE, value: SCREENS.SETTINGS.SUBSCRIPTION.ROOT},
                {onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_IS_RETRY_PAYMENT, value: false},
            ]);
        });
    });
});
