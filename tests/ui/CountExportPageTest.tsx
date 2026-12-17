import {render} from '@testing-library/react-native';

import {updateCountCardHasFeed} from '@libs/actions/connections/Count';
import {findMatchingCards} from '@libs/CardFeedUtils';

import CountExportPage from '@pages/workspace/accounting/count/export/CountExportPage';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';
import type {ToggleSettingOptionRowProps} from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import type {Card, Policy} from '@src/types/onyx';
import type {CombinedCardFeed, CombinedCardFeeds} from '@src/types/onyx/CardFeeds';

import React from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = '1';
const VISA = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const MASTER_CARD = CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD;
const AMEX = CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX;

let mockPolicy = createMock<Policy>({});
let mockCardFeeds: CombinedCardFeeds = {};
let mockFeedsWithActiveCards = new Set<CombinedCardFeed['feed']>();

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
jest.mock('@components/MenuItem/presets/MenuItemField', () => () => null);
jest.mock('@components/Text', () => () => null);
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);
jest.mock('@hooks/useCardFeeds', () => jest.fn(() => [mockCardFeeds]));
jest.mock('@hooks/useCardsLists', () => jest.fn(() => [{}]));
jest.mock('@libs/CardFeedUtils', () => ({
    findMatchingCards: jest.fn(),
}));
jest.mock('@libs/CardUtils', () => ({
    getCustomOrFormattedFeedName: (_translate: unknown, feed: string) => `feed:${feed}`,
}));
jest.mock('@libs/actions/connections/Count', () => ({
    clearCountErrorField: jest.fn(),
    updateCountCardHasFeed: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

type CountExportPageProps = React.ComponentProps<typeof CountExportPage>;

function buildCardFeed(feed: CombinedCardFeed['feed'], domainID: number): CombinedCardFeed {
    return createMock<CombinedCardFeed>({feed, domainID});
}

function renderPage(cardHasFeed: Record<string, boolean> = {}) {
    mockPolicy = createMock<Policy>({id: POLICY_ID, connections: {count: {config: {export: {cardHasFeed}}}}});
    render(<CountExportPage {...createMock<CountExportPageProps>({})} />);
}

/** Reads the toggle rows the page rendered last, keyed by their title */
function getRowsByTitle() {
    const rows: Record<string, ToggleSettingOptionRowProps> = {};
    for (const [props] of jest.mocked(ToggleSettingOptionRow).mock.calls) {
        if (props.title) {
            rows[props.title] = props;
        }
    }
    return rows;
}

describe('CountExportPage', () => {
    beforeEach(() => {
        jest.mocked(ToggleSettingOptionRow).mockClear();
        jest.mocked(updateCountCardHasFeed).mockClear();
        // The page only lists feeds that have active cards, so the test decides which feeds have them
        jest.mocked(findMatchingCards).mockClear();
        jest.mocked(findMatchingCards).mockImplementation(() => [...mockFeedsWithActiveCards].map((feed) => createMock<Card>({bank: feed})));
        mockCardFeeds = {
            [`${VISA}#1`]: buildCardFeed(VISA, 1),
            [`${VISA}#2`]: buildCardFeed(VISA, 2),
            [`${MASTER_CARD}#1`]: buildCardFeed(MASTER_CARD, 1),
            [`${AMEX}#1`]: buildCardFeed(AMEX, 1),
        };
        mockFeedsWithActiveCards = new Set([VISA, MASTER_CARD]);
    });

    it('shows one bank feed toggle per company card feed that has active cards, off unless saved', () => {
        // Given a Visa feed on two domains, a Mastercard feed already marked as having a bank feed, and an Amex feed without active cards
        renderPage({[MASTER_CARD]: true});

        // When the page renders
        const rows = getRowsByTitle();
        const renderedTitles = jest.mocked(ToggleSettingOptionRow).mock.calls.map(([props]) => props.title);

        // Then Visa shows once because the toggle is saved per feed, Amex is left out, and only the saved feed is on
        expect(renderedTitles).toEqual([`feed:${VISA}`, `feed:${MASTER_CARD}`]);
        // Then the cards are matched once for all feeds, not once per feed
        expect(findMatchingCards).toHaveBeenCalledTimes(1);
        expect(rows[`feed:${VISA}`]?.isActive).toBe(false);
        expect(rows[`feed:${MASTER_CARD}`]?.isActive).toBe(true);
    });

    it('saves the feed as having a bank feed when the admin turns its toggle on', () => {
        // Given a feed whose toggle was never changed
        renderPage();

        // When the admin turns it on
        getRowsByTitle()[`feed:${VISA}`]?.onToggle(true);

        // Then the feed is saved as having a bank feed, with nothing saved before to restore if the server rejects it
        expect(updateCountCardHasFeed).toHaveBeenCalledWith(POLICY_ID, VISA, true, undefined);
    });

    it('leaves out the bank feed section when no company card feed has active cards', () => {
        // Given a workspace whose card feeds have no active cards
        mockFeedsWithActiveCards = new Set();

        // When the page renders
        renderPage();

        // Then there's no toggle, because there are no card expenses to export
        expect(jest.mocked(ToggleSettingOptionRow)).not.toHaveBeenCalled();
    });
});
