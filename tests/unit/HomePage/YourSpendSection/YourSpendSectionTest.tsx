import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import TextWithTooltip from '@components/TextWithTooltip';
import {getTooltipCoordinates} from '@components/Tooltip/EducationalTooltip/measureTooltipCoordinate';
import GenericTooltip from '@components/Tooltip/GenericTooltip';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type * as CardUtils from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';

import YourSpendSection from '@pages/home/YourSpendSection';
import {buildCardsViewAllQuery} from '@pages/home/YourSpendSection/queries';
import type * as UseYourSpendDataModule from '@pages/home/YourSpendSection/useYourSpendData';
import {useYourSpendData, YOUR_SPEND_ROW_STATE} from '@pages/home/YourSpendSection/useYourSpendData';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import type * as NativeNavigation from '@react-navigation/native';
import type {Ref} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {HostInstance, LayoutRectangle, Pressable as RNPressable, Text as RNText, View as RNView} from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((cb: () => void) => cb()),
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useFocusEffect: jest.fn(),
}));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string) => key),
    })),
);

jest.mock('@hooks/useTheme', () =>
    jest.fn(() => ({
        success: '#00AA44',
        danger: '#E53935',
        border: '#DDDDDD',
        icon: '#888888',
    })),
);

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: false, isSmallScreenWidth: false})),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn(() => [undefined]),
}));

// `getDisplayableExpensifyCards` is used by the per-card row to resolve a `Card` from the CARD_LIST
// Onyx collection. We stub it so cardRows assertions work without needing real Onyx data.
jest.mock('@libs/CardUtils', () => {
    const actual: typeof CardUtils = jest.requireActual('@libs/CardUtils');
    return {
        ...actual,
        getDisplayableExpensifyCards: jest.fn(() => [
            {cardID: 1, lastFourPAN: '1234', nameValuePairs: {}},
            {cardID: 2, lastFourPAN: '5678', nameValuePairs: {}},
        ]),
        getDisplayableThirdPartyCards: jest.fn(() => []),
        getCardDescription: jest.fn(() => 'Card description'),
    };
});

// Mock `CardFeedIcon` so tests can introspect which branch the row picked.
// `isExpensifyCardFeed` is exposed as a testID suffix; `selectedFeed` is rendered
// as a separate testID for the third-party branches.
jest.mock('@components/CardFeedIcon', () => {
    const {View} = jest.requireActual<{View: typeof RNView}>('react-native');
    function MockCardFeedIcon({isExpensifyCardFeed, selectedFeed}: {isExpensifyCardFeed?: boolean; selectedFeed?: string}) {
        if (isExpensifyCardFeed) {
            return <View testID="card-feed-icon-expensify" />;
        }
        return <View testID={`card-feed-icon-feed-${selectedFeed ?? 'unknown'}`} />;
    }
    return MockCardFeedIcon;
});

// Mock `RemainingLimitBar` so tests can assert which stats carry it.
jest.mock('@pages/home/YourSpendSection/RemainingLimitBar', () => {
    const {View} = jest.requireActual<{View: typeof RNView}>('react-native');
    function MockRemainingLimitBar({ref}: {ref?: Ref<HostInstance>}) {
        return (
            <View
                ref={ref}
                testID="remaining-limit-bar"
            />
        );
    }
    return MockRemainingLimitBar;
});

// Jest has no layout, so tests supply the bounds the limit bar and the stat measure.
jest.mock('@components/Tooltip/EducationalTooltip/measureTooltipCoordinate', () => ({
    getTooltipCoordinates: jest.fn(),
}));

// Spied on so tests can drive the hover a truncated text reports on web and read what the limit tooltip is told.
jest.mock('@components/TextWithTooltip', () => {
    const {default: ActualTextWithTooltip} = jest.requireActual<{default: typeof TextWithTooltip}>('@components/TextWithTooltip');
    return jest.fn(ActualTextWithTooltip);
});

jest.mock('@components/Tooltip/GenericTooltip', () => {
    const {default: ActualGenericTooltip} = jest.requireActual<{default: typeof GenericTooltip}>('@components/Tooltip/GenericTooltip');
    return jest.fn(ActualGenericTooltip);
});

jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({accountID: 12345})));

