import {getInsights} from '@libs/actions/Insights';
import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import {getCurrentActiveServerState} from '@libs/ApiUtils';
import {getAccountID} from '@libs/Network/NetworkStore';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsTagLevel} from '@src/types/onyx/InsightsDashboard';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/API', () => ({
    waitForWrites: jest.fn(() => Promise.resolve()),
    makeRequestWithSideEffects: jest.fn(() => Promise.resolve({jsonCode: 200})),
}));
jest.mock('@libs/ApiUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ApiUtils'),
    getCurrentActiveServerState: jest.fn(),
}));
jest.mock('@libs/Network/NetworkStore', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/Network/NetworkStore'),
    getAccountID: jest.fn(),
}));

const HASH = 5;
const REQUEST_TIME = 1_800_000_000_000;
const DASHBOARD_KEY = `${ONYXKEYS.COLLECTION.INSIGHTS}${CONST.INSIGHTS.DASHBOARD.SPEND}_${HASH}` as const;
const RESPONSE_TAG_LEVELS_KEY = `${ONYXKEYS.COLLECTION.INSIGHTS_TAG_LEVELS}${CONST.INSIGHTS.DASHBOARD.SPEND}_${HASH}` as const;
const INPUT_QUERY = 'groupBy:month policyID:A date:this-month';
const ONE_LEVEL: InsightsTagLevel[] = [{level: 1, names: ['Department']}];
const TWO_LEVELS: InsightsTagLevel[] = [...ONE_LEVEL, {level: 2, names: ['Project']}];
const SERVER_STATE = {activeServer: CONST.SERVER.PRODUCTION, isPinnedByEnvironment: false, isStagingIgnored: false, isQASelectable: false};

/** Builds a GetInsights response that lists the dashboard's tag levels */
function makeResponse(tagLevels: InsightsTagLevel[], jsonCode: number = CONST.JSON_CODE.SUCCESS) {
    return {jsonCode, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: DASHBOARD_KEY, value: {tagLevels}}]};
}

function requestSpendDashboard(requestID: string, isQuickSpendHistoryRefresh = false) {
    getInsights(CONST.INSIGHTS.DASHBOARD.SPEND, HASH, '{}', [], CONST.SEARCH.DATA_TYPES.EXPENSE, requestID, INPUT_QUERY, {isQuickSpendHistoryRefresh});
}

