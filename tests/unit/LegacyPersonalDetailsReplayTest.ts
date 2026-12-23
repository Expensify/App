import sendOrDeleteRequestsKeptOnSAMLSignOut from '@libs/actions/sendOrDeleteRequestsKeptOnSAMLSignOut';

import CONST from '@src/CONST';
import * as OnyxUpdates from '@src/libs/actions/OnyxUpdates';
import * as PersistedRequests from '@src/libs/actions/PersistedRequests';
import ONYXKEYS from '@src/ONYXKEYS';
import type {AnyRequest} from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// These tests only cover what is queued, so nothing should be sent
jest.mock('@libs/Network/SequentialQueue', () => ({flush: jest.fn()}));

const OPTIMISTIC_ID = 1;
const SETTLED_ID = 2;
const OPTIMISTIC_KEY = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${OPTIMISTIC_ID}` as const;
const SETTLED_KEY = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${SETTLED_ID}` as const;
const OPTIMISTIC_PERSON = {accountID: OPTIMISTIC_ID, login: 'new@example.com', isOptimisticPersonalDetail: true};
const SETTLED_PERSON = {accountID: SETTLED_ID, login: 'new@example.com'};

const LEGACY_UPDATE = {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.PERSONAL_DETAILS_LIST, value: {[OPTIMISTIC_ID]: null, [SETTLED_ID]: SETTLED_PERSON}};
const CONVERTED_UPDATE = {onyxMethod: Onyx.METHOD.MERGE_COLLECTION, key: ONYXKEYS.COLLECTION.PERSONAL_DETAILS, value: {[OPTIMISTIC_KEY]: null, [SETTLED_KEY]: SETTLED_PERSON}};
const OTHER_UPDATE = {onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.IS_LOADING_APP, value: false};

function buildLegacyRequest(requestIndex: number): AnyRequest {
    return {command: 'OpenReport', requestIndex, successData: [LEGACY_UPDATE, OTHER_UPDATE], failureData: [LEGACY_UPDATE], finallyData: [LEGACY_UPDATE]};
}

function buildConvertedRequest(requestIndex: number): AnyRequest {
    return {command: 'OpenReport', requestIndex, successData: [CONVERTED_UPDATE, OTHER_UPDATE], failureData: [CONVERTED_UPDATE], finallyData: [CONVERTED_UPDATE]};
}

describe('Replaying requests stored with the legacy personal details key', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS, initialKeyStates: {[ONYXKEYS.PERSISTED_REQUESTS]: [buildLegacyRequest(1)]}});
        await waitForBatchedUpdates();
    });

    it('converts requests that were queued before the app launched', async () => {
        // Given a request an older app version queued, and the person it added already moved to the collection
        await Onyx.merge(OPTIMISTIC_KEY, OPTIMISTIC_PERSON);
        const queuedRequest = PersistedRequests.getAll().at(0);

        // When the queue loads and the request's success data is applied
        expect(queuedRequest).toEqual(buildConvertedRequest(1));
        await Onyx.update(queuedRequest?.successData ?? []);
        await waitForBatchedUpdates();

        // Then the optimistic person is replaced by the real one, and nothing writes the old key again
        expect(await getOnyxValue(OPTIMISTIC_KEY)).toBeUndefined();
        expect(await getOnyxValue(SETTLED_KEY)).toEqual(SETTLED_PERSON);
        expect(await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST)).toBeUndefined();
    });

    it('converts requests queued by another tab that still runs an older version', async () => {
        // Given an empty queue
        await PersistedRequests.clear();

        // When another tab stores a request with the old key
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [buildLegacyRequest(2)]);
        await waitForBatchedUpdates();

        // Then this tab queues it with the collection key, because this tab may be the one that sends it
        expect(PersistedRequests.getAll()).toEqual([buildConvertedRequest(2)]);
    });

    it('converts the request that was being sent when the app closed', async () => {
        // Given no request being sent
        await PersistedRequests.clear();

        // When a stored ongoing request with the old key is loaded
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, buildLegacyRequest(3));
        await waitForBatchedUpdates();

        // Then it uses the collection key, because it is sent again from the start
        expect(PersistedRequests.getOngoingRequest()).toEqual(buildConvertedRequest(3));
    });

    it('converts requests set aside during a SAML sign-out', async () => {
        // Given a request an older app version set aside when the session ended
        await PersistedRequests.clear();

        // When the same account signs in again
        await sendOrDeleteRequestsKeptOnSAMLSignOut({accountID: SETTLED_ID, requests: [buildLegacyRequest(4)]}, SETTLED_ID);
        await waitForBatchedUpdates();

        // Then the request goes back to the queue with the collection key
        expect(PersistedRequests.getAll()).toEqual([buildConvertedRequest(4)]);
    });

    it('converts the request inside a stored response', async () => {
        // Given an optimistic person, and a response an older app version stored while it waited for missing updates
        await Onyx.merge(OPTIMISTIC_KEY, OPTIMISTIC_PERSON);

        // When that response is applied
        await OnyxUpdates.apply({
            type: CONST.ONYX_UPDATE_TYPES.HTTPS,
            lastUpdateID: 0,
            previousUpdateID: 0,
            request: buildLegacyRequest(5),
            response: {jsonCode: CONST.JSON_CODE.SUCCESS, onyxData: []},
        });
        await waitForBatchedUpdates();

        // Then the optimistic person is removed from the collection and the old key stays empty
        expect(await getOnyxValue(OPTIMISTIC_KEY)).toBeUndefined();
        expect(await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST)).toBeUndefined();
    });
});