// The real menu opens a popover, so render each item as a plain pressable that triggers `onSelected`.
jest.mock('@components/WidgetHeaderMenu', () => {
    const {Pressable, Text, View} = jest.requireActual<{Pressable: typeof RNPressable; Text: typeof RNText; View: typeof RNView}>('react-native');
    function MockWidgetHeaderMenu({testID, menuItems}: {testID?: string; menuItems: Array<{text: string; onSelected?: () => void}>}) {
        return (
            <View testID={testID}>
                {menuItems.map((item) => (
                    <Pressable
                        key={item.text}
                        accessibilityRole="button"
                        onPress={item.onSelected}
                    >
                        <Text>{item.text}</Text>
                    </Pressable>
                ))}
            </View>
        );
    }
    return MockWidgetHeaderMenu;
});

jest.mock('@pages/home/YourSpendSection/useYourSpendData', () => {
    const actual: typeof UseYourSpendDataModule = jest.requireActual('@pages/home/YourSpendSection/useYourSpendData');
    return {
        ...actual,
        useYourSpendData: jest.fn(() => ({
            approvalRowState: actual.YOUR_SPEND_ROW_STATE.LOADING,
            approvalTotals: {total: undefined, currency: undefined},
            paymentRowState: actual.YOUR_SPEND_ROW_STATE.LOADING,
            paymentTotals: {total: undefined, currency: undefined},
            cardRows: [],
            awaitingApprovalQuery: '',
            repaidLast30DaysQuery: '',
            isApprovalStale: false,
            isPaymentStale: false,
        })),
    };
});

type MockHookData = ReturnType<typeof useYourSpendData>;
type MockCardRow = MockHookData['cardRows'][number];

function mockHook(data: Partial<MockHookData>) {
    jest.mocked(useYourSpendData).mockReturnValue({
        approvalRowState: YOUR_SPEND_ROW_STATE.HIDDEN,
        approvalTotals: {total: undefined, currency: undefined},
        paymentRowState: YOUR_SPEND_ROW_STATE.HIDDEN,
        paymentTotals: {total: undefined, currency: undefined},
        cardRows: [],
        awaitingApprovalQuery: 'type:expense status:outstanding',
        repaidLast30DaysQuery: 'type:expense status:paid',
        isApprovalStale: false,
        isPaymentStale: false,
        ...data,
    });
}

const THIRD_PARTY_BANK = 'vcf' as CardFeedWithNumber;

function companyCardRow(overrides: Partial<MockCardRow> = {}): MockCardRow {
    return {
        cardID: 901,
        query: 'type:expense from:1 cardID:901',
        lastFour: '9876',
        total: 12300,
        currency: 'USD',
        spentFraction: undefined,
        remainingLimit: undefined,
        limitCurrency: 'USD',
        kind: 'thirdParty',
        bank: THIRD_PARTY_BANK,
        fundID: '767578',
        isPersonal: false,
        isReimbursement: false,
        ...overrides,
    };
}

function expensifyCardRow(overrides: Partial<MockCardRow> = {}): MockCardRow {
    return {
        cardID: 1,
        query: 'type:expense from:1 cardID:1',
        lastFour: '1234',
        total: 5000,
        currency: 'USD',
        spentFraction: 0.4,
        remainingLimit: 3000,
        limitCurrency: 'USD',
        kind: 'expensify',
        bank: 'Expensify Card' as CardFeedWithNumber,
        fundID: '999',
        isPersonal: false,
        isReimbursement: false,
        ...overrides,
    };
}

function personalCardRow(overrides: Partial<MockCardRow> = {}): MockCardRow {
    return {
        cardID: 501,
        query: 'type:expense from:1 cardID:501',
        lastFour: '5678',
        total: 2000,
        currency: 'USD',
        spentFraction: undefined,
        remainingLimit: undefined,
        limitCurrency: 'USD',
        kind: 'thirdParty',
        bank: THIRD_PARTY_BANK,
        fundID: undefined,
        isPersonal: true,
        isReimbursement: true,
        ...overrides,
    };
}