describe('actions/Insights', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(makeRequestWithSideEffects).mockReset();
        jest.mocked(waitForWrites).mockReturnValue(Promise.resolve());
        jest.mocked(getAccountID).mockReturnValue(1);
        jest.mocked(getCurrentActiveServerState).mockReturnValue(SERVER_STATE);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('stores the request ID, time and filters together with the tag levels its response listed', async () => {
        // Given a successful response that lists two tag levels, for a request sent at a known time
        jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate']});
        jest.setSystemTime(REQUEST_TIME);
        jest.mocked(makeRequestWithSideEffects).mockResolvedValue(makeResponse(TWO_LEVELS));

        // When the Spend dashboard is requested
        requestSpendDashboard('request1');
        await waitForBatchedUpdates();

        // Then the request and the levels from its own response are stored as one value
        expect(await getOnyxValue(RESPONSE_TAG_LEVELS_KEY)).toEqual({requestID: 'request1', requestedAt: REQUEST_TIME, inputQuery: INPUT_QUERY, tagLevels: TWO_LEVELS});
    });

    it('stores nothing for a failed request', async () => {
        // Given a backend error that still carries tag levels
        jest.mocked(makeRequestWithSideEffects).mockResolvedValue(makeResponse(TWO_LEVELS, 402));

        // When the Spend dashboard is requested
        requestSpendDashboard('request1');
        await waitForBatchedUpdates();

        // Then no levels are stored, since the response can't be trusted
        expect(await getOnyxValue(RESPONSE_TAG_LEVELS_KEY)).toBeUndefined();
    });

    it('serializes overlapping Spend requests for the same dashboard', async () => {
        // Given an in-flight request that returns older chart data and fewer tag levels
        let resolveOlder: (value: ReturnType<typeof makeResponse>) => void = () => {};
        jest.mocked(makeRequestWithSideEffects)
            .mockReturnValueOnce(
                new Promise((resolve) => {
                    resolveOlder = resolve;
                }),
            )
            .mockResolvedValueOnce(makeResponse(TWO_LEVELS));

        // When another refresh for the same filters starts before the first response arrives
        requestSpendDashboard('older');
        requestSpendDashboard('newer');
        await waitForBatchedUpdates();
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(1);
        resolveOlder(makeResponse(ONE_LEVEL));
        await waitForBatchedUpdates();

        // Then only the newer request can write last and its levels are stored
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(2);
        expect(makeRequestWithSideEffects).toHaveBeenLastCalledWith(expect.anything(), {jsonQuery: '{}'}, expect.anything());
        expect(await getOnyxValue(RESPONSE_TAG_LEVELS_KEY)).toEqual(expect.objectContaining({requestID: 'newer', tagLevels: TWO_LEVELS}));
    });

    it('waits for Spend to finish before requesting history and keeps charts usable if history fails', async () => {
        // Given the dashboard has cached data and a normal refresh in flight
        await Onyx.set(DASHBOARD_KEY, {hasResults: true});
        let resolveDashboard: (value: ReturnType<typeof makeResponse>) => void = () => {};
        jest.mocked(makeRequestWithSideEffects)
            .mockReturnValueOnce(
                new Promise((resolve) => {
                    resolveDashboard = resolve;
                }),
            )
            .mockResolvedValueOnce({jsonCode: 500});

        // When Average is requested twice before that response arrives
        requestSpendDashboard('dashboard');
        requestSpendDashboard('history', true);
        requestSpendDashboard('history-again', true);
        await waitForBatchedUpdates();
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(1);
        resolveDashboard(makeResponse(ONE_LEVEL));
        await waitForBatchedUpdates();

        // Then only one history refresh runs, and its error cannot replace the dashboard's data.
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(2);
        expect(makeRequestWithSideEffects).toHaveBeenLastCalledWith(
            expect.anything(),
            {jsonQuery: '{"shouldSaveSearchFilters":false}'},
            expect.objectContaining({failureData: [], optimisticData: []}),
        );
        expect(await getOnyxValue(DASHBOARD_KEY)).toEqual({hasResults: true});
        expect(await getOnyxValue(RESPONSE_TAG_LEVELS_KEY)).toEqual(expect.objectContaining({requestID: 'dashboard', tagLevels: ONE_LEVEL}));
    });

    it.each<[string, () => void]>([
        ['account', () => jest.mocked(getAccountID).mockReturnValue(2)],
        ['server', () => jest.mocked(getCurrentActiveServerState).mockReturnValue({...SERVER_STATE, activeServer: CONST.SERVER.STAGING})],
    ])('drops a queued Spend request if the active %s changes', async (_context, switchContext) => {
        // Given a dashboard request that must wait for the write queue
        let finishWrites = () => {};
        jest.mocked(waitForWrites).mockReturnValue(
            new Promise<void>((resolve) => {
                finishWrites = resolve;
            }),
        );
        requestSpendDashboard('dashboard');
        requestSpendDashboard('history', true);

        // When the user switches accounts or servers before the writes finish
        switchContext();
        finishWrites();
        await waitForBatchedUpdates();

        // Then neither request is sent to the new session.
        expect(makeRequestWithSideEffects).not.toHaveBeenCalled();
    });

    it('stores only the request ID when the response lists no tag levels', async () => {
        // Given a successful response for a dashboard that didn't ask for Top tags
        jest.mocked(makeRequestWithSideEffects).mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS, onyxData: []});

        // When the dashboard is requested
        requestSpendDashboard('request1');
        await waitForBatchedUpdates();

        // Then the request is recorded without levels, so nothing resets the selected level
        const stored = await getOnyxValue(RESPONSE_TAG_LEVELS_KEY);
        expect(stored?.requestID).toBe('request1');
        expect(stored?.tagLevels).toBeUndefined();
    });

    it('stores nothing when the request never gets a response', async () => {
        // Given a request the network rejects
        jest.mocked(makeRequestWithSideEffects).mockRejectedValue(new Error('offline'));

        // When the dashboard is requested
        requestSpendDashboard('request1');
        await waitForBatchedUpdates();

        // Then no levels are stored, since there is no response to trust
        expect(await getOnyxValue(RESPONSE_TAG_LEVELS_KEY)).toBeUndefined();
    });
    it('sends the Home request without waiting for pending writes', async () => {
        // Given pending writes that never finish
        jest.mocked(waitForWrites).mockReturnValue(new Promise(() => {}));
        jest.mocked(makeRequestWithSideEffects).mockResolvedValue(makeResponse(ONE_LEVEL));

        // When Home and the Spend dashboard request their charts
        getInsights(CONST.INSIGHTS.DASHBOARD.SPEND, HASH, '{"home":true}', [], CONST.SEARCH.DATA_TYPES.EXPENSE, 'home', INPUT_QUERY, {isHome: true});
        requestSpendDashboard('dashboard');
        await waitForBatchedUpdates();

        // Then only Home's request is sent, so Home's chart doesn't wait for OpenApp, and the dashboard's request still waits
        expect(makeRequestWithSideEffects).toHaveBeenCalledTimes(1);
        expect(makeRequestWithSideEffects).toHaveBeenCalledWith(expect.anything(), {jsonQuery: '{"home":true}'}, expect.anything());
    });
});
