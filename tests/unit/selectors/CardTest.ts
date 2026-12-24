import {isCard, isCardPendingActivate, isCardPendingIssue, isCardWithPotentialFraud, isExpensifyCard} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardList, ExpensifyCardSettings, WorkspaceCardsList} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

/* eslint-disable @typescript-eslint/naming-convention */
import {
    defaultExpensifyCardSelector,
    filterCardsHiddenFromSearch,
    filterOutPersonalCards,
    hasActiveExpensifyCardSelector,
    hasDisplayableAssignedCardsSelector,
    hasIssuedExpensifyCardSelector,
    hasOpenTravelCardSelector,
    isTravelBillingEnabledSelector,
    nonPersonalAndWorkspaceCardListSelector,
    personalAndWorkspaceCardListSelector,
} from '@selectors/Card';

import createRandomCard, {createRandomCompanyCard, createRandomExpensifyCard} from '../../utils/collections/card';
import createMock from '../../utils/createMock';

/**
 * Test helper replicating the logic that was moved inline into useTimeSensitiveCards hook.
 */
function timeSensitiveCardsSelector(cards: OnyxEntry<CardList>) {
    const result: {cardsNeedingShippingAddress: Card[]; cardsNeedingActivation: Card[]; cardsWithFraud: Card[]} = {
        cardsNeedingShippingAddress: [],
        cardsNeedingActivation: [],
        cardsWithFraud: [],
    };

    for (const card of Object.values(cards ?? {})) {
        if (!isCard(card) || !isExpensifyCard(card)) {
            continue;
        }

        if (isCardWithPotentialFraud(card) && card.nameValuePairs?.possibleFraud?.fraudAlertReportID) {
            result.cardsWithFraud.push(card);
        }

        const isPhysicalCard = !card.nameValuePairs?.isVirtual;
        if (!isPhysicalCard) {
            continue;
        }

        if (isCardPendingIssue(card)) {
            result.cardsNeedingShippingAddress.push(card);
        }

        if (isCardPendingActivate(card)) {
            result.cardsNeedingActivation.push(card);
        }
    }

    return result;
}

describe('filterCardsHiddenFromSearch', () => {
    it('returns empty object when cardList is undefined or empty', () => {
        expect(filterCardsHiddenFromSearch(undefined)).toEqual({});
        expect(filterCardsHiddenFromSearch({})).toEqual({});
    });

    it('keeps cards that are not hidden from search', () => {
        const card1 = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});
        const card2 = createRandomCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: 'vcf'});

        const cardList: CardList = {
            '1': card1,
            '2': card2,
        };

        const result = filterCardsHiddenFromSearch(cardList);

        expect(result).toMatchObject({
            '1': expect.objectContaining({cardID: 1}),
            '2': expect.objectContaining({cardID: 2}),
        });
    });

    it('filters out non-virtual cards with state 2 (hidden from search)', () => {
        const visibleCard = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});
        const hiddenCard = createRandomExpensifyCard(2, {state: 2 as ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>});

        const cardList: CardList = {
            '1': visibleCard,
            '2': hiddenCard,
        };

        const result = filterCardsHiddenFromSearch(cardList);

        expect(result?.['1']).toBeDefined();
        expect(result?.['2']).toBeUndefined();
    });

    it('filters out non-virtual cards with state 4 (hidden from search)', () => {
        const visibleCard = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});
        const hiddenCard = createRandomExpensifyCard(2, {state: 4 as ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>});

        const cardList: CardList = {
            '1': visibleCard,
            '2': hiddenCard,
        };

        const result = filterCardsHiddenFromSearch(cardList);

        expect(result?.['1']).toBeDefined();
        expect(result?.['2']).toBeUndefined();
    });

    it('keeps virtual cards even if they have hidden state', () => {
        const virtualCardWithHiddenState = createMock<Card>({
            ...createRandomExpensifyCard(1, {state: 2 as ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>}),
            nameValuePairs: {isVirtual: true},
        });

        const cardList: CardList = {
            '1': virtualCardWithHiddenState,
        };

        const result = filterCardsHiddenFromSearch(cardList);

        expect(result?.['1']).toBeDefined();
    });

    it('filters out invalid card objects (missing cardID or bank)', () => {
        const validCard = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});
        const invalidCard1 = {cardID: 2};
        const invalidCard2 = {bank: 'vcf'};

        const cardList = {
            '1': validCard,
            '2': invalidCard1,
            '3': invalidCard2,
        };

        // @ts-expect-error -- intentionally passes malformed cards to exercise the selector's runtime validation.
        const result = filterCardsHiddenFromSearch(cardList);

        expect(result?.['1']).toBeDefined();
        expect(result?.['2']).toBeUndefined();
        expect(result?.['3']).toBeUndefined();
    });

    it('handles mixed visible and hidden cards', () => {
        const visibleCard1 = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});
        const visibleCard2 = createRandomCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: 'vcf', fundID: undefined});
        const hiddenCard1 = createRandomExpensifyCard(3, {state: 2 as ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>});
        const hiddenCard2 = createRandomExpensifyCard(4, {state: 4 as ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>});
        const virtualHiddenCard: Card = {
            ...createRandomExpensifyCard(5, {state: 2 as ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>}),
            nameValuePairs: createMock<NonNullable<Card['nameValuePairs']>>({isVirtual: true}),
        };

        const cardList: CardList = {
            '1': visibleCard1,
            '2': visibleCard2,
            '3': hiddenCard1,
            '4': hiddenCard2,
            '5': virtualHiddenCard,
        };

        const result = filterCardsHiddenFromSearch(cardList);

        expect(result?.['1']).toBeDefined();
        expect(result?.['2']).toBeDefined();
        expect(result?.['3']).toBeUndefined();
        expect(result?.['4']).toBeUndefined();
        expect(result?.['5']).toBeDefined(); // Virtual cards are kept even with hidden state
    });
});

