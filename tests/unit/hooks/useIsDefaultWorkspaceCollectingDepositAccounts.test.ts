import {renderHook, waitFor} from '@testing-library/react-native';

import useIsDefaultWorkspaceCollectingDepositAccounts from '@hooks/useIsDefaultWorkspaceCollectingDepositAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const DEFAULT_POLICY_ID = '1';
const OTHER_POLICY_ID = '2';

describe('useIsDefaultWorkspaceCollectingDepositAccounts', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.multiSet({
            [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: DEFAULT_POLICY_ID,
            [`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`]: {id: DEFAULT_POLICY_ID, isCollectDepositAccountsEnabled: false},
            [`${ONYXKEYS.COLLECTION.POLICY}${OTHER_POLICY_ID}`]: {id: OTHER_POLICY_ID, isCollectDepositAccountsEnabled: true},
        });
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('does not use collection requests from another workspace', async () => {
        // Given a default workspace that does not collect details and another workspace that does
        // When deciding which personal bank account flow to offer
        const {result} = renderHook(() => useIsDefaultWorkspaceCollectingDepositAccounts());
        await waitForBatchedUpdates();

        // Then the other workspace must not override the standard flow
        expect(result.current).toBe(false);
    });

    it('follows changes to the default workspace and its collection setting', async () => {
        // Given the standard flow is selected for the default workspace
        const {result} = renderHook(() => useIsDefaultWorkspaceCollectingDepositAccounts());
        await waitForBatchedUpdates();
        expect(result.current).toBe(false);

        // When the user makes the collecting workspace their default
        await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, OTHER_POLICY_ID);

        // Then the collect flow is selected without remounting
        await waitFor(() => expect(result.current).toBe(true));

        // When the default workspace stops collecting bank details
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${OTHER_POLICY_ID}`, {isCollectDepositAccountsEnabled: false});

        // Then the standard flow is selected again
        await waitFor(() => expect(result.current).toBe(false));
    });

    it.each([
        ['archived', {archivedDate: '2026-08-01 00:00:00.000'}],
        ['pending deletion', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}],
    ])('does not collect details for a default workspace that is %s', async (_description, policyChanges) => {
        // Given a collecting default workspace that is no longer active
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`, {isCollectDepositAccountsEnabled: true, ...policyChanges});

        // When deciding which personal bank account flow to offer
        const {result} = renderHook(() => useIsDefaultWorkspaceCollectingDepositAccounts());
        await waitForBatchedUpdates();

        // Then the inactive default and the other collecting workspace are ignored
        expect(result.current).toBe(false);
    });

    it.each(['missing ID', 'missing policy', 'missing flag'])('does not fall back to another workspace with a %s', async (missingValue) => {
        // Given an incomplete default workspace preference while another workspace collects details
        if (missingValue === 'missing ID') {
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, null);
        } else if (missingValue === 'missing policy') {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`, null);
        } else {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`, {id: DEFAULT_POLICY_ID});
        }

        // When deciding which personal bank account flow to offer
        const {result} = renderHook(() => useIsDefaultWorkspaceCollectingDepositAccounts());
        await waitForBatchedUpdates();

        // Then the other workspace must not cause collection
        expect(result.current).toBe(false);
    });
});
