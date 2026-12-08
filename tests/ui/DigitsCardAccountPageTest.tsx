import {render} from '@testing-library/react-native';

import MenuItemField from '@components/MenuItem/presets/MenuItemField';

import DigitsCardAccountPage from '@pages/workspace/accounting/digits/export/DigitsCardAccountPage';

import CONST from '@src/CONST';
import type {Card, Policy} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';

import React from 'react';

import createMock from '../utils/createMock';

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const DOMAIN_WITH_CARDS = 9001;
const DOMAIN_WITHOUT_CARDS = 9002;
const CARD_ID = 2002;

const mockPolicy = createMock<Policy>({id: '1', connections: {digits: {config: {export: {}}, data: {accounts: []}}}});
const mockCardFeeds = {
    [`${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_WITH_CARDS}`]: createMock<CombinedCardFeed>({feed: FEED, domainID: DOMAIN_WITH_CARDS, customFeedName: 'Visa with cards'}),
    [`${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${DOMAIN_WITHOUT_CARDS}`]: createMock<CombinedCardFeed>({
        feed: FEED,
        domainID: DOMAIN_WITHOUT_CARDS,
        customFeedName: 'Visa without cards',
    }),
};
const mockCardLists = {
    [`cards_${DOMAIN_WITH_CARDS}_${FEED}`]: {
        [String(CARD_ID)]: createMock<Card>({cardID: CARD_ID, bank: FEED, fundID: String(DOMAIN_WITH_CARDS), state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
    },
};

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
    HelpText: () => null,
}));
jest.mock('@components/MenuItem/presets/MenuItemField', () => ({Row: jest.fn(() => null)}));
jest.mock('@components/OnyxListItemProvider', () => ({useSession: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useCardFeeds', () => jest.fn(() => [mockCardFeeds]));
jest.mock('@hooks/useCardsLists', () => jest.fn(() => [mockCardLists]));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

type DigitsCardAccountPageProps = React.ComponentProps<typeof DigitsCardAccountPage>;

describe('DigitsCardAccountPage', () => {
    it('lists a feed only in the domain that has its cards', () => {
        // Given the same bank feed connected in two domains, with cards assigned in only one of them
        // When the page renders
        render(<DigitsCardAccountPage {...createMock<DigitsCardAccountPageProps>({})} />);

        // Then only that domain's feed is listed, because the card list it opens shows only its own domain's cards, so
        // the other domain's row would open an empty, blocked page
        const listedFeedNames = jest.mocked(MenuItemField.Row).mock.calls.map(([props]) => props.name);
        expect(listedFeedNames).toEqual(['Visa with cards']);
    });
});