describe('defaultExpensifyCardSelector', () => {
    it('Should return undefined if allCards is undefined or empty', () => {
        expect(defaultExpensifyCardSelector(undefined)).toBeUndefined();
        expect(defaultExpensifyCardSelector({})).toBeUndefined();
    });

    it('Should return undefined if cards do not have Expensify Card bank', () => {
        const allCards: CardList = {
            '1': createRandomCompanyCard(1, {bank: 'vcf'}),
            '2': createRandomCompanyCard(2, {bank: 'stripe'}),
        };

        expect(defaultExpensifyCardSelector(allCards)).toBeUndefined();
    });

    it('Should return undefined if Expensify Card does not have fundID', () => {
        const allCards: CardList = {
            '1': createRandomExpensifyCard(1, {fundID: undefined}),
            '2': createRandomExpensifyCard(2, {fundID: ''}),
        };

        expect(defaultExpensifyCardSelector(allCards)).toBeUndefined();
    });

    it('Should return the first Expensify Card feed when multiple Expensify Cards exist', () => {
        const allCards: CardList = {
            '1': createRandomExpensifyCard(1, {fundID: '5555'}),
            '2': createRandomExpensifyCard(2, {fundID: '6666'}),
        };
        const result = defaultExpensifyCardSelector(allCards);
        expect(result).toMatchObject({
            id: '5555_Expensify Card',
            feed: CONST.EXPENSIFY_CARD.BANK,
            fundID: '5555',
            name: CONST.EXPENSIFY_CARD.BANK,
        });
        // Expensify Card feeds now also carry a domain/workspace subtitle. Its exact value is derived from mock data, so we only assert its presence.
        expect(typeof result?.subtitle).toBe('string');
    });

    it('Should return the first Expensify Card feed when mixed cards exist (some Expensify, some not)', () => {
        const allCards: CardList = {
            '1': createRandomCompanyCard(1, {bank: 'vcf'}),
            '2': createRandomExpensifyCard(2, {fundID: '5555'}),
            '3': createRandomExpensifyCard(3, {fundID: '6666'}),
        };

        const result = defaultExpensifyCardSelector(allCards);
        expect(result).toMatchObject({
            id: '5555_Expensify Card',
            feed: CONST.EXPENSIFY_CARD.BANK,
            fundID: '5555',
            name: CONST.EXPENSIFY_CARD.BANK,
        });
        // Expensify Card feeds now also carry a domain/workspace subtitle. Its exact value is derived from mock data, so we only assert its presence.
        expect(typeof result?.subtitle).toBe('string');
    });

    it('Should ignore Expensify Cards without fundID when other Expensify Cards with fundID exist', () => {
        const allCards: CardList = {
            '1': createRandomExpensifyCard(1, {fundID: undefined}),
            '2': createRandomExpensifyCard(2, {fundID: '5555'}),
        };
        const result = defaultExpensifyCardSelector(allCards);
        expect(result).toMatchObject({
            id: '5555_Expensify Card',
            feed: CONST.EXPENSIFY_CARD.BANK,
            fundID: '5555',
            name: CONST.EXPENSIFY_CARD.BANK,
        });
        // Expensify Card feeds now also carry a domain/workspace subtitle. Its exact value is derived from mock data, so we only assert its presence.
        expect(typeof result?.subtitle).toBe('string');
    });
});

