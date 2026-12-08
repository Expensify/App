import {render} from '@testing-library/react-native';

import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import HeaderAvatarWithDisplayName from '@components/Header/primitives/HeaderAvatarWithDisplayName';
import MoneyReportHeader from '@components/MoneyReportHeader';
import MoneyReportHeaderActions from '@components/MoneyReportHeaderActions';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';

import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useMoneyReportHeaderMoreContentVisibility from '@hooks/useMoneyReportHeaderMoreContentVisibility';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import {turnOffMobileSelectionMode} from '@libs/actions/MobileSelectionMode';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {Report, Transaction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';
import type {UseOnyxResult} from 'react-native-onyx';

import React from 'react';

import createRandomTransaction from '../../utils/collections/transaction';

const REPORT_ID = '4242';

// The report is opened in an RHP, which is the only place a wide/super-wide RHP can happen.
jest.mock('@react-navigation/native', () => {
    const actualNavigation = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNavigation,
        __esModule: true,
        // The header only turns the shared selection mode off while it is the focused screen, and these tests render
        // it on its own rather than inside a navigator.
        useIsFocused: () => true,
        useRoute: () => {
            const SCREENS_MOCK = jest.requireActual<{default: typeof SCREENS}>('@src/SCREENS').default;
            return {key: 'rhp-route-key', name: SCREENS_MOCK.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT, params: {reportID: REPORT_ID}};
        },
    };
});

// The narrow branch renders `HeaderWithBackButtonAndTitle` with a `title`; the wide branch renders a separate
// tree with `Header.AvatarWithDisplayName` carrying the report. Each is mocked to capture its props so the
// tests can tell which branch rendered and with what.
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));

// `Header`, `Header.BackButton`, `Header.Right` and `Header.Actions` are left real: they are plain layout
// wrappers that pass their children through, which is what lets `MoneyReportHeaderActions` still mount inside
// them and be asserted on below.
jest.mock('@components/Header/primitives/HeaderAvatarWithDisplayName', () => jest.fn(() => null));

// Siblings of the header row are stubbed to keep the render lightweight; only their mounting is asserted.
jest.mock('@components/MoneyReportHeaderActions', () => jest.fn(() => null));
jest.mock('@components/MoneyReportTransactionThreadContext', () => ({useMoneyReportTransactionThread: jest.fn()}));
jest.mock('@components/MoneyReportHeaderMoreContent', () => jest.fn(() => null));
jest.mock('@components/HeaderLoadingBar', () => jest.fn(() => null));

// The route mocked above is a search route, so the wide branch of the header renders the report carousel beside the
// title. These tests are about which header branch renders, not about the arrows, and the real carousels read the
// search contexts and Onyx directly, which the mocks below deliberately do not provide.
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportNavigation', () => jest.fn(() => null));
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportTransactionsNavigation', () => jest.fn(() => null));

// The modal host and the payment animation provider only wrap the content, so render each as a plain
// wrapper that yields its children instead of wiring up their full Onyx/context dependency chains.
jest.mock('@components/MoneyReportHeaderModals', () => {
    const reactModule = jest.requireActual<typeof React>('react');
    return jest.fn(({children}: {children?: React.ReactNode}) => reactModule.createElement(reactModule.Fragment, null, children));
});
jest.mock('@components/PaymentAnimationsContext', () => {
    const reactModule = jest.requireActual<typeof React>('react');
    return {
        __esModule: true,
        PaymentAnimationsProvider: jest.fn(({children}: {children?: React.ReactNode}) => reactModule.createElement(reactModule.Fragment, null, children)),
        usePaymentAnimationsContext: jest.fn(() => ({})),
    };
});

// Only `clearSelectedTransactions` is reached from the header, and only from the narrow back button's press
// handler, which these tests don't fire.
jest.mock('@components/Search/SearchContext', () => ({__esModule: true, useSearchSelectionActions: jest.fn(() => ({clearSelectedTransactions: jest.fn()}))}));

