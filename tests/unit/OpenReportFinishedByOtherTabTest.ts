import {init as initActiveClientManager} from '@libs/ActiveClientManager';

import Onyx from 'react-native-onyx';

import type {AnyRequest} from '../../src/types/onyx/Request';

import * as PersistedRequests from '../../src/libs/actions/PersistedRequests';
// Importing the Report actions registers the handler for requests another tab finished
import '../../src/libs/actions/Report';
import ONYXKEYS from '../../src/ONYXKEYS';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Use the web leader logic, so this tab can be a follower that leaves the queue to another tab
jest.mock('@libs/ActiveClientManager', () => jest.requireActual<Record<string, unknown>>('../../src/libs/ActiveClientManager/index.ts'));

const REPORT_ID = '1';
const LOADING_STATE_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}` as const;

const REPORT_ACTIONS_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const;
const LINKED_REPORT_ACTION_ID = '100';
const OTHER_REPORT_ACTION_ID = '200';

function buildRequest(command: string, requestIndex: number, reportActionID?: string): AnyRequest {
    return {command, data: {reportID: REPORT_ID, reportActionID}, requestIndex};
}

function buildReportAction(reportActionID: string) {
    return {reportActionID, actionName: 'ADDCOMMENT' as const, created: '2026-12-01 10:00:00.000'};
}

/** Simulates the leader tab sending a request and then clearing it from the ongoing request when it is done */
async function finishRequestByOtherTab(request: AnyRequest) {
    PersistedRequests.resetPendingWritesForTest();
    await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, request);
    await waitForBatchedUpdates();
    await Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, null);
    await waitForBatchedUpdates();
}

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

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
    it('settles the loading state of a report this tab is still waiting on', async () => {
        // Given this tab queued OpenReport, so its RAM-only loading state says the report is loading
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader tab sends that OpenReport and finishes it, applying the response only in its own memory
        await finishRequestByOtherTab(buildRequest('OpenReport', 70));

        // Then this tab settles its own loading state the way the response would have, so the report stops loading
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('leaves a report this tab is not loading untouched', async () => {
        // Given this tab never opened the report, so it has no loading state for it

        // When another tab finishes an OpenReport for that report
        await finishRequestByOtherTab(buildRequest('OpenReport', 71));

        // Then no loading state is written, because a missing entry means this tab has not asked for the report yet
        expect(await getOnyxValue(LOADING_STATE_KEY)).toBeUndefined();
    });

    it('waits for the linked message to reach this tab before settling', async () => {
        // Given this tab opened the report at a message it doesn't have yet
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader finishes the OpenReport, but its response hasn't reached this tab's storage yet
        await finishRequestByOtherTab(buildRequest('OpenReport', 73, LINKED_REPORT_ACTION_ID));

        // Then the report keeps loading, because settling now would make the list treat the linked message as missing
        // and jump to the end of the report
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});

        // When the leader's response arrives with the report's actions
        await Onyx.merge(REPORT_ACTIONS_KEY, {[LINKED_REPORT_ACTION_ID]: buildReportAction(LINKED_REPORT_ACTION_ID)});
        await waitForBatchedUpdates();

        // Then the report settles
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('settles right away when the linked message is already in this tab', async () => {
        // Given this tab is loading the report and already has the linked message
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await Onyx.merge(REPORT_ACTIONS_KEY, {[LINKED_REPORT_ACTION_ID]: buildReportAction(LINKED_REPORT_ACTION_ID)});
        await waitForBatchedUpdates();

        // When the leader finishes the OpenReport
        await finishRequestByOtherTab(buildRequest('OpenReport', 74, LINKED_REPORT_ACTION_ID));

        // Then the report settles, since the list can already anchor to the message
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('settles when the response arrives without the linked message', async () => {
        // Given this tab opened the report at a message it doesn't have
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();
        await finishRequestByOtherTab(buildRequest('OpenReport', 75, LINKED_REPORT_ACTION_ID));

        // When the leader's response arrives but the linked message isn't in it, for example because it was deleted
        await Onyx.merge(REPORT_ACTIONS_KEY, {[OTHER_REPORT_ACTION_ID]: buildReportAction(OTHER_REPORT_ACTION_ID)});
        await waitForBatchedUpdates();

        // Then the report still settles, so the list can show the report and handle the missing message
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('ignores other commands', async () => {
        // Given this tab is waiting on the report
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When another tab finishes a different command for the same report
        await finishRequestByOtherTab(buildRequest('ReadNewestAction', 72));

        // Then the report keeps loading, since only an OpenReport response settles its initial load
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});
    });
});
