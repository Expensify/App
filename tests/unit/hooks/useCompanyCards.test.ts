/* eslint-disable @typescript-eslint/naming-convention */
import {renderHook} from '@testing-library/react-native';

import useCardFeeds from '@hooks/useCardFeeds';
import useCardsList from '@hooks/useCardsList';
import useCompanyCards from '@hooks/useCompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card} from '@src/types/onyx';
import type {CombinedCardFeed, CompanyCardFeed, CompanyCardFeedWithDomainID} from '@src/types/onyx/CardFeeds';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const mockPolicyID = '123456';
const workspaceAccountID = 11111111;
const domainID = 22222222;

// Custom feed (VCF) without accountList
const mockCustomFeed: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#${workspaceAccountID}` as CompanyCardFeedWithDomainID;

// OAuth feed (Chase) with accountList
const mockOAuthFeed: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#${domainID}` as CompanyCardFeedWithDomainID;

// Plaid feed
// @ts-expect-error -- Plaid provider feed IDs are runtime values outside the static bank-name union.
const mockPlaidFeed: CompanyCardFeedWithDomainID = `plaid.ins_123#${workspaceAccountID}`;

const mockCustomFeedData = {
    [mockCustomFeed]: {
        liabilityType: 'personal',
        pending: false,
        domainID: workspaceAccountID,
        customFeedName: 'Custom VCF feed',
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA as CompanyCardFeed,
    },
};

const mockOAuthFeedData = {
    [mockOAuthFeed]: {
        liabilityType: 'corporate',
        pending: false,
        domainID,
        customFeedName: 'Chase cards',
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE as CompanyCardFeed,

        // OAuth feeds have accountList from oAuthAccountDetails
        accountList: ['CREDIT CARD...6607', 'CREDIT CARD...5501'],
        credentials: 'xxxxx',
        expiration: 1730998958,
    },
};

const mockPlaidFeedDetails: CombinedCardFeed = {
    liabilityType: 'corporate',
    pending: false,
    domainID: workspaceAccountID,
    customFeedName: 'Plaid Bank cards',
    // @ts-expect-error -- This bare runtime Plaid provider ID is outside the current static feed union.
    feed: 'plaid.ins_123',
    accountList: ['Plaid Checking 0000', 'Plaid Credit Card 3333'],
    credentials: 'xxxxx',
    expiration: 1730998958,
};

const mockPlaidFeedData: NonNullable<ReturnType<typeof useCardFeeds>[0]> = {
    [mockPlaidFeed]: mockPlaidFeedDetails,
};

const mockCardsList: NonNullable<ReturnType<typeof useCardsList>[0]> = {
    '21570652': {
        cardID: 21570652,
        accountID: 18439984,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
        cardName: 'card1',
        domainName: 'expensify-policy://123456',
        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
        lastFourPAN: '1234',
        lastScrape: '',
        lastScrapeResult: 200,
        lastUpdated: '',
        scrapeMinDate: '2024-09-01',
        state: 3,
    },
};
mockCardsList.cardList = {card1: 'card1', card2: 'card2'};

const createCardsList = (cardList: Record<string, string>, cards: NonNullable<ReturnType<typeof useCardsList>[0]> = {}): NonNullable<ReturnType<typeof useCardsList>[0]> => {
    const cardsWithCardList: NonNullable<ReturnType<typeof useCardsList>[0]> = {...cards};
    cardsWithCardList.cardList = cardList;
    return cardsWithCardList;
};

/** Helper to build expected card entries concisely (uses objectContaining so assignedCard doesn't need exact match) */
const entry = (cardName: string, encryptedCardNumber?: string, isAssigned = false) => expect.objectContaining({cardName, encryptedCardNumber: encryptedCardNumber ?? cardName, isAssigned});

jest.mock('@hooks/useCardFeeds', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@hooks/useCardsList', () => ({
    __esModule: true,
    default: jest.fn(),
}));

const mockUseCardFeedsHook = (feedData: ReturnType<typeof useCardFeeds>[0], metadata: ReturnType<typeof useCardFeeds>[1] = {status: 'loaded'}) => {
    jest.mocked(useCardFeeds).mockReturnValue([feedData, metadata, undefined, {}, 0]);
};

const mockUseCardsListHook = (cardsList: ReturnType<typeof useCardsList>[0], metadata: ReturnType<typeof useCardsList>[1] = {status: 'loaded'}) => {
    jest.mocked(useCardsList).mockReturnValue([cardsList, metadata]);
};

