import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import usePendingAccountMergeApprovals from '@hooks/usePendingAccountMergeApprovals';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {DomainAccountMergeRequest} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CURRENT_USER_ACCOUNT_ID = 1;

const createRequest = (requestID: string, targetDomainAccountID: number): DomainAccountMergeRequest => ({
    requestID,
    requesterAccountID: 2,
    sourceAccountID: 3,
    targetAccountID: 4,
    sourceDomainAccountID: 99,
    targetDomainAccountID,
    createdAt: '2026-11-20T00:00:00Z',
});

const setReviewableRequests = (domainAccountID: number, requests: Record<string, DomainAccountMergeRequest>) =>
    Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}${domainAccountID}`, requests);

// usePermissions reads betas from React context, so the hook must render inside the Onyx provider that supplies it.
function BetasWrapper({children}: {children: React.ReactNode}) {
    return React.createElement(OnyxListItemProvider, null, children);
}

const renderPendingApprovals = async () => {
    const hook = renderHook(() => usePendingAccountMergeApprovals(), {wrapper: BetasWrapper});
    await act(async () => {
        await waitForBatchedUpdates();
    });
    return hook;
};

describe('usePendingAccountMergeApprovals', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'tester@example.com'});
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await waitForBatchedUpdates();
    });

    it('returns an empty result when the merge beta is disabled', async () => {
        // Given a reviewable request but the merge beta turned off
        await Onyx.set(ONYXKEYS.BETAS, []);
        await setReviewableRequests(10, {request1: createRequest('request1', 10)});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then the beta gate hides every request so nothing is counted
        expect(result.current).toEqual({count: 0, domainAccountIDs: []});
    });

    it('counts the reviewable requests the backend sent for a domain', async () => {
        // Given a domain bucket with two reviewable requests from the backend
        await setReviewableRequests(10, {request1: createRequest('request1', 10), request2: createRequest('request2', 10)});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then both requests are counted and the domain is listed once for navigation indicators
        expect(result.current).toEqual({count: 2, domainAccountIDs: [10]});
    });

    it('excludes a request whose denial is in flight', async () => {
        // Given a domain bucket with one reviewable request that has a DELETE pending action from an in-flight denial
        await setReviewableRequests(10, {request1: createRequest('request1', 10)});
        // eslint-disable-next-line @typescript-eslint/naming-convention
        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}10`, {accountMergeRequest: {request1: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then the request being denied is not counted, so the indicator drops as soon as the admin denies it
        expect(result.current).toEqual({count: 0, domainAccountIDs: []});
    });

    it('counts requests across every domain bucket the backend sent', async () => {
        // Given reviewable requests the backend placed under two separate domain buckets
        await setReviewableRequests(10, {request1: createRequest('request1', 10)});
        await setReviewableRequests(20, {request2: createRequest('request2', 20)});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then both domains contribute to the count and list
        expect(result.current).toEqual({count: 2, domainAccountIDs: [10, 20]});
    });
});
