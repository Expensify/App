import {apply as applyOnyxUpdatesFromServer} from '@libs/actions/OnyxUpdates';
import {buildPolicyDataLoadingStateOnyxData, clearPolicyDataLoadingState} from '@libs/actions/Policy/PolicyDataLoadingState';
import {READ_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** Callers wait on this state, so every answer to the read must settle it, and only a success may mark the data as loaded */

const POLICY_ID = 'policy-data-loading-state-policy';

const collectionKeys = [
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE,
] as const;

describe('PolicyDataLoadingState', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    describe('buildPolicyDataLoadingStateOnyxData', () => {
        const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}` as const;

        it.each([
            {answer: 'a success', jsonCode: CONST.JSON_CODE.SUCCESS, expectedLoadingState: {isLoading: false, hasOnceLoaded: true}},
            {answer: 'an error', jsonCode: CONST.JSON_CODE.EXP_ERROR, expectedLoadingState: {isLoading: false}},
            {answer: 'admin required, which skips failure data', jsonCode: CONST.JSON_CODE.ADMIN_REQUIRED, expectedLoadingState: {isLoading: false}},
        ])('settles the read when the server answers with $answer', async ({jsonCode, expectedLoadingState}) => {
            // Given a read on its way
            const {optimisticData, ...settleData} = buildPolicyDataLoadingStateOnyxData(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE, POLICY_ID);
            await Onyx.update(optimisticData);

            // When the server answers it
            await applyOnyxUpdatesFromServer({
                type: CONST.ONYX_UPDATE_TYPES.HTTPS,
                lastUpdateID: 0,
                previousUpdateID: 0,
                request: {command: READ_COMMANDS.GET_POLICY_CATEGORIES, data: {}, ...settleData},
                response: {jsonCode},
            });
            await waitForBatchedUpdates();

            // Then the read is no longer in flight, so callers stop waiting, and only a success marks the data as loaded
            expect(await getOnyxValue(loadingStateKey)).toEqual(expectedLoadingState);
        });
    });

    describe.each(collectionKeys)('clearPolicyDataLoadingState for %s', (collectionKey) => {
        const loadingStateKey = `${collectionKey}${POLICY_ID}` as const;

        it('forgets a read in flight, so it reads as neither in flight nor failed', async () => {
            // Given a read that was on its way when the connection dropped
            await Onyx.set(loadingStateKey, {isLoading: true});

            // When the reconnect clears it
            clearPolicyDataLoadingState(collectionKey, POLICY_ID);
            await waitForBatchedUpdates();

            // Then it reads as never sent, so the read is sent again and no error is shown for it
            expect((await getOnyxValue(loadingStateKey))?.isLoading).toBeUndefined();
        });

        it('keeps a success that landed before the clear', async () => {
            // Given a read whose success landed after the reconnect handler last rendered
            await Onyx.set(loadingStateKey, {isLoading: false, hasOnceLoaded: true});

            // When that handler clears the read
            clearPolicyDataLoadingState(collectionKey, POLICY_ID);
            await waitForBatchedUpdates();

            // Then the success still counts, so callers don't read the data again or wait for it
            expect((await getOnyxValue(loadingStateKey))?.hasOnceLoaded).toBe(true);
        });
    });
});
