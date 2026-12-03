import {act, renderHook} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';

import {getPolicyList} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

describe('getPolicyList', () => {
    it('returns the workspaces of a collection and skips empty entries', () => {
        // Given an empty entry, which the OnyxCollection type allows even though Onyx drops removed members from snapshots
        const firstPolicy = createRandomPolicy(1);
        const secondPolicy = createRandomPolicy(2);
        const policies: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}1`]: firstPolicy,
            [`${ONYXKEYS.COLLECTION.POLICY}2`]: secondPolicy,
            [`${ONYXKEYS.COLLECTION.POLICY}3`]: undefined,
        };

        // When the workspaces are listed
        const policyList = getPolicyList(policies);

        // Then only real workspaces come back, so callers skip their own empty checks
        expect(policyList).toEqual([firstPolicy, secondPolicy]);
    });

    it('returns an empty list when there is no collection', () => {
        // Given no policy collection yet, as before Onyx loads it
        // When the workspaces are listed
        // Then callers can still loop over the result
        expect(getPolicyList(undefined)).toEqual([]);
    });

    it('reuses the list for the same frozen collection', () => {
        // Given a frozen collection, which is how Onyx hands out each collection snapshot
        const policies: OnyxCollection<Policy> = Object.freeze({[`${ONYXKEYS.COLLECTION.POLICY}1`]: createRandomPolicy(1), [`${ONYXKEYS.COLLECTION.POLICY}2`]: createRandomPolicy(2)});

        // When the workspaces are listed twice, like once per selected report
        const firstList = getPolicyList(policies);
        const secondList = getPolicyList(policies);

        // Then the second call returns the same array instead of copying the collection again
        expect(secondList).toBe(firstList);
    });

    it('lists a new collection snapshot fresh', () => {
        // Given a frozen snapshot that was already listed, and a newer snapshot after a workspace changed
        const firstPolicy = createRandomPolicy(1);
        const oldPolicies: OnyxCollection<Policy> = Object.freeze({[`${ONYXKEYS.COLLECTION.POLICY}1`]: firstPolicy});
        const oldList = getPolicyList(oldPolicies);
        const changedPolicy = {...firstPolicy, name: 'Renamed workspace'};
        const newPolicies: OnyxCollection<Policy> = Object.freeze({[`${ONYXKEYS.COLLECTION.POLICY}1`]: changedPolicy});

        // When the newer snapshot is listed
        const newList = getPolicyList(newPolicies);

        // Then it reflects the change, because the cache is tied to the collection object
        expect(newList).not.toBe(oldList);
        expect(newList).toEqual([changedPolicy]);
    });

    it('does not cache a collection that is not frozen', () => {
        // Given a plain object that its owner can still change after the first call
        const policies: Record<string, Policy | undefined> = {[`${ONYXKEYS.COLLECTION.POLICY}1`]: createRandomPolicy(1)};
        const firstList = getPolicyList(policies);

        // When a workspace is added to the same object and it is listed again
        const addedPolicy = createRandomPolicy(2);
        policies[`${ONYXKEYS.COLLECTION.POLICY}2`] = addedPolicy;
        const secondList = getPolicyList(policies);

        // Then the new workspace shows up, because only frozen collections are safe to cache
        expect(secondList).toContain(addedPolicy);
        expect(secondList).not.toBe(firstList);
    });

    it('reuses the list for the collection useOnyx returns', async () => {
        // Given workspaces stored in Onyx and read with useOnyx, the way the Spend bulk actions read them
        Onyx.init({keys: ONYXKEYS});
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}1`, createRandomPolicy(1));
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}2`, createRandomPolicy(2));
        });
        const {result} = renderHook(() => useOnyx(ONYXKEYS.COLLECTION.POLICY));
        await waitForBatchedUpdatesWithAct();
        const policies = result.current[0];

        // When the workspaces are listed twice, like once per selected report
        const firstList = getPolicyList(policies);
        const secondList = getPolicyList(policies);

        // Then the same array comes back, which only holds while Onyx keeps freezing collection snapshots
        expect(Object.keys(policies ?? {})).toHaveLength(2);
        expect(Object.isFrozen(policies)).toBe(true);
        expect(secondList).toBe(firstList);
    });
});
