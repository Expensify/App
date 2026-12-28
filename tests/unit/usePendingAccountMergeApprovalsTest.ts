import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import usePendingAccountMergeApprovals from '@hooks/usePendingAccountMergeApprovals';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain, DomainAccountMergeRequest} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const CURRENT_USER_ACCOUNT_ID = 1;

// Builds a domain the current user administers, unless isAdmin is false, so the hook's admin filter can be exercised.
const createDomain = (accountID: number, isAdmin = true): Domain => {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    const domain: Domain = {accountID, validated: true, email: `domain${accountID}@example.com`, domain_defaultSecurityGroupID: '0'};
    if (isAdmin) {
        Reflect.set(domain, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0`, CURRENT_USER_ACCOUNT_ID);
    }
    return domain;
};

const createRequest = (requestID: string, targetDomainAccountID: number): DomainAccountMergeRequest => ({
    requestID,
    requesterAccountID: 2,
    sourceAccountID: 3,
    targetAccountID: 4,
    sourceDomainAccountID: 99,
    targetDomainAccountID,
    createdAt: '2026-11-20T00:00:00Z',
});

const setDomain = (accountID: number, domain: Domain) => Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${accountID}`, domain);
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
        // Given an administered domain with a reviewable request but the merge beta turned off
        await Onyx.set(ONYXKEYS.BETAS, []);
        await setDomain(10, createDomain(10));
        await setReviewableRequests(10, {request1: createRequest('request1', 10)});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then the beta gate hides every request so nothing is counted
        expect(result.current).toEqual({count: 0, domainAccountIDs: []});
    });

    it('counts reviewable requests on an administered domain', async () => {
        // Given an administered domain with two reviewable requests
        await setDomain(10, createDomain(10));
        await setReviewableRequests(10, {request1: createRequest('request1', 10), request2: createRequest('request2', 10)});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then both requests are counted and the domain is listed once for navigation indicators
        expect(result.current).toEqual({count: 2, domainAccountIDs: [10]});
    });

    it('drops a cached request on a domain the user no longer administers', async () => {
        // Given a reviewable request still cached for a domain the current user is not an admin of
        await setDomain(10, createDomain(10, false));
        await setReviewableRequests(10, {request1: createRequest('request1', 10)});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then the admin filter clears the stale request so no indicator stays lit after access is lost
        expect(result.current).toEqual({count: 0, domainAccountIDs: []});
    });

    it('excludes a request whose denial is in flight', async () => {
        // Given an administered domain with one reviewable request that has a DELETE pending action from an in-flight denial
        await setDomain(10, createDomain(10));
        await setReviewableRequests(10, {request1: createRequest('request1', 10)});
        // eslint-disable-next-line @typescript-eslint/naming-convention
        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}10`, {accountMergeRequest: {request1: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then the request being denied is not counted, so the indicator drops as soon as the admin denies it
        expect(result.current).toEqual({count: 0, domainAccountIDs: []});
    });

    it('counts only administered domains when the cache mixes admin and non-admin entries', async () => {
        // Given one administered domain and one non-administered domain, each with a reviewable request
        await setDomain(10, createDomain(10));
        await setDomain(20, createDomain(20, false));
        await setReviewableRequests(10, {request1: createRequest('request1', 10)});
        await setReviewableRequests(20, {request2: createRequest('request2', 20)});
        await waitForBatchedUpdates();

        // When the hook renders
        const {result} = await renderPendingApprovals();

        // Then only the administered domain contributes to the count and list
        expect(result.current).toEqual({count: 1, domainAccountIDs: [10]});
    });
});
