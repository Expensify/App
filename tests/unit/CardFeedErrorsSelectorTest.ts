import getShouldShowBrokenConnectionError from '@components/Tables/WorkspaceCompanyCardsTable/getShouldShowBrokenConnectionError';

import {getCardFeedWithDomainID, hasCardConnectionIssue} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardFeeds, CardList, WorkspaceCardsList} from '@src/types/onyx';
import type {CardFeedWithDomainID, CardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import type {OnyxCollection} from 'react-native-onyx';

import {computeCardFeedErrors, getCardFeedErrors} from '@selectors/CardFeedErrors';

const CARD_FEEDS = {
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {
        policyAccountID: 44444444,
        feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
        feedNameWithDomainID: getCardFeedWithDomainID(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, 44444444),
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {
        policyAccountID: 55555555,
        feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
        feedNameWithDomainID: getCardFeedWithDomainID(CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD, 55555555),
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT]: {
        policyAccountID: 66666666,
        feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT,
        feedNameWithDomainID: getCardFeedWithDomainID(CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT, 66666666),
    },
} as const satisfies Partial<
    Record<
        CardFeedWithNumber,
        {
            policyAccountID: number;
            feedName: CardFeedWithNumber;
            feedNameWithDomainID: CardFeedWithDomainID;
        }
    >
>;

const CARD_IDS = {
    card1: 1,
    card2: 2,
    card3: 3,
    card4: 4,
};

// Helper to create a card with specified properties
function createCard(overrides: Partial<Card> = {}): Card {
    return {
        cardID: CARD_IDS.card1,
        accountID: 1,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
        cardName: 'Test Card',
        domainName: 'test.exfy',
        fraud: 'none',
        lastFourPAN: '1234',
        lastScrape: '',
        lastUpdated: '',
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        ...overrides,
    };
}

// Helper to create workspace cards list
function createWorkspaceCardsList(cards: Record<string, Card>): WorkspaceCardsList {
    return cards;
}

describe('computeCardFeedErrors', () => {
    describe('compute function', () => {
        it('should return empty errors when no cards exist', () => {
            const result = computeCardFeedErrors({}, {}, {});

            expect(result.cardFeedErrors).toEqual({});
            expect(result.cardsWithBrokenFeedConnection).toEqual({});
            expect(result.shouldShowRbrForWorkspaceAccountID).toEqual({});
            expect(result.shouldShowRbrForFeedNameWithDomainID).toEqual({});
            expect(result.all.shouldShowRBR).toBe(false);
            expect(result.all.isFeedConnectionBroken).toBe(false);
            expect(result.all.hasFeedErrors).toBe(false);
            // expect(result.all.hasWorkspaceErrors).toBe(false);
        });

        it('should return empty errors when all inputs are undefined', () => {
            const result = computeCardFeedErrors(undefined, undefined, undefined);

            expect(result.cardFeedErrors).toEqual({});
            expect(result.all.shouldShowRBR).toBe(false);
        });

        describe('broken feed connection detection', () => {
            describe.each(['cardList', 'workspaceCards'] as const)('individual card issues from %s', (source) => {
                it.each([
                    {reverseOrder: false, dismissed: false},
                    {reverseOrder: true, dismissed: false},
                    {reverseOrder: false, dismissed: true},
                    {reverseOrder: true, dismissed: true},
                ])('does not show a feed warning for healthy and 434 cards (%j)', ({reverseOrder, dismissed}) => {
                    // Given a healthy card and an individual account-not-found error on the same direct feed
                    const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                    const healthyCard = createCard({
                        cardID: CARD_IDS.card1,
                        bank: cardFeed.feedName,
                        fundID: String(cardFeed.policyAccountID),
                        lastScrapeResult: 200,
                    });
                    const affectedCard = createCard({
                        cardID: CARD_IDS.card2,
                        bank: cardFeed.feedName,
                        fundID: String(cardFeed.policyAccountID),
                        lastScrapeResult: 434,
                        errors: dismissed ? undefined : {accountNotFound: 'Account not found'},
                    });
                    const cards: CardList = reverseOrder ? {card2: affectedCard, card1: healthyCard} : {card1: healthyCard, card2: affectedCard};
                    const workspaceCards = {
                        [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${cardFeed.policyAccountID}_${cardFeed.feedNameWithDomainID}`]: createWorkspaceCardsList(cards),
                    };

                    // When the real compute aggregates either source and the banner reads its result
                    const result = computeCardFeedErrors(source === 'cardList' ? cards : {}, source === 'workspaceCards' ? workspaceCards : {}, {});
                    const feedErrors = result.cardFeedErrors[cardFeed.feedNameWithDomainID];

                    // Then only the affected card retains its issue, without falsely reporting a broken feed
                    expect(feedErrors?.isFeedConnectionBroken).toBe(false);
                    expect(feedErrors?.hasFeedErrors).toBe(false);
                    expect(feedErrors?.hasFeedConnectionIssue).toBe(true);
                    expect(feedErrors?.shouldPromptBrokenConnection).toBe(false);
                    expect(getShouldShowBrokenConnectionError(cardFeed.feedNameWithDomainID, feedErrors)).toBe(false);
                    expect(result.cardsWithBrokenFeedConnection).toEqual({});
                    expect(feedErrors?.cardErrors?.[CARD_IDS.card1]).toBeUndefined();
                    expect(feedErrors?.cardErrors?.[CARD_IDS.card2]?.errors).toEqual(affectedCard.errors);
                    expect(hasCardConnectionIssue(affectedCard)).toBe(true);
                    expect(hasCardConnectionIssue(healthyCard)).toBe(false);
                });
            });

            it('should detect broken connection when lastScrapeResult is not in ignored statuses', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 403, // Not in BROKEN_CONNECTION_IGNORED_STATUSES
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.isFeedConnectionBroken).toBe(true);
                expect(result.all.shouldShowRBR).toBe(true);
                expect(result.cardsWithBrokenFeedConnection[CARD_IDS.card1]).toEqual(card);
            });

            it('should NOT detect broken connection when lastScrapeResult is 200 (success)', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 200,
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.isFeedConnectionBroken).toBe(false);
                expect(result.cardsWithBrokenFeedConnection).toEqual({});
            });

            it.each([200, 531, 530, 500, 666])('should NOT detect broken connection when lastScrapeResult is %s (ignored status)', (status) => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: status,
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.isFeedConnectionBroken).toBe(false);
            });

            it('should NOT detect broken connection when lastScrapeResult is undefined', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: undefined,
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.isFeedConnectionBroken).toBe(false);
            });

            // Past the grace period we stop *prompting* about a broken company card feed (no RBR, no home task), but the
            // feed stays flagged as broken: the Company cards page renders its "log into your bank" fix from that flag,
            // and the reconnect needs the card in `cardsWithBrokenFeedConnection` to clear the error afterwards.
            it('should stop prompting for a broken company card connection past the grace period but keep it fixable', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 403, // Broken connection
                    lastScrape: '2020-01-01 00:00:00', // Last successful scrape is well beyond the grace period
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.shouldShowRBR).toBe(false);
                expect(result.all.shouldPromptBrokenConnection).toBe(false);
                expect(result.companyCards.shouldShowRBR).toBe(false);
                expect(result.shouldShowRbrForFeedNameWithDomainID[cardFeed.feedNameWithDomainID]).toBe(false);

                // ...but the broken state itself is preserved so the feed can still be fixed.
                expect(result.all.isFeedConnectionBroken).toBe(true);
                expect(result.cardFeedErrors[cardFeed.feedNameWithDomainID]?.isFeedConnectionBroken).toBe(true);
                expect(result.cardsWithBrokenFeedConnection[CARD_IDS.card1]).toEqual(card);
            });

            it('should still prompt for a broken company card connection within the grace period', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const recentScrape = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 403,
                    lastScrape: recentScrape,
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.shouldShowRBR).toBe(true);
                expect(result.all.shouldPromptBrokenConnection).toBe(true);
                expect(result.all.isFeedConnectionBroken).toBe(true);
                expect(result.cardsWithBrokenFeedConnection[CARD_IDS.card1]).toEqual(card);
            });

            it('should surface a broken personal card connection when there is no last successful scrape (fail safe)', () => {
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 403, // Broken connection
                    lastScrape: '', // No successful scrape recorded — keep prompting
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.isFeedConnectionBroken).toBe(true);
                expect(result.personalCardsWithBrokenConnection[CARD_IDS.card1]).toEqual(card);
            });

            it('should NOT surface a broken personal card connection once it is unresolved past the grace period', () => {
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 403, // Broken connection
                    lastScrape: '2020-01-01 00:00:00', // Last successful scrape is well beyond the grace period
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.isFeedConnectionBroken).toBe(false);
                expect(result.personalCardsWithBrokenConnection).toEqual({});
            });

            // `errorFields.lastScrape` is only ever written when a user-initiated action fails: syncCard ("Update card")
            // and updatePersonalCardConnection ("Fix card") both write it in their failureData. It is never the stale
            // server connection error, which lives in `card.errors`. So it stays actionable past the grace period,
            // otherwise a sync the user just triggered could fail with no RBR anywhere once they leave the card.
            it('should show the RBR for a past-grace card whose manual sync just failed', () => {
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 403, // Broken connection
                    lastScrape: '2020-01-01 00:00:00', // Last successful scrape is well beyond the grace period
                    errorFields: {lastScrape: {error: 'Update card failed'}}, // Written by the failed manual sync
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(true);
                // The connection itself is still dismissed, so the time-sensitive task stays away.
                expect(result.personalCard.isFeedConnectionBroken).toBe(false);
            });

            it('should NOT show the RBR for a past-grace card whose only error is the stale server connection error', () => {
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 403,
                    lastScrape: '2020-01-01 00:00:00',
                    errors: {connectionError: 'Your card connection is broken.'}, // Server-set, kept so the card stays fixable
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(false);
                expect(result.personalCard.isFeedConnectionBroken).toBe(false);
            });

            it('should still show the RBR for a broken personal card within the grace period', () => {
                // Broken only since yesterday, so it is still well inside the grace period and must keep prompting.
                const recentScrape = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 403,
                    lastScrape: recentScrape,
                    errorFields: {lastScrape: {error: 'Your card connection is broken.'}},
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(true);
                expect(result.personalCard.isFeedConnectionBroken).toBe(true);
            });

            // Past the grace period we suppress ONLY the broken-connection error, not other actionable errors on the same
            // card — e.g. a failed reimbursable/start-date update, which lands in a different errorFields entry.
            it('should still show the RBR for a past-grace broken card that also has an unrelated field error', () => {
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 403,
                    lastScrape: '2020-01-01 00:00:00',
                    errorFields: {
                        lastScrape: {error: 'Your card connection is broken.'},
                        reimbursable: {error: 'Failed to update the reimbursable setting.'},
                    },
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(true);
            });

            // The broken connection is also surfaced as a server-set `card.errors` entry (this is what lights the Account
            // button via useHasPaymentMethodError). Past the grace period that must not light the RBR either. It is not
            // separable from a co-located card error, so a past-grace broken card whose card-level error is the dismissed
            // connection stops prompting.
            it('should NOT show the RBR for a past-grace broken card whose card-level error is the dismissed connection', () => {
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 403,
                    lastScrape: '2020-01-01 00:00:00',
                    errors: {connectionError: 'Your card connection is broken.'},
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(false);
            });

            it('should still show the RBR for a personal card with an unrelated error and a healthy connection', () => {
                // Synced yesterday, so the card is inside the grace period and its errors surface normally.
                const recentScrape = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 200, // Not a broken connection
                    lastScrape: recentScrape,
                    errors: {unrelatedError: 'Something else went wrong.'},
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(true);
            });

            // The server keeps re-sending the connection error even when lastScrapeResult is one of the IGNORED
            // statuses (e.g. 434), which isCardConnectionBroken treats as not broken. The dismissal is therefore keyed
            // on the last successful sync, not on the broken check — otherwise these cards light the Account/Wallet
            // dots forever (the reported production case).
            it('should NOT show the RBR for a card with an ignored scrape status (434) whose last sync is past the grace period', () => {
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 434, // In BROKEN_CONNECTION_IGNORED_STATUSES — not "broken", but still carries the error
                    lastScrape: '2024-08-26 18:58:19', // Last successful sync is well beyond the grace period
                    errors: {connectionError: 'Your card connection is broken.'},
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(false);
                expect(result.personalCard.isFeedConnectionBroken).toBe(false);
            });

            it('should still show the RBR for a card with an ignored scrape status (434) whose last sync is within the grace period', () => {
                const recentScrape = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
                const card = createCard({
                    cardID: CARD_IDS.card1,
                    lastScrapeResult: 434,
                    lastScrape: recentScrape,
                    errors: {connectionError: 'Your card connection is broken.'},
                });

                const globalCardList: CardList = {card1: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.personalCard.shouldShowRBR).toBe(true);
                expect(result.personalCard.isFeedConnectionBroken).toBe(true);
                expect(result.personalCardsWithBrokenConnection[CARD_IDS.card1]).toEqual(card);
            });
        });

        describe('processing cards from workspace cards collection', () => {
            it('should process cards from allWorkspaceCards', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const card = createCard({
                    cardID: CARD_IDS.card2,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 401, // Broken connection
                });

                const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {
                    [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${cardFeed.policyAccountID}_${cardFeed.feedNameWithDomainID}`]: createWorkspaceCardsList({card2: card}),
                };

                const result = computeCardFeedErrors({}, allWorkspaceCards, {});

                expect(result.all.isFeedConnectionBroken).toBe(true);
                expect(result.cardsWithBrokenFeedConnection[CARD_IDS.card2]).toEqual(card);
            });

            it('should filter out inactive cards (closed, deactivated, suspended)', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const closedCard = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    state: CONST.EXPENSIFY_CARD.STATE.CLOSED,
                    lastScrapeResult: 403,
                });

                const deactivatedCard = createCard({
                    cardID: CARD_IDS.card2,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    lastScrapeResult: 403,
                });

                const suspendedCard = createCard({
                    cardID: CARD_IDS.card3,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                    lastScrapeResult: 403,
                });

                const activeCard = createCard({
                    cardID: CARD_IDS.card4,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    lastScrapeResult: 403,
                });

                const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {
                    [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${cardFeed.policyAccountID}_${cardFeed.feedNameWithDomainID}`]: createWorkspaceCardsList({
                        card1: closedCard,
                        card2: deactivatedCard,
                        card3: suspendedCard,
                        card4: activeCard,
                    }),
                };

                const result = computeCardFeedErrors({}, allWorkspaceCards, {});

                // Only the active card should be processed and detected as broken
                expect(result.cardsWithBrokenFeedConnection).toHaveProperty(String(CARD_IDS.card4));
                expect(result.cardsWithBrokenFeedConnection).not.toHaveProperty(String(CARD_IDS.card1));
                expect(result.cardsWithBrokenFeedConnection).not.toHaveProperty(String(CARD_IDS.card2));
                expect(result.cardsWithBrokenFeedConnection).not.toHaveProperty(String(CARD_IDS.card3));
            });
        });

        describe('feed errors detection', () => {
            it('should detect feed errors from cardFeeds', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const cardFeeds: OnyxCollection<CardFeeds> = {
                    [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${cardFeed.policyAccountID}`]: {
                        settings: {
                            companyCards: {
                                [cardFeed.feedName]: {
                                    pending: false,
                                    errors: {
                                        feedError: 'Connection failed',
                                    },
                                },
                            },
                        },
                    },
                };

                const result = computeCardFeedErrors(globalCardList, {}, cardFeeds);

                expect(result.all.hasFeedErrors).toBe(true);
                expect(result.all.shouldShowRBR).toBe(true);
                expect(result.cardFeedErrors[cardFeed.feedNameWithDomainID]?.hasFeedErrors).toBe(true);
                expect(result.cardFeedErrors[cardFeed.feedNameWithDomainID]?.feedErrors).toEqual({feedError: 'Connection failed'});
            });
        });

        // describe('workspace errors detection', () => {
        //     it('should detect workspace errors', () => {
        //         const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

        //         const card = createCard({
        //             cardID: CARD_IDS.card2,
        //             bank: cardFeed.feedName,
        //             fundID: String(cardFeed.policyAccountID),
        //         });

        //         const globalCardList: CardList = {[CARD_IDS.card1]: card};

        //         const cardFeeds: OnyxCollection<CardFeeds> = {
        //             [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${cardFeed.policyAccountID}`]: {
        //                 errors: {
        //                     workspaceError: 'Workspace connection issue',
        //                 },
        //                 settings: {
        //                     companyCards: {
        //                         [cardFeed.feedName]: {
        //                             pending: false,
        //                         },
        //                     },
        //                 },
        //             },
        //         };

        //         const result = computeCardFeedErrors(globalCardList, {}, {}, cardFeeds);

        //         expect(result.all.hasWorkspaceErrors).toBe(true);
        //         expect(result.cardFeedErrors[cardFeed.feedNameWithDomainID]?.hasWorkspaceErrors).toBe(true);
        //     });
        // });

        describe('card-level errors detection', () => {
            it('should detect card errors', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    errors: {
                        cardError: 'Card sync failed',
                    },
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.cardFeedErrors[cardFeed.feedNameWithDomainID]?.cardErrors[CARD_IDS.card1]).toEqual({
                    errors: {cardError: 'Card sync failed'},
                    errorFields: undefined,
                    pendingAction: undefined,
                });
            });

            it('should detect card errorFields', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    errorFields: {
                        cardName: {error: 'Invalid card name'},
                    },
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.cardFeedErrors[cardFeed.feedNameWithDomainID]?.cardErrors[CARD_IDS.card1]?.errorFields).toEqual({
                    cardName: {error: 'Invalid card name'},
                });
            });

            it('should detect card pendingAction', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.cardFeedErrors[cardFeed.feedNameWithDomainID]?.cardErrors[CARD_IDS.card1]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            });
        });

        describe('RBR mappings', () => {
            it('should set shouldShowRbrForWorkspaceAccountID correctly', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 403, // Broken connection
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForWorkspaceAccountID[cardFeed.policyAccountID]).toBe(true);
            });

            it('should set shouldShowRbrForFeedNameWithDomainID correctly', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 403, // Broken connection
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForFeedNameWithDomainID[cardFeed.feedNameWithDomainID]).toBe(true);
            });

            it('should not set RBR when no errors exist', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 200, // Success
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForWorkspaceAccountID[cardFeed.policyAccountID]).toBe(false);
                expect(result.shouldShowRbrForFeedNameWithDomainID[cardFeed.feedNameWithDomainID]).toBe(false);
                expect(result.all.shouldShowRBR).toBe(false);
            });
        });

        describe('multiple feeds and workspaces', () => {
            it('should handle multiple feeds across different workspaces', () => {
                const cardFeed1 = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT];
                const cardFeed2 = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];
                const card1 = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed1.feedName,
                    fundID: String(cardFeed1.policyAccountID),
                    lastScrapeResult: 403, // Broken
                });

                const card2 = createCard({
                    cardID: CARD_IDS.card2,
                    bank: cardFeed2.feedName,
                    fundID: String(cardFeed2.policyAccountID),
                    lastScrapeResult: 200, // OK
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card1, [CARD_IDS.card2]: card2};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForWorkspaceAccountID[cardFeed1.policyAccountID]).toBe(true);
                expect(result.shouldShowRbrForWorkspaceAccountID[cardFeed2.policyAccountID]).toBe(false);
                expect(result.all.isFeedConnectionBroken).toBe(true);
                expect(result.cardsWithBrokenFeedConnection).toHaveProperty(String(CARD_IDS.card1));
                expect(result.cardsWithBrokenFeedConnection).not.toHaveProperty(String(CARD_IDS.card2));
            });

            it('should aggregate errors from both globalCardList and workspaceCards', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT];

                const globalCard = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 403,
                });

                const workspaceCard = createCard({
                    cardID: CARD_IDS.card2,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 401,
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: globalCard};
                const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {
                    [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${cardFeed.policyAccountID}_${cardFeed.feedNameWithDomainID}`]: createWorkspaceCardsList({
                        [CARD_IDS.card2]: workspaceCard,
                    }),
                };

                const result = computeCardFeedErrors(globalCardList, allWorkspaceCards, {});

                expect(result.cardsWithBrokenFeedConnection).toHaveProperty(String(CARD_IDS.card1));
                expect(result.cardsWithBrokenFeedConnection).toHaveProperty(String(CARD_IDS.card2));
            });
        });

        describe('shouldShowRBR computation', () => {
            it('should return true when hasFeedErrors is true', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const cardFeeds: OnyxCollection<CardFeeds> = {
                    [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${cardFeed.policyAccountID}`]: {
                        settings: {
                            companyCards: {
                                [cardFeed.feedName]: {
                                    pending: false,
                                    errors: {error: 'Feed error'},
                                },
                            },
                            oAuthAccountDetails: {
                                [cardFeed.feedName]: {accountList: ['CREDIT CARD...1234'], credentials: 'xxxxx', expiration: 1730998958},
                            },
                        },
                    },
                };

                const result = computeCardFeedErrors(globalCardList, {}, cardFeeds);

                expect(result.all.shouldShowRBR).toBe(true);
            });

            it('should return true when isFeedConnectionBroken is true', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 403,
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.shouldShowRBR).toBe(true);
            });

            it('should return false when no errors exist', () => {
                const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

                const card = createCard({
                    cardID: CARD_IDS.card1,
                    bank: cardFeed.feedName,
                    fundID: String(cardFeed.policyAccountID),
                    lastScrapeResult: 200,
                });

                const globalCardList: CardList = {[CARD_IDS.card1]: card};

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.all.shouldShowRBR).toBe(false);
            });
        });

        describe('feed selector RBR - per-feed granularity for multi-feed workspaces', () => {
            const SHARED_WORKSPACE_ACCOUNT_ID = 77777777;
            const AMEX_FEED = {
                policyAccountID: SHARED_WORKSPACE_ACCOUNT_ID,
                feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT,
                feedNameWithDomainID: getCardFeedWithDomainID(CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT, SHARED_WORKSPACE_ACCOUNT_ID),
            };
            const CHASE_FEED = {
                policyAccountID: SHARED_WORKSPACE_ACCOUNT_ID,
                feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                feedNameWithDomainID: getCardFeedWithDomainID(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, SHARED_WORKSPACE_ACCOUNT_ID),
            };

            it('should mark only the broken feed when another feed in the same workspace is healthy', () => {
                const brokenCard = createCard({
                    cardID: CARD_IDS.card1,
                    bank: CHASE_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 403,
                });
                const healthyCard = createCard({
                    cardID: CARD_IDS.card2,
                    bank: AMEX_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 200,
                });

                const globalCardList: CardList = {
                    [CARD_IDS.card1]: brokenCard,
                    [CARD_IDS.card2]: healthyCard,
                };

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForFeedNameWithDomainID[CHASE_FEED.feedNameWithDomainID]).toBe(true);
                expect(result.shouldShowRbrForFeedNameWithDomainID[AMEX_FEED.feedNameWithDomainID]).toBe(false);
            });

            it('should clear RBR for a fixed feed while keeping it for other broken feeds', () => {
                const brokenMockCard = createCard({
                    cardID: CARD_IDS.card1,
                    bank: CHASE_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 403,
                });
                const fixedAmexCard = createCard({
                    cardID: CARD_IDS.card2,
                    bank: AMEX_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 200,
                });

                const globalCardList: CardList = {
                    [CARD_IDS.card1]: brokenMockCard,
                    [CARD_IDS.card2]: fixedAmexCard,
                };

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForFeedNameWithDomainID[CHASE_FEED.feedNameWithDomainID]).toBe(true);
                expect(result.shouldShowRbrForFeedNameWithDomainID[AMEX_FEED.feedNameWithDomainID]).toBe(false);
                expect(result.shouldShowRbrForWorkspaceAccountID[SHARED_WORKSPACE_ACCOUNT_ID]).toBe(true);
            });

            it('should clear all RBR when all feeds in a workspace are healthy', () => {
                const healthyChaseCard = createCard({
                    cardID: CARD_IDS.card1,
                    bank: CHASE_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 200,
                });
                const healthyAmexCard = createCard({
                    cardID: CARD_IDS.card2,
                    bank: AMEX_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 200,
                });

                const globalCardList: CardList = {
                    [CARD_IDS.card1]: healthyChaseCard,
                    [CARD_IDS.card2]: healthyAmexCard,
                };

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForFeedNameWithDomainID[CHASE_FEED.feedNameWithDomainID]).toBe(false);
                expect(result.shouldShowRbrForFeedNameWithDomainID[AMEX_FEED.feedNameWithDomainID]).toBe(false);
                expect(result.shouldShowRbrForWorkspaceAccountID[SHARED_WORKSPACE_ACCOUNT_ID]).toBe(false);
            });

            it('should show RBR on both feeds when both have broken connections', () => {
                const brokenChaseCard = createCard({
                    cardID: CARD_IDS.card1,
                    bank: CHASE_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 403,
                });
                const brokenAmexCard = createCard({
                    cardID: CARD_IDS.card2,
                    bank: AMEX_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 401,
                });

                const globalCardList: CardList = {
                    [CARD_IDS.card1]: brokenChaseCard,
                    [CARD_IDS.card2]: brokenAmexCard,
                };

                const result = computeCardFeedErrors(globalCardList, {}, {});

                expect(result.shouldShowRbrForFeedNameWithDomainID[CHASE_FEED.feedNameWithDomainID]).toBe(true);
                expect(result.shouldShowRbrForFeedNameWithDomainID[AMEX_FEED.feedNameWithDomainID]).toBe(true);
            });

            it('should only mark the feed with errors when mixed feed-level error and broken connection', () => {
                const healthyChaseCard = createCard({
                    cardID: CARD_IDS.card1,
                    bank: CHASE_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 200,
                });
                const healthyAmexCard = createCard({
                    cardID: CARD_IDS.card2,
                    bank: AMEX_FEED.feedName,
                    fundID: String(SHARED_WORKSPACE_ACCOUNT_ID),
                    lastScrapeResult: 200,
                });

                const globalCardList: CardList = {
                    [CARD_IDS.card1]: healthyChaseCard,
                    [CARD_IDS.card2]: healthyAmexCard,
                };

                const cardFeeds: OnyxCollection<CardFeeds> = {
                    [`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${SHARED_WORKSPACE_ACCOUNT_ID}`]: {
                        settings: {
                            companyCards: {
                                [AMEX_FEED.feedName]: {
                                    pending: false,
                                    errors: {feedError: 'Connection expired'},
                                },
                                [CHASE_FEED.feedName]: {
                                    pending: false,
                                },
                            },
                            oAuthAccountDetails: {
                                [AMEX_FEED.feedName]: {accountList: ['CREDIT CARD...1234'], credentials: 'xxxxx', expiration: 1730998958},
                                [CHASE_FEED.feedName]: {accountList: ['CREDIT CARD...5678'], credentials: 'xxxxx', expiration: 1730998958},
                            },
                        },
                    },
                };

                const result = computeCardFeedErrors(globalCardList, {}, cardFeeds);

                expect(result.shouldShowRbrForFeedNameWithDomainID[AMEX_FEED.feedNameWithDomainID]).toBe(true);
                expect(result.shouldShowRbrForFeedNameWithDomainID[CHASE_FEED.feedNameWithDomainID]).toBe(false);
            });
        });
    });
});

