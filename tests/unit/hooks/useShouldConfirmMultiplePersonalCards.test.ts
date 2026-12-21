import {renderHook} from '@testing-library/react-native';

import useShouldConfirmMultiplePersonalCards from '@hooks/useShouldConfirmMultiplePersonalCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const POLICY_ID = 'ABC123';
const ACCOUNT_ID = 1;

async function setUserRole(role: ValueOf<typeof CONST.POLICY.ROLE>) {
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), id: POLICY_ID, role, pendingAction: null, errors: null});
    await waitForBatchedUpdates();
}

describe('useShouldConfirmMultiplePersonalCards', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {email: 'admin@example.com', accountID: ACCOUNT_ID});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: 'admin@example.com'}});
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('asks workspace admins to confirm', async () => {
        // Given the user admins an active workspace
        await setUserRole(CONST.POLICY.ROLE.ADMIN);

        // When the hook decides whether to confirm multiple cards
        const {result} = renderHook(() => useShouldConfirmMultiplePersonalCards());

        // Then admins are asked, since they can reconnect the cards as company cards
        expect(result.current).toBe(true);
    });

    it('does not ask members who are not admins', async () => {
        // Given the user is only a member of the workspace
        await setUserRole(CONST.POLICY.ROLE.USER);

        // When the hook decides whether to confirm multiple cards
        const {result} = renderHook(() => useShouldConfirmMultiplePersonalCards());

        // Then members are not asked, because they can't set up company cards
        expect(result.current).toBe(false);
    });

    it('does not ask admins who already confirmed the personal card warning in this attempt', async () => {
        // Given an admin who pressed "This is a personal card" on the existing warning
        await setUserRole(CONST.POLICY.ROLE.ADMIN);
        await Onyx.merge(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {data: {hasSeenPersonalCardWarning: true}});
        await waitForBatchedUpdates();

        // When the hook decides whether to confirm multiple cards
        const {result} = renderHook(() => useShouldConfirmMultiplePersonalCards());

        // Then they are not warned a second time in the same attempt
        expect(result.current).toBe(false);
    });
});
