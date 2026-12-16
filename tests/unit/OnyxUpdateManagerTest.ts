import {isClientTheLeader} from '@libs/ActiveClientManager';
import {WRITE_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';
import * as SequentialQueue from '@libs/Network/SequentialQueue';

import type {AppActionsMock} from '@userActions/__mocks__/App';
import type {OnyxUpdatesMock} from '@userActions/__mocks__/OnyxUpdates';
import * as OnyxUpdateManager from '@userActions/OnyxUpdateManager';
import type {OnyxUpdateManagerUtilsMock} from '@userActions/OnyxUpdateManager/utils/__mocks__';
import type {ApplyUpdatesMock} from '@userActions/OnyxUpdateManager/utils/__mocks__/applyUpdates';
import type * as OnyxUpdatesImport from '@userActions/OnyxUpdates';
import * as PersistedRequests from '@userActions/PersistedRequests';

import CONST from '@src/CONST';
import applyOnyxUpdatesReliably from '@src/libs/actions/applyOnyxUpdatesReliably';
import {flushQueue} from '@src/libs/actions/QueuedOnyxUpdates';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxUpdatesFromServer} from '@src/types/onyx';
import type {AnyRequest} from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import OnyxUpdateMockUtils from '../utils/OnyxUpdateMockUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@userActions/OnyxUpdates');
jest.mock('@userActions/App');
jest.mock('@userActions/OnyxUpdateManager/utils');
jest.mock('@userActions/OnyxUpdateManager/utils/applyUpdates');

jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    default: () => ({
        didScreenTransitionEnd: true,
    }),
}));

jest.mock('@src/libs/SearchUIUtils', () => ({
    getSuggestedSearches: jest.fn().mockReturnValue({}),
}));

// The native impl hardcodes leadership, so mock it to reach the follower branches.
jest.mock('@libs/ActiveClientManager', () => ({
    isClientTheLeader: jest.fn(() => true),
    isReady: jest.fn(() => Promise.resolve()),
    init: jest.fn(),
    getLogTab: jest.fn(),
}));
const mockedIsClientTheLeader = jest.mocked(isClientTheLeader);

const OnyxUpdates = jest.requireMock<OnyxUpdatesMock<never>>('@userActions/OnyxUpdates');
const ActualOnyxUpdates = jest.requireActual<typeof OnyxUpdatesImport>('@userActions/OnyxUpdates');
const App = jest.requireMock<AppActionsMock>('@userActions/App');
const ApplyUpdates = jest.requireMock<ApplyUpdatesMock>('@userActions/OnyxUpdateManager/utils/applyUpdates');
const OnyxUpdateManagerUtils = jest.requireMock<OnyxUpdateManagerUtilsMock>('@userActions/OnyxUpdateManager/utils');

const update2: OnyxUpdatesFromServer<never> = OnyxUpdateMockUtils.createUpdate(2);
const pendingUpdateUpTo2 = OnyxUpdateMockUtils.createPendingUpdate(2);

const update3: OnyxUpdatesFromServer<never> = OnyxUpdateMockUtils.createUpdate(3);
const pendingUpdateUpTo3 = OnyxUpdateMockUtils.createPendingUpdate(3);
const offsetUpdate3 = OnyxUpdateMockUtils.createUpdate(3, undefined, 1);

const update4 = OnyxUpdateMockUtils.createUpdate(4);
const update5 = OnyxUpdateMockUtils.createUpdate(5);
const update6 = OnyxUpdateMockUtils.createUpdate(6);
const update7 = OnyxUpdateMockUtils.createUpdate(7);
const update8 = OnyxUpdateMockUtils.createUpdate(8);

const commentReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const;
const pendingComment = {comment1: {reportActionID: 'comment1', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}};
const sentComment = {comment1: {reportActionID: 'comment1'}};

// An AddComment response whose successData clears the pending flag. Only the client knows that data, so no catch-up carries it.
function createAddCommentUpdate(lastUpdateID: number, previousUpdateID: number) {
    const successData = [{onyxMethod: Onyx.METHOD.MERGE, key: commentReportActionsKey, value: {comment1: {pendingAction: null}}}];
    return {
        ...OnyxUpdateMockUtils.createUpdate(lastUpdateID, successData, previousUpdateID),
        response: {jsonCode: 200, previousUpdateID, lastUpdateID, onyxData: []},
    };
}