describe('getCardFeedErrors', () => {
    const cardFeed = CARD_FEEDS[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE];

    function createBrokenCardList(): CardList {
        return {card1: createCard({cardID: CARD_IDS.card1, bank: cardFeed.feedName, fundID: String(cardFeed.policyAccountID), lastScrapeResult: 403})};
    }

    it('should return the same object while every input keeps its reference', () => {
        // Given one set of inputs, as every consumer reads them from the same Onyx store between two writes
        const globalCardList = createBrokenCardList();
        const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {};
        const cardFeeds: OnyxCollection<CardFeeds> = {};

        // When two consumers ask for the errors
        const first = getCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds, '2026-10-08');
        const second = getCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds, '2026-10-08');

        // Then they share one compute, so many mounted report actions don't each rebuild the errors
        expect(second).toBe(first);
        expect(first.all.isFeedConnectionBroken).toBe(true);
    });

    it('should recompute when an input changes reference', () => {
        // Given errors computed from a card list with a broken card
        const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {};
        const cardFeeds: OnyxCollection<CardFeeds> = {};
        const first = getCardFeedErrors(createBrokenCardList(), allWorkspaceCards, cardFeeds, '2026-10-08');

        // When the card list is replaced by one where the card syncs again
        const fixedCardList: CardList = {card1: createCard({cardID: CARD_IDS.card1, bank: cardFeed.feedName, fundID: String(cardFeed.policyAccountID), lastScrapeResult: 200})};
        const second = getCardFeedErrors(fixedCardList, allWorkspaceCards, cardFeeds, '2026-10-08');

        // Then the errors follow the new card list instead of the cached result
        expect(second).not.toBe(first);
        expect(second.all.isFeedConnectionBroken).toBe(false);
    });

    it('should recompute when the day changes even if the card data does not', () => {
        // Given errors computed for one day
        const globalCardList = createBrokenCardList();
        const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {};
        const cardFeeds: OnyxCollection<CardFeeds> = {};
        const first = getCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds, '2026-10-08');

        // When the current date rolls over with the same card data
        const second = getCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds, '2026-10-09');

        // Then the errors are rebuilt, because the grace-period checks read the clock
        expect(second).not.toBe(first);
    });

    it('should keep only the result of the current date for the same card data', () => {
        // Given errors computed for one day and then the next
        const globalCardList = createBrokenCardList();
        const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {};
        const cardFeeds: OnyxCollection<CardFeeds> = {};
        const first = getCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds, '2026-10-08');
        getCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds, '2026-10-09');

        // When the first day is read again
        const firstAgain = getCardFeedErrors(globalCardList, allWorkspaceCards, cardFeeds, '2026-10-08');

        // Then it is rebuilt, because a date change replaces the cached result instead of adding one per day
        expect(firstAgain).not.toBe(first);
    });

    it('should keep the result of each input set when consumers alternate between them', () => {
        // Given two card lists read at the same time, as two mounted consumers on different data would
        const brokenCardList = createBrokenCardList();
        const otherCardList = createBrokenCardList();
        const allWorkspaceCards: OnyxCollection<WorkspaceCardsList> = {};
        const cardFeeds: OnyxCollection<CardFeeds> = {};
        const first = getCardFeedErrors(brokenCardList, allWorkspaceCards, cardFeeds, '2026-10-08');

        // When the other card list is computed and then the first one is asked for again
        getCardFeedErrors(otherCardList, allWorkspaceCards, cardFeeds, '2026-10-08');
        const second = getCardFeedErrors(brokenCardList, allWorkspaceCards, cardFeeds, '2026-10-08');

        // Then the first result is still cached, so switching between the two doesn't recompute every time
        expect(second).toBe(first);
    });
});
