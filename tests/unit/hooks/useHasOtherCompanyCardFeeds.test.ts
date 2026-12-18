import {act, renderHook, waitFor} from '@testing-library/react-native';

import useHasOtherCompanyCardFeeds from '@hooks/useHasOtherCompanyCardFeeds';

import {getCardFeedWithDomainID} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyFeeds} from '@src/types/onyx/CardFeeds';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 777}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useFeedKeysWithAssignedCards', () => () => ({}));
jest.mock('@hooks/useCompanyCards', () => () => {
    throw new Error('Availability must not rebuild company cards');
});
jest.mock('@hooks/useCardFeedErrors', () => () => {
    throw new Error('Availability must not build connection indicators');
});

const policyID = 'WORKSPACE';
const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.CSV;
const feedKey = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}123` as const;
const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}123` as const;

describe('useHasOtherCompanyCardFeeds', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(domainKey, {accountID: 123, [`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0` as const]: 777});
        await Onyx.set(feedKey, {settings: {companyCards: {[feed]: {}}}});
        await waitForBatchedUpdates();
    });

    it('tracks unlinked CSV availability and excludes linked feeds regardless of policy casing', async () => {
        // Given an admin-visible CSV feed without loaded cards
        const {result} = renderHook(() => useHasOtherCompanyCardFeeds(policyID, undefined));
        await waitFor(() => expect(result.current).toBe(true));

        // When the feed is linked to this workspace
        await act(async () => Onyx.merge(feedKey, {settings: {companyCards: {[feed]: {linkedPolicyIDs: [policyID.toLowerCase()]}}}}));

        // Then the scalar subscription updates without building selector rows or company-card data
        await waitFor(() => expect(result.current).toBe(false));
    });

    it('excludes a feed already present in the supplied workspace feeds', async () => {
        // Given a visible feed already owned by the workspace without explicit linkage
        const companyFeeds = createMock<CompanyFeeds>({[getCardFeedWithDomainID(feed, 123)]: {feed, domainID: 123}});

        // When availability uses the table's existing company-card data
        const {result} = renderHook(() => useHasOtherCompanyCardFeeds(policyID, companyFeeds));
        await waitForBatchedUpdates();

        // Then it is not offered a second time as a feed from another workspace
        expect(result.current).toBe(false);
    });

    it('updates availability when domain-admin access is removed', async () => {
        // Given a linkable feed visible through domain-admin permissions
        const {result} = renderHook(() => useHasOtherCompanyCardFeeds(policyID, undefined));
        await waitFor(() => expect(result.current).toBe(true));

        // When the admin loses access to that domain
        await act(async () => Onyx.set(domainKey, {accountID: 123}));

        // Then the feed no longer enables linking
        await waitFor(() => expect(result.current).toBe(false));
    });
});