jest.mock('@libs/actions/MobileSelectionMode', () => ({__esModule: true, turnOffMobileSelectionMode: jest.fn(), turnOnMobileSelectionMode: jest.fn()}));

jest.mock('@hooks/useMobileSelectionMode', () => jest.fn());
// The more-content row decides whether the actions sit in the header row or under it. These tests are about the
// selection-mode branch rather than that placement, and the row's real visibility is derived from the filler
// transactions below, so it is pinned to "nothing to show" and the actions stay in the header row.
jest.mock('@hooks/useMoneyReportHeaderMoreContentVisibility', () => jest.fn());
jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => jest.fn());
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => jest.fn());
jest.mock('@hooks/useReportPrimaryAction', () => jest.fn(() => ''));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => new Proxy({}, {get: () => ({})})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: jest.fn((key: string) => key), numberFormat: jest.fn((num: number) => num.toString()), localeCompare: jest.fn()})));

const mockHeaderWithBackButtonAndTitle = jest.mocked(HeaderWithBackButtonAndTitle);
const mockHeaderAvatarWithDisplayName = jest.mocked(HeaderAvatarWithDisplayName);
const mockMoneyReportHeaderActions = jest.mocked(MoneyReportHeaderActions);
const mockUseMobileSelectionMode = jest.mocked(useMobileSelectionMode);
const mockUseMoneyReportHeaderMoreContentVisibility = jest.mocked(useMoneyReportHeaderMoreContentVisibility);
const mockUseNetwork = jest.mocked(useNetwork);
const mockUseOnyx = jest.mocked(useOnyx);
const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockUseResponsiveLayoutOnWideRHP = jest.mocked(useResponsiveLayoutOnWideRHP);
const mockUseTransactionsAndViolationsForReport = jest.mocked(useTransactionsAndViolationsForReport);
const mockTurnOffMobileSelectionMode = jest.mocked(turnOffMobileSelectionMode);

const report: Report = {reportID: REPORT_ID, reportName: 'Expense Report', type: CONST.REPORT.TYPE.EXPENSE};

function createOnyxResult<T>(value: NonNullable<T> | undefined): UseOnyxResult<T> {
    return [value, {status: 'loaded'}];
}

const WIDE_WINDOW: ResponsiveLayoutResult = {
    shouldUseNarrowLayout: false,
    isSmallScreenWidth: false,
    isInNarrowPaneModal: false,
    isExtraSmallScreenHeight: false,
    isMediumScreenWidth: false,
    isLargeScreenWidth: true,
    isExtraLargeScreenWidth: false,
    isExtraSmallScreenWidth: false,
    isSmallScreen: false,
    onboardingIsMediumOrLargerScreenWidth: true,
    isInLandscapeMode: false,
};

// A narrow window: `isSmallScreenWidth` makes every layout hook report a narrow layout.
const NARROW_WINDOW: ResponsiveLayoutResult = {
    ...WIDE_WINDOW,
    shouldUseNarrowLayout: true,
    isSmallScreenWidth: true,
    isSmallScreen: true,
    isLargeScreenWidth: false,
};

// A wide window with the report in an RHP. `useResponsiveLayout` still reports `shouldUseNarrowLayout: true`
// here because of `isInNarrowPaneModal` — window width can never flip it back — which is exactly why the
// header cannot gate its narrow "Select multiple" state on that value.
const WIDE_WINDOW_IN_RHP: ResponsiveLayoutResult = {...WIDE_WINDOW, shouldUseNarrowLayout: true, isInNarrowPaneModal: true};

type RHPWidth = 'narrowPane' | 'wideRHP' | 'superWideRHP';

/**
 * Point both layout hooks at the same window, deriving the wide-RHP hook's values the way the real
 * `useResponsiveLayoutOnWideRHP` does, so these tests can't drift from it.
 */