describe('YourSpendSection - Reimbursements', () => {
    beforeEach(() => {
        jest.mocked(Navigation.navigate).mockClear();
    });

    it('renders a skeleton for a total that is still loading', () => {
        // Given the approval total has not loaded yet
        mockHook({approvalRowState: YOUR_SPEND_ROW_STATE.LOADING});

        // When the section renders
        render(<YourSpendSection />);

        // Then the stat holds its place with a skeleton
        expect(screen.getByTestId('your-spend-approval-row-skeleton')).toBeOnTheScreen();
    });

    it('renders the approval total once it is ready', () => {
        // Given a ready approval total
        mockHook({approvalRowState: YOUR_SPEND_ROW_STATE.READY, approvalTotals: {total: 18640, currency: 'USD'}});

        // When the section renders
        render(<YourSpendSection />);

        // Then the stat shows inside Reimbursements
        const section = screen.getByTestId('reimbursements-section');
        expect(within(section).getByTestId('your-spend-approval-row')).toBeOnTheScreen();
    });

    it('hides a total that does not apply or has nothing to show', () => {
        // Given the approval total is hidden and the payment total is empty, but a personal card has spend
        mockHook({
            approvalRowState: YOUR_SPEND_ROW_STATE.HIDDEN,
            paymentRowState: YOUR_SPEND_ROW_STATE.HIDDEN_EMPTY,
            cardRows: [personalCardRow()],
        });

        // When the section renders
        render(<YourSpendSection />);

        // Then neither total renders, so the section only holds the card
        expect(screen.queryByTestId('your-spend-approval-row')).toBeNull();
        expect(screen.queryByTestId('your-spend-payment-row')).toBeNull();
        expect(screen.getByTestId('your-spend-card-row-501')).toBeOnTheScreen();
    });

    it('keeps a ready total pressable even when its amount is missing', () => {
        // Given a ready approval total whose snapshot carries no amount
        mockHook({approvalRowState: YOUR_SPEND_ROW_STATE.READY, approvalTotals: {total: undefined, currency: undefined}});

        // When the section renders
        render(<YourSpendSection />);

        // Then the stat renders without an amount instead of a skeleton that would never resolve
        expect(screen.getByTestId('your-spend-approval-row')).toBeOnTheScreen();
        expect(screen.queryByTestId('your-spend-approval-row-skeleton')).toBeNull();
    });

    it('opens the awaiting approval search when its stat is pressed', () => {
        // Given a ready approval total with its search query
        const approvalQuery = 'type:expense status:outstanding from:12345 reimbursable:yes';
        mockHook({approvalRowState: YOUR_SPEND_ROW_STATE.READY, approvalTotals: {total: 100, currency: 'USD'}, awaitingApprovalQuery: approvalQuery});
        render(<YourSpendSection />);

        // When the stat is pressed
        fireEvent.press(screen.getByTestId('your-spend-approval-row'));

        // Then it opens the same search the old row opened
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: approvalQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));
    });

    it('puts personal cards in Reimbursements and never in Company spend', () => {
        // Given a personal card and two company cards with spend, so the sections get their own cards
        mockHook({cardRows: [companyCardRow(), companyCardRow({cardID: 902}), personalCardRow()]});

        // When the sections render
        render(<YourSpendSection />);

        // Then each card lands in its own section
        expect(within(screen.getByTestId('reimbursements-section')).getByTestId('your-spend-card-row-501')).toBeOnTheScreen();
        expect(within(screen.getByTestId('company-spend-section')).queryByTestId('your-spend-card-row-501')).toBeNull();
        expect(within(screen.getByTestId('company-spend-section')).getByTestId('your-spend-card-row-901')).toBeOnTheScreen();
    });

    it('hides the menu when every personal card fits', () => {
        // Given a total and four personal cards, which all fit on Home
        const rows = [501, 502, 503, 504].map((cardID) => personalCardRow({cardID}));
        mockHook({paymentRowState: YOUR_SPEND_ROW_STATE.READY, paymentTotals: {total: 100, currency: 'USD'}, cardRows: rows});

        // When the section renders
        render(<YourSpendSection />);

        // Then there is nothing left for a View all menu to open
        expect(screen.queryByTestId('reimbursements-section-overflow-menu')).toBeNull();
    });

    it('opens the spend of every personal card from View all', () => {
        // Given more personal cards than Home shows, so the section gets a View all menu
        const rows = [501, 502, 503, 504, 505].map((cardID) => personalCardRow({cardID}));
        mockHook({paymentRowState: YOUR_SPEND_ROW_STATE.READY, paymentTotals: {total: 100, currency: 'USD'}, cardRows: rows});
        render(<YourSpendSection />);

        // When View all is picked from its menu
        fireEvent.press(within(screen.getByTestId('reimbursements-section-overflow-menu')).getByText('homePage.yourSpend.viewAll'));

        // Then it opens a search over the reimbursable spend of every personal card, including the one Home leaves out
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_ROOT.getRoute({
                query: buildCardsViewAllQuery(
                    12345,
                    rows.map((row) => row.cardID),
                    true,
                ),
                searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
            }),
        );
    });
});

