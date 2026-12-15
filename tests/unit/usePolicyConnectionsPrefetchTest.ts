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

/** A fetch the disconnect cut off never settles, so it must not read as in flight to a screen that waits for the connection data */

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

    it('keeps a success from earlier in the session when the disconnect cuts off a later fetch', async () => {
        // Given connection data fetched in this session, and a later fetch that was on its way when the connection dropped
        await Onyx.set(FETCHED_FLAG_KEY, true);
        await Onyx.set(LOADING_STATE_KEY, {isLoading: true, hasOnceLoaded: true});
        await renderPrefetch();
        act(() => setForceOffline(true));

        // When the connection comes back
        act(() => setForceOffline(false));
        await waitForBatchedUpdates();

        // Then the cut-off fetch no longer reads as in flight, and the data fetched earlier still counts as loaded
        const loadingState = await getOnyxValue(LOADING_STATE_KEY);
        expect(loadingState?.isLoading).toBeUndefined();
        expect(loadingState?.hasOnceLoaded).toBe(true);
    });
});
