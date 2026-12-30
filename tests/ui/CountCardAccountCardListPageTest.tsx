import {act, render} from '@testing-library/react-native';

import MenuItemField from '@components/MenuItem/presets/MenuItemField';

import CountCardAccountCardListPage from '@pages/workspace/accounting/count/export/CountCardAccountCardListPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, Policy} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';
import type {CountAccount} from '@src/types/onyx/Policy';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const DOMAIN_ID = 9001;
const FEED_WITH_DOMAIN_ID = `${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_ID}` as const;
const CARDS_LIST_KEY = `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${DOMAIN_ID}_${FEED}` as const;
const NVP_KEY = CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT;
const CARD_ACCOUNT: CountAccount = {id: 'card-1', name: 'Company Visa', type: 'Liabilities', subType: 'Credit Cards', isActive: true, isPhysicalAccount: true};
const BANK_ACCOUNT: CountAccount = {id: 'bank-1', name: 'Operating Checking', type: 'Assets', subType: 'Cash & Bank', isActive: true, isPhysicalAccount: true};

const mockPolicy = createMock<Policy>({id: '1', connections: {count: {config: {export: {creditCardAccountID: CARD_ACCOUNT.id}}, data: {accounts: [CARD_ACCOUNT, BANK_ACCOUNT]}}}});
const mockCardFeeds = {[FEED_WITH_DOMAIN_ID]: createMock<CombinedCardFeed>({feed: FEED, domainID: DOMAIN_ID})};

jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/OfflineWithFeedback',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Text', () => () => null);
jest.mock('@components/MenuItem/presets/MenuItemField', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => (props: Record<string, unknown>) => (
    <WrappedComponent
        // eslint-disable-next-line react/jsx-props-no-spreading -- The mock forwards the route the test renders the page with
        {...props}
        policy={mockPolicy}
    />
));
jest.mock('@hooks/useCardFeeds', () => jest.fn(() => [mockCardFeeds]));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

type CountCardAccountCardListPageProps = React.ComponentProps<typeof CountCardAccountCardListPage>;

function buildCard(cardID: number, lastFourPAN: string, overrides: Partial<Card> = {}) {
    return createMock<Card>({cardID, lastFourPAN, bank: FEED, fundID: String(DOMAIN_ID), state: CONST.EXPENSIFY_CARD.STATE.OPEN, ...overrides});
}

/** Keys each card by its ID, the way the feed's card list stores it */
function buildCardsList(...cards: Card[]) {
    return Object.fromEntries(cards.map((card) => [String(card.cardID), card]));
}

/** Reads the account each card row shows last, keyed by the card's name */
function getShownAccountsByCard() {
    return Object.fromEntries(jest.mocked(MenuItemField).mock.calls.map(([props]) => [props.name, props.value]));
}

describe('CountCardAccountCardListPage', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        jest.mocked(MenuItemField).mockClear();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('lists the active cards with the account each one exports to', async () => {
        // Given a card with its own account, a card that follows the feed's account, and a closed card
        await Onyx.set(
            CARDS_LIST_KEY,
            buildCardsList(buildCard(1, '1111', {nameValuePairs: {[NVP_KEY]: BANK_ACCOUNT.id}}), buildCard(2, '2222'), buildCard(3, '3333', {state: CONST.EXPENSIFY_CARD.STATE.CLOSED})),
        );

        // When the page renders
        render(<CountCardAccountCardListPage {...createMock<CountCardAccountCardListPageProps>({route: {params: {policyID: '1', feed: FEED_WITH_DOMAIN_ID}}})} />);
        await waitForBatchedUpdatesWithAct();

        // Then each open card shows its own account, or the feed's account marked as the default, and the closed card
        // isn't listed because it can't export anything
        expect(getShownAccountsByCard()).toEqual({
            [`Visa ${CONST.DOT_SEPARATOR} 1111`]: BANK_ACCOUNT.name,
            [`Visa ${CONST.DOT_SEPARATOR} 2222`]: `${CARD_ACCOUNT.name} (common.default)`,
        });
    });

    it("shows a card's new account once it's saved", async () => {
        // Given two cards that follow the feed's account
        await Onyx.set(CARDS_LIST_KEY, buildCardsList(buildCard(1, '1111'), buildCard(2, '2222')));
        render(<CountCardAccountCardListPage {...createMock<CountCardAccountCardListPageProps>({route: {params: {policyID: '1', feed: FEED_WITH_DOMAIN_ID}}})} />);
        await waitForBatchedUpdatesWithAct();

        // When the second card gets its own account
        await act(async () => {
            await Onyx.merge(CARDS_LIST_KEY, {[String(2)]: {nameValuePairs: {[NVP_KEY]: BANK_ACCOUNT.id}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the second card's row follows its saved account, while the first card still shows the feed's account
        expect(getShownAccountsByCard()).toEqual({
            [`Visa ${CONST.DOT_SEPARATOR} 1111`]: `${CARD_ACCOUNT.name} (common.default)`,
            [`Visa ${CONST.DOT_SEPARATOR} 2222`]: BANK_ACCOUNT.name,
        });
    });
});
