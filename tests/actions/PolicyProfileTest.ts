import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as Policy from '@src/libs/actions/Policy/Policy';
import {WRITE_COMMANDS} from '@src/libs/API/types';
import * as ReportUtils from '@src/libs/ReportUtils';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();
describe('actions/PolicyProfile', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('updateWorkspaceDescription', () => {
        it('Update workspace`s description', async () => {
            const fakePolicy = createRandomPolicy(0);

            const oldDescription = fakePolicy.description ?? '';
            const newDescription = 'Updated description';
            const parsedDescription = ReportUtils.getParsedComment(newDescription);
            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.updateWorkspaceDescription(fakePolicy.id, newDescription, oldDescription);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();

                        expect(policy?.description).toBe(parsedDescription);
                        expect(policy?.pendingFields?.description).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(policy?.errorFields?.description).toBeFalsy();
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.pendingFields?.description).toBeFalsy();

                        resolve();
                    },
                });
            });
        });

        it('should start the guided setup that completes the review task only when the description changes', async () => {
            // Given an invited admin who has no review task yet, so each save carries the guided setup that creates it completed
            const fakePolicy = createRandomPolicy(0);
            const description = 'Current description';
            const startGuidedSetup = jest.fn();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {...fakePolicy, description});

            // When the admin saves the description without changing it
            Policy.updateWorkspaceDescription(fakePolicy.id, description, description, {startGuidedSetup});
            await waitForBatchedUpdates();

            // Then no command is sent and the guided setup does not start, so the admin has not reviewed anything yet and the task stays open
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_WORKSPACE_DESCRIPTION, 0);
            expect(startGuidedSetup).not.toHaveBeenCalled();

            // When the admin saves a new description
            Policy.updateWorkspaceDescription(fakePolicy.id, 'Updated description', description, {startGuidedSetup});
            await waitForBatchedUpdates();

            // Then the command is sent and starts the guided setup once, so the task completes along with the change
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.UPDATE_WORKSPACE_DESCRIPTION, 1);
            expect(startGuidedSetup).toHaveBeenCalledTimes(1);
        });
    });
});