describe('YourSpendSection - Company spend', () => {
    beforeEach(() => {
        jest.mocked(Navigation.navigate).mockClear();
    });

    afterEach(() => {
        // A test that switches to the narrow layout must not leave it on for the next one, even if it fails.
        const responsiveLayout = jest.mocked(useResponsiveLayout);
        responsiveLayout.mockReturnValue({...responsiveLayout(), shouldUseNarrowLayout: false, isSmallScreenWidth: false});
    });

    it('shows Company spend alone when the member has no reimbursements', () => {
        // Given only company card spend
        mockHook({cardRows: [expensifyCardRow(), companyCardRow()]});

        // When the sections render
        render(<YourSpendSection />);

        // Then Reimbursements doesn't render at all
        expect(screen.queryByTestId('reimbursements-section')).toBeNull();
        expect(screen.getByTestId('company-spend-section')).toBeOnTheScreen();
    });

    it('shows the remaining-limit bar only on Expensify Cards', () => {
        // Given an Expensify Card with a limit and a third-party company card
        mockHook({cardRows: [expensifyCardRow(), companyCardRow()]});

        // When the section renders
        render(<YourSpendSection />);

        // Then only the Expensify Card stat carries the bar, since we have no limit data for other cards
        expect(within(screen.getByTestId('your-spend-card-row-1')).getByTestId('remaining-limit-bar')).toBeOnTheScreen();
        expect(within(screen.getByTestId('your-spend-card-row-901')).queryByTestId('remaining-limit-bar')).toBeNull();
    });

    it('reads the remaining limit out with the Expensify Card stat', () => {
        // Given an Expensify Card with a limit, whose bar tooltip only opens on hover
        mockHook({cardRows: [expensifyCardRow()]});

        // When the section renders
        render(<YourSpendSection />);

        // Then the remaining limit is part of the stat's accessibility label
        expect(screen.getByTestId('your-spend-card-row-1').props.accessibilityLabel).toContain('homePage.yourSpend.remainingLimit');
    });

    it('gives the limit tooltip up while a truncated label or amount shows its own tooltip', () => {
        // Given an Expensify Card with a limit, whose label and amount each open a full-text tooltip when truncated
        mockHook({cardRows: [expensifyCardRow()]});
        jest.mocked(TextWithTooltip).mockClear();
        render(<YourSpendSection />);
        const isLimitTooltipRendered = () => jest.mocked(GenericTooltip).mock.lastCall?.[0].shouldRender;
        const textTooltipHoverReporters = jest.mocked(TextWithTooltip).mock.calls.map(([textProps]) => textProps.onTooltipHoverChange);
        expect(textTooltipHoverReporters).toHaveLength(2);
        expect(isLimitTooltipRendered()).toBe(true);

        for (const reportTooltipHover of textTooltipHoverReporters) {
            // When the pointer is over the truncated label or amount, which opens that text's own tooltip
            act(() => reportTooltipHover?.(true));

            // Then the limit tooltip is not rendered, because the stat would show two overlapping tooltips otherwise
            expect(isLimitTooltipRendered()).toBe(false);

            // When the pointer moves on to the rest of the stat
            act(() => reportTooltipHover?.(false));

            // Then the limit tooltip is back, since hovering anywhere else on the stat opens it
            expect(isLimitTooltipRendered()).toBe(true);
        }
    });

    it.each([
        {barWidth: 48, anchor: 'bar'},
        {barWidth: 0, anchor: 'stat'},
    ])('anchors the limit tooltip on the $anchor when the bar is $barWidth wide', ({barWidth, anchor}) => {
        // Given an Expensify Card with a limit, whose bar measures the given width and whose stat is wider
        const barBounds = {x: 100, y: 20, width: barWidth, height: 4};
        const statBounds = {x: 0, y: 0, width: 140, height: 60};
        const measuredBounds: LayoutRectangle[] = [];
        jest.mocked(getTooltipCoordinates).mockImplementation((_target, callback) => {
            // The bar is always measured first, and the stat only when the bar turns out too narrow
            const bounds = measuredBounds.length === 0 ? barBounds : statBounds;
            measuredBounds.push(bounds);
            callback(bounds);
        });
        mockHook({cardRows: [expensifyCardRow()]});
        // The open tooltip renders through a portal
        render(
            <PortalProvider>
                <YourSpendSection />
            </PortalProvider>,
        );

        // When the pointer enters the stat
        fireEvent(screen.getByTestId('your-spend-card-row-1'), 'hoverIn');

        // Then the tooltip is anchored on the last bounds measured, which is the stat only for a collapsed bar,
        // because a tooltip over a collapsed bar would sit at the stat's edge and cover the label
        expect(measuredBounds.at(-1)).toBe(anchor === 'bar' ? barBounds : statBounds);
        expect(measuredBounds).toHaveLength(anchor === 'bar' ? 1 : 2);
    });

    it('labels Expensify Cards and other cards differently', () => {
        // Given an Expensify Card and a third-party company card
        mockHook({cardRows: [expensifyCardRow(), companyCardRow()]});

        // When the section renders
        render(<YourSpendSection />);

        // Then each label uses its own copy
        expect(within(screen.getByTestId('your-spend-card-row-1')).getByText('homePage.yourSpend.expensifyCard')).toBeOnTheScreen();
        expect(within(screen.getByTestId('your-spend-card-row-901')).getByText('homePage.yourSpend.card')).toBeOnTheScreen();
        expect(within(screen.getByTestId('your-spend-card-row-1')).getByTestId('card-feed-icon-expensify')).toBeOnTheScreen();
        expect(within(screen.getByTestId('your-spend-card-row-901')).queryByTestId('card-feed-icon-expensify')).toBeNull();
    });

    it('drops "Expensify" from the card label on narrow layouts', () => {
        // Given a narrow layout, where a card stat only gets half the row
        const responsiveLayout = jest.mocked(useResponsiveLayout);
        responsiveLayout.mockReturnValue({...responsiveLayout(), shouldUseNarrowLayout: true, isSmallScreenWidth: true});
        mockHook({cardRows: [expensifyCardRow()]});

        // When the section renders
        render(<YourSpendSection />);

        // Then the Expensify Card uses the shorter card label
        expect(within(screen.getByTestId('your-spend-card-row-1')).getByText('homePage.yourSpend.card')).toBeOnTheScreen();
    });

    it('drops "Expensify" from the card label when a wide screen squeezes the section', () => {
        // Given a wide screen with an Expensify Card
        mockHook({cardRows: [expensifyCardRow()]});
        render(<YourSpendSection />);
        expect(within(screen.getByTestId('your-spend-card-row-1')).getByText('homePage.yourSpend.expensifyCard')).toBeOnTheScreen();

        // When the section's grid measures too little width for three stats per row
        const grid = screen
            .getByTestId('company-spend-section')
            .findAll((node) => typeof node.type === 'string' && typeof node.props.onLayout === 'function')
            .at(0);
        if (!grid) {
            throw new Error('The stat grid did not render');
        }
        fireEvent(grid, 'layout', {nativeEvent: {layout: {width: 272, height: 100, x: 0, y: 0}}});

        // Then the card switches to the shorter label so its last four digits still fit the narrower column
        expect(within(screen.getByTestId('your-spend-card-row-1')).getByText('homePage.yourSpend.card')).toBeOnTheScreen();
    });

    it('hides the menu when every company card fits', () => {
        // Given four company cards, which all fit on Home
        mockHook({cardRows: [1001, 1002, 1003, 1004].map((cardID) => companyCardRow({cardID}))});

        // When the section renders
        render(<YourSpendSection />);

        // Then there is nothing left for a View all menu to open
        expect(screen.queryByTestId('company-spend-section-overflow-menu')).toBeNull();
    });

    it('opens the card search when a card stat is pressed', () => {
        // Given a company card with its search query
        const card = companyCardRow();
        mockHook({cardRows: [card]});
        render(<YourSpendSection />);

        // When the stat is pressed
        fireEvent.press(screen.getByTestId('your-spend-card-row-901'));

        // Then it opens the card's last 30 days of expenses
        expect(Navigation.navigate).toHaveBeenLastCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: card.query, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}));
    });

    it('shows at most four cards and keeps the rest in View all', () => {
        // Given six company cards
        const rows = [1001, 1002, 1003, 1004, 1005, 1006].map((cardID) => companyCardRow({cardID, lastFour: String(cardID), query: `type:expense cardID:${cardID}`}));
        mockHook({cardRows: rows});
        render(<YourSpendSection />);

        // When View all is picked
        fireEvent.press(within(screen.getByTestId('company-spend-section-overflow-menu')).getByText('homePage.yourSpend.viewAll'));

        // Then only the first four render on Home, and View all covers every company card
        expect(screen.getByTestId('your-spend-card-row-1004')).toBeOnTheScreen();
        expect(screen.queryByTestId('your-spend-card-row-1005')).toBeNull();
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.SEARCH_ROOT.getRoute({
                query: buildCardsViewAllQuery(
                    12345,
                    rows.map((row) => row.cardID),
                    false,
                ),
                searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES,
            }),
        );
    });

    it('renders nothing when neither section applies', () => {
        // Given no totals and no card spend
        mockHook({});

        // When the slot renders
        const {toJSON} = render(<YourSpendSection />);

        // Then it renders nothing
        expect(toJSON()).toBeNull();
    });
});

