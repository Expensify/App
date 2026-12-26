import {renderHook} from '@testing-library/react-native';

import usePermissions from '@hooks/usePermissions';
import useShouldBlockCurrencyChange from '@hooks/useShouldBlockCurrencyChange';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/usePermissions');

const POLICY_ID = '1';
const BANK_ACCOUNT_ID = 123;

function mockBeta(isEnabled: boolean) {
    jest.mocked(usePermissions).mockReturnValue(
        createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => isEnabled && beta === CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY}),
    );
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
const CORPAY_EUR_BANK_ACCOUNT_LIST = {
    [`${BANK_ACCOUNT_ID}`]: {
        methodID: BANK_ACCOUNT_ID,
        bankCurrency: 'EUR',
        bankCountry: 'DE',
        accountData: {
            state: CONST.BANK_ACCOUNT.STATE.OPEN,
            type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
            policyIDs: [POLICY_ID],
            additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
        },
    },
} as unknown as BankAccountList;

describe('useShouldBlockCurrencyChange', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        mockBeta(true);
    });

    it('does not block a NOK workspace linked to an EUR Corpay account when the policy has no ACH state but the reimbursement account is open', async () => {
        // Given a NOK workspace whose achAccount lacks a state, with the open state only on the reimbursement account
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            outputCurrency: 'NOK',
            achAccount: {bankAccountID: BANK_ACCOUNT_ID, bankCurrency: 'EUR'},
        });
        await Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {state: CONST.BANK_ACCOUNT.STATE.OPEN}});
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, CORPAY_EUR_BANK_ACCOUNT_LIST);
        await waitForBatchedUpdates();

        // When the hook runs with the beta on
        const {result} = renderHook(() => useShouldBlockCurrencyChange(POLICY_ID));

        // Then the currency change is not blocked
        expect(result.current).toBe(false);
    });

    it('does not block when achAccount has no bank currency but the linked bank account has one', async () => {
        // Given a NOK workspace whose achAccount has an open state but no bank currency
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            outputCurrency: 'NOK',
            achAccount: {bankAccountID: BANK_ACCOUNT_ID, state: CONST.BANK_ACCOUNT.STATE.OPEN},
        });
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, CORPAY_EUR_BANK_ACCOUNT_LIST);
        await waitForBatchedUpdates();

        // When the hook runs with the beta on
        const {result} = renderHook(() => useShouldBlockCurrencyChange(POLICY_ID));

        // Then the linked EUR account supplies the currency and the change is not blocked
        expect(result.current).toBe(false);
    });

    it('blocks the same workspace when the beta is off', async () => {
        // Given the same workspace and linked account
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            outputCurrency: 'NOK',
            achAccount: {bankAccountID: BANK_ACCOUNT_ID, bankCurrency: 'EUR'},
        });
        await Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {achData: {state: CONST.BANK_ACCOUNT.STATE.OPEN}});
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, CORPAY_EUR_BANK_ACCOUNT_LIST);
        await waitForBatchedUpdates();
        mockBeta(false);

        // When the hook runs with the beta off
        const {result} = renderHook(() => useShouldBlockCurrencyChange(POLICY_ID));

        // Then the change stays blocked
        expect(result.current).toBe(true);
    });
});
