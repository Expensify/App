import {render} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';

import CountCardProgramAccountPage from '@pages/workspace/accounting/count/export/CountCardProgramAccountPage';

import CONST from '@src/CONST';
import type {Card, Policy, WorkspaceCardsList} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';

import React from 'react';

import createMock from '../utils/createMock';

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const DOMAIN_ID = 9001;
const OTHER_DOMAIN_ID = 9002;
const NVP_KEY = CONST.COMPANY_CARDS.EXPORT_CARD_TYPES.NVP_COUNT_EXPORT_ACCOUNT;

const mockPolicy = createMock<Policy>({id: '1', connections: {count: {config: {export: {}}, data: {accounts: []}}}});

function buildCardFeed(domainID: number, customFeedName: string) {
    return {[`${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${domainID}`]: createMock<CombinedCardFeed>({feed: FEED, domainID, customFeedName})};
}

function buildCardsList(domainID: number, card: Partial<Card>) {
    return {[`cards_${domainID}_${FEED}`]: createMock<WorkspaceCardsList>({[String(card.cardID)]: {bank: FEED, fundID: String(domainID), state: CONST.EXPENSIFY_CARD.STATE.OPEN, ...card}})};
}

const mockCardFeeds = {...buildCardFeed(DOMAIN_ID, 'Visa A'), ...buildCardFeed(OTHER_DOMAIN_ID, 'Visa B')};
const mockCardLists = {...buildCardsList(DOMAIN_ID, {cardID: 1}), ...buildCardsList(OTHER_DOMAIN_ID, {cardID: 2, nameValuePairs: {[NVP_KEY]: 'account-1'}})};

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
jest.mock('@components/MenuItem', () => ({
    Root: ({children}: {children: React.ReactNode}) => children,
    Chevron: () => null,
    BrickRoadIndicator: () => null,
    HelpText: jest.fn(() => null),
}));
jest.mock('@components/MenuItem/presets/MenuItemField', () => ({Row: jest.fn(() => null)}));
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

type CountCardProgramAccountPageProps = React.ComponentProps<typeof CountCardProgramAccountPage>;

describe('CountCardProgramAccountPage', () => {
    it("counts a card with its own account only on its own domain's feed", () => {
        // Given the same bank feed connected in two domains, where only the second domain's card has its own account
        // When the page renders
        render(<CountCardProgramAccountPage {...createMock<CountCardProgramAccountPageProps>({})} />);

        // Then both feeds are listed, but only the second one says a card uses a custom account, because the first
        // domain's card list doesn't have that card
        expect(jest.mocked(MenuItemField.Row).mock.calls.map(([props]) => props.name)).toEqual(['Visa A', 'Visa B']);
        expect(jest.mocked(MenuItem.HelpText).mock.calls.map(([props]) => props.message)).toEqual(['workspace.count.cardAccount.countInfo:1']);
    });
});
