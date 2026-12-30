import {render} from '@testing-library/react-native';

import MenuItemField from '@components/MenuItem/presets/MenuItemField';

import {updateCountCardHasFeed, updateCountExportToMultipleAccounts} from '@libs/actions/connections/Count';
import {findMatchingCards} from '@libs/CardFeedUtils';

import CountExportPage from '@pages/workspace/accounting/count/export/CountExportPage';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';
import type {ToggleSettingOptionRowProps} from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import type {Card, Policy} from '@src/types/onyx';
import type {CombinedCardFeed, CombinedCardFeeds} from '@src/types/onyx/CardFeeds';
import type {CountExport} from '@src/types/onyx/Policy';

import type {PartialDeep} from 'type-fest';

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
jest.mock(
    '@components/Accordion',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/MenuItem/presets/MenuItemField', () => jest.fn(() => null));
jest.mock('@hooks/useAccordionAnimation', () => () => ({isAccordionExpanded: true, shouldAnimateAccordionSection: false}));
jest.mock('@components/Text', () => () => null);
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        // Appends the count, so the test can read how many feeds and cards a row counted
        translate: (key: string, params?: {count?: number}) => (params?.count === undefined ? key : `${key}:${params.count}`),
    })),
);
jest.mock('@hooks/useCardFeeds', () => jest.fn(() => [mockCardFeeds]));
jest.mock('@hooks/useCardsLists', () => jest.fn(() => [{}]));
jest.mock('@libs/CardFeedUtils', () => ({
    areCardsCustomExportInErrorFields: jest.fn(() => false),
    findMatchingCards: jest.fn(),
    getCardsCustomExportPendingAction: jest.fn(),
    // Two cards on the Visa feed export to accounts of their own
    getCardsUsingCustomExportCount: jest.fn(() => ({totalCount: 2, perFeedCount: {}})),
}));
jest.mock('@libs/CardUtils', () => ({
    getCustomOrFormattedFeedName: (_translate: unknown, feed: string) => `feed:${feed}`,
}));
jest.mock('@libs/actions/connections/Count', () => ({
    clearCountErrorField: jest.fn(),
    updateCountCardHasFeed: jest.fn(),
    updateCountExportToMultipleAccounts: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

type CountExportPageProps = React.ComponentProps<typeof CountExportPage>;

function buildCardFeed(feed: CombinedCardFeed['feed'], domainID: number): CombinedCardFeed {
    return createMock<CombinedCardFeed>({feed, domainID});
}

function renderPage(exportSettings: PartialDeep<CountExport> = {}) {
    mockPolicy = createMock<Policy>({id: POLICY_ID, connections: {count: {config: {export: exportSettings}}}});
    render(<CountExportPage {...createMock<CountExportPageProps>({})} />);
}

/** Reads the value each menu row showed last, keyed by its name */
function getMenuValuesByName() {
    return Object.fromEntries(jest.mocked(MenuItemField).mock.calls.map(([props]) => [props.name, props.value]));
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
        jest.mocked(MenuItemField).mockClear();
        jest.mocked(updateCountCardHasFeed).mockClear();
        jest.mocked(updateCountExportToMultipleAccounts).mockClear();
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
        renderPage({cardHasFeed: {[MASTER_CARD]: true}});

        // When the page renders
        const rows = getRowsByTitle();
        const renderedTitles = jest.mocked(ToggleSettingOptionRow).mock.calls.map(([props]) => props.title);

        // Then Visa shows once because the toggle is saved per feed, Amex is left out, and only the saved feed is on. The
        // multiple accounts toggle comes first, since it belongs with the company card account above it
        expect(renderedTitles).toEqual(['workspace.count.exportToMultipleAccounts', `feed:${VISA}`, `feed:${MASTER_CARD}`]);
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

        // Then there's no toggle, not even the multiple accounts one, because there are no card expenses to export
        expect(jest.mocked(ToggleSettingOptionRow)).not.toHaveBeenCalled();
    });

    it('leaves exporting to multiple accounts off until the admin turns it on, then saves it', () => {
        // Given a COUNT connection where exporting to multiple accounts was never set
        renderPage();
        const multipleAccountsRow = getRowsByTitle()['workspace.count.exportToMultipleAccounts'];
        expect(multipleAccountsRow?.isActive).toBe(false);

        // When the admin turns it on
        multipleAccountsRow?.onToggle(true);

        // Then it's saved as on, and goes back to off if the server rejects it
        expect(updateCountExportToMultipleAccounts).toHaveBeenCalledWith(POLICY_ID, true, false);
    });

    it('counts the card feeds with an account of their own, once each and only when they have active cards', () => {
        // Given exporting to multiple accounts is on, the Visa feed on two domains and the Amex feed have their own account,
        // and two cards have their own account
        renderPage({exportToMultipleAccounts: true, cardProgramAccounts: {[VISA]: 'account-1', [AMEX]: 'account-2'}});

        // When the page renders
        const valuesByName = getMenuValuesByName();

        // Then Visa counts once, because its account is saved per feed, and Amex doesn't count, because it has no active
        // cards to export. The per-card row counts the cards with their own account
        expect(valuesByName['workspace.count.cardProgramAccount.label']).toBe('workspace.count.cardProgramAccount.countInfo:1');
        expect(valuesByName['workspace.count.cardAccount.label']).toBe('workspace.count.cardAccount.countInfo:2');
    });
});
