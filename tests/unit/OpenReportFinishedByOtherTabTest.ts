import {init as initActiveClientManager} from '@libs/ActiveClientManager';

import Onyx from 'react-native-onyx';

import type {AnyRequest} from '../../src/types/onyx/Request';

import * as PersistedRequests from '../../src/libs/actions/PersistedRequests';
// Importing the Report actions registers the handler for requests another tab finished
import '../../src/libs/actions/Report';
import ONYXKEYS from '../../src/ONYXKEYS';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Use the web leader logic, so this tab can be a follower
jest.mock('@libs/ActiveClientManager', () => jest.requireActual<Record<string, unknown>>('../../src/libs/ActiveClientManager/index.ts'));

const REPORT_ID = '1';
const LOADING_STATE_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}` as const;
const REPORT_ACTIONS_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const;
const LINKED_REPORT_ACTION_ID = '100';

function buildOpenReportRequest(requestIndex: number, reportActionID?: string): AnyRequest {
    return {command: 'OpenReport', data: {reportID: REPORT_ID, reportActionID}, requestIndex};
}

/** Simulates the leader tab sending a request and clearing it from the ongoing request when it is done */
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
    it('settles a report this tab is waiting on', async () => {
        // Given this tab queued OpenReport, so its RAM-only loading state says loading
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader tab finishes that OpenReport
        await finishRequestByOtherTab(buildOpenReportRequest(70));

        // Then this tab settles its loading state itself, since the leader's update never reaches it
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });

    it('leaves a report this tab is not loading untouched', async () => {
        // Given this tab has no loading state for the report

        // When another tab finishes an OpenReport for it
        await finishRequestByOtherTab(buildOpenReportRequest(71));

        // Then nothing is written, because a missing entry means this tab hasn't asked for the report
        expect(await getOnyxValue(LOADING_STATE_KEY)).toBeUndefined();
    });

    it('waits for the linked message before settling', async () => {
        // Given this tab opened the report at a message it doesn't have yet
        await Onyx.merge(LOADING_STATE_KEY, {isLoadingInitialReportActions: true});
        await waitForBatchedUpdates();

        // When the leader finishes the OpenReport before its response reaches this tab
        await finishRequestByOtherTab(buildOpenReportRequest(72, LINKED_REPORT_ACTION_ID));

        // Then the report keeps loading, otherwise the list would treat the message as missing and jump to the end
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: true});

        // When the response arrives with the linked message
        await Onyx.merge(REPORT_ACTIONS_KEY, {[LINKED_REPORT_ACTION_ID]: {reportActionID: LINKED_REPORT_ACTION_ID, actionName: 'ADDCOMMENT', created: '2026-12-01 10:00:00.000'}});
        await waitForBatchedUpdates();

        // Then the report settles
        expect(await getOnyxValue(LOADING_STATE_KEY)).toEqual({isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
    });
});
