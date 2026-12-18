import {renderHook} from '@testing-library/react-native';

import useOtherFeedsForFeedSelector from '@hooks/useOtherFeedsForFeedSelector';

import {getVisibleCompanyCardFeedsForSelector} from '@libs/CardFeedUtils';
import type * as CardFeedUtils from '@libs/CardFeedUtils';
import type {CardFeedForDisplay} from '@libs/CardFeedUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import React from 'react';

const currentPolicyID = 'policy_current';
const otherPolicyID = 'policy_other';

const mockDomainCollection = {
    [`${ONYXKEYS.COLLECTION.DOMAIN}999`]: {email: 'admin@acme.corp'},
};

const mockPolicyCollection = {
    // POLICY collection entries are keyed by uppercase policy IDs, matching how the hook indexes them.
    [`${ONYXKEYS.COLLECTION.POLICY}${otherPolicyID.toUpperCase()}`]: {name: 'Other workspace'},
};

type MockUseOnyxReturn = [unknown, {status?: string}];
type MockUseLocalizeReturn = {translate: (phrase: string) => string};
type MockUseThemeStylesReturn = {mr3: {marginRight: number}; cardIcon: Record<string, never>};
type MockUseCardFeedErrorsReturn = {shouldShowRbrForFeedNameWithDomainID: Record<string, boolean>};
type MockUseCompanyCardsReturn = {feedName?: string; companyCardFeeds: Record<string, {feed: string}>};
type MockUseCurrentUserPersonalDetailsReturn = {accountID: number};
type MockUseFeedKeysWithAssignedCardsReturn = Record<string, true> | undefined;

const mockUseOnyx = jest.fn<MockUseOnyxReturn, [key: string]>();
const mockUseCardFeedErrors = jest.fn<MockUseCardFeedErrorsReturn, []>();
const mockUseCompanyCardFeedIcons = jest.fn<Record<string, never>, []>();
const mockUseCompanyCards = jest.fn<MockUseCompanyCardsReturn, [{policyID: string}]>();
const mockUseCurrentUserPersonalDetails = jest.fn<MockUseCurrentUserPersonalDetailsReturn, []>();
const mockUseFeedKeysWithAssignedCards = jest.fn<MockUseFeedKeysWithAssignedCardsReturn, []>();
const mockUseLocalize = jest.fn<MockUseLocalizeReturn, []>();
const mockUseThemeIllustrations = jest.fn<Record<string, never>, []>();
const mockUseThemeStyles = jest.fn<MockUseThemeStylesReturn, []>();
const mockGetCardFeedIcon = jest.fn<string, []>();
const mockGetCardFeedWithDomainID = jest.fn<string, [feed: string, fundID: number]>();
const mockGetCustomOrFormattedFeedName = jest.fn<string, [translate: MockUseLocalizeReturn['translate'], feedName: string, customName?: string]>();
const mockGetPlaidInstitutionIconUrl = jest.fn<string | undefined, [feedName: string]>();

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string): MockUseOnyxReturn => mockUseOnyx(key),
}));

jest.mock('@libs/CardFeedUtils', () => ({
    ...jest.requireActual<typeof CardFeedUtils>('@libs/CardFeedUtils'),
    __esModule: true,
    getVisibleCompanyCardFeedsForSelector: jest.fn(),
}));

jest.mock('@libs/CardUtils', () => ({
    __esModule: true,
    getCardFeedIcon: (): string => mockGetCardFeedIcon(),
    getCardFeedWithDomainID: (feed: string, fundID: number): string => mockGetCardFeedWithDomainID(feed, fundID),
    getCustomOrFormattedFeedName: (translate: MockUseLocalizeReturn['translate'], feedName: string, customName?: string): string =>
        mockGetCustomOrFormattedFeedName(translate, feedName, customName),
    getPlaidInstitutionIconUrl: (feedName: string): string | undefined => mockGetPlaidInstitutionIconUrl(feedName),
}));

jest.mock('@components/Icon', () => ({
    __esModule: true,
    default: 'Icon',
}));

jest.mock('@components/PlaidCardFeedIcon', () => ({
    __esModule: true,
    default: 'PlaidCardFeedIcon',
}));