describe('timeSensitiveCardsSelector', () => {
    it('returns empty arrays when cardList is undefined or empty', () => {
        expect(timeSensitiveCardsSelector(undefined)).toEqual({
            cardsNeedingShippingAddress: [],
            cardsNeedingActivation: [],
            cardsWithFraud: [],
        });
        expect(timeSensitiveCardsSelector({})).toEqual({
            cardsNeedingShippingAddress: [],
            cardsNeedingActivation: [],
            cardsWithFraud: [],
        });
    });

    it('returns empty arrays when no physical Expensify cards need action', () => {
        const cardList: CardList = {
            '1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE}),
            '2': createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.CLOSED, fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE}),
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsNeedingShippingAddress).toHaveLength(0);
        expect(result.cardsNeedingActivation).toHaveLength(0);
        expect(result.cardsWithFraud).toHaveLength(0);
    });

    it('identifies cards needing shipping address (STATE_NOT_ISSUED)', () => {
        const cardNeedingShipping = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED});
        const openCard = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});

        const cardList: CardList = {
            '1': cardNeedingShipping,
            '2': openCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsNeedingShippingAddress).toHaveLength(1);
        expect(result.cardsNeedingShippingAddress.at(0)?.cardID).toBe(1);
        expect(result.cardsNeedingActivation).toHaveLength(0);
    });

    it('identifies cards needing activation (NOT_ACTIVATED)', () => {
        const cardNeedingActivation = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED});
        const openCard = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});

        const cardList: CardList = {
            '1': cardNeedingActivation,
            '2': openCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsNeedingShippingAddress).toHaveLength(0);
        expect(result.cardsNeedingActivation).toHaveLength(1);
        expect(result.cardsNeedingActivation.at(0)?.cardID).toBe(1);
    });

    it('identifies multiple cards needing different actions', () => {
        const cardNeedingShipping1 = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED});
        const cardNeedingShipping2 = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED});
        const cardNeedingActivation1 = createRandomExpensifyCard(3, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED});
        const cardNeedingActivation2 = createRandomExpensifyCard(4, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED});
        const openCard = createRandomExpensifyCard(5, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});

        const cardList: CardList = {
            '1': cardNeedingShipping1,
            '2': cardNeedingShipping2,
            '3': cardNeedingActivation1,
            '4': cardNeedingActivation2,
            '5': openCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsNeedingShippingAddress).toHaveLength(2);
        expect(result.cardsNeedingActivation).toHaveLength(2);
    });

    it('excludes virtual Expensify cards from time-sensitive results', () => {
        const virtualCardNeedingActivation: Card = {
            ...createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED}),
            nameValuePairs: createMock<NonNullable<Card['nameValuePairs']>>({isVirtual: true}),
        };
        const physicalCardNeedingActivation = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED});

        const cardList: CardList = {
            '1': virtualCardNeedingActivation,
            '2': physicalCardNeedingActivation,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsNeedingActivation).toHaveLength(1);
        expect(result.cardsNeedingActivation.at(0)?.cardID).toBe(2);
    });

    it('excludes non-Expensify cards (company cards) from time-sensitive results', () => {
        const companyCard = createRandomCompanyCard(1, {bank: 'vcf'});
        // Manually set state to match pending issue
        const companyCardWithPendingState: Card = {
            ...companyCard,
            state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED,
        };
        const expensifyCardNeedingShipping = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED});

        const cardList: CardList = {
            '1': companyCardWithPendingState,
            '2': expensifyCardNeedingShipping,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsNeedingShippingAddress).toHaveLength(1);
        expect(result.cardsNeedingShippingAddress.at(0)?.cardID).toBe(2);
    });

    it('filters out invalid card objects (missing cardID or bank)', () => {
        const validCard = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED});
        const invalidCard1 = {cardID: 2, state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED};
        const invalidCard2 = {bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED};

        const cardList = {
            '1': validCard,
            '2': invalidCard1,
            '3': invalidCard2,
        };

        // @ts-expect-error -- intentionally passes malformed cards to exercise the selector's runtime validation.
        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsNeedingShippingAddress).toHaveLength(1);
        expect(result.cardsNeedingShippingAddress.at(0)?.cardID).toBe(1);
    });

    it('handles mixed scenarios with various card types and states', () => {
        const physicalExpensifyNeedingShipping = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED});
        const physicalExpensifyNeedingActivation = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED});
        const physicalExpensifyOpen = createRandomExpensifyCard(3, {state: CONST.EXPENSIFY_CARD.STATE.OPEN});
        const virtualExpensifyNeedingActivation: Card = {
            ...createRandomExpensifyCard(4, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED}),
            nameValuePairs: createMock<NonNullable<Card['nameValuePairs']>>({isVirtual: true}),
        };
        const companyCard = createRandomCompanyCard(5, {bank: 'vcf'});
        const suspendedCard = createRandomExpensifyCard(6, {state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED});
        const closedCard = createRandomExpensifyCard(7, {state: CONST.EXPENSIFY_CARD.STATE.CLOSED});

        const cardList: CardList = {
            '1': physicalExpensifyNeedingShipping,
            '2': physicalExpensifyNeedingActivation,
            '3': physicalExpensifyOpen,
            '4': virtualExpensifyNeedingActivation,
            '5': companyCard,
            '6': suspendedCard,
            '7': closedCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Only physical Expensify cards with pending states should be included
        expect(result.cardsNeedingShippingAddress).toHaveLength(1);
        expect(result.cardsNeedingShippingAddress.at(0)?.cardID).toBe(1);
        expect(result.cardsNeedingActivation).toHaveLength(1);
        expect(result.cardsNeedingActivation.at(0)?.cardID).toBe(2);
    });

    it('returns cards in correct arrays based on their state', () => {
        // Cards with STATE_NOT_ISSUED should be in cardsNeedingShippingAddress
        // Cards with NOT_ACTIVATED should be in cardsNeedingActivation
        const pendingIssueCard = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED});
        const pendingActivateCard = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED});

        const cardList: CardList = {
            '1': pendingIssueCard,
            '2': pendingActivateCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Verify STATE_NOT_ISSUED (2) goes to cardsNeedingShippingAddress
        expect(result.cardsNeedingShippingAddress.every((card) => card.state === CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED)).toBe(true);

        // Verify NOT_ACTIVATED (4) goes to cardsNeedingActivation
        expect(result.cardsNeedingActivation.every((card) => card.state === CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED)).toBe(true);
    });

    it('identifies cards with domain fraud', () => {
        const cardWithDomainFraud = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
            possibleFraud: {triggerAmount: 5000, triggerMerchant: 'Test Merchant', currency: 'USD', fraudAlertReportID: 123},
        });
        const normalCard = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE});

        const cardList: CardList = {
            '1': cardWithDomainFraud,
            '2': normalCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsWithFraud).toHaveLength(1);
        expect(result.cardsWithFraud.at(0)?.cardID).toBe(1);
        expect(result.cardsWithFraud.at(0)?.fraud).toBe(CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN);
        expect(result.cardsWithFraud.at(0)?.nameValuePairs?.possibleFraud?.triggerAmount).toBe(5000);
    });

    it('identifies cards with individual fraud', () => {
        const cardWithIndividualFraud = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL,
            possibleFraud: {triggerAmount: 3000, triggerMerchant: 'Suspicious Shop', currency: 'USD', fraudAlertReportID: 456},
        });
        const normalCard = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE});

        const cardList: CardList = {
            '1': cardWithIndividualFraud,
            '2': normalCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsWithFraud).toHaveLength(1);
        expect(result.cardsWithFraud.at(0)?.cardID).toBe(1);
        expect(result.cardsWithFraud.at(0)?.fraud).toBe(CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL);
        expect(result.cardsWithFraud.at(0)?.nameValuePairs?.possibleFraud?.triggerMerchant).toBe('Suspicious Shop');
    });

    it('detects fraud on both physical and virtual Expensify cards', () => {
        const physicalCardWithFraud = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
            possibleFraud: {triggerAmount: 5000, triggerMerchant: 'Store A', currency: 'USD', fraudAlertReportID: 111},
        });
        const virtualCardWithFraud: Card = {
            ...createRandomExpensifyCard(2, {
                state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL,
                possibleFraud: {triggerAmount: 2000, triggerMerchant: 'Store B', currency: 'USD', fraudAlertReportID: 222},
            }),
            nameValuePairs: createMock<NonNullable<Card['nameValuePairs']>>({
                isVirtual: true,
                possibleFraud: {triggerAmount: 2000, triggerMerchant: 'Store B', currency: 'USD', fraudAlertReportID: 222},
            }),
        };

        const cardList: CardList = {
            '1': physicalCardWithFraud,
            '2': virtualCardWithFraud,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Both physical and virtual cards with fraud should be included
        expect(result.cardsWithFraud).toHaveLength(2);
    });

    it('excludes non-Expensify cards from fraud detection', () => {
        const companyCardWithFraud: Card = {
            ...createRandomCompanyCard(1, {bank: 'vcf'}),
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
        };
        const expensifyCardWithFraud = createRandomExpensifyCard(2, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
            possibleFraud: {triggerAmount: 7500, triggerMerchant: 'Online Store', currency: 'USD', fraudAlertReportID: 789},
        });

        const cardList: CardList = {
            '1': companyCardWithFraud,
            '2': expensifyCardWithFraud,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Only Expensify card should be included
        expect(result.cardsWithFraud).toHaveLength(1);
        expect(result.cardsWithFraud.at(0)?.cardID).toBe(2);
    });

    it('does not include cards with fraud type NONE and no possibleFraud data', () => {
        const cardWithNoFraud = createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE});

        const cardList: CardList = {
            '1': cardWithNoFraud,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsWithFraud).toHaveLength(0);
    });

    it('includes cards with fraud type NONE when possibleFraud data exists in nameValuePairs', () => {
        const cardWithPendingFraudAlert = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
            possibleFraud: {triggerAmount: 5663, triggerMerchant: 'WAL-MART #2366', currency: 'USD', fraudAlertReportID: 5230242215684213},
        });
        const normalCard = createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN, fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE});

        const cardList: CardList = {
            '1': cardWithPendingFraudAlert,
            '2': normalCard,
        };

        const result = timeSensitiveCardsSelector(cardList);

        expect(result.cardsWithFraud).toHaveLength(1);
        expect(result.cardsWithFraud.at(0)?.cardID).toBe(1);
        expect(result.cardsWithFraud.at(0)?.nameValuePairs?.possibleFraud?.triggerAmount).toBe(5663);
    });

    it('excludes fraud cards that have fraud flag but no possibleFraud data (prevents empty Time Sensitive section)', () => {
        // This is the exact scenario that caused the empty "Time sensitive" block:
        // card.fraud is set (e.g., 'domain') but possibleFraud is missing from nameValuePairs
        const cardWithDomainFraudNoPossibleFraud = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
        });
        const cardWithIndividualFraudNoPossibleFraud = createRandomExpensifyCard(2, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL,
        });

        const cardList: CardList = {
            '1': cardWithDomainFraudNoPossibleFraud,
            '2': cardWithIndividualFraudNoPossibleFraud,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Both cards should be excluded because they lack possibleFraud data needed for rendering
        expect(result.cardsWithFraud).toHaveLength(0);
    });

    it('excludes fraud cards that have possibleFraud but no fraudAlertReportID', () => {
        const cardWithFraudNoReportID = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
            possibleFraud: {triggerAmount: 5000, triggerMerchant: 'Test Merchant', currency: 'USD'},
        });

        const cardList: CardList = {
            '1': cardWithFraudNoReportID,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Card should be excluded because fraudAlertReportID is missing
        expect(result.cardsWithFraud).toHaveLength(0);
    });

    it('excludes fraud cards that have possibleFraud with fraudAlertReportID of 0', () => {
        const cardWithFraudZeroReportID = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
            possibleFraud: {triggerAmount: 5000, triggerMerchant: 'Test Merchant', currency: 'USD', fraudAlertReportID: 0},
        });

        const cardList: CardList = {
            '1': cardWithFraudZeroReportID,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Card should be excluded because fraudAlertReportID is 0 (falsy)
        expect(result.cardsWithFraud).toHaveLength(0);
    });

    it('only includes fraud cards with complete data for rendering when mixed with incomplete ones', () => {
        // Card with complete fraud data (should be included)
        const completeCard = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
            possibleFraud: {triggerAmount: 5000, triggerMerchant: 'Store A', currency: 'USD', fraudAlertReportID: 123},
        });

        // Card with fraud flag but no possibleFraud (should be excluded)
        const incompleteFraudFlag = createRandomExpensifyCard(2, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL,
        });

        // Card with possibleFraud but missing fraudAlertReportID (should be excluded)
        const incompletePossibleFraud = createRandomExpensifyCard(3, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
            possibleFraud: {triggerAmount: 3000, triggerMerchant: 'Store B', currency: 'USD'},
        });

        const cardList: CardList = {
            '1': completeCard,
            '2': incompleteFraudFlag,
            '3': incompletePossibleFraud,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // Only the card with complete data should be included
        expect(result.cardsWithFraud).toHaveLength(1);
        expect(result.cardsWithFraud.at(0)?.cardID).toBe(1);
    });

    it('returns completely empty result when only fraud cards exist but none have sufficient data to render', () => {
        // This is the scenario that would cause an empty "Time sensitive" section
        const cardWithFraudFlagOnly = createRandomExpensifyCard(1, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN,
        });

        const cardList: CardList = {
            '1': cardWithFraudFlagOnly,
        };

        const result = timeSensitiveCardsSelector(cardList);

        // All arrays should be empty, ensuring hasAnyTimeSensitiveContent would be false
        expect(result.cardsWithFraud).toHaveLength(0);
        expect(result.cardsNeedingShippingAddress).toHaveLength(0);
        expect(result.cardsNeedingActivation).toHaveLength(0);
    });
});