describe('YourSpendSection - Combined card', () => {
    afterEach(() => {
        // A test that switches to the narrow layout must not leave it on for the next one, even if it fails.
        const responsiveLayout = jest.mocked(useResponsiveLayout);
        responsiveLayout.mockReturnValue({...responsiveLayout(), shouldUseNarrowLayout: false, isSmallScreenWidth: false});
    });

    it('puts a single reimbursement total and a single company card in one card', () => {
        // Given one reimbursement total and one company card, which would leave two mostly empty cards
        mockHook({approvalRowState: YOUR_SPEND_ROW_STATE.READY, approvalTotals: {total: 18640, currency: 'USD'}, cardRows: [expensifyCardRow()]});

        // When the slot renders
        render(<YourSpendSection />);

        // Then both stats share one card that keeps both titles
        const section = screen.getByTestId('combined-spend-section');
        expect(within(section).getByText('homePage.yourSpend.reimbursementsTitle')).toBeOnTheScreen();
        expect(within(section).getByText('homePage.yourSpend.companySpendTitle')).toBeOnTheScreen();
        expect(within(section).getByTestId('your-spend-approval-row')).toBeOnTheScreen();
        expect(within(section).getByTestId('your-spend-card-row-1')).toBeOnTheScreen();
        expect(screen.queryByTestId('reimbursements-section')).toBeNull();
        expect(screen.queryByTestId('company-spend-section')).toBeNull();
    });

    it('combines a single personal card with a single company card', () => {
        // Given a personal card as the only reimbursement stat and one company card
        mockHook({cardRows: [companyCardRow(), personalCardRow()]});

        // When the slot renders
        render(<YourSpendSection />);

        // Then the personal card still shows, next to the company card in the shared card
        const section = screen.getByTestId('combined-spend-section');
        expect(within(section).getByTestId('your-spend-card-row-501')).toBeOnTheScreen();
        expect(within(section).getByTestId('your-spend-card-row-901')).toBeOnTheScreen();
    });

    it('uses the short card label in the combined card on narrow layouts', () => {
        // Given a narrow layout, where each column gets half of a phone's width
        const responsiveLayout = jest.mocked(useResponsiveLayout);
        responsiveLayout.mockReturnValue({...responsiveLayout(), shouldUseNarrowLayout: true, isSmallScreenWidth: true});
        mockHook({approvalRowState: YOUR_SPEND_ROW_STATE.READY, approvalTotals: {total: 18640, currency: 'USD'}, cardRows: [expensifyCardRow()]});

        // When the slot renders
        render(<YourSpendSection />);

        // Then the stats still share one card, and the Expensify Card drops "Expensify" so its last four digits fit the column
        const section = screen.getByTestId('combined-spend-section');
        expect(within(within(section).getByTestId('your-spend-card-row-1')).getByText('homePage.yourSpend.card')).toBeOnTheScreen();
    });

    it('keeps separate cards when either side has more than one stat', () => {
        // Given two reimbursement totals and one company card
        mockHook({
            approvalRowState: YOUR_SPEND_ROW_STATE.READY,
            approvalTotals: {total: 18640, currency: 'USD'},
            paymentRowState: YOUR_SPEND_ROW_STATE.READY,
            paymentTotals: {total: 100, currency: 'USD'},
            cardRows: [companyCardRow()],
        });

        // When the slot renders
        render(<YourSpendSection />);

        // Then each section keeps its own card, as the side-by-side columns only fit one stat each
        expect(screen.queryByTestId('combined-spend-section')).toBeNull();
        expect(screen.getByTestId('reimbursements-section')).toBeOnTheScreen();
        expect(screen.getByTestId('company-spend-section')).toBeOnTheScreen();
    });
});
