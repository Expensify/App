import {
    getCardFeedsWithCards,
    getCardsListKey,
    getCountCardProgramAccount,
    getCountCompanyCardAccount,
    isCountCardExportAccount,
} from '@pages/workspace/accounting/count/export/CountCardAccountUtils';

import CONST from '@src/CONST';
import type {Card, Policy, WorkspaceCardsList} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';
import type {CountAccount} from '@src/types/onyx/Policy';

import createMock from '../../../../../utils/createMock';

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const OTHER_FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD;
const CARD_ACCOUNT: CountAccount = {id: 'card-1', name: 'Company Visa', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isPhysicalAccount: true};
const BANK_ACCOUNT: CountAccount = {id: 'bank-1', name: 'Operating Checking', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPhysicalAccount: true};
const CLOSED_ACCOUNT: CountAccount = {id: 'closed-1', name: 'Closed Card', type: 'Liabilities', subType: 'Credit Cards', isActive: false, isPhysicalAccount: true};
const PAYABLE_ACCOUNT: CountAccount = {id: 'payable-1', name: 'Accounts Payable', type: 'Liabilities', subType: 'Accounts Payable', isActive: true, isPhysicalAccount: false};

const DOMAIN_ID = 9001;
const OTHER_DOMAIN_ID = 9002;

function buildCardFeed(feed: typeof FEED | typeof OTHER_FEED, domainID: number) {
    return {[`${feed}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${domainID}`]: createMock<CombinedCardFeed>({feed, domainID})};
}

function buildCardsList(feed: typeof FEED | typeof OTHER_FEED, domainID: number, cardID: number) {
    const card = createMock<Card>({cardID, bank: feed, fundID: String(domainID), state: CONST.EXPENSIFY_CARD.STATE.OPEN});
    return {[`cards_${domainID}_${feed}`]: createMock<WorkspaceCardsList>({[String(cardID)]: card})};
}

function buildPolicy(creditCardAccountID: string | undefined, cardProgramAccounts?: Record<string, string>) {
    return createMock<Policy>({id: '1', connections: {count: {config: {export: {creditCardAccountID, cardProgramAccounts}}, data: {accounts: [CARD_ACCOUNT, BANK_ACCOUNT]}}}});
}

describe('CountCardAccountUtils', () => {
    it('offers only active bank and card accounts for company card expenses', () => {
        // Given an active card account, an inactive one, and a ledger-only account
        // When the card export pickers check which accounts they can offer
        const offeredAccounts = [CARD_ACCOUNT, CLOSED_ACCOUNT, PAYABLE_ACCOUNT].filter(isCountCardExportAccount);

        // Then only the active card account is offered, so card expenses never land in a closed or ledger-only account
        expect(offeredAccounts).toEqual([CARD_ACCOUNT]);
    });

    it('finds no company card account until the admin saves one', () => {
        // Given a workspace with no company card account saved, and one whose saved account was removed from COUNT
        // When the export settings read the company card account
        // Then neither has one, because COUNT doesn't pick an account on its own, so the row stays blank until the admin picks one
        expect(getCountCompanyCardAccount(buildPolicy(undefined))).toBeUndefined();
        expect(getCountCompanyCardAccount(buildPolicy('removed'))).toBeUndefined();
    });

    it("returns the feed's own account when the admin picked one", () => {
        // Given a card feed that exports to its own COUNT account
        const policy = buildPolicy(CARD_ACCOUNT.id, {[FEED]: BANK_ACCOUNT.id});

        // When the export settings read the feed's account
        const account = getCountCardProgramAccount(policy, FEED);

        // Then it's the feed's own account
        expect(account).toBe(BANK_ACCOUNT);
    });

    it('falls back to the company card account for a feed without its own account', () => {
        // Given a workspace where only another feed has its own account
        const policy = buildPolicy(CARD_ACCOUNT.id, {[OTHER_FEED]: BANK_ACCOUNT.id});

        // When the export settings read the account of a feed without its own one
        const account = getCountCardProgramAccount(policy, FEED);

        // Then it's the company card account, which is where the feed's expenses go
        expect(account).toBe(CARD_ACCOUNT);
    });

    it("falls back to the company card account when the feed's account was cleared", () => {
        // Given a feed whose own account was cleared, which leaves an empty value until the backend removes the entry
        const policy = buildPolicy(CARD_ACCOUNT.id, {[FEED]: ''});

        // When the export settings read the feed's account
        const account = getCountCardProgramAccount(policy, FEED);

        // Then the feed follows the company card account again
        expect(account).toBe(CARD_ACCOUNT);
    });

    it("reads the Onyx key of a feed's cards in its own domain", () => {
        // Given a card feed connected in a domain
        // When the export pages build the key of the feed's card list
        const key = getCardsListKey(`${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_ID}`);

        // Then it's the domain's card list for that feed, where the backend keeps the feed's cards
        expect(key).toBe(`cards_${DOMAIN_ID}_${FEED}`);
    });

    it('pairs each card feed with its own cards and skips feeds without cards in their domain', () => {
        // Given the same bank feed in two domains with cards only in the first, and another feed with cards
        const cardFeeds = {...buildCardFeed(FEED, DOMAIN_ID), ...buildCardFeed(FEED, OTHER_DOMAIN_ID), ...buildCardFeed(OTHER_FEED, DOMAIN_ID)};
        const cardLists = {...buildCardsList(FEED, DOMAIN_ID, 1), ...buildCardsList(OTHER_FEED, DOMAIN_ID, 2)};

        // When the export pages list the feeds that have cards
        const feedsWithCards = getCardFeedsWithCards(cardFeeds, cardLists);

        // Then each listed feed carries only its own domain's card list, and the domain without cards is left out,
        // because the card list page it would open shows only that domain's cards
        expect(feedsWithCards.map(({feedWithDomainID, cardsList}) => [feedWithDomainID, Object.keys(cardsList ?? {})])).toEqual([
            [`${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_ID}`, ['1']],
            [`${OTHER_FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_ID}`, ['2']],
        ]);
    });
});