describe('filterOutPersonalCards', () => {
    it('should return only cards with a valid fundID', () => {
        const cardList: CardList = {
            '1': {
                cardID: 1,
                accountID: 12345,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardName: 'Company Card 1',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '1111',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                fundID: '100',
            },
            '2': {
                cardID: 2,
                accountID: 12345,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardName: 'Personal Card',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '2222',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                // No fundID - personal card
            },
            '3': {
                cardID: 3,
                accountID: 12345,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
                cardName: 'Company Card 2',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '3333',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                fundID: '200',
            },
        };

        const result = filterOutPersonalCards(cardList);
        const cardIDs = Object.keys(result);

        expect(cardIDs).toHaveLength(2);
        expect(cardIDs).toContain('1');
        expect(cardIDs).toContain('3');
        expect(cardIDs).not.toContain('2');
    });

    it('should filter out cards with fundID of "0"', () => {
        const cardList: CardList = {
            '1': {
                cardID: 1,
                accountID: 12345,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardName: 'Card with fundID 0',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '1111',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                fundID: '0',
            },
            '2': {
                cardID: 2,
                accountID: 12345,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardName: 'Card with valid fundID',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '2222',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                fundID: '123',
            },
        };

        const result = filterOutPersonalCards(cardList);
        const cardIDs = Object.keys(result);

        expect(cardIDs).toHaveLength(1);
        expect(cardIDs).toContain('2');
        expect(cardIDs).not.toContain('1');
    });

    it('should return empty object for undefined card list', () => {
        const result = filterOutPersonalCards(undefined);
        expect(result).toEqual({});
    });

    it('should return empty object when no cards have fundID', () => {
        const cardList: CardList = {
            '1': {
                cardID: 1,
                accountID: 12345,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardName: 'Personal Card 1',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '1111',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
            },
            '2': {
                cardID: 2,
                accountID: 12345,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
                cardName: 'Personal Card 2',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '2222',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
            },
        };

        const result = filterOutPersonalCards(cardList);
        expect(Object.keys(result)).toHaveLength(0);
    });

    it('should handle empty card list', () => {
        const result = filterOutPersonalCards({});
        expect(result).toEqual({});
    });
});

