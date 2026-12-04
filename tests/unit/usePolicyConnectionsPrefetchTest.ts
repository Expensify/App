import {act, renderHook, waitFor} from '@testing-library/react-native';

import usePolicyConnectionsPrefetch from '@hooks/usePolicyConnectionsPrefetch';

import type * as PolicyConnections from '@libs/actions/PolicyConnections';
import {setForceOffline} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** A caller that waits for the connection data must be able to tell a fetch on its way from one that failed or that the disconnect cut off */

const POLICY_ID = 'connections-prefetch-policy';
const FETCHED_FLAG_KEY = `${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${POLICY_ID}` as const;
const LOADING_STATE_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}` as const;
const POLICY = createMock<Policy>({id: POLICY_ID, type: CONST.POLICY.TYPE.CORPORATE, areConnectionsEnabled: true});

const mockOpenPolicyAccountingPage = jest.fn<void, [string]>();

jest.mock('@libs/actions/PolicyConnections', () => ({
    ...jest.requireActual<typeof PolicyConnections>('@libs/actions/PolicyConnections'),
    openPolicyAccountingPage: (policyID: string) => mockOpenPolicyAccountingPage(policyID),
}));

async function renderPrefetch() {
    const rendered = renderHook(() => usePolicyConnectionsPrefetch(POLICY, true));
    await waitForBatchedUpdates();
    return rendered;
}

describe('usePolicyConnectionsPrefetch', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockOpenPolicyAccountingPage.mockClear();
        await Onyx.clear();
        act(() => setForceOffline(false));
    });

    it('reports a fetch about to be sent and one in flight as loading, and one that succeeded as loaded', async () => {
        // Given a workspace whose connection data was never fetched

        // When a caller that needs it renders
        const {result} = await renderPrefetch();

        // Then the fetch is sent and reported as loading, including before its optimistic loading state lands
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
        expect(result.current.isLoading).toBe(true);

        // When its optimistic loading state lands
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: true});
        await waitForBatchedUpdates();

        // Then it still reads as loading
        expect(result.current.isLoading).toBe(true);

        // When the fetch succeeds
        await Onyx.merge(FETCHED_FLAG_KEY, true);
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: false, hasOnceLoaded: true});
        await waitForBatchedUpdates();

        // Then it's reported as loaded
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasLoaded).toBe(true);
        expect(result.current.hasFailed).toBe(false);
    });

    it('reports a fetch that failed while the caller waited, though an earlier session saved the data as fetched', async () => {
        // Given connection data an earlier session fetched, and a caller waiting on a fetch in this session
        await Onyx.set(FETCHED_FLAG_KEY, true);
        const {result} = await renderPrefetch();
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: true});
        await waitForBatchedUpdates();

        // When that fetch settles without succeeding
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: false});
        await waitForBatchedUpdates();

        // Then the failure is reported, since the saved flag says nothing about this session
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasFailed).toBe(true);
    });

    it("reports a failure from before the caller mounted as a fetch about to be sent, since the caller's own fetch replaces it", async () => {
        // Given a fetch that failed earlier in the session, which leaves the data marked as not fetched
        await Onyx.set(FETCHED_FLAG_KEY, false);
        await Onyx.set(LOADING_STATE_KEY, {isLoading: false});

        // When a caller renders
        const {result} = await renderPrefetch();

        // Then its own fetch is sent and reported as loading, so the caller doesn't flash an error before that fetch's loading state lands
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
        expect(result.current.isLoading).toBe(true);
        expect(result.current.hasFailed).toBe(false);
    });

    it("doesn't send the fetch on refetch for a caller that turned the prefetch off", async () => {
        // Given a caller that passes the prefetch off, such as for a role Auth won't serve the connection data to
        const {result} = renderHook(() => usePolicyConnectionsPrefetch(POLICY, false));
        await waitForBatchedUpdates();

        // When that caller retries
        act(() => result.current.refetch());

        // Then nothing is sent, since the retry would be rejected the same way
        expect(mockOpenPolicyAccountingPage).not.toHaveBeenCalled();
    });

    it("doesn't report a fetch as loading offline, since one the disconnect cut off never settles", async () => {
        // Given a fetch that looks in flight while the device is offline
        await Onyx.set(FETCHED_FLAG_KEY, true);
        await Onyx.set(LOADING_STATE_KEY, {isLoading: true});
        act(() => setForceOffline(true));

        // When a caller renders
        const {result} = await renderPrefetch();

        // Then nothing is reported as loading or failed, so a caller can use the cached data
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasFailed).toBe(false);
    });

    it('forgets a fetch the disconnect cut off, so it is sent again after reconnecting', async () => {
        // Given a fetch that was sent but never answered before the connection dropped
        await renderPrefetch();
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledTimes(1);
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: true});
        act(() => setForceOffline(true));

        // When the connection comes back
        act(() => setForceOffline(false));

        // Then the cut-off fetch no longer reads as in flight, and the fetch is sent again
        await waitFor(() => {
            expect(mockOpenPolicyAccountingPage).toHaveBeenCalledTimes(2);
        });
        expect((await getOnyxValue(LOADING_STATE_KEY))?.isLoading).toBeUndefined();
    });

    it("doesn't report a fetch the disconnect cut off as failed once the connection is back", async () => {
        // Given connection data an earlier session fetched, and a fetch in this session that was on its way when the connection dropped
        await Onyx.set(FETCHED_FLAG_KEY, true);
        await Onyx.set(LOADING_STATE_KEY, {isLoading: true});
        const {result} = await renderPrefetch();
        act(() => setForceOffline(true));

        // When the connection comes back
        act(() => setForceOffline(false));
        await waitForBatchedUpdates();

        // Then the cut-off fetch reads as never sent, so a caller isn't shown an error for a fetch that never got an answer
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasFailed).toBe(false);
    });

    it('keeps a success from earlier in the session when the disconnect cuts off a later fetch', async () => {
        // Given connection data fetched in this session, and a later fetch that was on its way when the connection dropped
        await Onyx.set(FETCHED_FLAG_KEY, true);
        await Onyx.set(LOADING_STATE_KEY, {isLoading: true, hasOnceLoaded: true});
        const {result} = await renderPrefetch();
        act(() => setForceOffline(true));

        // When the connection comes back
        act(() => setForceOffline(false));
        await waitForBatchedUpdates();

        // Then the cut-off fetch no longer reads as in flight, and the data fetched earlier still counts as loaded
        expect(result.current.isLoading).toBe(false);
        expect(result.current.hasLoaded).toBe(true);
    });
    it('sends the fetch on refetch even when the saved flag says the data was fetched', async () => {
        // Given connection data an earlier session fetched, so nothing is sent on render
        await Onyx.set(FETCHED_FLAG_KEY, true);
        const {result} = await renderPrefetch();
        expect(mockOpenPolicyAccountingPage).not.toHaveBeenCalled();

        // When a caller needs fresher data than the saved flag allows
        act(() => result.current.refetch());

        // Then the fetch is sent
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
    });
});