describe('OnyxUpdateManager', () => {
    let lastUpdateIDAppliedToClient = 1;
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });

        Onyx.connect({
            key: ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT,
            callback: (value) => (lastUpdateIDAppliedToClient = value ?? 1),
        });
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 1);
        OnyxUpdateManagerUtils.mockValues.beforeValidateAndApplyDeferredUpdates = undefined;
        ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
        App.mockValues.missingOnyxUpdatesToBeApplied = undefined;
        App.mockValues.missingOnyxUpdatesResponse = undefined;
        OnyxUpdateManager.resetDeferralLogicVariables();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should fetch missing Onyx updates once, defer updates and apply after missing updates', () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 6.
            expect(lastUpdateIDAppliedToClient).toBe(5);

            // OnyxUpdates.apply should have been called 4 times,
            //   - once for the fetched missing update (2)
            //   - three times for the deferred updates (3-5)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(4);

            // There are no gaps in the deferred updates, therefore only one call to getMissingOnyxUpdates should be triggered
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);

            // validateAndApplyDeferredUpdates should be called twice, once for the initial deferred updates and once for the remaining deferred updates with gaps.
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(1);

            // There should be only one call to applyUpdates. The call should contain all the deferred update,
            // since the locally applied updates have changed in the meantime.
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {3: update3, 4: update4, 5: update5});
        });
    });

    it('should only apply deferred updates that are newer than the last locally applied update (pending deferred updates)', async () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);
        OnyxUpdateManager.handleMissingOnyxUpdates(update6);

        OnyxUpdateManagerUtils.mockValues.beforeValidateAndApplyDeferredUpdates = async () => {
            // We manually update the lastUpdateIDAppliedToClient to 5, to simulate local updates being applied,
            // while we are waiting for the missing updates to be fetched.
            // Only the deferred updates after the lastUpdateIDAppliedToClient should be applied.
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 5);
            OnyxUpdateManagerUtils.mockValues.beforeValidateAndApplyDeferredUpdates = undefined;
        };

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 6.
            expect(lastUpdateIDAppliedToClient).toBe(6);

            // OnyxUpdates.apply should have been called 2 times,
            //   - twice for the fetched missing updates (2-3)
            //   - once for the deferred update (6)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(3);

            // There are no gaps in the deferred updates, therefore only one call to getMissingOnyxUpdates should be triggered
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);

            // validateAndApplyDeferredUpdates should be called twice, once for the initial deferred updates and once for the remaining deferred updates with gaps.
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(1);

            // Missing updates from 1 (last applied to client) to 3 (last "previousUpdateID" from first deferred update) should have been fetched from the server in the first and only call to getMissingOnyxUpdates
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(1, 1, 3);

            // There should be only one call to applyUpdates. The call should only contain the last deferred update,
            // since the locally applied updates have changed in the meantime.
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);

            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {6: update6});
        });
    });

    it('should re-fetch missing updates if the deferred updates have a gap', async () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);
        OnyxUpdateManager.handleMissingOnyxUpdates(update6);

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 6.
            expect(lastUpdateIDAppliedToClient).toBe(6);

            // OnyxUpdates.apply should have been called 5 times,
            //   - once for the first fetched missing update (2)
            //   - once for the second fetched missing update (4)
            //   - three times for the deferred updates (3, 5, 6)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(5);

            // Even though there is a gap in the deferred updates, we only want to fetch missing updates once per batch.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(2);
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(2);

            // validateAndApplyDeferredUpdates should be called twice, once for the initial deferred updates and once for the remaining deferred updates with gaps.
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(2);

            // There should be multiple calls getMissingOnyxUpdates and applyUpdates, since we detect a gap in the deferred updates.
            // The first call to getMissingOnyxUpdates should fetch updates from 1 (last applied to client) to 2 (last "previousUpdateID" from first deferred update) from the server.
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(1, 1, 2);

            // After the initial missing updates have been applied, the applicable updates (3) should be applied.
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {3: update3});

            // The second call to getMissingOnyxUpdates should fetch the missing updates from the gap in the deferred updates. 3-4
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(2, 3, 4);

            // After the gap in the deferred updates has been resolved, the remaining deferred updates (5, 6) should be applied.
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(2, {5: update5, 6: update6});
        });
    });

    it('should re-fetch missing deferred updates only once per batch', async () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);
        OnyxUpdateManager.handleMissingOnyxUpdates(update6);
        OnyxUpdateManager.handleMissingOnyxUpdates(update8);

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 6.
            expect(lastUpdateIDAppliedToClient).toBe(8);

            // OnyxUpdates.apply should have been called 7 times,
            //   - once for the first fetched missing update (2)
            //   - once for the second fetched missing update (5)
            //   - once for the third fetched missing update (7)
            //   - four times for the deferred updates (3, 4, 6, 8)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(7);

            // Even though there are multiple gaps in the deferred updates, we only want to fetch missing updates once per batch.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(2);
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(2);
            // validateAndApplyDeferredUpdates should be called twice, once for the initial deferred updates and once for the remaining deferred updates with gaps.
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(2);

            // After the initial missing updates have been applied, the applicable updates (3-4) should be applied.
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {3: update3, 4: update4});

            // The second call to getMissingOnyxUpdates should fetch the missing updates from the gap (4-7) in the deferred updates.
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(2, 4, 7);

            // After the gap in the deferred updates has been resolved, the remaining deferred updates (8) should be applied.
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(2, {8: update8});
        });
    });

    it('should not re-fetch missing updates if the lastUpdateIDFromClient has been updated', async () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);
        OnyxUpdateManager.handleMissingOnyxUpdates(update6);
        OnyxUpdateManager.handleMissingOnyxUpdates(update7);

        ApplyUpdates.mockValues.beforeApplyUpdates = async () => {
            // We manually update the lastUpdateIDAppliedToClient to 5, to simulate local updates being applied,
            // while the applicable updates have been applied.
            // When this happens, the OnyxUpdateManager should trigger another validation of the deferred updates,
            // without triggering another re-fetching of missing updates from the server.
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 5);
            ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
        };

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 6.
            expect(lastUpdateIDAppliedToClient).toBe(7);

            // OnyxUpdates.apply should have been called 4 times,
            //   - once for the first fetched missing update (2)
            //   - updates 3-5 are not fetched, because they are set externally
            //   - two times for the remaining deferred updates (6, 7)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(4);

            // Even though there are multiple gaps in the deferred updates, we only want to fetch missing updates once per batch.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);

            // validateAndApplyDeferredUpdates should be called once for the initial deferred updates
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(1);

            // Since there is a gap in the deferred updates, we need to run applyUpdates twice.
            // Once for the applicable updates (before the gap) and then for the remaining deferred updates.
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(2);

            // After the initial missing updates have been applied, the applicable updates (3) should be applied.
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {3: update3});

            // Since the lastUpdateIDAppliedToClient has changed to 5 in the meantime, we only need to apply the remaining deferred updates (6-7).
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(2, {6: update6, 7: update7});
        });
    });

    it('should re-fetch missing updates if the lastUpdateIDFromClient has increased, but there are still gaps after the locally applied update', async () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update7);

        ApplyUpdates.mockValues.beforeApplyUpdates = async () => {
            // We manually update the lastUpdateIDAppliedToClient to 4, to simulate local updates being applied,
            // while the applicable updates have been applied.
            // When this happens, the OnyxUpdateManager should trigger another validation of the deferred updates,
            // without triggering another re-fetching of missing updates from the server.
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 4);
            ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
        };

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 6.
            expect(lastUpdateIDAppliedToClient).toBe(7);

            // OnyxUpdates.apply should have been called 6 times,
            //   - once for the first fetched missing update (2)
            //   - updates 3-4 are not fetched, because they are set externally
            //   - three times for the second fetched missing updates (5-6)
            //   - once for the remaining deferred update (7)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(5);

            // Even though there are multiple gaps in the deferred updates, we only want to fetch missing updates once per batch.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(2);

            // validateAndApplyDeferredUpdates should be called twice, once for the initial deferred updates and once for the remaining deferred updates with gaps.
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(2);

            // Since there is a gap in the deferred updates, we need to run applyUpdates twice.
            // Once for the applicable updates (before the gap) and then for the remaining deferred updates.
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(2);

            // After the initial missing updates have been applied, the applicable updates (3) should be applied.
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {3: update3});

            // The second call to getMissingOnyxUpdates should fetch the missing updates from the gap in the deferred updates,
            // that are later than the locally applied update (4-6). (including the last locally applied update)
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(2, 4, 6);

            // Since the lastUpdateIDAppliedToClient has changed to 4 in the meantime, and we're fetching updates 5-6 we only need to apply the remaining deferred updates (7).
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(2, {7: update7});
        });
    });

    it('should only fetch missing updates that are not outdated (older than already locally applied update)', () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(offsetUpdate3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 4.
            expect(lastUpdateIDAppliedToClient).toBe(4);

            // OnyxUpdates.apply should have been called 2 times,
            //   - once for the first fetched missing update (2)
            //   - the offset update is omitted
            //   - three times for the deferred update (4)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(2);

            // validateAndApplyDeferredUpdates should be called once for the initial deferred updates
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(1);

            // There should be only one call to applyUpdates. The call should contain all the deferred update,
            // since the locally applied updates have changed in the meantime.
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {3: offsetUpdate3, 4: update4});

            // There are no gaps in the deferred updates, therefore only one call to getMissingOnyxUpdates should be triggered
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        });
    });

    it('should fetch a single pending update if `hasPendingOnyxUpdates flag is true`', () => {
        App.mockValues.missingOnyxUpdatesToBeApplied = [update2];

        OnyxUpdateManager.handleMissingOnyxUpdates(pendingUpdateUpTo2);

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all the pending update has been applied, the lastUpdateIDAppliedToClient should be 2.
            expect(lastUpdateIDAppliedToClient).toBe(2);

            // OnyxUpdates.apply should have been called 1 times,
            //   - once for the pending update (2)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(1);

            // validateAndApplyDeferredUpdates should be called once for the initial deferred updates
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(1);

            // There should be no call to applyUpdates, because there are no deferred updates
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(0);

            // There are no deferred updates, so this should only be called once for the pending update.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        });
    });

    it('should fetch multiple pending updates if `hasPendingOnyxUpdates flag is true`', () => {
        App.mockValues.missingOnyxUpdatesToBeApplied = [update2, update3];

        OnyxUpdateManager.handleMissingOnyxUpdates(pendingUpdateUpTo3);

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all the pending update has been applied, the lastUpdateIDAppliedToClient should be 3.
            expect(lastUpdateIDAppliedToClient).toBe(3);

            // OnyxUpdates.apply should have been called 2 times,
            //   - twice for the pending updates (2, 3)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(2);

            // validateAndApplyDeferredUpdates should be called once for the initial deferred updates
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(1);

            // There should be no call to applyUpdates, because there are no deferred updates
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(0);

            // There are no deferred updates, so this should only be called once for the pending update.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        });
    });

    it('should not re-fetch missing updates when a duplicate arrives while a fetch is already in flight', async () => {
        // Fire a duplicate mid-cycle, after the deferred queue is drained but while the fetch is still in flight, to simulate a concurrent Pusher update.
        ApplyUpdates.mockValues.beforeApplyUpdates = async () => {
            ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
            OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        };

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);

        return OnyxUpdateManager.queryPromise.then(() => {
            // The mid-cycle duplicate must be coalesced, not fire its own GetMissingOnyxMessages.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(2);
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(1, 1, 2);
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(2, 3, 4);
        });
    });

    it('should resume the SequentialQueue exactly once when a duplicate arrives while a fetch is already in flight', async () => {
        const unpauseSpy = jest.spyOn(SequentialQueue, 'unpause');

        // Fire a duplicate mid-cycle, after the deferred queue is drained but while the fetch is still in flight, to simulate a concurrent Pusher update.
        ApplyUpdates.mockValues.beforeApplyUpdates = async () => {
            ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
            OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        };

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);

        // queryPromise resolves on the first finalize, so drain microtasks first: a leaked second fetch would attach a second finalize and resume the queue again.
        return OnyxUpdateManager.queryPromise.then(waitForBatchedUpdates).then(() => {
            expect(unpauseSpy).toHaveBeenCalledTimes(1);
        });
    });

    it('should defer and later fetch a brand-new update that arrives while a fetch is already in flight', async () => {
        // Fire a brand-new (higher) update mid-cycle, after the deferred queue is drained but while the fetch is still in flight, to simulate a concurrent Pusher update.
        ApplyUpdates.mockValues.beforeApplyUpdates = async () => {
            ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
            OnyxUpdateManager.handleMissingOnyxUpdates(update7);
        };

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);

        return OnyxUpdateManager.queryPromise.then(() => {
            // The new update must not fire its own parallel GetMissingOnyxMessages, but must still be fetched in order and applied (client reaches 7).
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(3);
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(1, 1, 2);
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(2, 3, 4);
            expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(3, 5, 6);
            expect(lastUpdateIDAppliedToClient).toBe(7);
        });
    });

    it('should apply an update that arrives mid-reconnect instead of dropping it when the queue is finalized', async () => {
        // First-ever reliable update: the client has never applied one, so the gap-handler takes the full-reconnect branch.
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 0);

        const reconnectSpy = jest.spyOn(App, 'finalReconnectAppAfterActivatingReliableUpdates').mockImplementation(async () => {
            // The reconnect response advances the client to update 2.
            await OnyxUpdates.apply(update2);
            await waitForBatchedUpdates();

            // A concurrent Pusher update lands while the reconnect promise is still in flight (after the client advanced to 2, before finalize).
            OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        });

        OnyxUpdateManager.handleMissingOnyxUpdates(update2);

        return OnyxUpdateManager.queryPromise.then(() => {
            // The mid-reconnect update must be applied in order, not cleared away by finalizeUpdatesAndResumeQueue (client reaches 3).
            expect(lastUpdateIDAppliedToClient).toBe(3);

            // It is contiguous with the reconnect response, so it must not trigger a redundant GetMissingOnyxMessages.
            expect(App.getMissingOnyxUpdates).not.toHaveBeenCalled();

            reconnectSpy.mockRestore();
        });
    });

    it('should escalate to a single incremental ReconnectApp when the gap fetch returns no progress', async () => {
        // Simulate the production stall: the server answers the gap fetch with a 200 that carries no updates
        // and no lastUpdateID, so the client cannot advance no matter how often the fetch is repeated.
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
        const alertSpy = jest.spyOn(Log, 'alert');

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;

        // One useless answer is proof the server cannot close this gap: escalate right away to an
        // incremental ReconnectApp, fired from the stalled client update ID, and raise the alert that
        // makes stalled clients visible in production monitoring.
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledWith(1);
        expect(alertSpy).toHaveBeenCalledTimes(1);

        // A further gap push against the same client state must back off: no new fetch, no second reconnect.
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);
        await OnyxUpdateManager.queryPromise;
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);

        // When the ReconnectApp response advances the client (simulated directly here), the guard releases
        // and a fresh gap is fetched again.
        App.mockValues.missingOnyxUpdatesResponse = undefined;
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 5);

        OnyxUpdateManager.handleMissingOnyxUpdates(update7);
        await OnyxUpdateManager.queryPromise;
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(2);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);
    });

    it('should retry the gap fetch and escalate again after the back-off expires when the client still has not advanced', async () => {
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);

        // Within the back-off window a gap push from the same client state is skipped entirely.
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);
        await OnyxUpdateManager.queryPromise;
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);

        // One useless answer only proves the server could not serve the range at that moment, and the
        // escalated reconnect is not guaranteed to survive its retries. Once the back-off expires the
        // normal flow must fetch again, and a repeat stall must escalate again.
        const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => new Date().getTime() + 61000);
        OnyxUpdateManager.handleMissingOnyxUpdates(update7);
        await OnyxUpdateManager.queryPromise;
        dateNowSpy.mockRestore();

        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(2);
        expect(App.reconnectApp).toHaveBeenCalledTimes(2);
        expect(App.reconnectApp).toHaveBeenLastCalledWith(1);
    });

    it('should not escalate to ReconnectApp when the gap fetch advances the client', async () => {
        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;

        expect(lastUpdateIDAppliedToClient).toBe(3);
        expect(App.reconnectApp).not.toHaveBeenCalled();
    });

    it('should escalate when the fetch response is ahead of the client but the client did not move', async () => {
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, lastUpdateID: 2, onyxData: []};

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;

        expect(lastUpdateIDAppliedToClient).toBe(1);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledWith(1);
    });

    it('should escalate when a WRITE staged for the deferred flush sits above the fetch origin', async () => {
        // Given a WRITE staged for the deferred flush, which raises the pending marker above the persisted watermark
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 500,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: []},
        });
        await waitForBatchedUpdates();
        expect(ActualOnyxUpdates.getEffectiveLastUpdateID()).toBe(500);
        expect(ActualOnyxUpdates.getPersistedLastUpdateID()).toBe(1);

        // When a fetch fired from the persisted watermark (the push notification path) answers without applying anything
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
        OnyxUpdateManager.handleMissingOnyxUpdates(update3, 1);
        await OnyxUpdateManager.queryPromise;

        // Then the staged WRITE does not count as progress, because it never served the requested range
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledWith(1);

        await flushQueue();
        await waitForBatchedUpdates();
    });

    it('should not escalate, and should apply deferred updates after the flush, when the catch-up response is queued behind staged WRITE updates', async () => {
        // Given a WRITE staged for the deferred flush, so the persisted watermark (1) lags the pending marker (2)
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}]},
        });
        await waitForBatchedUpdates();

        // When the gap fetch answers with a response that covers the gap, which gets queued behind the staged WRITE
        // instead of advancing the persisted watermark right away
        const catchUpResponse = {jsonCode: 200, previousUpdateID: 2, lastUpdateID: 3, onyxData: []};
        App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
            await ActualOnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 2,
                lastUpdateID: 3,
                request: {command: 'GetMissingOnyxMessages', data: {updateIDFrom: 2, updateIDTo: 3}},
                response: catchUpResponse,
            });
            return catchUpResponse;
        });
        const alertSpy = jest.spyOn(Log, 'alert');
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);
        await OnyxUpdateManager.queryPromise;

        // Then the queued catch-up counts as progress: no stall alert and no needless ReconnectApp
        expect(alertSpy).not.toHaveBeenCalledWith(expect.stringContaining('GetMissingOnyxMessages did not advance the client'), expect.anything());
        expect(App.reconnectApp).not.toHaveBeenCalled();

        // Then the deferred update4 waits: applied now, it would land before the queued catch-up and be rewound by it
        expect(ApplyUpdates.applyUpdates).not.toHaveBeenCalled();

        // When the staged updates flush
        await flushQueue();
        await waitForBatchedUpdates();

        // Then update4 is applied after the catch-up instead of being dropped
        expect(ApplyUpdates.applyUpdates).toHaveBeenCalledWith({[update4.lastUpdateID]: update4});
        expect(lastUpdateIDAppliedToClient).toBe(4);
    });

    it('should still apply the successData of a held HTTPS update that the queued catch-up already covered', async () => {
        // Given an offline comment still marked as pending, and a WRITE staged for the deferred flush
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const;
        await Onyx.set(reportActionsKey, {comment1: {reportActionID: 'comment1', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}});
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: []},
        });
        await waitForBatchedUpdates();

        // Given the comment's own AddComment response arrives with a gap, so it is deferred. Its successData clears the
        // pending flag, which only the client knows about, so no server update carries it.
        const commentSuccessData = [{onyxMethod: Onyx.METHOD.MERGE, key: reportActionsKey, value: {comment1: {pendingAction: null}}}];
        const addCommentUpdate = {
            ...OnyxUpdateMockUtils.createUpdate(4, commentSuccessData, 3),
            response: {jsonCode: 200, previousUpdateID: 3, lastUpdateID: 4, onyxData: []},
        };

        // When the gap fetch's catch-up reaches past the deferred update and is queued behind the staged WRITE
        const catchUpResponse = {jsonCode: 200, previousUpdateID: 2, lastUpdateID: 5, onyxData: []};
        App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
            await ActualOnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 2,
                lastUpdateID: 5,
                request: {command: 'GetMissingOnyxMessages', data: {updateIDFrom: 2, updateIDTo: 3}},
                response: catchUpResponse,
            });
            return catchUpResponse;
        });
        OnyxUpdateManager.handleMissingOnyxUpdates(addCommentUpdate);
        await OnyxUpdateManager.queryPromise;

        // When the staged updates flush and the held update replays behind a watermark that already covers it
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the comment is no longer pending, because the request's successData still lands
        const reportActions = await getOnyxValue(reportActionsKey);
        expect(reportActions).toEqual({comment1: {reportActionID: 'comment1'}});
        expect(lastUpdateIDAppliedToClient).toBe(5);
    });

    it('should apply the successData of a deferred update only after the escalated ReconnectApp covers it', async () => {
        // Given a pending comment whose AddComment response arrives with a gap, so it is deferred
        await Onyx.set(commentReportActionsKey, pendingComment);
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};

        // When the gap fetch makes no progress, so the manager escalates to a ReconnectApp and clears the deferred updates
        OnyxUpdateManager.handleMissingOnyxUpdates(createAddCommentUpdate(3, 2));
        await OnyxUpdateManager.queryPromise;
        await waitForBatchedUpdates();

        // Then the comment stays pending, because successData must land after the server data the ReconnectApp brings
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(pendingComment);

        // When the ReconnectApp response moves the client past the deferred update
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 3);
        await waitForBatchedUpdates();

        // Then the request's successData lands and the comment is no longer pending
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(sentComment);
    });

    it('should apply the successData of an update that arrives during the stalled-fetch back-off once the client covers it', async () => {
        // Given a gap fetch that stalled and escalated, so further fetches from this client state back off
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;
        await Onyx.set(commentReportActionsKey, pendingComment);

        // When a pending comment's AddComment response arrives with a gap during the back-off, so it is never deferred
        OnyxUpdateManager.handleMissingOnyxUpdates(createAddCommentUpdate(5, 4));
        await OnyxUpdateManager.queryPromise;
        await waitForBatchedUpdates();

        // Then no new fetch runs and the comment stays pending until the server data arrives
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(pendingComment);

        // When the escalated ReconnectApp moves the client past that update
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 5);
        await waitForBatchedUpdates();

        // Then the request's successData lands and the comment is no longer pending
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(sentComment);
    });

    it('should apply the successData of a deferred update dropped between two gaps once the catch-up covers it', async () => {
        // Given a pending comment, and a first gap fetch that moves the client only to 2
        await Onyx.set(commentReportActionsKey, pendingComment);
        App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 2);
        });

        // When the comment's AddComment response (4, after the missing 3) and a later update (7, after the missing 6) are
        // deferred, so validation finds two gaps and keeps only the update after the last one
        OnyxUpdateManager.handleMissingOnyxUpdates(createAddCommentUpdate(4, 3));
        OnyxUpdateManager.handleMissingOnyxUpdates(update7);
        await OnyxUpdateManager.queryPromise;
        await waitForBatchedUpdates();

        // Then the second fetch covers both gaps, the comment's successData still lands, and the later update applies
        expect(App.getMissingOnyxUpdates).toHaveBeenNthCalledWith(2, 2, 6);
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(sentComment);
        expect(lastUpdateIDAppliedToClient).toBe(7);
    });

    it('should not apply held successData from a previous session after the user signs out', async () => {
        // Given a pending comment whose deferred AddComment response is held after a stalled fetch escalated
        await Onyx.set(commentReportActionsKey, pendingComment);
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
        OnyxUpdateManager.handleMissingOnyxUpdates(createAddCommentUpdate(3, 2));
        await OnyxUpdateManager.queryPromise;

        // When the user signs out, which clears the watermark, and the next session moves the watermark past the held update
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, null);
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 3);
        await waitForBatchedUpdates();

        // Then the previous session's successData is not written
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(pendingComment);
    });

    it('should store held request data without the server data, and remove it once applied', async () => {
        // Given a pending comment whose AddComment response arrives with a gap
        await Onyx.set(commentReportActionsKey, pendingComment);
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
        const addCommentUpdate = createAddCommentUpdate(3, 2);

        // When the gap fetch stalls and the deferred response is held for the escalated ReconnectApp
        OnyxUpdateManager.handleMissingOnyxUpdates(addCommentUpdate);
        await OnyxUpdateManager.queryPromise;
        await waitForBatchedUpdates();

        // Then the held request data is stored, so an app restart does not lose it. The server data is left out, because
        // the catch-up brings it back.
        const heldRequestData = await getOnyxValue(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA);
        expect(heldRequestData?.[3]?.request?.successData).toEqual(addCommentUpdate.request?.successData);
        expect(heldRequestData?.[3]?.response).toEqual({jsonCode: 200, previousUpdateID: 2, lastUpdateID: 3});

        // When the ReconnectApp response moves the client past it
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 3);
        await waitForBatchedUpdates();

        // Then the applied entry is gone from storage, so a later run does not apply it again
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA)).toEqual({});
    });

    it('should apply request data held by a previous app run once the client covers it', async () => {
        // Given a pending comment and its request data, stored by a previous app run that closed before the catch-up landed
        await Onyx.set(commentReportActionsKey, pendingComment);
        const {request, lastUpdateID, previousUpdateID, type} = createAddCommentUpdate(3, 2);
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA, {[lastUpdateID]: {type, lastUpdateID, previousUpdateID, request, response: {jsonCode: 200, previousUpdateID, lastUpdateID}}});

        // When the app starts again and the catch-up moves the client past the stored update
        jest.isolateModules(() => {
            // The reloaded module reads the same store, like a restarted app reads the same disk.
            jest.doMock('react-native-onyx', () => ({__esModule: true, default: Onyx}));
            require('@userActions/OnyxUpdateManager/utils/HeldRequestData');
        });
        await waitForBatchedUpdates();
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 3);
        await waitForBatchedUpdates();

        // Then the stored successData lands and the comment is no longer pending
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(sentComment);
    });

    it('should keep held request data whose apply fails and apply it when the client moves again', async () => {
        // Given a pending comment whose AddComment response is held after a stalled fetch escalated
        await Onyx.set(commentReportActionsKey, pendingComment);
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
        OnyxUpdateManager.handleMissingOnyxUpdates(createAddCommentUpdate(3, 2));
        await OnyxUpdateManager.queryPromise;
        await waitForBatchedUpdates();

        // When the catch-up moves the client past it, but applying the held request data fails, e.g. on a storage error
        ApplyUpdates.mockValues.beforeApplyUpdates = () => {
            ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
            return Promise.reject(new Error('Storage write failed'));
        };
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 3);
        await waitForBatchedUpdates();

        // Then the request data stays held and stored, so it is not lost
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(pendingComment);
        expect(Object.keys((await getOnyxValue(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA)) ?? {})).toEqual(['3']);

        // When the next catch-up moves the client again
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 4);
        await waitForBatchedUpdates();

        // Then the successData lands and the held entry is removed
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(sentComment);
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA)).toEqual({});
    });

    it('should apply held request data once when the client moves again while its apply is still running', async () => {
        // Given a held AddComment response whose apply does not finish until the test lets it
        await Onyx.set(commentReportActionsKey, pendingComment);
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
        OnyxUpdateManager.handleMissingOnyxUpdates(createAddCommentUpdate(3, 2));
        await OnyxUpdateManager.queryPromise;
        await waitForBatchedUpdates();
        let finishApply: () => void = () => {};
        ApplyUpdates.mockValues.beforeApplyUpdates = () =>
            new Promise<void>((resolve) => {
                finishApply = resolve;
            });
        ApplyUpdates.applyUpdates.mockClear();

        // When two catch-ups move the client past it before the first apply finishes
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 3);
        await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 4);
        await waitForBatchedUpdates();
        ApplyUpdates.mockValues.beforeApplyUpdates = undefined;
        finishApply();
        await waitForBatchedUpdates();

        // Then its request data is applied only once, and the held entry is removed after it
        expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(commentReportActionsKey)).toEqual(sentComment);
        expect(await getOnyxValue(ONYXKEYS.ONYX_UPDATES_HELD_REQUEST_DATA)).toEqual({});
    });

    it('should apply every held batch when two catch-ups queue behind the same staged WRITE flush', async () => {
        // Given a WRITE staged for the deferred flush
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}]},
        });
        await waitForBatchedUpdates();

        // When two gap fetches each get a catch-up queued behind it before the flush, holding back update4 and then update6
        const mockQueuedCatchUp = (previousUpdateID: number, lastUpdateID: number) => {
            const catchUpResponse = {jsonCode: 200, previousUpdateID, lastUpdateID, onyxData: []};
            App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
                await ActualOnyxUpdates.apply({
                    type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                    previousUpdateID,
                    lastUpdateID,
                    request: {command: 'GetMissingOnyxMessages', data: {updateIDFrom: previousUpdateID, updateIDTo: lastUpdateID}},
                    response: catchUpResponse,
                });
                return catchUpResponse;
            });
        };
        mockQueuedCatchUp(2, 3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);
        await OnyxUpdateManager.queryPromise;
        mockQueuedCatchUp(3, 5);
        OnyxUpdateManager.handleMissingOnyxUpdates(update6);
        await OnyxUpdateManager.queryPromise;
        expect(ApplyUpdates.applyUpdates).not.toHaveBeenCalled();

        // When the staged updates flush and both held batches replay
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the second batch waits for the first batch's cycle instead of joining it and being cleared when it finishes
        expect(ApplyUpdates.applyUpdates).toHaveBeenCalledWith({[update6.lastUpdateID]: update6});
        expect(lastUpdateIDAppliedToClient).toBe(6);
    });

    it('should apply the successData of a held WRITE response after a later catch-up covers its update', async () => {
        // Given a WRITE staged for the deferred flush
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}]},
        });
        await waitForBatchedUpdates();

        // Given an optimistic deletion that only the successData of the next WRITE response clears
        const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const;
        await Onyx.merge(reportActionsKey, {
            trackedExpenseAction: {reportActionID: 'trackedExpenseAction', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        });
        const heldWriteUpdate: OnyxUpdatesFromServer<typeof reportActionsKey> = {
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 3,
            lastUpdateID: 4,
            request: {
                command: WRITE_COMMANDS.ADD_TRACKED_EXPENSE_TO_POLICY,
                data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
                successData: [{onyxMethod: Onyx.METHOD.MERGE, key: reportActionsKey, value: {trackedExpenseAction: {pendingAction: null}}}],
            },
            response: {jsonCode: 200, previousUpdateID: 3, lastUpdateID: 4, onyxData: []},
        };
        const mockQueuedCatchUp = (previousUpdateID: number, lastUpdateID: number) => {
            const catchUpResponse = {jsonCode: 200, previousUpdateID, lastUpdateID, onyxData: []};
            App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
                await ActualOnyxUpdates.apply({
                    type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                    previousUpdateID,
                    lastUpdateID,
                    request: {command: 'GetMissingOnyxMessages', data: {updateIDFrom: previousUpdateID, updateIDTo: lastUpdateID}},
                    response: catchUpResponse,
                });
                return catchUpResponse;
            });
        };

        // When the WRITE response arrives behind a gap whose catch-up queues behind the staged WRITE, so the response is held back
        mockQueuedCatchUp(2, 3);
        OnyxUpdateManager.handleMissingOnyxUpdates(heldWriteUpdate);
        await OnyxUpdateManager.queryPromise;

        // When a later gap fetch covers the held response's update before the staged updates flush
        mockQueuedCatchUp(3, 5);
        OnyxUpdateManager.handleMissingOnyxUpdates(update6);
        await OnyxUpdateManager.queryPromise;
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the catch-up already brought the server data, but the request's successData still clears the deletion
        const reportActions = await getOnyxValue(reportActionsKey);
        expect(reportActions?.trackedExpenseAction?.pendingAction).toBeUndefined();
        expect(lastUpdateIDAppliedToClient).toBe(6);
    });

    it('should not pause the SequentialQueue after the flush when a queued pending-updates catch-up held nothing back', async () => {
        // Given a WRITE staged for the deferred flush
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}]},
        });
        await waitForBatchedUpdates();

        // When a pending-updates fetch gets its catch-up queued behind it, with no deferred updates to hold back
        const catchUpResponse = {jsonCode: 200, previousUpdateID: 2, lastUpdateID: 3, onyxData: []};
        App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
            await ActualOnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 2,
                lastUpdateID: 3,
                request: {command: 'GetMissingOnyxMessages', data: {updateIDFrom: 2, updateIDTo: 3}},
                response: catchUpResponse,
            });
            return catchUpResponse;
        });
        OnyxUpdateManager.handleMissingOnyxUpdates(pendingUpdateUpTo3);
        await OnyxUpdateManager.queryPromise;
        const pauseSpy = jest.spyOn(SequentialQueue, 'pause');

        // When the staged updates flush
        await flushQueue();
        await waitForBatchedUpdates();

        // Then no empty replay cycle pauses the queue again
        expect(pauseSpy).not.toHaveBeenCalled();
        expect(lastUpdateIDAppliedToClient).toBe(3);
    });

    it('should hold back deferred updates after a further gap when its catch-up is queued behind staged WRITE updates', async () => {
        // Given a WRITE staged for the deferred flush, so the persisted watermark (1) lags the pending marker (2)
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}]},
        });
        await waitForBatchedUpdates();

        // Given deferred update4 and update6, so after the first fetch closes the gap to 3 and update4 applies, validation finds a further gap to 5
        // When that second fetch gets its catch-up queued behind the staged WRITE instead of advancing the persisted watermark
        const firstFetch = App.getMissingOnyxUpdates.getMockImplementation();
        const catchUpResponse = {jsonCode: 200, previousUpdateID: 4, lastUpdateID: 5, onyxData: []};
        App.getMissingOnyxUpdates.mockImplementationOnce((updateIDFrom, updateIDTo) => firstFetch?.(updateIDFrom, updateIDTo) ?? Promise.resolve());
        App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
            await ActualOnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 4,
                lastUpdateID: 5,
                request: {command: 'GetMissingOnyxMessages', data: {updateIDFrom: 4, updateIDTo: 5}},
                response: catchUpResponse,
            });
            return catchUpResponse;
        });
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);
        OnyxUpdateManager.handleMissingOnyxUpdates(update6);
        await OnyxUpdateManager.queryPromise;

        // Then the second fetch was fired from 4 for the gap up to 5
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(2);
        expect(App.getMissingOnyxUpdates).toHaveBeenLastCalledWith(4, 5);

        // Then update6 waits: applied now, it would land before the queued catch-up and be rewound by it
        expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);
        expect(ApplyUpdates.applyUpdates).toHaveBeenCalledWith({[update4.lastUpdateID]: update4});

        // When the staged updates flush
        await flushQueue();
        await waitForBatchedUpdates();

        // Then update6 is applied after the catch-up instead of being dropped
        expect(ApplyUpdates.applyUpdates).toHaveBeenLastCalledWith({[update6.lastUpdateID]: update6});
        expect(lastUpdateIDAppliedToClient).toBe(6);
    });

    it('should drop the held deferred updates when the user signs out before the queued catch-up flushes', async () => {
        // Given a signed-in user with a WRITE staged for the deferred flush
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1});
        await ActualOnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            previousUpdateID: 1,
            lastUpdateID: 2,
            request: {command: 'AddComment', data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}},
            response: {jsonCode: 200, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}]},
        });
        await waitForBatchedUpdates();

        // When the gap fetch's catch-up is queued behind it, so the deferred update4 is held back until the flush
        const catchUpResponse = {jsonCode: 200, previousUpdateID: 2, lastUpdateID: 3, onyxData: []};
        App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
            await ActualOnyxUpdates.apply({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                previousUpdateID: 2,
                lastUpdateID: 3,
                request: {command: 'GetMissingOnyxMessages', data: {updateIDFrom: 2, updateIDTo: 3}},
                response: catchUpResponse,
            });
            return catchUpResponse;
        });
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);
        await OnyxUpdateManager.queryPromise;

        // When the user signs out before the flush, which then advances the cleared watermark back to the catch-up's ID
        await Onyx.clear();
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the previous session's update4 is not written into the cleared storage
        expect(ApplyUpdates.applyUpdates).not.toHaveBeenCalled();
    });

    it('should not escalate when the client advances through another path while the fetch is in flight', async () => {
        // The response itself reports no progress, but a contiguous update advanced the client mid-fetch,
        // so the next fetch fires from a new ID and the client can still catch up.
        App.getMissingOnyxUpdates.mockImplementationOnce(async () => {
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 2);
            return {jsonCode: 200, onyxData: []};
        });

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;

        expect(App.reconnectApp).not.toHaveBeenCalled();
    });

    it('should not escalate to ReconnectApp when the gap fetch fails', async () => {
        // A failed fetch proves nothing about the server's ability to serve the range, so it must neither
        // escalate nor latch the back-off: the next gap push retries the fetch as before.
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 407};

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;
        expect(App.reconnectApp).not.toHaveBeenCalled();
        const fetchCallsAfterFailure = App.getMissingOnyxUpdates.mock.calls.length;

        OnyxUpdateManager.handleMissingOnyxUpdates(update5);
        await OnyxUpdateManager.queryPromise;
        expect(App.getMissingOnyxUpdates.mock.calls.length).toBeGreaterThan(fetchCallsAfterFailure);
        expect(App.reconnectApp).not.toHaveBeenCalled();
    });

    it('should back off a pending-updates fetch that returns no progress', async () => {
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};

        OnyxUpdateManager.handleMissingOnyxUpdates(pendingUpdateUpTo2);
        await OnyxUpdateManager.queryPromise;
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);

        // The pending-updates branch fires the same fetch as the gap branch, so it must back off the same way.
        OnyxUpdateManager.handleMissingOnyxUpdates(pendingUpdateUpTo3);
        await OnyxUpdateManager.queryPromise;
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(App.reconnectApp).toHaveBeenCalledTimes(1);
    });

    it('should resume the SequentialQueue exactly once per backed-off gap push after escalating', async () => {
        // Escalation itself is asserted in the escalate test; here it is only the setup for the unpause check.
        App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};

        OnyxUpdateManager.handleMissingOnyxUpdates(update3);
        await OnyxUpdateManager.queryPromise;

        // The backed-off cycle must still finalize and resume the queue, or the app would freeze.
        const unpauseSpy = jest.spyOn(SequentialQueue, 'unpause');
        OnyxUpdateManager.handleMissingOnyxUpdates(update5);
        // queryPromise resolves on the first finalize, so drain microtasks first: a leaked second finalize
        // would resume the queue a second time and must get the chance to surface before the assertion.
        await OnyxUpdateManager.queryPromise;
        await waitForBatchedUpdates();
        expect(unpauseSpy).toHaveBeenCalledTimes(1);
    });

    // Driven through the real watchdog, so the import-time registration is covered too.
    describe('pause watchdog escalation', () => {
        beforeEach(() => {
            // Keep setImmediate real so Onyx batching still works under fake timers.
            jest.useFakeTimers({doNotFake: ['setImmediate', 'nextTick']});
        });

        afterEach(() => {
            SequentialQueue.resetQueue();
            mockedIsClientTheLeader.mockReturnValue(true);
            jest.useRealTimers();
        });

        const letTheWatchdogFire = async () => {
            SequentialQueue.pause();
            await jest.advanceTimersByTimeAsync(CONST.NETWORK.MAX_PAUSE_WATCHDOG_TIME_MS);
        };

        it('should fire an out-of-queue incremental ReconnectApp from the last applied update ID', async () => {
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 42);

            await letTheWatchdogFire();

            // Incremental, not full: the gap only needs closing from where the client stopped.
            expect(App.reconnectAppWithSideEffects).toHaveBeenCalledTimes(1);
            expect(App.reconnectAppWithSideEffects).toHaveBeenCalledWith(42);
            expect(SequentialQueue.isPaused()).toBe(false);
        });

        it('should skip the escalation when the client has never received an update ID, instead of firing a full ReconnectApp', async () => {
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT, 0);

            // At 0 the escalation would call reconnectAppWithSideEffects(0), which omits updateIDFrom and so pulls the
            // FULL app payload — applied outside the queue while WRITEs are still pending. handleMissingOnyxUpdates has
            // a dedicated flow for this state; the watchdog must not race it.
            await letTheWatchdogFire();

            expect(App.reconnectAppWithSideEffects).not.toHaveBeenCalled();
            expect(SequentialQueue.isPaused()).toBe(false);
        });

        it('should skip the escalation on a follower client, but still let the pause self-heal', async () => {
            mockedIsClientTheLeader.mockReturnValue(false);

            await letTheWatchdogFire();

            // A follower escalating would duplicate the leader's request.
            expect(App.reconnectAppWithSideEffects).not.toHaveBeenCalled();
            expect(SequentialQueue.isPaused()).toBe(false);
        });

        it('should skip the escalation while a stalled gap fetch is still inside its back-off window', async () => {
            // Latch the back-off half a window ago, so it is still open when the watchdog fires.
            App.mockValues.missingOnyxUpdatesResponse = {jsonCode: 200, onyxData: []};
            const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => new Date().getTime() + CONST.NETWORK.STALLED_UPDATES_FETCH_BACKOFF_TIME_MS / 2);
            OnyxUpdateManager.handleMissingOnyxUpdates(update3);
            await OnyxUpdateManager.queryPromise;
            dateNowSpy.mockRestore();
            expect(App.reconnectApp).toHaveBeenCalledTimes(1);

            await letTheWatchdogFire();

            // A client thrashing on GetMissingOnyxMessages must not get another reconnect.
            expect(App.reconnectAppWithSideEffects).not.toHaveBeenCalled();
            expect(SequentialQueue.isPaused()).toBe(false);
        });

        it('should latch the back-off so the escalated reconnect is not immediately followed by a gap fetch', async () => {
            await letTheWatchdogFire();
            expect(App.reconnectAppWithSideEffects).toHaveBeenCalledTimes(1);

            // Same client state, so it owns the window like the stalled-fetch escalation does.
            OnyxUpdateManager.handleMissingOnyxUpdates(update3);
            await OnyxUpdateManager.queryPromise;
            expect(App.getMissingOnyxUpdates).not.toHaveBeenCalled();
        });
    });

    it('should fetch a range covering an update whose apply failed once the next update arrives', async () => {
        // Given an update with no gap before it, so nothing would trigger a fetch on its own
        const failing: OnyxUpdatesFromServer<never> = OnyxUpdateMockUtils.createUpdate(2);

        // And its apply fails, leaving the watermark behind it
        OnyxUpdates.apply.mockImplementationOnce(() => Promise.reject(new Error('apply failed')));

        // When it is applied
        await expect(applyOnyxUpdatesReliably(failing, {shouldRunSync: true})).rejects.toThrow('apply failed');

        // Then the failure alone asks the server for nothing, because a range ending below it cannot recover it
        expect(App.getMissingOnyxUpdates).not.toHaveBeenCalled();

        // When the next update arrives against the held watermark
        await applyOnyxUpdatesReliably(OnyxUpdateMockUtils.createUpdate(3), {shouldRunSync: true});

        // Then the range fetched covers the update that failed
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        expect(App.getMissingOnyxUpdates).toHaveBeenCalledWith(1, 2);
    });

    describe('in-flight reconnect coverage', () => {
        const putReconnectOnTheWire = (data: {updateIDFrom?: number}) => {
            let landTheReconnect: () => void = () => {};
            const reconnectLanded = new Promise<void>((resolve) => {
                landTheReconnect = resolve;
            });
            jest.spyOn(PersistedRequests, 'getOngoingRequest').mockReturnValue({command: WRITE_COMMANDS.RECONNECT_APP, data} as AnyRequest);
            jest.spyOn(SequentialQueue, 'getCurrentRequest').mockReturnValue(reconnectLanded);
            return landTheReconnect;
        };

        it('should wait for an in-flight ReconnectApp that already covers the gap instead of asking for the same range again', async () => {
            // Given a reconnect on the wire asking from where the client stopped, whose flight nothing on the client records today.
            const landTheReconnect = putReconnectOnTheWire({updateIDFrom: 1});

            // When an update arrives whose predecessor falls inside the range that reconnect is already carrying.
            const cycle = OnyxUpdateManager.handleMissingOnyxUpdates(update3);
            await waitForBatchedUpdates();

            // Then nothing is asked for on top of it, because 97.8% of these fetches re-requested a range wholly inside the reconnect.
            expect(App.getMissingOnyxUpdates).not.toHaveBeenCalled();

            // When that reconnect lands without closing the hole.
            landTheReconnect();
            await cycle;

            // Then the range it left open is still fetched, which is what stops the suppression from swallowing a real gap.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledWith(1, 2);
        });

        it('should treat a full ReconnectApp on the wire as covering every gap, since it re-downloads everything', async () => {
            // Given a full reconnect on the wire, which carries no updateIDFrom and so cannot start above the client.
            const landTheReconnect = putReconnectOnTheWire({});

            // When a gap is detected. Reading "no updateIDFrom" as "covers nothing" would leave the app's widest catch-up double-fetching.
            const cycle = OnyxUpdateManager.handleMissingOnyxUpdates(update3);
            await waitForBatchedUpdates();

            // Then nothing is asked for on top of it.
            expect(App.getMissingOnyxUpdates).not.toHaveBeenCalled();

            landTheReconnect();
            await cycle;
        });

        it('should fall back to the normal fetch when the ongoing reconnect is a stale record with nothing on the wire', async () => {
            // Given a persisted ongoing reconnect restored on boot, naming a request that is no longer in flight.
            jest.spyOn(PersistedRequests, 'getOngoingRequest').mockReturnValue({command: WRITE_COMMANDS.RECONNECT_APP, data: {updateIDFrom: 1}} as AnyRequest);

            // When a gap is detected against it.
            await OnyxUpdateManager.handleMissingOnyxUpdates(update3);

            // Then it self-heals into a fetch rather than holding the queue paused until the watchdog.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledWith(1, 2);
        });

        it('should still fetch when the in-flight ReconnectApp starts ahead of the client, so a real hole is never jumped', async () => {
            // Given a reconnect on the wire asking from update 2 while the client is still at update 1.
            putReconnectOnTheWire({updateIDFrom: 2});

            // When a gap is detected. Its response cannot close a hole below its own updateIDFrom.
            await OnyxUpdateManager.handleMissingOnyxUpdates(update3);

            // Then the normal fetch still runs, instead of stranding the client one update short forever.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        });

        it('should still fetch when the request on the wire is not a reconnect, because no other command returns a range', async () => {
            // Given an ordinary WRITE on the wire, which brings no update range back.
            jest.spyOn(PersistedRequests, 'getOngoingRequest').mockReturnValue({command: WRITE_COMMANDS.ADD_COMMENT, data: {}} as AnyRequest);

            // When a gap is detected.
            await OnyxUpdateManager.handleMissingOnyxUpdates(update3);

            // Then the gap is closed the usual way.
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        });
    });

    it('should apply deferred updates after fetching pending updates', () => {
        App.mockValues.missingOnyxUpdatesToBeApplied = [update2, update3];

        OnyxUpdateManager.handleMissingOnyxUpdates(pendingUpdateUpTo3);
        OnyxUpdateManager.handleMissingOnyxUpdates(update4);

        return OnyxUpdateManager.queryPromise.then(() => {
            // After all missing and deferred updates have been applied, the lastUpdateIDAppliedToClient should be 4.
            expect(lastUpdateIDAppliedToClient).toBe(4);

            // OnyxUpdates.apply should have been called 3 times,
            //   - twice for the pending updates (2, 3)
            //   - once for the deferred update (4)
            expect(OnyxUpdates.apply).toHaveBeenCalledTimes(3);

            // validateAndApplyDeferredUpdates should be called once for the initial deferred updates
            // Unfortunately, we cannot easily count the calls of this function with Jest, since it recursively calls itself.
            // The intended assertion would look like this:
            // expect(OnyxUpdateManagerUtils.validateAndApplyDeferredUpdates).toHaveBeenCalledTimes(1);

            // There should be only one call to applyUpdates. The call should contain the deferred updates.
            expect(ApplyUpdates.applyUpdates).toHaveBeenCalledTimes(1);
            // eslint-disable-next-line @typescript-eslint/naming-convention
            expect(ApplyUpdates.applyUpdates).toHaveBeenNthCalledWith(1, {4: update4});

            // There are no gaps in the deferred updates, therefore only one call to getMissingOnyxUpdates should be triggered
            expect(App.getMissingOnyxUpdates).toHaveBeenCalledTimes(1);
        });
    });
});