describe('hasIssuedExpensifyCardSelector', () => {
    it('returns false when the workspace cards list is undefined or empty', () => {
        expect(hasIssuedExpensifyCardSelector(undefined)).toBe(false);
        expect(hasIssuedExpensifyCardSelector({})).toBe(false);
    });

    it('returns true when the workspace has an active Expensify Card', () => {
        const cardsList: WorkspaceCardsList = {
            '1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
        };

        expect(hasIssuedExpensifyCardSelector(cardsList)).toBe(true);
    });

    it('returns false when the workspace only has non-Expensify (company) cards', () => {
        const cardsList: WorkspaceCardsList = {
            '1': createRandomCompanyCard(1, {bank: 'vcf'}),
            '2': createRandomCompanyCard(2, {bank: 'stripe'}),
        };

        expect(hasIssuedExpensifyCardSelector(cardsList)).toBe(false);
    });

    it('returns false when the only Expensify Cards are inactive (closed or deactivated)', () => {
        const cardsList: WorkspaceCardsList = {
            '1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.CLOSED}),
            '2': createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED}),
        };

        expect(hasIssuedExpensifyCardSelector(cardsList)).toBe(false);
    });

    it('ignores the cardList of cards still available to assign and only counts assigned cards', () => {
        // `cardList` (a Record<string, string>) clashes with the WorkspaceCardsList index signature in a typed literal, so attach it via Object.assign to avoid an unsafe type assertion.
        const cardsList: WorkspaceCardsList = {};
        Object.assign(cardsList, {cardList: {'1111': 'Card 1', '2222': 'Card 2'}});

        expect(hasIssuedExpensifyCardSelector(cardsList)).toBe(false);
    });

    it('returns true when an active Expensify Card is mixed with company and inactive cards', () => {
        const cardsList: WorkspaceCardsList = {
            '1': createRandomCompanyCard(1, {bank: 'vcf'}),
            '2': createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.CLOSED}),
            '3': createRandomExpensifyCard(3, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
        };
        Object.assign(cardsList, {cardList: {'9999': 'Card to assign'}});

        expect(hasIssuedExpensifyCardSelector(cardsList)).toBe(true);
    });
});