jest.mock('@hooks/useCompanyCards', () => ({
    __esModule: true,
    default: ({policyID}: {policyID: string}): MockUseCompanyCardsReturn => mockUseCompanyCards({policyID}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: (): MockUseCurrentUserPersonalDetailsReturn => mockUseCurrentUserPersonalDetails(),
}));

jest.mock('@hooks/useFeedKeysWithAssignedCards', () => ({
    __esModule: true,
    default: (): MockUseFeedKeysWithAssignedCardsReturn => mockUseFeedKeysWithAssignedCards(),
}));

jest.mock('@hooks/useCardFeedErrors', () => ({
    __esModule: true,
    default: (): MockUseCardFeedErrorsReturn => mockUseCardFeedErrors(),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: (): MockUseLocalizeReturn => mockUseLocalize(),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: (): MockUseThemeStylesReturn => mockUseThemeStyles(),
}));

jest.mock('@hooks/useThemeIllustrations', () => ({
    __esModule: true,
    default: (): Record<string, never> => mockUseThemeIllustrations(),
}));

jest.mock('@hooks/useCompanyCardIcons', () => ({
    __esModule: true,
    useCompanyCardFeedIcons: (): Record<string, never> => mockUseCompanyCardFeedIcons(),
}));

const mockGetVisibleCompanyCardFeedsForSelector = jest.mocked(getVisibleCompanyCardFeedsForSelector);

const mockVisibleFeeds = (feeds: Array<CardFeedForDisplay<CompanyCardFeedWithNumber>>): void => {
    mockGetVisibleCompanyCardFeedsForSelector.mockReturnValue(feeds);
};

describe('useOtherFeedsForFeedSelector', () => {
    beforeEach(() => {
        jest.clearAllMocks();

        mockUseOnyx.mockImplementation((key: string) => {
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [mockDomainCollection, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [mockPolicyCollection, {status: 'loaded'}];
            }
            return [undefined, {}];
        });

        mockUseLocalize.mockReturnValue({translate: (phrase: string) => phrase});
        mockUseThemeStyles.mockReturnValue({mr3: {marginRight: 12}, cardIcon: {}});
        mockUseThemeIllustrations.mockReturnValue({});
        mockUseCompanyCardFeedIcons.mockReturnValue({});
        mockUseCardFeedErrors.mockReturnValue({shouldShowRbrForFeedNameWithDomainID: {}});
        mockUseCompanyCards.mockReturnValue({feedName: undefined, companyCardFeeds: {}});
        mockUseCurrentUserPersonalDetails.mockReturnValue({accountID: 999});
        mockUseFeedKeysWithAssignedCards.mockReturnValue(undefined);
        mockGetCardFeedIcon.mockReturnValue('mock-icon');
        mockGetCardFeedWithDomainID.mockImplementation((feed: string, fundID: number) => `${feed}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${fundID}`);
        mockGetCustomOrFormattedFeedName.mockImplementation((translate: MockUseLocalizeReturn['translate'], feedName: string, customName?: string) => customName ?? translate(feedName));
        mockGetPlaidInstitutionIconUrl.mockReturnValue(undefined);
        mockVisibleFeeds([]);
    });

    it('should return an empty list when there are no visible feeds', () => {
        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        expect(result.current).toEqual([]);
    });

    it('should exclude feeds already linked to the current policy', () => {
        mockVisibleFeeds([
            {
                id: '999_oauth.chase.com',
                feed: 'oauth.chase.com',
                fundID: '999',
                name: 'Chase feed',
                linkedPolicyIDs: [currentPolicyID],
                country: 'US',
            },
        ]);

        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        expect(result.current).toHaveLength(0);
    });

    it('should exclude feeds already present in the active policy available list', () => {
        // Build the key the same way production does (`${feed}${separator}${fundID}`) via a computed property name,
        // which keeps the dotted feed key out of a string literal and avoids a naming-convention violation.
        const activePolicyFeedKey = `oauth.chase.com${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}999`;
        mockUseCompanyCards.mockReturnValue({feedName: undefined, companyCardFeeds: {[activePolicyFeedKey]: {feed: 'oauth.chase.com'}}});
        mockVisibleFeeds([
            {
                id: '999_oauth.chase.com',
                feed: 'oauth.chase.com',
                fundID: '999',
                name: 'Chase feed',
                linkedPolicyIDs: ['policy_unrelated'],
                country: 'US',
            },
        ]);

        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        expect(result.current).toHaveLength(0);
    });

    it('should include feeds that are not linked to the current policy', () => {
        mockVisibleFeeds([
            {
                id: '999_oauth.chase.com',
                feed: 'oauth.chase.com',
                fundID: '999',
                name: 'Chase feed',
                linkedPolicyIDs: ['policy_unrelated'],
                country: 'US',
            },
        ]);

        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        expect(result.current).toHaveLength(1);
        // Use toMatchObject so Jest does not deep-compare leftElement (React nodes use private fields and break toEqual).
        expect(result.current.at(0)).toMatchObject({
            value: '999_oauth.chase.com',
            selectionValue: `oauth.chase.com${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}999`,
            feed: 'oauth.chase.com',
            fundID: 999,
            country: 'US',
            // Stable, deduped key: feed.id is unique per feed (no per-policy composite).
            keyForList: '999_oauth.chase.com',
            isSelected: false,
        });
        expect(React.isValidElement(result.current.at(0)?.leftElement)).toBe(true);
    });

    it('should leave selectionValue undefined when the feed has no valid fundID', () => {
        // Given a feed whose fundID cannot be parsed, so there is no `${feed}${separator}${fundID}` key it could match in the available list
        mockVisibleFeeds([
            {
                id: '_oauth.chase.com',
                feed: 'oauth.chase.com',
                fundID: '',
                name: 'Chase feed',
                linkedPolicyIDs: ['policy_unrelated'],
            },
        ]);

        // When the hook builds the other-workspace rows
        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        // Then the row is still listed, but without a selection key, so the page falls back to the row value instead of a bogus `feed#NaN` key
        expect(result.current).toHaveLength(1);
        expect(result.current.at(0)?.selectionValue).toBeUndefined();
        expect(mockGetCardFeedWithDomainID).not.toHaveBeenCalled();
    });

    it('should set isSelected when feed id matches the selected feed from useCompanyCards', () => {
        const feedId = '999_oauth.chase.com';
        mockUseCompanyCards.mockReturnValue({feedName: feedId, companyCardFeeds: {}});
        mockVisibleFeeds([
            {
                id: feedId,
                feed: 'oauth.chase.com',
                fundID: '999',
                name: 'Chase feed',
                linkedPolicyIDs: ['policy_unrelated'],
            },
        ]);

        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        expect(result.current.at(0)?.isSelected).toBe(true);
    });

    it('surfaces RBR using the combined feed key rather than the selector row ID', () => {
        // Given an error keyed the same way as the derived feed error map
        const feedName = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE;
        const feedId = `999_${feedName}`;
        mockUseCardFeedErrors.mockReturnValue({
            shouldShowRbrForFeedNameWithDomainID: {[`${feedName}#999`]: true},
        });
        mockVisibleFeeds([
            {
                id: feedId,
                feed: feedName,
                fundID: '999',
                name: 'Chase feed',
                linkedPolicyIDs: ['policy_unrelated'],
            },
        ]);

        // When the feed is displayed under From other workspaces
        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        // Then the row retains its selector identity and displays the connection error
        expect(result.current.at(0)?.value).toBe(feedId);
        expect(result.current.at(0)).toMatchObject({
            brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR,
            canShowSeveralIndicators: true,
        });
    });

    it('should use the resolved subtitle before the linked workspace name', () => {
        // Given a resolved subtitle and a different linked workspace name
        const subtitle = 'Origin workspace';
        mockVisibleFeeds([
            {
                id: '999_visa',
                feed: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                fundID: '999',
                name: 'Visa feed',
                subtitle,
                linkedPolicyIDs: [otherPolicyID],
            },
        ]);

        // When the hook builds the selectable row
        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        // Then the subtitle is displayed without changing the feed's selection identifiers
        expect(result.current.at(0)).toMatchObject({
            alternateText: subtitle,
            value: '999_visa',
            selectionValue: `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}999`,
        });
    });

    it('should use linked policy name for alternateText when the subtitle is unavailable', () => {
        // Given a feed without a resolved subtitle but with a loaded linked workspace
        mockUseOnyx.mockImplementation((key: string) => {
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [{}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [mockPolicyCollection, {status: 'loaded'}];
            }
            return [undefined, {}];
        });

        mockVisibleFeeds([
            {
                id: '888_visa',
                feed: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                fundID: '888',
                name: 'Visa feed',
                linkedPolicyIDs: [otherPolicyID],
            },
        ]);

        // When the hook builds the selectable row
        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        // Then the linked workspace name remains the fallback
        expect(result.current.at(0)?.alternateText).toBe('Other workspace');
    });

    it.each([
        {linkedPolicyIDs: ['missing_policy'], expectedSubtitle: 'missing_policy'},
        {linkedPolicyIDs: undefined, expectedSubtitle: undefined},
    ])('preserves the final fallback for linkedPolicyIDs=$linkedPolicyIDs', ({linkedPolicyIDs, expectedSubtitle}) => {
        // Given no resolved subtitle and no loaded linked workspace name
        mockVisibleFeeds([
            {
                id: '999_cdf',
                feed: CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
                fundID: '999',
                name: 'Mastercard',
                linkedPolicyIDs,
            },
        ]);

        // When the hook builds the selectable row
        const {result} = renderHook(() => useOtherFeedsForFeedSelector(currentPolicyID));

        // Then it retains the linked ID fallback or leaves the subtitle blank when no identifying data exists
        expect(result.current).toHaveLength(1);
        expect(result.current.at(0)?.alternateText).toBe(expectedSubtitle);
    });
});
