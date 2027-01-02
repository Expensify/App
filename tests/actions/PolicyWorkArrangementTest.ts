import {setPolicyCommuterExclusions, setPolicyCommuterExclusionsWeekdaysOnly, setPolicyWorkArrangement} from '@libs/actions/Policy/DistanceRate';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

function getPolicy(policyID: string): Promise<Policy | undefined> {
    return new Promise((resolve) => {
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value);
            },
        });
    });
}

function buildHomeAndOfficePolicy(isOfficeWorkArrangement?: boolean): Policy {
    return {
        ...createRandomPolicy(0),
        commuterExclusions: {
            method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
            ...(isOfficeWorkArrangement === undefined ? {} : {isOfficeWorkArrangement}),
        },
    };
}

describe('actions/Policy/DistanceRate', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('setPolicyWorkArrangement', () => {
        it('applies the arrangement optimistically and clears pending state on success', async () => {
            // Given a workspace on the home and office method that has never had an arrangement picked
            const fakePolicy = buildHomeAndOfficePolicy();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the admin picks office-based and the request is still in flight
            mockFetch?.pause?.();
            setPolicyWorkArrangement(fakePolicy.id, true, undefined);
            await waitForBatchedUpdates();

            // Then the arrangement shows immediately, marked pending, without disturbing the method
            const optimisticPolicy = await getPolicy(fakePolicy.id);
            expect(optimisticPolicy?.commuterExclusions?.isOfficeWorkArrangement).toBe(true);
            expect(optimisticPolicy?.commuterExclusions?.method).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
            expect(optimisticPolicy?.pendingFields?.commuterExclusions).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // And once the request lands the arrangement stays put with the pending state cleared
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            const settledPolicy = await getPolicy(fakePolicy.id);
            expect(settledPolicy?.commuterExclusions?.isOfficeWorkArrangement).toBe(true);
            expect(settledPolicy?.pendingFields?.commuterExclusions).toBeFalsy();
        });

        it('clears the arrangement on failure when the workspace had none before', async () => {
            // Given a workspace whose admin has never picked an arrangement, so there is nothing to roll back to
            const fakePolicy = buildHomeAndOfficePolicy();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the request fails
            mockFetch?.pause?.();
            setPolicyWorkArrangement(fakePolicy.id, true, undefined);
            await waitForBatchedUpdates();
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the workspace is left without an arrangement rather than keeping the one that never saved
            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.commuterExclusions?.isOfficeWorkArrangement).toBeUndefined();
            expect(policy?.pendingFields?.commuterExclusions).toBeFalsy();
            expect(policy?.errorFields?.commuterExclusions).toBeTruthy();
        });

        it('reverts to the previous arrangement on failure', async () => {
            // Given a workspace already set to office-based
            const fakePolicy = buildHomeAndOfficePolicy(true);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When switching it to no regular workplace fails
            mockFetch?.pause?.();
            setPolicyWorkArrangement(fakePolicy.id, false, true);
            await waitForBatchedUpdates();
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the arrangement the workspace was on is restored, not left on the failed value
            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.commuterExclusions?.isOfficeWorkArrangement).toBe(true);
            expect(policy?.errorFields?.commuterExclusions).toBeTruthy();
        });
    });

    describe('setPolicyCommuterExclusions', () => {
        it('switches to home and office with the chosen work arrangement in a single request', async () => {
            // Given a workspace on the fixed distance method
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 5, fixedDistanceUnit: 'mi'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the admin switches it to home and office as office-based and the request is still in flight
            mockFetch?.pause?.();
            setPolicyCommuterExclusions(fakePolicy.id, CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, undefined, undefined, fakePolicy.commuterExclusions, true);
            await waitForBatchedUpdates();

            // Then the method and the arrangement both show immediately, marked pending
            const optimisticPolicy = await getPolicy(fakePolicy.id);
            expect(optimisticPolicy?.commuterExclusions?.method).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
            expect(optimisticPolicy?.commuterExclusions?.isOfficeWorkArrangement).toBe(true);
            expect(optimisticPolicy?.pendingFields?.commuterExclusions).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // And the arrangement travels with SetPolicyCommuterExclusions instead of a second command
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_POLICY_COMMUTER_EXCLUSIONS, 1);
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_POLICY_WORK_ARRANGEMENT, 0);

            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_POLICY_COMMUTER_EXCLUSIONS).at(0)?.[1]?.body;
            if (!(body instanceof FormData)) {
                throw new Error('Expected SetPolicyCommuterExclusions request body to be FormData');
            }
            const params = Object.fromEntries(body);
            expect(params.commuterExclusionMethod).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
            expect(params.isOffice).toBe('true');
        });

        it('restores the previous method without leaving the new arrangement behind on failure', async () => {
            // Given a workspace on the fixed distance method that never had an arrangement
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 5, fixedDistanceUnit: 'mi'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When switching it to home and office as office-based fails
            mockFetch?.pause?.();
            setPolicyCommuterExclusions(fakePolicy.id, CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, undefined, undefined, fakePolicy.commuterExclusions, true);
            await waitForBatchedUpdates();
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the workspace is back on fixed distance with no arrangement it never saved
            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.commuterExclusions?.method).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE);
            expect(policy?.commuterExclusions?.isOfficeWorkArrangement).toBeUndefined();
            expect(policy?.errorFields?.commuterExclusions).toBeTruthy();
        });
    });

    describe('setPolicyCommuterExclusionsWeekdaysOnly', () => {
        it('turns weekdays only on optimistically and sends it in its own request', async () => {
            // Given a workspace on the home and office method that excludes commutes every day
            const fakePolicy = buildHomeAndOfficePolicy(true);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When the admin turns on weekdays only and the request is still in flight
            mockFetch?.pause?.();
            setPolicyCommuterExclusionsWeekdaysOnly(fakePolicy.id, true, undefined);
            await waitForBatchedUpdates();

            // Then the toggle shows on immediately, marked pending, without disturbing the rest of the setting
            const optimisticPolicy = await getPolicy(fakePolicy.id);
            expect(optimisticPolicy?.commuterExclusions?.isWeekdaysOnly).toBe(true);
            expect(optimisticPolicy?.commuterExclusions?.method).toBe(CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE);
            expect(optimisticPolicy?.commuterExclusions?.isOfficeWorkArrangement).toBe(true);
            expect(optimisticPolicy?.pendingFields?.commuterExclusions).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // And once the request lands the server got the new value and the pending state is cleared
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_POLICY_COMMUTER_EXCLUSIONS_WEEKDAYS_ONLY, 1);

            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_POLICY_COMMUTER_EXCLUSIONS_WEEKDAYS_ONLY).at(0)?.[1]?.body;
            if (!(body instanceof FormData)) {
                throw new Error('Expected SetPolicyCommuterExclusionsWeekdaysOnly request body to be FormData');
            }
            const params = Object.fromEntries(body);
            expect(params.policyID).toBe(fakePolicy.id);
            expect(params.isWeekdaysOnly).toBe('true');

            const settledPolicy = await getPolicy(fakePolicy.id);
            expect(settledPolicy?.commuterExclusions?.isWeekdaysOnly).toBe(true);
            expect(settledPolicy?.pendingFields?.commuterExclusions).toBeFalsy();
        });

        it('removes the value on failure when the workspace never had one', async () => {
            // Given a workspace that never set weekdays only, so there is no value to roll back to
            const fakePolicy = buildHomeAndOfficePolicy();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When turning it on fails
            mockFetch?.pause?.();
            setPolicyCommuterExclusionsWeekdaysOnly(fakePolicy.id, true, undefined);
            await waitForBatchedUpdates();
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the workspace is left without the value rather than keeping the one that never saved
            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.commuterExclusions?.isWeekdaysOnly).toBeUndefined();
            expect(policy?.pendingFields?.commuterExclusions).toBeFalsy();
            expect(policy?.errorFields?.commuterExclusions).toBeTruthy();
        });

        it('restores the previous value on failure', async () => {
            // Given a workspace that only excludes commutes on weekdays
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, isWeekdaysOnly: true},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When turning it off fails
            mockFetch?.pause?.();
            setPolicyCommuterExclusionsWeekdaysOnly(fakePolicy.id, false, true);
            await waitForBatchedUpdates();
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the toggle is back on, with the error shown
            const policy = await getPolicy(fakePolicy.id);
            expect(policy?.commuterExclusions?.isWeekdaysOnly).toBe(true);
            expect(policy?.errorFields?.commuterExclusions).toBeTruthy();
        });
    });
});