describe('hasActiveExpensifyCardSelector', () => {
    it('returns true when the user holds an active Expensify Card', () => {
        // Given a cardholder with an open Expensify Card
        const cardList: CardList = {'1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})};

        // When the card list is reduced to a boolean
        const result = hasActiveExpensifyCardSelector(cardList);

        // Then the surfaces that prompt for a pending wallet approval know there is a card worth asking about
        expect(result).toBe(true);
    });

    it('counts a card in any of the states the Wallet and Home surfaces display', () => {
        // Given cards in each state those surfaces still render, none of them open
        // When each one is reduced on its own
        // Then every one counts, because a card the cardholder can still see can carry a pending wallet approval
        expect(hasActiveExpensifyCardSelector({'1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED})})).toBe(true);
        expect(hasActiveExpensifyCardSelector({'1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED})})).toBe(true);
        expect(hasActiveExpensifyCardSelector({'1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED})})).toBe(true);
    });

    it('returns false when the only Expensify Cards are closed or deactivated', () => {
        // Given a cardholder whose Expensify Cards are all gone
        const cardList: CardList = {
            '1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.CLOSED}),
            '2': createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED}),
        };

        // When the card list is reduced to a boolean
        const result = hasActiveExpensifyCardSelector(cardList);

        // Then nothing asks the backend for a pending wallet approval, which only a live card can have
        expect(result).toBe(false);
    });

    it('returns false when the user only holds company cards', () => {
        // Given a cardholder with a company card but no Expensify Card
        const cardList: CardList = {'1': createRandomCompanyCard(1, {bank: 'vcf'})};

        // When the card list is reduced to a boolean
        const result = hasActiveExpensifyCardSelector(cardList);

        // Then it stays false, because the wallet approval flow is Expensify Card only
        expect(result).toBe(false);
    });

    it('ignores the cardList of cards still available to assign', () => {
        // Given a card list carrying only unassigned cards, which are keyed under `cardList` rather than by cardID
        const cardList: CardList = {};
        Object.assign(cardList, {cardList: {'1111': 'Card 1'}});

        // When the card list is reduced to a boolean
        const result = hasActiveExpensifyCardSelector(cardList);

        // Then it stays false, since a card nobody holds yet cannot have a wallet addition waiting
        expect(result).toBe(false);
    });

    it('returns false when there is no card list at all', () => {
        // Given Onyx has not delivered the card list yet
        // When the missing value is reduced
        // Then it stays false rather than throwing, so the surfaces render before the card list arrives
        expect(hasActiveExpensifyCardSelector(undefined)).toBe(false);
    });
});

describe('nonPersonalAndWorkspaceCardListSelector', () => {
    const workspaceFeedKey = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`;
    const otherWorkspaceFeedKey = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_456`;

    it('should return an empty list when neither input is set', () => {
        // Given no card list and no workspace feeds, as before they are loaded
        // When the merged list is selected
        // Then it is an empty list rather than undefined, so consumers can look cards up right away
        expect(nonPersonalAndWorkspaceCardListSelector(undefined, undefined)).toEqual({});
    });

    it('should merge the card list with the workspace feed cards', () => {
        // Given two non-personal cards in the card list and a third card in a workspace feed
        const cardList: CardList = {
            '1': createRandomExpensifyCard(1, {fundID: '123'}),
            '2': createRandomExpensifyCard(2, {fundID: '456'}),
        };
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'3': createRandomCompanyCard(3, {bank: 'vcf'})}};

        // When the merged list is selected
        // Then every card from both sources is in it
        expect(nonPersonalAndWorkspaceCardListSelector(cardList, workspaceCardFeeds)).toMatchObject({
            '1': expect.objectContaining({cardID: 1}),
            '2': expect.objectContaining({cardID: 2}),
            '3': expect.objectContaining({cardID: 3}),
        });
    });

    it('should leave out the personal cards of the card list', () => {
        // Given a non-personal card, a personal card (fundID '0') and a workspace feed card
        const cardList: CardList = {
            '1': createRandomExpensifyCard(1, {fundID: '123'}),
            '2': createRandomExpensifyCard(2, {fundID: '0'}),
        };
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'3': createRandomCompanyCard(3, {bank: 'vcf'})}};

        // When the merged list is selected
        const result = nonPersonalAndWorkspaceCardListSelector(cardList, workspaceCardFeeds);

        // Then only the personal card is dropped, since this list is for company and workspace cards
        expect(result['1']).toMatchObject({cardID: 1});
        expect(result['2']).toBeUndefined();
        expect(result['3']).toMatchObject({cardID: 3});
    });

    it('should keep the workspace feed cards when the card list is empty', () => {
        // Given an empty card list and one workspace feed card
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'1': createRandomCompanyCard(1, {bank: 'vcf'})}};

        // When the merged list is selected
        // Then the workspace card is still there, since the two sources are independent
        expect(nonPersonalAndWorkspaceCardListSelector({}, workspaceCardFeeds)).toMatchObject({'1': expect.objectContaining({cardID: 1})});
    });

    it('should keep the card list cards when there are no workspace feeds', () => {
        // Given one non-personal card and no workspace feeds
        const cardList: CardList = {'1': createRandomExpensifyCard(1, {fundID: '123'})};

        // When the merged list is selected
        // Then the card is there, since a missing feed collection must not hide the user's own cards
        expect(nonPersonalAndWorkspaceCardListSelector(cardList, undefined)).toMatchObject({'1': expect.objectContaining({cardID: 1})});
    });

    it('should include the cards of every workspace feed', () => {
        // Given two workspace feeds with one card each
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {
            [workspaceFeedKey]: {'1': createRandomCompanyCard(1, {bank: 'vcf'})},
            [otherWorkspaceFeedKey]: {'2': createRandomCompanyCard(2, {bank: 'stripe'})},
        };

        // When the merged list is selected
        // Then cards from both feeds are in it
        expect(nonPersonalAndWorkspaceCardListSelector({}, workspaceCardFeeds)).toMatchObject({
            '1': expect.objectContaining({cardID: 1}),
            '2': expect.objectContaining({cardID: 2}),
        });
    });

    it('should return the same list while the merged content is unchanged and a new one when it changes', () => {
        // Given a card list and a workspace feed collection
        const cardList: CardList = {'1': createRandomExpensifyCard(1, {fundID: '123'})};
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'2': createRandomCompanyCard(2, {bank: 'vcf'})}};
        const first = nonPersonalAndWorkspaceCardListSelector(cardList, workspaceCardFeeds);

        // When the list is selected again from the same inputs, from a new card list that only adds a personal card,
        // and from a new card list with another non-personal card
        const fromSameInputs = nonPersonalAndWorkspaceCardListSelector(cardList, workspaceCardFeeds);
        const afterPersonalCardAdded = nonPersonalAndWorkspaceCardListSelector({...cardList, '3': createRandomExpensifyCard(3, {fundID: '0'})}, workspaceCardFeeds);
        const afterCardAdded = nonPersonalAndWorkspaceCardListSelector({...cardList, '4': createRandomExpensifyCard(4, {fundID: '123'})}, workspaceCardFeeds);

        // Then the first two reuse the same object, so consumers skip their selectors and re-renders,
        // and only a real change gives a new list
        expect(fromSameInputs).toBe(first);
        expect(afterPersonalCardAdded).toBe(first);
        expect(afterCardAdded).not.toBe(first);
        expect(afterCardAdded['4']).toMatchObject({cardID: 4});
    });

    it('should keep the result of each pair of inputs while callers alternate between them', () => {
        // Given two callers with different inputs, like a Search screen and an expense view mounted at the same time
        const firstCardList: CardList = {'1': createRandomExpensifyCard(1, {fundID: '123'})};
        const firstWorkspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'2': createRandomCompanyCard(2, {bank: 'vcf'})}};
        const secondCardList: CardList = {'5': createRandomExpensifyCard(5, {fundID: '123'})};
        const secondWorkspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[otherWorkspaceFeedKey]: {'6': createRandomCompanyCard(6, {bank: 'vcf'})}};
        const firstResult = nonPersonalAndWorkspaceCardListSelector(firstCardList, firstWorkspaceCardFeeds);
        const secondResult = nonPersonalAndWorkspaceCardListSelector(secondCardList, secondWorkspaceCardFeeds);

        // When they select again in turn from the same inputs
        const firstResultAgain = nonPersonalAndWorkspaceCardListSelector(firstCardList, firstWorkspaceCardFeeds);
        const secondResultAgain = nonPersonalAndWorkspaceCardListSelector(secondCardList, secondWorkspaceCardFeeds);

        // Then each gets its own earlier object, so one caller never evicts the other's merge
        expect(secondResult).not.toBe(firstResult);
        expect(firstResultAgain).toBe(firstResult);
        expect(secondResultAgain).toBe(secondResult);
    });
});

