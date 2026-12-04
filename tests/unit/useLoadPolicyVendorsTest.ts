import {act, renderHook, waitFor} from '@testing-library/react-native';

import useLoadPolicyVendors from '@hooks/useLoadPolicyVendors';

import type * as PolicyVendor from '@libs/actions/Policy/Vendor';
import {setForceOffline} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** A caller that resolves vendor names waits for the vendor list, so the loader must never leave it waiting on a read that failed or was cut off */

const POLICY_ID = 'load-policy-vendors-policy';
const ADMIN_EMAIL = 'admin@example.com';
const LOADING_STATE_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE}${POLICY_ID}` as const;

const mockOpenPolicyVendorsPage = jest.fn<void, [string]>();

jest.mock('@libs/actions/Policy/Vendor', () => ({
    ...jest.requireActual<typeof PolicyVendor>('@libs/actions/Policy/Vendor'),
    openPolicyVendorsPage: (policyID: string) => mockOpenPolicyVendorsPage(policyID),
}));

describe('useLoadPolicyVendors', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockOpenPolicyVendorsPage.mockClear();
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: 1});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
        });
    });

    it('sends one read for a caller that needs the vendors, and none for one that passes no policyID', async () => {
        // Given an admin, who can read the workspace's vendors

        // When a caller that needs the vendors and one that doesn't both render, and the first renders again
        const {rerender} = renderHook(() => useLoadPolicyVendors(POLICY_ID));
        renderHook(() => useLoadPolicyVendors(undefined));
        rerender({});

        // Then the read is sent once, for the caller that needs it
        await waitFor(() => {
            expect(mockOpenPolicyVendorsPage).toHaveBeenCalledWith(POLICY_ID);
        });
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledTimes(1);
    });

    it('reports a read that settled without loading as failed, and sends it again on a retry but not once it has loaded', async () => {
        // Given a caller whose read was sent and then failed
        const {result} = renderHook(() => useLoadPolicyVendors(POLICY_ID));
        await waitFor(() => {
            expect(mockOpenPolicyVendorsPage).toHaveBeenCalledTimes(1);
        });
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: true});
        await waitForBatchedUpdates();
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: false});
        await waitForBatchedUpdates();

        // Then the failure is reported, and the read isn't sent again on its own
        expect(result.current.hasFailedToLoadPolicyVendors).toBe(true);
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledTimes(1);

        // When the caller retries
        act(() => result.current.retryLoadPolicyVendors());

        // Then the read is sent again
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledTimes(2);

        // When a read completes and the caller retries again
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: false, hasOnceLoaded: true});
        await waitForBatchedUpdates();
        act(() => result.current.retryLoadPolicyVendors());

        // Then nothing more is sent, since the vendors have loaded
        expect(result.current.hasLoadedPolicyVendors).toBe(true);
        expect(result.current.hasFailedToLoadPolicyVendors).toBe(false);
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledTimes(2);
    });

    it("doesn't report a read that failed before it mounted, and sends its own", async () => {
        // Given a vendors read that failed earlier in the session, on another screen
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: false});

        // When a caller that needs the vendors mounts
        const {result} = renderHook(() => useLoadPolicyVendors(POLICY_ID));
        await waitFor(() => {
            expect(mockOpenPolicyVendorsPage).toHaveBeenCalledWith(POLICY_ID);
        });

        // Then the earlier failure isn't reported, since the caller's own read replaces it
        expect(result.current.hasFailedToLoadPolicyVendors).toBe(false);
    });

    it('sends the read again after a reconnect cut off the one in flight', async () => {
        // Given a caller whose read was sent but never answered before the connection dropped
        const {result} = renderHook(() => useLoadPolicyVendors(POLICY_ID));
        await waitFor(() => {
            expect(mockOpenPolicyVendorsPage).toHaveBeenCalledTimes(1);
        });
        await Onyx.merge(LOADING_STATE_KEY, {isLoading: true});
        act(() => setForceOffline(true));

        // When the connection comes back
        act(() => setForceOffline(false));

        // Then the read is sent again, since the one cut off never gets a response, and it isn't reported as failed meanwhile
        await waitFor(() => {
            expect(mockOpenPolicyVendorsPage).toHaveBeenCalledTimes(2);
        });
        expect(result.current.hasFailedToLoadPolicyVendors).toBe(false);
    });
});