describe('useCompanyCards', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
    });

    describe('companyCardEntries derivation', () => {
        it('should derive entries from cardList for custom feeds', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(mockCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('card1', undefined, true), entry('card2')]);
            expect(result.current.feedName).toBe(mockCustomFeed);
        });

        it('should derive entries from accountList for OAuth feeds', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockOAuthFeed);
            mockUseCardFeedsHook(mockOAuthFeedData);
            mockUseCardsListHook(undefined);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('CREDIT CARD...6607'), entry('CREDIT CARD...5501')]);
            expect(result.current.feedName).toBe(mockOAuthFeed);
        });

        it('should derive entries from accountList for Plaid feeds', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockPlaidFeed);
            mockUseCardFeedsHook(mockPlaidFeedData);
            mockUseCardsListHook(undefined);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('Plaid Checking 0000'), entry('Plaid Credit Card 3333')]);
            expect(result.current.feedName).toBe(mockPlaidFeed);
        });

        it('should return empty entries when no cardList or accountList', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(undefined);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([]);
        });

        it('should merge accountList and cardList entries, with cardList taking precedence', async () => {
            const feedWithBoth: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#${domainID}` as CompanyCardFeedWithDomainID;
            const feedDataWithAccountList = {
                [feedWithBoth]: {
                    ...mockOAuthFeedData[mockOAuthFeed],
                    accountList: ['CARD A', 'CARD B'],
                },
            };
            const cardsListWithEncrypted = createCardsList({
                'CARD A': 'encrypted_A',
                'CARD C': 'encrypted_C',
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, feedWithBoth);
            mockUseCardFeedsHook(feedDataWithAccountList);
            mockUseCardsListHook(cardsListWithEncrypted);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([
                entry('CARD A', 'encrypted_A'), // cardList overrides accountList
                entry('CARD C', 'encrypted_C'), // from cardList only
                entry('CARD B'), // from accountList only
            ]);
        });
    });

    describe('policyID handling', () => {
        it('should return only onyxMetadata when policyID is undefined', () => {
            mockUseCardFeedsHook(undefined);
            mockUseCardsListHook(undefined);

            const {result} = renderHook(() => useCompanyCards({policyID: undefined}));

            expect(result.current.feedName).toBeUndefined();
            expect(result.current.companyCardEntries).toBeUndefined();
            expect(result.current.onyxMetadata).toBeDefined();
        });
    });

    describe('feed selection', () => {
        it('should use feedNameProp when provided instead of lastSelectedFeed', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);

            const combinedFeeds = {...mockCustomFeedData, ...mockOAuthFeedData};
            mockUseCardFeedsHook(combinedFeeds);
            mockUseCardsListHook(undefined);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID, feedName: mockOAuthFeed}));

            expect(result.current.feedName).toBe(mockOAuthFeed);
            expect(result.current.companyCardEntries).toEqual([entry('CREDIT CARD...6607'), entry('CREDIT CARD...5501')]);
        });
    });

    describe('onyxMetadata', () => {
        it('should return all metadata from dependent hooks', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);

            const cardListMetadata: ReturnType<typeof useCardsList>[1] = {status: 'loaded'};
            const allCardFeedsMetadata: ReturnType<typeof useCardFeeds>[1] = {status: 'loaded'};
            mockUseCardFeedsHook(mockCustomFeedData, allCardFeedsMetadata);
            mockUseCardsListHook(mockCardsList, cardListMetadata);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.onyxMetadata.cardListMetadata).toBe(cardListMetadata);
            expect(result.current.onyxMetadata.allCardFeedsMetadata).toBe(allCardFeedsMetadata);
            expect(result.current.onyxMetadata.lastSelectedFeedMetadata).toBeDefined();
        });
    });

    describe('cardList data structure', () => {
        const mockCardsListWithEncryptedNumbers = createCardsList({
            '490901XXXXXX1234': 'v12:74E3CA3C4C0FA02F4C754FEN4RYP3ED1',
            '490901XXXXXX5678': 'v12:74E3CA3C4C0FA02F4C754FEN4RYP3ED2',
        });

        it('should return entries with encrypted card numbers for commercial feeds', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(mockCardsListWithEncryptedNumbers);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.cardList).toEqual(mockCardsListWithEncryptedNumbers.cardList);
            expect(result.current.companyCardEntries).toEqual([
                entry('490901XXXXXX1234', 'v12:74E3CA3C4C0FA02F4C754FEN4RYP3ED1'),
                entry('490901XXXXXX5678', 'v12:74E3CA3C4C0FA02F4C754FEN4RYP3ED2'),
            ]);
        });

        it('should have entries where cardName differs from encryptedCardNumber for commercial feeds', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(mockCardsListWithEncryptedNumbers);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            for (const cardEntry of result.current.companyCardEntries ?? []) {
                expect(cardEntry.cardName).not.toBe(cardEntry.encryptedCardNumber);
            }
        });

        it('should have entries where cardName equals encryptedCardNumber for direct feeds', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockPlaidFeed);
            mockUseCardFeedsHook(mockPlaidFeedData);
            mockUseCardsListHook(undefined);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.cardList).toBeUndefined();
            for (const cardEntry of result.current.companyCardEntries ?? []) {
                expect(cardEntry.cardName).toBe(cardEntry.encryptedCardNumber);
            }
        });
    });

    describe('assigned cards not in cardList (stale cardList)', () => {
        it('should include assigned cards when cardList is empty/stale for custom feeds', async () => {
            const staleCardsList = createCardsList(
                {},
                {
                    '21570652': {
                        cardID: 21570652,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 1234',
                        encryptedCardNumber: 'enc_visa_1234',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(staleCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('VISA - 1234', 'enc_visa_1234', true)]);
        });

        it('should include assigned cards missing from OAuth feed accountList', async () => {
            const oAuthFeedWithPartialList = {
                [mockOAuthFeed]: {
                    ...mockOAuthFeedData[mockOAuthFeed],
                    accountList: ['CREDIT CARD...6607'],
                },
            };

            const cardsListWithExtraAssigned = createCardsList(
                {},
                {
                    '99999': {
                        cardID: 99999,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                        cardName: 'CREDIT CARD...5501',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockOAuthFeed);
            mockUseCardFeedsHook(oAuthFeedWithPartialList);
            mockUseCardsListHook(cardsListWithExtraAssigned);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([
                entry('CREDIT CARD...5501', undefined, true), // assigned card comes first
                entry('CREDIT CARD...6607'), // remaining unassigned from accountList
            ]);
        });

        it('should not duplicate assigned cards already present in cardList by encryptedCardNumber', async () => {
            const cardsListWithMatchingEncrypted = createCardsList(
                {
                    'VISA - 1234': 'enc_visa_1234',
                },
                {
                    '21570652': {
                        cardID: 21570652,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 1234',
                        encryptedCardNumber: 'enc_visa_1234',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsListWithMatchingEncrypted);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('VISA - 1234', 'enc_visa_1234', true)]);
        });

        it('should not duplicate assigned cards already present in accountList by cardName match', async () => {
            const oAuthFeedData = {
                [mockOAuthFeed]: {
                    ...mockOAuthFeedData[mockOAuthFeed],
                    accountList: ['CREDIT CARD...6607'],
                },
            };

            const cardsListWithMatchingName = createCardsList(
                {},
                {
                    '55555': {
                        cardID: 55555,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                        cardName: 'CREDIT CARD...6607',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockOAuthFeed);
            mockUseCardFeedsHook(oAuthFeedData);
            mockUseCardsListHook(cardsListWithMatchingName);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('CREDIT CARD...6607', undefined, true)]);
        });

        it('should handle multiple assigned cards missing from stale cardList', async () => {
            const staleCardsList = createCardsList(
                {
                    'VISA - 1111': 'enc_1111',
                },
                {
                    '10001': {
                        cardID: 10001,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 1111',
                        encryptedCardNumber: 'enc_1111',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    '10002': {
                        cardID: 10002,
                        accountID: 18439985,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 2222',
                        encryptedCardNumber: 'enc_2222',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    '10003': {
                        cardID: 10003,
                        accountID: 18439986,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 3333',
                        encryptedCardNumber: 'enc_3333',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(staleCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual(
                expect.arrayContaining([entry('VISA - 1111', 'enc_1111', true), entry('VISA - 2222', 'enc_2222', true), entry('VISA - 3333', 'enc_3333', true)]),
            );
            expect(result.current.companyCardEntries).toHaveLength(3);
        });

        it('should skip assigned cards without a cardName', async () => {
            const cardsListWithMissingName = createCardsList(
                {},
                {
                    '77777': {
                        cardID: 77777,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        encryptedCardNumber: 'enc_no_name',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsListWithMissingName);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([]);
        });

        it('should use cardName as fallback encryptedCardNumber when card has none', async () => {
            const cardsListNoEncrypted = createCardsList(
                {},
                {
                    '88888': {
                        cardID: 88888,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 9999',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsListNoEncrypted);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('VISA - 9999', undefined, true)]);
        });

        it('should include both cards when two assigned cards share the same cardName', async () => {
            const cardsListWithDuplicateNames = createCardsList(
                {},
                {
                    '60001': {
                        cardID: 60001,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 1234',
                        encryptedCardNumber: 'enc_aaa',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    '60002': {
                        cardID: 60002,
                        accountID: 18439985,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                        cardName: 'VISA - 1234',
                        encryptedCardNumber: 'enc_bbb',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsListWithDuplicateNames);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];
            const encryptedNumbers = entries.map((e) => e.encryptedCardNumber);

            // Both cards should appear — arrays handle duplicate names naturally
            expect(encryptedNumbers).toContain('enc_aaa');
            expect(encryptedNumbers).toContain('enc_bbb');
            expect(entries).toHaveLength(2);
            expect(entries.every((e) => e.isAssigned)).toBe(true);
        });

        it('should not duplicate assigned card matching by normalized cardName with special characters', async () => {
            const oAuthFeedData = {
                [mockOAuthFeed]: {
                    ...mockOAuthFeedData[mockOAuthFeed],
                    accountList: ['Business Platinum Card - JOHN SMITH - 1234'],
                },
            };

            const cardsListWithSpecialChar = createCardsList(
                {},
                {
                    '44444': {
                        cardID: 44444,
                        accountID: 18439984,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                        cardName: 'Business Platinum Card\u00AE - JOHN SMITH - 1234',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockOAuthFeed);
            mockUseCardFeedsHook(oAuthFeedData);
            mockUseCardsListHook(cardsListWithSpecialChar);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('Business Platinum Card\u00AE - JOHN SMITH - 1234', undefined, true)]);
        });
    });

    describe('CDF stale card name resolution via cascading lookup', () => {
        it('should keep card name when encryptedCardNumber matches a cardList entry', async () => {
            const cdfCardsList = createCardsList(
                {
                    '888222XXXX74444': 'v1:148EECFC15D818ACBC0D707FD0C44CC3',
                },
                {
                    '8341': {
                        cardID: 8341,
                        accountID: 8393,
                        bank: 'gl1025',
                        cardName: '888222XXXXX4444',
                        encryptedCardNumber: 'v1:148EECFC15D818ACBC0D707FD0C44CC3',
                        lastFourPAN: '4444',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            // Linked by encryptedCardNumber — card keeps its own name, no duplicate from cardList
            expect(result.current.companyCardEntries).toEqual([entry('888222XXXXX4444', 'v1:148EECFC15D818ACBC0D707FD0C44CC3', true)]);
        });

        it('should resolve encryptedCardNumber via lastFourPAN when no other match exists', async () => {
            const cdfCardsList = createCardsList(
                {
                    '111222XXXX31234': 'v1:2D0EF0C3C834A6C5721225BAB4996799',
                },
                {
                    '8340': {
                        cardID: 8340,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: 'XXXXXXXXXXX1234',
                        lastFourPAN: '1234',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            // lastFourPAN resolves both cardName and encryptedCardNumber from cardList
            expect(result.current.companyCardEntries).toEqual([entry('111222XXXX31234', 'v1:2D0EF0C3C834A6C5721225BAB4996799', true)]);
        });

        it('should resolve mixed CDF cards without creating duplicates', async () => {
            const cdfCardsList = createCardsList(
                {
                    '111222XXXX31234': 'v1:2D0EF0C3C834A6C5721225BAB4996799',
                    '888222XXXX74444': 'v1:148EECFC15D818ACBC0D707FD0C44CC3',
                },
                {
                    '8340': {
                        cardID: 8340,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: 'XXXXXXXXXXX1234',
                        lastFourPAN: '1234',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    '8341': {
                        cardID: 8341,
                        accountID: 8393,
                        bank: 'gl1025',
                        cardName: '888222XXXXX4444',
                        encryptedCardNumber: 'v1:148EECFC15D818ACBC0D707FD0C44CC3',
                        lastFourPAN: '4444',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];

            // 8341 linked by encrypted (keeps its name), 8340 resolved via lastFourPAN (gets cardList name)
            expect(entries).toEqual(
                expect.arrayContaining([entry('888222XXXXX4444', 'v1:148EECFC15D818ACBC0D707FD0C44CC3', true), entry('111222XXXX31234', 'v1:2D0EF0C3C834A6C5721225BAB4996799', true)]),
            );
            // No duplicate unassigned entries from cardList
            expect(entries).toHaveLength(2);
        });

        it('should not resolve via lastFourPAN when multiple cardList entries share the same last 4 digits', async () => {
            const cdfCardsList = createCardsList(
                {
                    '111222XXXX64444': 'v1:ENCRYPTED_A',
                    '333222XXXX44444': 'v1:ENCRYPTED_B',
                },
                {
                    '9000': {
                        cardID: 9000,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: 'XXXXXXXXXXX4444',
                        lastFourPAN: '4444',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];

            // Ambiguous lastFourPAN — falls back to original card name
            expect(entries.map((e) => e.cardName)).toContain('XXXXXXXXXXX4444');
            // The two cardList entries should also appear as unassigned
            expect(entries).toHaveLength(3);
        });

        it('should return the card unchanged when nothing in cardList matches', async () => {
            const cdfCardsList = createCardsList(
                {
                    '999888XXXX77777': 'v1:COMPLETELY_DIFFERENT',
                },
                {
                    '6000': {
                        cardID: 6000,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: 'XXXXXXXXXXX5555',
                        encryptedCardNumber: 'v1:UNRELATED_ENCRYPTED',
                        lastFourPAN: '5555',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];

            // The assigned card keeps its original cardName and encryptedCardNumber
            expect(entries).toEqual(expect.arrayContaining([entry('XXXXXXXXXXX5555', 'v1:UNRELATED_ENCRYPTED', true), entry('999888XXXX77777', 'v1:COMPLETELY_DIFFERENT')]));
            expect(entries).toHaveLength(2);
        });

        it('should cascade to lastFourPAN even when card has a non-matching encryptedCardNumber', async () => {
            const cdfCardsList = createCardsList(
                {
                    '111222XXXX31234': 'v1:NEW_ENCRYPTED',
                },
                {
                    '7000': {
                        cardID: 7000,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: 'XXXXXXXXXXX1234',
                        encryptedCardNumber: 'v1:OLD_ENCRYPTED',
                        lastFourPAN: '1234',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            // lastFourPAN resolves both cardName and encryptedCardNumber from cardList
            expect(result.current.companyCardEntries).toEqual([entry('111222XXXX31234', 'v1:NEW_ENCRYPTED', true)]);
        });

        it('should deduplicate when an old-format (4-digit) and new-format card both resolve to the same cardList entry', async () => {
            const cdfCardsList = createCardsList(
                {
                    '553312XXXXXX0487': 'v1:ENCRYPTED_0487',
                },
                {
                    // Old-format card: cardName is just last 4 digits, lastFourPAN is empty
                    '8100': {
                        cardID: 8100,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '0487',
                        lastFourPAN: '',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    // New-format card: full masked name with lastFourPAN
                    '8101': {
                        cardID: 8101,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '553312XXXXXX0487',
                        lastFourPAN: '0487',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];

            // Only one entry should appear — the duplicate is suppressed
            expect(entries).toHaveLength(1);
            expect(entries.at(0)).toMatchObject({cardName: '553312XXXXXX0487', encryptedCardNumber: 'v1:ENCRYPTED_0487', isAssigned: true});

            // The canonical (new-format) card with lastFourPAN should be kept as assignedCard
            expect(entries.at(0)?.assignedCard?.cardID).toBe(8101);
            expect(entries.at(0)?.assignedCard?.lastFourPAN).toBe('0487');
        });

        it('should enrich encryptedCardNumber via name match when card has no encryptedCardNumber', async () => {
            const cdfCardsList = createCardsList(
                {
                    '553312XXXXXX0487': 'v1:ENCRYPTED_0487',
                },
                {
                    '8200': {
                        cardID: 8200,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '553312XXXXXX0487',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            // isLinkedByName enriches the assigned card with encryptedCardNumber from cardList, and Phase 2 skips the cardList entry
            expect(result.current.companyCardEntries).toEqual([entry('553312XXXXXX0487', 'v1:ENCRYPTED_0487', true)]);
        });

        it('should use cardName as panSuffix when lastFourPAN is undefined', async () => {
            const cdfCardsList = createCardsList(
                {
                    '553312XXXXXX0487': 'v1:ENCRYPTED_0487',
                },
                {
                    '8300': {
                        cardID: 8300,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '0487',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            // cardName '0487' is used as panSuffix when lastFourPAN is absent, resolving via suffix match
            expect(result.current.companyCardEntries).toEqual([entry('553312XXXXXX0487', 'v1:ENCRYPTED_0487', true)]);
        });

        it('should deduplicate assigned cards but not suppress unrelated accountList entries with old-format names', async () => {
            const feedWithAccountList: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#${domainID}` as CompanyCardFeedWithDomainID;
            const feedData = {
                [feedWithAccountList]: {
                    ...mockOAuthFeedData[mockOAuthFeed],
                    accountList: ['0487', 'SOME OTHER CARD'],
                },
            };
            const cdfCardsList = createCardsList(
                {
                    '553312XXXXXX0487': 'v1:ENCRYPTED_0487',
                },
                {
                    '8100': {
                        cardID: 8100,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '0487',
                        lastFourPAN: '',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    '8101': {
                        cardID: 8101,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '553312XXXXXX0487',
                        lastFourPAN: '0487',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, feedWithAccountList);
            mockUseCardFeedsHook(feedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];

            // Deduplication works for assigned cards: only 1 assigned entry.
            // coveredNames tracks the resolved name '553312XXXXXX0487', so the accountList entry '0487' passes through as unassigned.
            expect(entries).toHaveLength(3);
            expect(entries.at(0)).toMatchObject({cardName: '553312XXXXXX0487', encryptedCardNumber: 'v1:ENCRYPTED_0487', isAssigned: true});
            expect(entries.at(1)).toMatchObject({cardName: '0487', isAssigned: false});
            expect(entries.at(2)).toMatchObject({cardName: 'SOME OTHER CARD', isAssigned: false});
        });

        it('should deduplicate three cards resolving to the same cardList entry', async () => {
            const cdfCardsList = createCardsList(
                {
                    '553312XXXXXX0487': 'v1:ENCRYPTED_0487',
                },
                {
                    // Old-format card
                    '8100': {
                        cardID: 8100,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '0487',
                        lastFourPAN: '',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    // New-format card with lastFourPAN
                    '8101': {
                        cardID: 8101,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '553312XXXXXX0487',
                        lastFourPAN: '0487',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    // Another new-format card with matching encryptedCardNumber
                    '8102': {
                        cardID: 8102,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '553312XXXXXX0487',
                        encryptedCardNumber: 'v1:ENCRYPTED_0487',
                        lastFourPAN: '0487',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];

            // All three cards resolve to the same cardList entry — only one appears
            expect(entries).toHaveLength(1);
            expect(entries.at(0)).toMatchObject({cardName: '553312XXXXXX0487', encryptedCardNumber: 'v1:ENCRYPTED_0487', isAssigned: true});
        });

        it('should deduplicate correctly when new-format card is processed before old-format card', async () => {
            const cdfCardsList = createCardsList(
                {
                    '553312XXXXXX0487': 'v1:ENCRYPTED_0487',
                },
                {
                    // New-format card has lower numeric key — processed first
                    '8099': {
                        cardID: 8099,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '553312XXXXXX0487',
                        lastFourPAN: '0487',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                    // Old-format card processed second
                    '8100': {
                        cardID: 8100,
                        accountID: 11,
                        bank: 'gl1025',
                        cardName: '0487',
                        lastFourPAN: '',
                        domainName: 'expensify-policy://123456',
                        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
                        lastUpdated: '',
                        state: 3,
                    },
                },
            );

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cdfCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];

            // Same result regardless of iteration order
            expect(entries).toHaveLength(1);
            expect(entries.at(0)).toMatchObject({cardName: '553312XXXXXX0487', encryptedCardNumber: 'v1:ENCRYPTED_0487', isAssigned: true});

            // The canonical (new-format) card should be kept as assignedCard regardless of iteration order
            expect(entries.at(0)?.assignedCard?.cardID).toBe(8099);
            expect(entries.at(0)?.assignedCard?.lastFourPAN).toBe('0487');
        });
    });

    describe('different cardholders with cards sharing the same last four digits', () => {
        const linkedCardName = '379699XXXXX1008';
        const linkedEncryptedCardNumber = 'v1:ENCRYPTED_379699_1008';

        const createCard = (cardID: number, accountID: number, cardName: string, encryptedCardNumber?: string, lastFourPAN = '1008'): Card => ({
            cardID,
            accountID,
            bank: 'gl1025',
            cardName,
            encryptedCardNumber,
            lastFourPAN,
            domainName: 'expensify-policy://123456',
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
            lastUpdated: '',
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        });

        it('should show every card with its own cardholder when only one of them is in cardList', async () => {
            // Given three cardholders whose different cards all end in 1008, where the feed's latest files only list one of them.
            // The two cards missing from cardList have small cardIDs, so they are processed before the card that cardList lists.
            const cardsList = createCardsList(
                {[linkedCardName]: linkedEncryptedCardNumber},
                {
                    '9660228': createCard(9660228, 5403250, '379212XXXXX1008', 'v1:ENCRYPTED_379212_1008'),
                    '13822520': createCard(13822520, 10489817, '379409XXXXX1008', 'v1:ENCRYPTED_379409_1008'),
                    '532914687997766': createCard(532914687997766, 23599976, linkedCardName, linkedEncryptedCardNumber),
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsList);

            // When the company card entries are built
            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));
            const entries = result.current.companyCardEntries ?? [];

            // Then each card gets its own row with its own number and cardholder, so no assignment is hidden behind another cardholder's row
            expect(entries).toHaveLength(3);
            expect(entries).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        cardName: '379212XXXXX1008',
                        encryptedCardNumber: 'v1:ENCRYPTED_379212_1008',
                        isAssigned: true,
                        assignedCard: expect.objectContaining({accountID: 5403250}),
                    }),
                    expect.objectContaining({
                        cardName: '379409XXXXX1008',
                        encryptedCardNumber: 'v1:ENCRYPTED_379409_1008',
                        isAssigned: true,
                        assignedCard: expect.objectContaining({accountID: 10489817}),
                    }),
                    expect.objectContaining({
                        cardName: linkedCardName,
                        encryptedCardNumber: linkedEncryptedCardNumber,
                        isAssigned: true,
                        assignedCard: expect.objectContaining({accountID: 23599976}),
                    }),
                ]),
            );
        });

        it('should show every card with its own cardholder when the card in cardList is processed first', async () => {
            // Given the same three cards, but with cardIDs that make the card listed in cardList get processed first
            const cardsList = createCardsList(
                {[linkedCardName]: linkedEncryptedCardNumber},
                {
                    '1': createCard(1, 23599976, linkedCardName, linkedEncryptedCardNumber),
                    '900000000000001': createCard(900000000000001, 5403250, '379212XXXXX1008', 'v1:ENCRYPTED_379212_1008'),
                    '900000000000002': createCard(900000000000002, 10489817, '379409XXXXX1008', 'v1:ENCRYPTED_379409_1008'),
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsList);

            // When the company card entries are built
            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));
            const entries = result.current.companyCardEntries ?? [];

            // Then the result doesn't depend on the order the cards are processed in
            expect(entries).toHaveLength(3);
            expect(entries).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({cardName: '379212XXXXX1008', isAssigned: true, assignedCard: expect.objectContaining({accountID: 5403250})}),
                    expect.objectContaining({cardName: '379409XXXXX1008', isAssigned: true, assignedCard: expect.objectContaining({accountID: 10489817})}),
                    expect.objectContaining({
                        cardName: linkedCardName,
                        encryptedCardNumber: linkedEncryptedCardNumber,
                        isAssigned: true,
                        assignedCard: expect.objectContaining({accountID: 23599976}),
                    }),
                ]),
            );
        });

        it('should not give a cardList entry linked by encryptedCardNumber to another cardholder through lastFourPAN', async () => {
            // Given an old-format card that only knows its last four digits, and another cardholder's card linked to the only
            // cardList entry ending in those digits. The old-format card is processed first because of its smaller cardID.
            const cardsList = createCardsList(
                {[linkedCardName]: linkedEncryptedCardNumber},
                {
                    '100': createCard(100, 5403250, '1008', undefined, ''),
                    '532914687997766': createCard(532914687997766, 23599976, linkedCardName, linkedEncryptedCardNumber),
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsList);

            // When the company card entries are built
            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));
            const entries = result.current.companyCardEntries ?? [];

            // Then the linked card keeps its cardList entry and the old-format card stays visible under its own name
            expect(entries).toHaveLength(2);
            expect(entries).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({cardName: '1008', encryptedCardNumber: '1008', isAssigned: true, assignedCard: expect.objectContaining({accountID: 5403250})}),
                    expect.objectContaining({
                        cardName: linkedCardName,
                        encryptedCardNumber: linkedEncryptedCardNumber,
                        isAssigned: true,
                        assignedCard: expect.objectContaining({accountID: 23599976}),
                    }),
                ]),
            );
        });

        it('should not resolve via lastFourPAN when the visible digits of the masked names differ', async () => {
            // Given an assigned card without an encryptedCardNumber whose masked name starts with different digits than the
            // only cardList entry ending in the same last four digits
            const cardsList = createCardsList(
                {[linkedCardName]: linkedEncryptedCardNumber},
                {
                    '9660228': createCard(9660228, 5403250, '379212XXXXX1008'),
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsList);

            // When the company card entries are built
            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            // Then the assigned card keeps its own name and the cardList entry stays available to assign
            expect(result.current.companyCardEntries).toEqual([entry('379212XXXXX1008', undefined, true), entry(linkedCardName, linkedEncryptedCardNumber)]);
        });

        it('should keep both cardholders visible when their old-format cards resolve to the same cardList entry', async () => {
            // Given two cardholders whose old-format cards only know the same last four digits, and a cardList entry ending in them
            const cardsList = createCardsList(
                {[linkedCardName]: linkedEncryptedCardNumber},
                {
                    '100': createCard(100, 5403250, '1008', undefined, ''),
                    '200': createCard(200, 10489817, '1008', undefined, ''),
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsList);

            // When the company card entries are built
            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));
            const entries = result.current.companyCardEntries ?? [];

            // Then the cards belong to different cardholders, so they aren't merged into one row
            expect(entries).toHaveLength(2);
            expect(entries.every((cardEntry) => cardEntry.isAssigned)).toBe(true);
            expect(entries.map((cardEntry) => cardEntry.assignedCard?.accountID)).toEqual(expect.arrayContaining([5403250, 10489817]));
        });

        it.each([
            ['the old-format card is processed first', 100, 200],
            ['the name-matched card is processed first', 200, 100],
        ])('should not give a cardList entry matched by name to another cardholder through lastFourPAN when %s', async (_, oldFormatCardID, nameMatchedCardID) => {
            // Given an old-format card that only knows its last four digits, and another cardholder's card without an
            // encryptedCardNumber whose name exactly matches the only cardList entry ending in those digits
            const cardsList = createCardsList(
                {'111222XXXX31234': 'v1:ENCRYPTED_1234'},
                {
                    [oldFormatCardID]: createCard(oldFormatCardID, 5403250, '1234', undefined, ''),
                    [nameMatchedCardID]: createCard(nameMatchedCardID, 10489817, '111222XXXX31234', undefined, '1234'),
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsList);

            // When the company card entries are built
            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));
            const entries = result.current.companyCardEntries ?? [];

            // Then both cards stay visible, whatever the order, and only the name-matched card gets the cardList entry's number
            expect(entries).toHaveLength(2);
            expect(entries).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({cardName: '1234', encryptedCardNumber: '1234', isAssigned: true, assignedCard: expect.objectContaining({accountID: 5403250})}),
                    expect.objectContaining({
                        cardName: '111222XXXX31234',
                        encryptedCardNumber: 'v1:ENCRYPTED_1234',
                        isAssigned: true,
                        assignedCard: expect.objectContaining({accountID: 10489817}),
                    }),
                ]),
            );
        });

        it('should still collapse the records of one card when another cardholder took its cardList entry first', async () => {
            // Given a cardholder whose old-format card resolves to the cardList entry first through lastFourPAN, and a second
            // cardholder with an old-format and a masked record of the same card that also only resolve to that entry through lastFourPAN
            const cardsList = createCardsList(
                {[linkedCardName]: linkedEncryptedCardNumber},
                {
                    '100': createCard(100, 5403250, '1008', undefined, ''),
                    '200': createCard(200, 10489817, '1008', undefined, ''),
                    '300': createCard(300, 10489817, 'XXXXXXXXXXX1008'),
                },
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(cardsList);

            // When the company card entries are built
            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));
            const entries = result.current.companyCardEntries ?? [];

            // Then each cardholder gets one row, and the second cardholder's row keeps the record with lastFourPAN
            expect(entries).toHaveLength(2);
            expect(entries).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({isAssigned: true, assignedCard: expect.objectContaining({cardID: 100, accountID: 5403250})}),
                    expect.objectContaining({cardName: 'XXXXXXXXXXX1008', isAssigned: true, assignedCard: expect.objectContaining({cardID: 300, accountID: 10489817})}),
                ]),
            );
        });
    });

    describe('card ID consistency', () => {
        it('should have entries where cardName equals encryptedCardNumber for direct feeds', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockOAuthFeed);
            mockUseCardFeedsHook(mockOAuthFeedData);
            mockUseCardsListHook(undefined);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            const entries = result.current.companyCardEntries ?? [];
            expect(entries.map((e) => e.cardName)).toEqual(['CREDIT CARD...6607', 'CREDIT CARD...5501']);

            for (const cardEntry of entries) {
                expect(cardEntry.cardName).toBe(cardEntry.encryptedCardNumber);
            }
        });

        it('should have entries where cardName differs from encryptedCardNumber for commercial feeds', async () => {
            const commercialCardsList = createCardsList({
                'VISA - 1234': 'enc_abc123',
                'VISA - 5678': 'enc_def456',
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${mockPolicyID}`, mockCustomFeed);
            mockUseCardFeedsHook(mockCustomFeedData);
            mockUseCardsListHook(commercialCardsList);

            const {result} = renderHook(() => useCompanyCards({policyID: mockPolicyID}));

            expect(result.current.companyCardEntries).toEqual([entry('VISA - 1234', 'enc_abc123'), entry('VISA - 5678', 'enc_def456')]);
        });
    });
});