describe('personalAndWorkspaceCardListSelector', () => {
    const workspaceFeedKey = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_123`;
    const otherWorkspaceFeedKey = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}workspace_456`;

    it('should return an empty list when neither input is set', () => {
        // Given no card list and no workspace feeds, as before they are loaded
        // When the merged list is selected
        // Then it is an empty list rather than undefined, so consumers can look cards up right away
        expect(personalAndWorkspaceCardListSelector(undefined, undefined)).toEqual({});
    });

    it('should merge every card of the card list, personal ones included, with the workspace feed cards', () => {
        // Given two non-personal cards, a personal card (fundID '0') and a workspace feed card
        const cardList: CardList = {
            '1': createRandomExpensifyCard(1, {fundID: '123'}),
            '2': createRandomExpensifyCard(2, {fundID: '456'}),
            '3': createRandomExpensifyCard(3, {fundID: '0'}),
        };
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'4': createRandomCompanyCard(4, {bank: 'vcf'})}};

        // When the merged list is selected
        // Then every card is in it, since Search filters on personal cards too
        expect(personalAndWorkspaceCardListSelector(cardList, workspaceCardFeeds)).toMatchObject({
            '1': expect.objectContaining({cardID: 1}),
            '2': expect.objectContaining({cardID: 2}),
            '3': expect.objectContaining({cardID: 3}),
            '4': expect.objectContaining({cardID: 4}),
        });
    });

    it('should keep the workspace feed cards when the card list is empty', () => {
        // Given an empty card list and one workspace feed card
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'1': createRandomCompanyCard(1, {bank: 'vcf'})}};

        // When the merged list is selected
        // Then the workspace card is still there, since the two sources are independent
        expect(personalAndWorkspaceCardListSelector({}, workspaceCardFeeds)).toMatchObject({'1': expect.objectContaining({cardID: 1})});
    });

    it('should keep the card list cards when there are no workspace feeds', () => {
        // Given one card and no workspace feeds
        const cardList: CardList = {'1': createRandomExpensifyCard(1, {fundID: '123'})};

        // When the merged list is selected
        // Then the card is there, since a missing feed collection must not hide the user's own cards
        expect(personalAndWorkspaceCardListSelector(cardList, undefined)).toMatchObject({'1': expect.objectContaining({cardID: 1})});
    });

    it('should include the cards of every workspace feed', () => {
        // Given two workspace feeds with one card each
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {
            [workspaceFeedKey]: {'1': createRandomCompanyCard(1, {bank: 'vcf'})},
            [otherWorkspaceFeedKey]: {'2': createRandomCompanyCard(2, {bank: 'stripe'})},
        };

        // When the merged list is selected
        // Then cards from both feeds are in it
        expect(personalAndWorkspaceCardListSelector({}, workspaceCardFeeds)).toMatchObject({
            '1': expect.objectContaining({cardID: 1}),
            '2': expect.objectContaining({cardID: 2}),
        });
    });

    it('should return the same list while the merged content is unchanged and a new one when it changes', () => {
        // Given a card list and a workspace feed collection
        const cardList: CardList = {'1': createRandomExpensifyCard(1, {fundID: '0'})};
        const workspaceCard = createRandomCompanyCard(2, {bank: 'vcf'});
        const workspaceCardFeeds: OnyxCollection<WorkspaceCardsList> = {[workspaceFeedKey]: {'2': workspaceCard}};
        const first = personalAndWorkspaceCardListSelector(cardList, workspaceCardFeeds);
        const feedWithCardsToAssign: WorkspaceCardsList = {'2': workspaceCard};
        Object.assign(feedWithCardsToAssign, {cardList: {'Visa 1234': 'encrypted'}});

        // When the list is selected again from the same inputs, from new feeds that only add a card still to assign,
        // and from a new card list with another card
        const fromSameInputs = personalAndWorkspaceCardListSelector(cardList, workspaceCardFeeds);
        const afterUnassignedCardAdded = personalAndWorkspaceCardListSelector(cardList, {[workspaceFeedKey]: feedWithCardsToAssign});
        const afterCardAdded = personalAndWorkspaceCardListSelector({...cardList, '3': createRandomExpensifyCard(3, {fundID: '0'})}, workspaceCardFeeds);

        // Then the first two reuse the same object, so consumers skip their selectors and re-renders,
        // and only a real change gives a new list
        expect(fromSameInputs).toBe(first);
        expect(afterUnassignedCardAdded).toBe(first);
        expect(afterCardAdded).not.toBe(first);
        expect(afterCardAdded['3']).toMatchObject({cardID: 3});
    });

    it('should forget the last list once both inputs are gone', () => {
        // Given a merged list, then a selection with both inputs missing, as after sign-out
        const card = createRandomExpensifyCard(1, {fundID: '0'});
        const beforeSignOut = personalAndWorkspaceCardListSelector({'1': card}, undefined);
        personalAndWorkspaceCardListSelector(undefined, undefined);

        // When a new card list with the same content is selected
        const afterSignIn = personalAndWorkspaceCardListSelector({'1': card}, undefined);

        // Then it gets a new object, since the list from before sign-out is no longer held in memory
        expect(afterSignIn).toEqual(beforeSignOut);
        expect(afterSignIn).not.toBe(beforeSignOut);
    });
});