function mockWindow(layout: ResponsiveLayoutResult, rhpWidth: RHPWidth = 'narrowPane') {
    const isWideRHPDisplayedOnWideLayout = !layout.isSmallScreenWidth && rhpWidth === 'wideRHP';
    const isSuperWideRHPDisplayedOnWideLayout = !layout.isSmallScreenWidth && rhpWidth === 'superWideRHP';

    mockUseResponsiveLayout.mockReturnValue(layout);
    mockUseResponsiveLayoutOnWideRHP.mockReturnValue({
        ...layout,
        shouldUseNarrowLayout: (layout.isSmallScreenWidth || layout.isInNarrowPaneModal) && !isWideRHPDisplayedOnWideLayout && !isSuperWideRHPDisplayedOnWideLayout,
        isWideRHPDisplayedOnWideLayout,
        isSuperWideRHPDisplayedOnWideLayout,
    });
}

/**
 * Put `pendingActions.length` transactions on the report, one per entry, applying that entry's pending action.
 * Only `pendingAction` matters to the header, so the rest of each transaction is filler.
 */
function mockTransactions(pendingActions: Array<Transaction['pendingAction']>) {
    const transactions: Record<string, Transaction> = {};
    for (const [index, pendingAction] of pendingActions.entries()) {
        transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${index}`] = {...createRandomTransaction(index), pendingAction};
    }

    mockUseTransactionsAndViolationsForReport.mockReturnValue({transactions, violations: {}, isLoaded: true});
}

/**
 * `HeaderWithBackButtonAndTitle` (narrow) and `Header.AvatarWithDisplayName` (wide) are now two separate
 * components instead of one conditionally-propped component, so only the branch that actually renders adds a
 * call to its own mock — the other mock's calls would otherwise stay stale from an earlier render in the same
 * test. Clearing both right before every (re)render keeps each mock's call list scoped to the latest render.
 */
const renderHeader = () => {
    const result = render(
        <MoneyReportHeader
            reportID={REPORT_ID}
            onBackButtonPress={jest.fn()}
        />,
    );
    return {
        ...result,
        rerender: (ui: React.ReactElement) => {
            mockHeaderWithBackButtonAndTitle.mockClear();
            mockHeaderAvatarWithDisplayName.mockClear();
            result.rerender(ui);
        },
    };
};

/** The title the most recent render was given — only the narrow selection-mode branch renders this component at all. */
const lastHeaderTitle = () => mockHeaderWithBackButtonAndTitle.mock.calls.at(-1)?.at(0)?.title;

/** The report the most recent render was given — only the wide branch renders this component at all. */
const lastHeaderReport = () => mockHeaderAvatarWithDisplayName.mock.calls.at(-1)?.at(0)?.report;

describe('MoneyReportHeader selection mode header', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
            iouTransactionID: undefined,
            requestParentReportAction: null,
            transactionThreadReportID: 'expense-thread',
            transactionThreadReport: undefined,
            isSingleExpenseTableView: false,
            reportActions: [],
        });

        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseMobileSelectionMode.mockReturnValue(true);
        mockUseMoneyReportHeaderMoreContentVisibility.mockReturnValue({statusBarType: undefined, shouldShowNextStep: false, hasStatusOrNextStep: false});
        mockUseOnyx.mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`) {
                return createOnyxResult<Report>(report);
            }
            return createOnyxResult(undefined);
        });

        // Two live transactions so the "one or no transactions left" cleanup never fires unless a test asks for it.
        mockTransactions([null, null]);
        mockWindow(NARROW_WINDOW);
    });

    it('renders the narrow "Select multiple" header while selection mode is on in a narrow window', () => {
        renderHeader();

        expect(lastHeaderTitle()).toBe('common.selectMultiple');
        expect(mockMoneyReportHeaderActions).not.toHaveBeenCalled();
    });

    it('keeps the "Select multiple" header in a narrow-pane RHP that is not wide or super-wide', () => {
        mockWindow(WIDE_WINDOW_IN_RHP, 'narrowPane');

        renderHeader();

        expect(lastHeaderTitle()).toBe('common.selectMultiple');
        expect(mockMoneyReportHeaderActions).not.toHaveBeenCalled();
    });

    it.each([
        ['wide RHP', 'wideRHP'],
        ['super-wide RHP', 'superWideRHP'],
    ] as const)('swaps the "Select multiple" header for the wide header when a %s is resized back to a wide window with expenses selected', (_label, rhpWidth) => {
        // Long press in a narrow window turns mobile selection mode on and the narrow header appears.
        const {rerender} = renderHeader();
        expect(lastHeaderTitle()).toBe('common.selectMultiple');

        // Resize back to a wide window. Selection mode stays on by design (the selection survives the resize),
        // so the header is what has to adapt.
        mockWindow(WIDE_WINDOW_IN_RHP, rhpWidth);
        rerender(
            <MoneyReportHeader
                reportID={REPORT_ID}
                onBackButtonPress={jest.fn()}
            />,
        );

        expect(mockUseMobileSelectionMode()).toBe(true);
        expect(lastHeaderTitle()).toBeUndefined();
        expect(lastHeaderReport()).toBe(report);
        // `shouldShowHeaderButtonsInHeaderRow` is already true in a wide RHP, so the actions (and with a
        // selection live, the "X selected" dropdown inside them) render in the header row.
        expect(mockMoneyReportHeaderActions).toHaveBeenCalled();
    });

    it.each([
        ['wide RHP', 'wideRHP'],
        ['super-wide RHP', 'superWideRHP'],
    ] as const)('restores the "Select multiple" header when a %s is resized down to a narrow window with expenses selected', (_label, rhpWidth) => {
        mockWindow(WIDE_WINDOW_IN_RHP, rhpWidth);
        const {rerender} = renderHeader();
        expect(lastHeaderTitle()).toBeUndefined();
        expect(mockMoneyReportHeaderActions).toHaveBeenCalled();

        // Forget the wide render's calls so the assertion after the resize only sees the narrow render.
        mockMoneyReportHeaderActions.mockClear();

        mockWindow(NARROW_WINDOW, rhpWidth);
        rerender(
            <MoneyReportHeader
                reportID={REPORT_ID}
                onBackButtonPress={jest.fn()}
            />,
        );

        expect(lastHeaderTitle()).toBe('common.selectMultiple');
        expect(mockMoneyReportHeaderActions).not.toHaveBeenCalled();
    });

    it('renders the wide header when selection mode is off in a wide RHP', () => {
        mockUseMobileSelectionMode.mockReturnValue(false);
        mockWindow(WIDE_WINDOW_IN_RHP, 'wideRHP');

        renderHeader();

        expect(lastHeaderTitle()).toBeUndefined();
        expect(mockMoneyReportHeaderActions).toHaveBeenCalled();
    });

    describe('selection mode cleanup when one or no transactions remain', () => {
        it('preserves a single table selection when a wide RHP is resized to a narrow window and back', () => {
            // Given a selected single-expense table in a wide RHP
            const context = useMoneyReportTransactionThread();
            jest.mocked(useMoneyReportTransactionThread).mockReturnValue({...context, isSingleExpenseTableView: true});
            mockTransactions([null]);
            mockWindow(WIDE_WINDOW_IN_RHP, 'wideRHP');
            const {rerender} = renderHeader();
            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();

            // When resizing switches the header to its narrow selection layout
            mockWindow(NARROW_WINDOW);
            rerender(
                <MoneyReportHeader
                    reportID={REPORT_ID}
                    onBackButtonPress={jest.fn()}
                />,
            );

            // Then resizing does not discard the selected expense
            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();
            expect(lastHeaderTitle()).toBe('common.selectMultiple');

            // When widening the window mounts the normal header actions again
            mockMoneyReportHeaderActions.mockClear();
            mockWindow(WIDE_WINDOW_IN_RHP, 'wideRHP');
            rerender(
                <MoneyReportHeader
                    reportID={REPORT_ID}
                    onBackButtonPress={jest.fn()}
                />,
            );

            // Then the table selection also survives returning to the wide header
            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();
            expect(lastHeaderTitle()).toBeUndefined();
            expect(mockMoneyReportHeaderActions).toHaveBeenCalled();
        });

        it('preserves selection after deleting down to one expense while staying in table view', () => {
            // Given a selected multi-expense table
            const {rerender} = renderHeader();
            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();

            // When another expense is deleted and the remaining expense stays in a one-row table
            const context = useMoneyReportTransactionThread();
            jest.mocked(useMoneyReportTransactionThread).mockReturnValue({...context, isSingleExpenseTableView: true});
            mockTransactions([null, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE]);
            rerender(
                <MoneyReportHeader
                    reportID={REPORT_ID}
                    onBackButtonPress={jest.fn()}
                />,
            );

            // Then the single-expense transition must not exit selection mode
            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();
            expect(lastHeaderTitle()).toBe('common.selectMultiple');
        });

        it.each([NARROW_WINDOW, WIDE_WINDOW_IN_RHP])('keeps a single table expense selected in layout %j', (layout) => {
            // Given a single-expense table still has its underlying expense thread
            const context = useMoneyReportTransactionThread();
            jest.mocked(useMoneyReportTransactionThread).mockReturnValue({...context, isSingleExpenseTableView: true});
            mockWindow(layout);
            mockTransactions([null]);

            // When its focused header renders with mobile selection active
            renderHeader();

            // Then the one-row table must not exit selection mode
            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();
            expect(lastHeaderTitle()).toBe('common.selectMultiple');
        });

        it.each([
            ['narrow window', NARROW_WINDOW, 'narrowPane'],
            ['wide RHP', WIDE_WINDOW_IN_RHP, 'wideRHP'],
            ['super-wide RHP', WIDE_WINDOW_IN_RHP, 'superWideRHP'],
        ] as const)('turns selection mode off in a %s when a single transaction is left', (_label, layout, rhpWidth) => {
            mockWindow(layout, rhpWidth);
            mockTransactions([null]);

            renderHeader();

            expect(mockTurnOffMobileSelectionMode).toHaveBeenCalled();
        });

        it('turns selection mode off in a wide RHP when a single transaction is left after deleting the others', () => {
            mockWindow(WIDE_WINDOW_IN_RHP, 'wideRHP');
            mockTransactions([null, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE]);

            renderHeader();

            expect(mockTurnOffMobileSelectionMode).toHaveBeenCalled();
        });

        it('keeps selection mode on in a wide RHP when a pending delete is still visible offline', () => {
            mockUseNetwork.mockReturnValue({isOffline: true});
            mockWindow(WIDE_WINDOW_IN_RHP, 'wideRHP');
            mockTransactions([null, CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE]);

            renderHeader();

            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();
        });

        it.each([
            ['wide RHP', 'wideRHP'],
            ['super-wide RHP', 'superWideRHP'],
        ] as const)('keeps selection mode on in a %s while two or more transactions remain', (_label, rhpWidth) => {
            mockWindow(WIDE_WINDOW_IN_RHP, rhpWidth);

            renderHeader();

            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();
        });

        it('still runs the cleanup after a wide RHP is resized back to a wide window', () => {
            const {rerender} = renderHeader();
            expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();

            // The cleanup lives outside the narrow-header branch, so widening the window must not skip it.
            mockWindow(WIDE_WINDOW_IN_RHP, 'wideRHP');
            mockTransactions([null]);
            rerender(
                <MoneyReportHeader
                    reportID={REPORT_ID}
                    onBackButtonPress={jest.fn()}
                />,
            );

            expect(mockTurnOffMobileSelectionMode).toHaveBeenCalled();
            expect(lastHeaderTitle()).toBeUndefined();
        });
    });
});
