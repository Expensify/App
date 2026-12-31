import {init as initActiveClientManager} from '@libs/ActiveClientManager';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {AnyRequest} from '../../src/types/onyx/Request';

import * as PersistedRequests from '../../src/libs/actions/PersistedRequests';
// Importing the Report actions registers the handler for requests another tab finished
import {getExpectedOpenReportResultID, watchOpenReportResults} from '../../src/libs/actions/Report';
import waitForOpenReportCompletion from '../../src/libs/actions/Report/waitForOpenReportCompletion';
import ONYXKEYS from '../../src/ONYXKEYS';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Use the web leader logic, so this tab can be a follower
jest.mock('@libs/ActiveClientManager', () => jest.requireActual<Record<string, unknown>>('../../src/libs/ActiveClientManager/index.ts'));

const REPORT_ID = '1';
const LOADING_STATE_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}` as const;
const REPORT_ACTIONS_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const;
const LINKED_REPORT_ACTION_ID = '100';
const OTHER_REPORT_ACTION_ID = '200';
const CREATED = Date.now();

function buildReportAction(reportActionID: string) {
    return {reportActionID, actionName: 'ADDCOMMENT' as const, created: '2026-12-01 10:00:00.000'};
}

function getResultKey(resultID: string) {
    return `${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${resultID}` as const;
}

function buildOpenReportRequest(requestIndex: number, reportActionID?: string, resultID?: string): AnyRequest {
    if (!resultID) {
        return {command: 'OpenReport', data: {reportID: REPORT_ID, reportActionID}, requestIndex};
    }
    const successResult: OnyxUpdate<typeof ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT> = {onyxMethod: Onyx.METHOD.SET, key: getResultKey(resultID), value: {id: resultID, created: CREATED}};
    const failureResult: OnyxUpdate<typeof ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT> = {
        onyxMethod: Onyx.METHOD.SET,
        key: getResultKey(resultID),
        value: {id: resultID, created: CREATED, hasFailed: true},
    };
    return {command: 'OpenReport', data: {reportID: REPORT_ID, reportActionID}, requestIndex, responseStoredData: [successResult], failureData: [failureResult]};
}

/** Simulates the leader tab sending a request and clearing it from the ongoing request when it is done */
async function finishRequestByOtherTab(request: AnyRequest) {
    PersistedRequests.resetPendingWritesForTest();
    await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, request);
    await waitForBatchedUpdates();
    await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
    await waitForBatchedUpdates();
}

/** Simulates the leader tab sending a request that fails and putting it back in the queue to retry it */
async function rollBackRequestByOtherTab(request: AnyRequest) {
    PersistedRequests.resetPendingWritesForTest();
    await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, request);
    await waitForBatchedUpdates();
    await Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [{...request, isRollback: true}], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null});
    await waitForBatchedUpdates();
}

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

afterEach(() => {
    jest.restoreAllMocks();
});

beforeEach(async () => {
    PersistedRequests.clear();
    await Onyx.clear();
    await waitForBatchedUpdates();

    // Make this tab a follower: a newer tab is the leader and sends the queued requests
    initActiveClientManager();
    await waitForBatchedUpdates();
    const activeClients = await getOnyxValue(ONYXKEYS.ACTIVE_CLIENTS);
    await Onyx.set(ONYXKEYS.ACTIVE_CLIENTS, [...(activeClients ?? []), 'leader-tab']);
    await waitForBatchedUpdates();
});

describe('OpenReport finished in another tab', () => {
    it('settles a report this tab is waiting on', async () => {
        // Given this tab queued OpenReport, so the report is loading here
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader finishes it
        await finishRequestByOtherTab(buildOpenReportRequest(70));

        // Then this tab settles the report itself, since the leader's update never reaches it
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('leaves a report this tab is not loading untouched', async () => {
        // Given this tab never asked for the report

        // When another tab finishes an OpenReport for it
        await finishRequestByOtherTab(buildOpenReportRequest(71));

        // Then nothing is written, so other tabs don't get loading states for reports they never opened
        expect(await getOnyxValue(LOADING_STATE_KEY)).toBeUndefined();
    });

    it('waits for the linked message before settling', async () => {
        // Given this tab opened the report at a message it doesn't have yet
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader finishes and an unrelated action arrives first
        await finishRequestByOtherTab(buildOpenReportRequest(72, LINKED_REPORT_ACTION_ID));
        await Onyx.merge(REPORT_ACTIONS_KEY, {[OTHER_REPORT_ACTION_ID]: buildReportAction(OTHER_REPORT_ACTION_ID)});
        await waitForBatchedUpdates();

        // Then the report keeps loading, otherwise the list would jump to the end
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});

        // When the linked message arrives
        await Onyx.merge(REPORT_ACTIONS_KEY, {[LINKED_REPORT_ACTION_ID]: buildReportAction(LINKED_REPORT_ACTION_ID)});
        await waitForBatchedUpdates();

        // Then the report settles
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('settles once the leader records the result when the response leaves the linked message out', async () => {
        // Given this tab opened the report at a message the server won't return, for example because it was deleted
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader finishes the request and only unrelated actions arrive
        await finishRequestByOtherTab(buildOpenReportRequest(80, LINKED_REPORT_ACTION_ID, 'result-80'));
        await Onyx.merge(REPORT_ACTIONS_KEY, {[OTHER_REPORT_ACTION_ID]: buildReportAction(OTHER_REPORT_ACTION_ID)});
        await waitForBatchedUpdates();

        // Then the report keeps loading, because the leader hasn't recorded the result yet
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});

        // When the leader records the result after applying the response
        await Onyx.set(getResultKey('result-80'), {id: 'result-80', created: CREATED});
        await waitForBatchedUpdates();

        // Then the report settles instead of loading forever
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});

        // And the result is removed, since no other tab reads it, so the collection doesn't keep growing
        expect(await getOnyxValue(getResultKey('result-80'))).toBeUndefined();
    });

    it('settles when the request fails and the leader applies its failure data', async () => {
        // Given this tab opened the report at a linked message and the leader is sending that OpenReport
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        const request = buildOpenReportRequest(83, LINKED_REPORT_ACTION_ID, 'result-83');

        // When the request fails, so the leader applies only the failure data and no message ever arrives
        await finishRequestByOtherTab(request);
        await Onyx.update(request.failureData ?? []);
        await waitForBatchedUpdates();

        // Then the report stops loading like it does in the leader, without marking the actions as loaded, so retrying the link waits for the message
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false});
    });

    it('settles when the result reached this tab before the request cleared', async () => {
        // Given this tab opened the report at a linked message and the leader's result already synced here
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await Onyx.set(getResultKey('result-81'), {id: 'result-81', created: CREATED});
        await waitForBatchedUpdates();

        // When the cleared request reaches this tab afterwards
        await finishRequestByOtherTab(buildOpenReportRequest(81, LINKED_REPORT_ACTION_ID, 'result-81'));

        // Then the report settles right away
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('ignores the result of an earlier request for the same report', async () => {
        // Given an older request left its result behind for this report
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await Onyx.set(getResultKey('result-old'), {id: 'result-old', created: CREATED});
        await waitForBatchedUpdates();

        // When the leader clears this tab's request but hasn't recorded its result
        await finishRequestByOtherTab(buildOpenReportRequest(82, LINKED_REPORT_ACTION_ID, 'result-82'));

        // Then the report keeps loading, since the old result says nothing about this request
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});
    });

    it('settles on a failure even when an earlier request for the same report records its success afterwards', async () => {
        // Given this tab opened the report at a linked message twice, and the leader finished the first request while the second was still queued
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        const firstRequest = buildOpenReportRequest(86, LINKED_REPORT_ACTION_ID, 'result-86');
        const secondRequest = buildOpenReportRequest(87, LINKED_REPORT_ACTION_ID, 'result-87');
        PersistedRequests.save(secondRequest);
        await waitForBatchedUpdates();
        await finishRequestByOtherTab(firstRequest);
        PersistedRequests.resetPendingWritesForTest();
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, secondRequest);
        await waitForBatchedUpdates();

        // When the second request fails, then the first one's success lands with its response, both before this tab sees the second request clear
        await Onyx.update(secondRequest.failureData ?? []);
        await Onyx.update(firstRequest.responseStoredData ?? []);
        await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
        await waitForBatchedUpdates();

        // Then the report stops loading on the second request's failure, because the first one's success can't overwrite it
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false});
    });

    it('settles when the leader runs out of retries for a request it put back in the queue', async () => {
        // Given this tab opened the report at a linked message and the leader's OpenReport for it failed and went back in the queue
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        const request = buildOpenReportRequest(84, LINKED_REPORT_ACTION_ID, 'result-84');
        await rollBackRequestByOtherTab(request);

        // When the leader gives up, applies the failure data and drops the request without clearing the ongoing request again
        await Onyx.update(request.failureData ?? []);
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
        await waitForBatchedUpdates();

        // Then the report stops loading instead of staying on the skeleton
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false});
    });

    it('keeps loading while the leader retries a request without a linked message', async () => {
        // Given this tab opened the report without a linked message
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader's OpenReport fails and goes back in the queue to retry
        await rollBackRequestByOtherTab(buildOpenReportRequest(85));

        // Then the report keeps loading, since nothing has arrived yet
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});
    });

    it('waits for another queued OpenReport for the same report', async () => {
        // Given this tab queued a linked OpenReport while the leader sends its own for the same report
        const queuedRequest = buildOpenReportRequest(74, LINKED_REPORT_ACTION_ID);
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        PersistedRequests.save(queuedRequest);
        await waitForBatchedUpdates();

        // When the leader's request finishes first
        await finishRequestByOtherTab(buildOpenReportRequest(75));

        // Then the report keeps loading, because the queued request may need a message this tab doesn't have
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});

        // When the leader sends the queued request and its linked message arrives
        PersistedRequests.resetPendingWritesForTest();
        await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
        await waitForBatchedUpdates();
        await finishRequestByOtherTab(queuedRequest);
        await Onyx.merge(REPORT_ACTIONS_KEY, {[LINKED_REPORT_ACTION_ID]: buildReportAction(LINKED_REPORT_ACTION_ID)});
        await waitForBatchedUpdates();

        // Then the report settles
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('ignores its own stale copy of the finished request', async () => {
        // Given this tab still holds a copy of the OpenReport the leader is sending
        const finishedRequest = buildOpenReportRequest(76);
        jest.spyOn(PersistedRequests, 'getAllIncludingOngoing').mockReturnValue([finishedRequest]);
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader finishes it
        await finishRequestByOtherTab(finishedRequest);

        // Then the report settles, since the copy isn't another pending request
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });
});

describe('watchOpenReportResults', () => {
    it('removes results older than a day and keeps fresh ones', async () => {
        // Given results left behind two days ago, for example by a single tab that no other tab was waiting on, and one written just now
        const twoDaysAgo = Date.now() - 2 * 24 * 60 * 60 * 1000;
        await Onyx.set(getResultKey('result-1'), {id: 'result-1', created: twoDaysAgo});
        await Onyx.set(getResultKey('result-2'), {id: 'result-2', created: twoDaysAgo, hasFailed: true});
        const now = Date.now();
        await Onyx.set(getResultKey('result-3'), {id: 'result-3', created: now});
        await waitForBatchedUpdates();

        // When another tab starts and clears expired results
        const stopWatching = watchOpenReportResults();
        await waitForBatchedUpdates();
        stopWatching();

        // Then the old ones are gone, so the collection doesn't grow until sign out
        expect(await getOnyxValue(getResultKey('result-1'))).toBeUndefined();
        expect(await getOnyxValue(getResultKey('result-2'))).toBeUndefined();

        // And the fresh one stays, since a tab may still be waiting to read it
        expect(await getOnyxValue(getResultKey('result-3'))).toEqual({id: 'result-3', created: now});
    });

    it.each([
        {description: 'stored', hasFailed: undefined, expected: true},
        {description: 'failed', hasFailed: true, expected: false},
    ])('ends the wait for a $description response only once its own result is recorded', async ({hasFailed, expected}) => {
        // Given a jump that waits for its OpenReport after the startup cleanup already ran
        const stopWatching = watchOpenReportResults();
        await waitForBatchedUpdates();
        const onFinish = jest.fn();
        waitForOpenReportCompletion('result-1', new AbortController().signal).then(onFinish);

        // When the result of another OpenReport is recorded
        await Onyx.set(getResultKey('result-2'), {id: 'result-2', created: Date.now()});
        await waitForBatchedUpdates();

        // Then the jump keeps waiting, because its own page may not be stored yet
        expect(onFinish).not.toHaveBeenCalled();

        // When its own result is recorded
        await Onyx.set(getResultKey('result-1'), {id: 'result-1', created: Date.now(), ...(hasFailed && {hasFailed})});
        await waitForBatchedUpdates();
        stopWatching();

        // Then the wait ends and says whether the page was stored, because the chat fetches the page again after a failure
        expect(onFinish.mock.calls).toEqual([[expected]]);
    });
});

describe('getExpectedOpenReportResultID', () => {
    it('returns the result ID the leader will record', () => {
        // Given an OpenReport that records a result with its response
        const request = buildOpenReportRequest(1, LINKED_REPORT_ACTION_ID, 'result-1');

        // When reading the expected result ID
        const resultID = getExpectedOpenReportResultID(request);

        // Then it is the ID from the updates written with the response, so the follower can match the result the leader writes
        expect(resultID).toBe('result-1');
    });

    it('returns undefined when the updates written with the response have no OpenReport result', () => {
        // Given a request whose updates written with the response only update another key
        const request: AnyRequest = {
            command: 'OpenReport',
            data: {reportID: REPORT_ID},
            responseStoredData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.HAS_LOADED_APP, value: true}],
        };

        // When reading the expected result ID
        const resultID = getExpectedOpenReportResultID(request);

        // Then there is no ID, since the leader won't record a result for it
        expect(resultID).toBeUndefined();
    });

    it('returns undefined when the ID is not a string or there are no updates written with the response', () => {
        // Given one request whose result has a non-string ID and one with no updates written with the response at all
        const requestWithInvalidID: AnyRequest = {
            command: 'OpenReport',
            data: {reportID: REPORT_ID},
            responseStoredData: [{onyxMethod: Onyx.METHOD.SET, key: getResultKey('1'), value: {id: 1}}],
        };
        const requestWithoutFlushData = buildOpenReportRequest(1, LINKED_REPORT_ACTION_ID);

        // When reading the expected result ID for each
        const invalidResultID = getExpectedOpenReportResultID(requestWithInvalidID);
        const missingResultID = getExpectedOpenReportResultID(requestWithoutFlushData);

        // Then both are undefined, so the follower doesn't wait on a result it can't match
        expect(invalidResultID).toBeUndefined();
        expect(missingResultID).toBeUndefined();
    });
});