describe('hasDisplayableAssignedCardsSelector', () => {
    const assignedCompanyCard = createMock<Card>({
        cardID: 1,
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
        domainName: 'expensify-policy1.exfy',
        cardName: 'Visa 1234',
    });

    it('returns true when the user holds an open company card', () => {
        // Given a cardholder with an open company card from a workspace domain
        const cardList: CardList = {'1': assignedCompanyCard};

        // When the card list is reduced to a boolean
        const result = hasDisplayableAssignedCardsSelector(cardList);

        // Then the Wallet knows it shows an assigned card, so it hides the prompt to add company cards
        expect(result).toBe(true);
    });

    it('returns false when the only card is closed', () => {
        // Given a cardholder whose only company card was closed
        const cardList: CardList = {'1': {...assignedCompanyCard, state: CONST.EXPENSIFY_CARD.STATE.CLOSED}};

        // When the card list is reduced to a boolean
        const result = hasDisplayableAssignedCardsSelector(cardList);

        // Then it stays false, because the Wallet doesn't list a closed card
        expect(result).toBe(false);
    });

    it('returns false when there is no card list at all', () => {
        // Given Onyx has not delivered the card list yet
        // When the missing value is reduced
        // Then it stays false rather than throwing, so the Wallet renders before the card list arrives
        expect(hasDisplayableAssignedCardsSelector(undefined)).toBe(false);
    });
});

describe('hasOpenTravelCardSelector', () => {
    it('returns true when the user holds an open Expensify Travel Card', () => {
        // Given a traveler with an open Expensify Travel Card
        const cardList: CardList = {'1': {...createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}), nameValuePairs: {feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US}}};

        // When the card list is reduced to a boolean
        // Then changing the default workspace has to check for upcoming hotel stays on that card
        expect(hasOpenTravelCardSelector(cardList)).toBe(true);
    });

    it('returns false without an open Expensify Travel Card', () => {
        // Given a deactivated Expensify Travel Card and an open Expensify Card that isn't for travel
        const cardList: CardList = {
            '1': {...createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED}), nameValuePairs: {feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US}},
            '2': createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
        };

        // When the card list is reduced to a boolean
        // Then no card can be deactivated by changing the default workspace, so there's nothing to check
        expect(hasOpenTravelCardSelector(cardList)).toBe(false);
    });
});

describe('isTravelBillingEnabledSelector', () => {
    it('reads whether the US travel program has Consolidated Travel Billing on', () => {
        // Given card settings where only the US travel program turned Consolidated Travel Billing on
        const enabledSettings = createMock<ExpensifyCardSettings>({[CONST.TRAVEL.PROGRAM_TRAVEL_US]: {isEnabled: true}});
        const disabledSettings = createMock<ExpensifyCardSettings>({[CONST.TRAVEL.PROGRAM_TRAVEL_US]: {isEnabled: false}});

        // When the settlement pages reduce the settings to the flag they show
        // Then each gets the travel program's own value, so a page only rerenders when that flag changes
        expect(isTravelBillingEnabledSelector(enabledSettings)).toBe(true);
        expect(isTravelBillingEnabledSelector(disabledSettings)).toBe(false);
    });

    it('treats missing card settings as off', () => {
        // Given a workspace whose card settings haven't loaded
        // When the selector reduces them
        // Then Consolidated Travel Billing reads as off, so the travel settlement toggle stays hidden
        expect(isTravelBillingEnabledSelector(undefined)).toBe(false);
    });
});
