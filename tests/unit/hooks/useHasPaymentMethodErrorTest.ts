import {act, renderHook} from '@testing-library/react-native';

import useHasPaymentMethodError from '@hooks/useHasPaymentMethodError';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, CardList, Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const login = 'member@example.com';
const policyID = '1';
const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
const workspaceAccountID = 12345;

const workspaceCardWithError = createMock<CardList>({
    card1: {cardID: 1, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, fundID: String(workspaceAccountID), errors: {cardError: 'Something went wrong'}},
});
const personalCardWithError = createMock<CardList>({
    card1: {cardID: 1, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, fundID: '0', errors: {cardError: 'Something went wrong'}},
});
const bankAccountWithError = createMock<BankAccountList>({bankAccount1: {errors: {bankError: 'Something went wrong'}}});

async function setWorkspaceRole(role: Policy['role']) {
    await act(async () => {
        await Onyx.set(policyKey, createMock<Policy>({id: policyID, name: 'Workspace', role, policyAccountID: workspaceAccountID}));
        await waitForBatchedUpdatesWithAct();
    });
}

describe('useHasPaymentMethodError', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it.each([
        {case: 'a workspace card of a workspace the user is a member of has an error', role: CONST.POLICY.ROLE.USER, cards: workspaceCardWithError, bankAccounts: undefined, expected: true},
        {
            case: 'only a workspace card of a workspace the user administers has an error',
            role: CONST.POLICY.ROLE.ADMIN,
            cards: workspaceCardWithError,
            bankAccounts: undefined,
            expected: false,
        },
        {case: 'a personal card has an error', role: CONST.POLICY.ROLE.ADMIN, cards: personalCardWithError, bankAccounts: undefined, expected: true},
        {case: 'a bank account has an error', role: CONST.POLICY.ROLE.ADMIN, cards: undefined, bankAccounts: bankAccountWithError, expected: true},
    ])('returns $expected when $case', async ({role, cards, bankAccounts, expected}) => {
        // Given a workspace with the user's role
        await setWorkspaceRole(role);

        // When the wallet checks its payment methods
        const {result} = renderHook(() => useHasPaymentMethodError(bankAccounts, undefined, cards, login));
        await waitForBatchedUpdatesWithAct();

        // Then only errors the user can fix count
        expect(result.current).toBe(expected);
    });

    it('does not render again when a policy field the check does not read changes', async () => {
        // Given a member's workspace card with an error, so the selector reads the policies
        await setWorkspaceRole(CONST.POLICY.ROLE.USER);
        const renders = {count: 0};
        const {result} = renderHook(() => {
            renders.count++;
            return useHasPaymentMethodError(undefined, undefined, workspaceCardWithError, login);
        });
        await waitForBatchedUpdatesWithAct();
        const rendersBeforeUpdate = renders.count;

        // When the workspace is renamed, as any unrelated policy update does
        await act(async () => {
            await Onyx.merge(policyKey, {name: 'Renamed workspace'});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the hook doesn't render, so the tab bar and Settings that read it don't either
        expect(renders.count).toBe(rendersBeforeUpdate);
        expect(result.current).toBe(true);
    });

    it('stops counting a workspace card error when the user becomes an admin of the workspace', async () => {
        // Given a member's workspace card with an error
        await setWorkspaceRole(CONST.POLICY.ROLE.USER);
        const {result} = renderHook(() => useHasPaymentMethodError(undefined, undefined, workspaceCardWithError, login));
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBe(true);

        // When the user becomes an admin of that workspace
        await act(async () => {
            await Onyx.merge(policyKey, {role: CONST.POLICY.ROLE.ADMIN});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the error no longer counts for the wallet
        expect(result.current).toBe(false);
    });
});
