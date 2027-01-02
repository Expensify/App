import {render} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';

import CountCardAccountPage from '@pages/workspace/accounting/count/export/CountCardAccountPage';

import CONST from '@src/CONST';
import type {Card, Policy, WorkspaceCardsList} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';

import React from 'react';

import createMock from '../utils/createMock';

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const DOMAIN_WITH_CARDS = 9001;
const DOMAIN_WITHOUT_CARDS = 9002;
const CARD_ID = 2002;
const OTHER_CARD_ID = 2003;
const NVP_KEY = CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT;

const mockPolicy = createMock<Policy>({id: '1', connections: {count: {config: {export: {}}, data: {accounts: []}}}});

function buildCardFeed(domainID: number, customFeedName: string) {
    return {[`${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${domainID}`]: createMock<CombinedCardFeed>({feed: FEED, domainID, customFeedName})};
}

function buildCardsList(domainID: number, card: Partial<Card>) {
    return {[`cards_${domainID}_${FEED}`]: createMock<WorkspaceCardsList>({[String(card.cardID)]: {bank: FEED, fundID: String(domainID), state: CONST.EXPENSIFY_CARD.STATE.OPEN, ...card}})};
}

let mockCardFeeds = {};
let mockCardLists = {};

jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/OfflineWithFeedback', () => jest.fn(({children}: {children: React.ReactNode}) => children));
jest.mock('@components/Text', () => () => null);
jest.mock('@components/MenuItem', () => ({
    Root: ({children}: {children: React.ReactNode}) => children,
    Chevron: () => null,
    BrickRoadIndicator: jest.fn(() => null),
    HelpText: jest.fn(() => null),
}));
jest.mock('@components/MenuItem/presets/MenuItemField', () => ({Row: jest.fn(({children}: {children: React.ReactNode}) => children)}));
jest.mock('@components/OnyxListItemProvider', () => ({useSession: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useCardFeeds', () => jest.fn(() => [mockCardFeeds]));
jest.mock('@hooks/useCardsLists', () => jest.fn(() => [mockCardLists]));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string, params?: {count?: number}) => (params?.count ? `${key}:${params.count}` : key),
    })),
);
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

type CountCardAccountPageProps = React.ComponentProps<typeof CountCardAccountPage>;

describe('CountCardAccountPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('lists a feed only in the domain that has its cards', () => {
        // Given the same bank feed connected in two domains, with cards assigned in only one of them
        mockCardFeeds = {...buildCardFeed(DOMAIN_WITH_CARDS, 'Visa with cards'), ...buildCardFeed(DOMAIN_WITHOUT_CARDS, 'Visa without cards')};
        mockCardLists = buildCardsList(DOMAIN_WITH_CARDS, {cardID: CARD_ID});

        // When the page renders
        render(<CountCardAccountPage {...createMock<CountCardAccountPageProps>({})} />);

        // Then only that domain's feed is listed, because the card list it opens shows only its own domain's cards, so
        // the other domain's row would open an empty, blocked page
        const listedFeedNames = jest.mocked(MenuItemField.Row).mock.calls.map(([props]) => props.name);
        expect(listedFeedNames).toEqual(['Visa with cards']);
    });

    it("shows a card's saving state, error and own account only on its own domain's feed", () => {
        // Given the same bank feed connected in two domains, where only the second domain's card has its own account
        // that is still saving and failed once
        mockCardFeeds = {...buildCardFeed(DOMAIN_WITH_CARDS, 'Visa A'), ...buildCardFeed(DOMAIN_WITHOUT_CARDS, 'Visa B')};
        mockCardLists = {
            ...buildCardsList(DOMAIN_WITH_CARDS, {cardID: CARD_ID}),
            ...buildCardsList(DOMAIN_WITHOUT_CARDS, {
                cardID: OTHER_CARD_ID,
                nameValuePairs: {
                    [NVP_KEY]: 'account-1',
                    pendingFields: {[NVP_KEY]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    errorFields: {[NVP_KEY]: {error: 'Failed to save'}},
                },
            }),
        };

        // When the page renders
        render(<CountCardAccountPage {...createMock<CountCardAccountPageProps>({})} />);

        // Then only the second domain's row is greyed out, flagged and counted, because the card list the first row
        // opens doesn't have that card, so following its indicator would lead to a list with nothing to fix
        expect(jest.mocked(MenuItemField.Row).mock.calls.map(([props]) => props.name)).toEqual(['Visa A', 'Visa B']);
        expect(jest.mocked(OfflineWithFeedback).mock.calls.map(([props]) => props.pendingAction)).toEqual([undefined, CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE]);
        expect(jest.mocked(MenuItem.BrickRoadIndicator)).toHaveBeenCalledTimes(1);
        expect(jest.mocked(MenuItem.HelpText).mock.calls.map(([props]) => props.message)).toEqual(['workspace.count.cardAccount.countInfo:1']);
    });
});
