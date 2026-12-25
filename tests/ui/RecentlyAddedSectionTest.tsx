/* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return -- jest factory mocks use CommonJS require() which returns untyped modules */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {createTransactionThreadReport} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';

import RecentlyAddedSection from '@pages/home/RecentlyAddedSection';
import type {RecentlyAddedItem} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';
import {useRecentlyAddedData} from '@pages/home/RecentlyAddedSection/useRecentlyAddedData';

import OnyxListItemProvider from '@src/components/OnyxListItemProvider';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());

const mockConvertToDisplayString = jest.fn((amount: number, currency: string) => `${currency} ${amount}`);
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({convertToDisplayString: mockConvertToDisplayString})}));

// The component calls useIsFocused to dismiss the hovered receipt preview on blur; the test harness doesn't
// mount a NavigationContainer, so stub it to a focused state.
jest.mock('@react-navigation/native', () => {
    const actual = jest.requireActual('@react-navigation/native');
    return {
        ...actual,
        useIsFocused: jest.fn(() => true),
    };
});

jest.mock('@hooks/usePopoverPosition', () => {
    const calculatePopoverPosition = jest.fn(() => Promise.resolve({horizontal: 0, vertical: 0, width: 0, height: 0}));
    return jest.fn(() => ({calculatePopoverPosition}));
});

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string, params?: Record<string, unknown>) => (params ? `${key}:${JSON.stringify(params)}` : key)),
        numberFormat: jest.fn((num: number) => num.toString()),
        localeCompare: jest.fn((a: string, b: string) => a.localeCompare(b)),
    })),
);

jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    // borderTransparent is a real style so the separator tests can tell a hidden separator from a visible one
                    get: (_target, key) => (key === 'borderTransparent' ? {borderColor: 'transparent'} : jest.fn(() => ({}))),
                },
            ),
    ),
);

jest.mock('@hooks/useTheme', () => jest.fn(() => ({})));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => new Proxy({}, {get: () => null})),
    useMemoizedLazyIllustrations: jest.fn(() => new Proxy({}, {get: () => null})),
}));

jest.mock('react-native-reanimated', () => {
    return require('react-native-reanimated/mock');
});

jest.mock('@pages/home/RecentlyAddedSection/useRecentlyAddedData', () => ({
    ...jest.requireActual('@pages/home/RecentlyAddedSection/useRecentlyAddedData'),
    useRecentlyAddedData: jest.fn(),
}));

// Partially mock the Report actions so we can assert how many transaction threads get created on a single tap
// (the lazy carousel must never create a thread for a sibling the user hasn't navigated to).
jest.mock('@libs/actions/Report', () => {
    const actual = jest.requireActual('@libs/actions/Report');
    return {
        ...actual,
        createTransactionThreadReport: jest.fn(() => ({reportID: 'created_thread_report'})),
    };
});

// The real MenuItem's pressable doesn't dispatch onPress in this test harness, so mock it (as the repo's
// PopoverMenu/YourSpendSection tests do) to a plain pressable that the overflow menu items can trigger.
jest.mock('@components/MenuItem', () => {
    const ReactModule = require('react');
    const {Text: RNText} = require('react-native');
    function MockMenuItem(props: {title?: string; pressableTestID?: string; onPress?: () => void}) {
        return ReactModule.createElement(RNText, {testID: props.pressableTestID, onPress: props.onPress}, props.title);
    }
    return MockMenuItem;
});

const mockNavigate = jest.mocked(Navigation.navigate);
const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockUseRecentlyAddedData = jest.mocked(useRecentlyAddedData);
const mockCreateTransactionThreadReport = jest.mocked(createTransactionThreadReport);

const ACCOUNT_ID = 12345;

function buildTransaction(transactionID: string, reportID: string, merchant: string, amount: number, created: string): Transaction {
    return {transactionID, reportID, amount, created, currency: 'USD', merchant, comment: {}} as Transaction;
}

const ROW_1_TRANSACTION = buildTransaction('t1', 'thread1', 'Velocity Systems', 87690, '2026-03-26');
const ROW_1: RecentlyAddedItem = {
    transactionID: 't1',
    reportID: 'thread1',
    snapshotTransaction: ROW_1_TRANSACTION,
};
const ROW_2: RecentlyAddedItem = {
    transactionID: 't2',
    reportID: 'thread2',
    snapshotTransaction: buildTransaction('t2', 'thread2', 'Nitro Fuel Supply Co.', 97622, '2026-03-25'),
};

function setWideLayout() {
    mockUseResponsiveLayout.mockReturnValue({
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
    });
}

function setNarrowLayout() {
    mockUseResponsiveLayout.mockReturnValue({
        shouldUseNarrowLayout: true,
        isSmallScreenWidth: true,
        isInNarrowPaneModal: false,
        isExtraSmallScreenHeight: false,
        isMediumScreenWidth: false,
        isLargeScreenWidth: false,
        isExtraLargeScreenWidth: false,
        isExtraSmallScreenWidth: false,
        isSmallScreen: true,
        onboardingIsMediumOrLargerScreenWidth: false,
        isInLandscapeMode: false,
    });
}

function renderRecentlyAddedSection() {
    return render(
        <OnyxListItemProvider>
            <RecentlyAddedSection />
        </OnyxListItemProvider>,
    );
}

describe('RecentlyAddedSection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        setWideLayout();
        mockUseRecentlyAddedData.mockReturnValue({transactions: [], isAwaitingFirstResult: false});
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: 'test@example.com'},
                [ONYXKEYS.IS_LOADING_APP]: false,
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    describe('empty state', () => {
        it('renders the empty state and no rows when there are no expenses', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('recentlyAddedEmptyState')).toBeOnTheScreen();
            expect(screen.queryByTestId('recentlyAddedRow-t1')).not.toBeOnTheScreen();
        });

        it('renders empty-state copy from the recentlyAddedSection namespace', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.recentlyAddedSection.emptyStateMessage')).toBeOnTheScreen();
        });

        it('does not render the overflow menu in the empty state', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('recentlyAddedOverflowMenu')).not.toBeOnTheScreen();
        });

        it('shows the skeleton instead of claiming there are no expenses while a result may still arrive', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [], isAwaitingFirstResult: true});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('recentlyAddedSkeleton')).toBeOnTheScreen();
            expect(screen.queryByTestId('recentlyAddedEmptyState')).not.toBeOnTheScreen();
            expect(screen.queryByText('homePage.recentlyAddedSection.emptyStateMessage')).not.toBeOnTheScreen();
        });

        it('shows the empty state, not an endless skeleton, once the outcome is settled', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('recentlyAddedEmptyState')).toBeOnTheScreen();
            expect(screen.queryByTestId('recentlyAddedSkeleton')).not.toBeOnTheScreen();
        });

        it('keeps rendering rows while a refresh is still in flight', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1], isAwaitingFirstResult: true});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('recentlyAddedRow-t1')).toBeOnTheScreen();
            expect(screen.queryByTestId('recentlyAddedEmptyState')).not.toBeOnTheScreen();
            expect(screen.queryByTestId('recentlyAddedSkeleton')).not.toBeOnTheScreen();
        });
    });

    describe('anonymous user', () => {
        it('hides the entire section (including the empty state) for guests', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [], isAwaitingFirstResult: false});
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            });
            await waitForBatchedUpdatesWithAct();

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('recentlyAddedEmptyState')).not.toBeOnTheScreen();
            expect(screen.queryByText('homePage.recentlyAddedSection.title')).not.toBeOnTheScreen();
        });

        it('still hides the section for guests even when expenses are present', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1], isAwaitingFirstResult: false});
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
            });
            await waitForBatchedUpdatesWithAct();

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('recentlyAddedRow-t1')).not.toBeOnTheScreen();
        });
    });

    describe('rows', () => {
        it('renders one row per expense with the merchant name', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1, ROW_2], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('recentlyAddedRow-t1')).toBeOnTheScreen();
            expect(screen.getByTestId('recentlyAddedRow-t2')).toBeOnTheScreen();
            expect(screen.getByText('Velocity Systems')).toBeOnTheScreen();
            expect(screen.getByText('Nitro Fuel Supply Co.')).toBeOnTheScreen();
            expect(screen.queryByTestId('recentlyAddedEmptyState')).not.toBeOnTheScreen();
        });

        it('hides the separators around a hovered row and brings them back on hover out', async () => {
            // Given three rows, so the middle row has a separator above and below it
            const row3: RecentlyAddedItem = {
                transactionID: 't3',
                reportID: 'thread3',
                snapshotTransaction: buildTransaction('t3', 'thread3', 'Summit Office Goods', 12345, '2026-03-24'),
            };
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1, ROW_2, row3], isAwaitingFirstResult: false});
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByTestId('recentlyAddedRowSeparator-t1')).not.toHaveStyle({borderColor: 'transparent'});
            expect(screen.getByTestId('recentlyAddedRowSeparator-t2')).not.toHaveStyle({borderColor: 'transparent'});

            // When the pointer enters the middle row
            fireEvent(screen.getByTestId('recentlyAddedRow-t2'), 'hoverIn');
            await waitForBatchedUpdatesWithAct();

            // Then both separators touching it disappear, so the rounded hover background doesn't sit between two lines
            expect(screen.getByTestId('recentlyAddedRowSeparator-t1')).toHaveStyle({borderColor: 'transparent'});
            expect(screen.getByTestId('recentlyAddedRowSeparator-t2')).toHaveStyle({borderColor: 'transparent'});

            // When the pointer leaves the row
            fireEvent(screen.getByTestId('recentlyAddedRow-t2'), 'hoverOut');
            await waitForBatchedUpdatesWithAct();

            // Then the separators come back
            expect(screen.getByTestId('recentlyAddedRowSeparator-t1')).not.toHaveStyle({borderColor: 'transparent'});
            expect(screen.getByTestId('recentlyAddedRowSeparator-t2')).not.toHaveStyle({borderColor: 'transparent'});
        });

        it('hides a failed-scan placeholder amount and shows its failure status', async () => {
            // Given a failed Scan whose zero amount is only a placeholder
            const failedScanRow = {
                ...ROW_1,
                snapshotTransaction: {
                    ...ROW_1_TRANSACTION,
                    amount: 0,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
                },
            };
            mockUseRecentlyAddedData.mockReturnValue({transactions: [failedScanRow], isAwaitingFirstResult: false});

            // When the Recently Added row is rendered
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // Then the placeholder is not formatted as a real zero amount and its failed state is clear
            expect(screen.queryByText('USD 0')).not.toBeOnTheScreen();
            expect(screen.getByText(/violations\.shortName\.smartscanFailed/)).toBeOnTheScreen();
        });

        it('does not show a scan failure status for an offline Scan edit that has not failed', async () => {
            // Given an incomplete Scan that is OPEN while its merchant edit is pending offline
            const offlineScanRow = {
                ...ROW_1,
                snapshotTransaction: {
                    ...ROW_1_TRANSACTION,
                    amount: 0,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {state: CONST.IOU.RECEIPT_STATE.OPEN},
                    pendingFields: {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                },
            };
            mockUseRecentlyAddedData.mockReturnValue({transactions: [offlineScanRow], isAwaitingFirstResult: false});

            // When the Recently Added row is rendered
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // Then its placeholder amount stays hidden without incorrectly claiming that scanning failed
            expect(screen.queryByText('USD 0')).not.toBeOnTheScreen();
            expect(screen.queryByText(/violations\.shortName\.smartscanFailed/)).not.toBeOnTheScreen();
        });

        it('shows a zero amount that the user explicitly confirmed', async () => {
            // Given a Scan whose zero amount was explicitly confirmed by the user
            const confirmedZeroRow = {
                ...ROW_1,
                snapshotTransaction: {
                    ...ROW_1_TRANSACTION,
                    amount: 0,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
                    isAmountSet: true,
                },
            };
            mockUseRecentlyAddedData.mockReturnValue({transactions: [confirmedZeroRow], isAwaitingFirstResult: false});

            // When the Recently Added row is rendered
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // Then the confirmed zero remains visible
            expect(screen.getByText('USD 0')).toBeOnTheScreen();
            expect(screen.queryByText(/violations\.shortName\.smartscanFailed/)).not.toBeOnTheScreen();
        });

        it('shows a zero amount on a settled report', async () => {
            // Given a zero-value Scan on a settled report
            const settledZeroRow = {
                ...ROW_1,
                snapshotReport: {reportID: ROW_1.reportID, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED} as Report,
                snapshotTransaction: {
                    ...ROW_1_TRANSACTION,
                    amount: 0,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
                    receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
                },
            };
            mockUseRecentlyAddedData.mockReturnValue({transactions: [settledZeroRow], isAwaitingFirstResult: false});

            // When the Recently Added row is rendered
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // Then the settled zero remains visible
            expect(screen.getByText('USD 0')).toBeOnTheScreen();
            expect(screen.queryByText(/violations\.shortName\.smartscanFailed/)).not.toBeOnTheScreen();
        });
    });

    describe('live row data', () => {
        it('should show the live transaction once it changes after the row rendered', async () => {
            // Given a row rendered from the Search snapshot copy of an expense
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1], isAwaitingFirstResult: false});
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.getByText('Velocity Systems')).toBeOnTheScreen();

            // When the expense is edited offline, which only updates its live transactions_ key and never the snapshot
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${ROW_1.transactionID}`, {
                    ...ROW_1_TRANSACTION,
                    merchant: 'Edited Merchant',
                    pendingFields: {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                });
            });
            await waitForBatchedUpdatesWithAct();

            // Then the row reads its own live transaction and shows the edit instead of the stale snapshot merchant
            expect(screen.getByText('Edited Merchant')).toBeOnTheScreen();
            expect(screen.queryByText('Velocity Systems')).not.toBeOnTheScreen();
        });

        it('should use the live report once it changes after the row rendered', async () => {
            // Given a failed Scan whose zero amount is hidden because the snapshot still has its report open
            const failedScanRow: RecentlyAddedItem = {
                ...ROW_1,
                snapshotReport: {reportID: ROW_1.reportID, statusNum: CONST.REPORT.STATUS_NUM.OPEN},
                snapshotTransaction: {...ROW_1_TRANSACTION, amount: 0, iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN, receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED}},
            };
            mockUseRecentlyAddedData.mockReturnValue({transactions: [failedScanRow], isAwaitingFirstResult: false});
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText('USD 0')).not.toBeOnTheScreen();

            // When the report is reimbursed, which only updates its live report_ key and never the snapshot
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${ROW_1.reportID}`, {reportID: ROW_1.reportID, statusNum: CONST.REPORT.STATUS_NUM.REIMBURSED});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the row reads its own live report, so the zero on a settled report is a real amount and shows
            expect(screen.getByText('USD 0')).toBeOnTheScreen();
        });
    });

    describe('row navigation to the expense RHP on Home', () => {
        it('navigates to SEARCH_REPORT with backTo Home on wide layout', async () => {
            setWideLayout();
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: ROW_1.reportID, backTo: ROUTES.HOME, anchorTransactionID: ROW_1.transactionID}));
        });

        it('navigates to SEARCH_REPORT with backTo Home on narrow layout (carousel available on both layouts)', async () => {
            setNarrowLayout();
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: ROW_1.reportID, backTo: ROUTES.HOME, anchorTransactionID: ROW_1.transactionID}));
        });

        it('opens the tapped expense in a multi-expense report by navigating to its transaction thread', async () => {
            setWideLayout();
            const parentReportID = 'report_multi';
            const threadReportID = 'thread_for_t1';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {reportID: parentReportID, type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 2});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    a1: {
                        reportActionID: 'a1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        childReportID: threadReportID,
                        originalMessage: {IOUTransactionID: 't1'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            mockUseRecentlyAddedData.mockReturnValue({transactions: [{...ROW_1, reportID: parentReportID}], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: threadReportID, backTo: ROUTES.HOME, anchorTransactionID: ROW_1.transactionID}));
        });

        it('stores the known thread of the tapped expense without a read time, so its page can show the expense at once', async () => {
            // Given an expense whose IOU action is stored with its thread ID, while the thread itself was never opened on this device
            setWideLayout();
            const parentReportID = 'report_multi';
            const threadReportID = 'thread_for_t1';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {reportID: parentReportID, type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 2});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    a1: {
                        reportActionID: 'a1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        childReportID: threadReportID,
                        created: '2026-12-20 10:00:00.000',
                        originalMessage: {IOUTransactionID: 't1'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();
            mockUseRecentlyAddedData.mockReturnValue({transactions: [{...ROW_1, reportID: parentReportID}], isAwaitingFirstResult: false});
            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // When the row is pressed
            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            // Then the thread is stored under its parent before the page opens, with the time of the expense's action, and its read time is left to OpenReport
            const threadReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`);
            expect(threadReport).toMatchObject({reportID: threadReportID, parentReportID, parentReportActionID: 'a1', lastVisibleActionCreated: '2026-12-20 10:00:00.000'});
            expect(threadReport?.lastReadTime).toBeUndefined();
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: threadReportID, backTo: ROUTES.HOME, anchorTransactionID: ROW_1.transactionID}));
        });

        it('opens (creating if needed) the transaction thread for an expense in a one-transaction report, not the parent report', async () => {
            setWideLayout();
            const parentReportID = 'report_single';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {reportID: parentReportID, type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 1});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    a1: {reportActionID: 'a1', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, originalMessage: {IOUTransactionID: 't1'}},
                });
            });
            await waitForBatchedUpdatesWithAct();

            mockUseRecentlyAddedData.mockReturnValue({transactions: [{...ROW_1, reportID: parentReportID}], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            expect(mockCreateTransactionThreadReport).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: 'created_thread_report', backTo: ROUTES.HOME, anchorTransactionID: ROW_1.transactionID}));
        });

        it('opens the report of a single-expense report in the table view, not its thread', async () => {
            // Given a user who views single-expense reports in the table view, and an expense alone on its report
            setWideLayout();
            const parentReportID = 'report_single_table';
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.BETAS]: [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW],
                    [ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW]: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {reportID: parentReportID, type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 1});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    a1: {reportActionID: 'a1', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, childReportID: 'thread_for_t1', originalMessage: {IOUTransactionID: 't1'}},
                });
            });
            await waitForBatchedUpdatesWithAct();
            mockUseRecentlyAddedData.mockReturnValue({
                transactions: [{...ROW_1, reportID: parentReportID, snapshotTransaction: {...ROW_1_TRANSACTION, reportID: parentReportID}}],
                isAwaitingFirstResult: false,
            });

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // When the user opens that expense from Home
            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            // Then its report opens, because the thread shows the expense view while the report shows the table the
            // user chose
            expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: parentReportID, backTo: ROUTES.HOME, anchorTransactionID: ROW_1.transactionID}));
        });

        it('keeps opening the thread of a multi-expense report in the table view', async () => {
            // Given a user who views single-expense reports in the table view, and an expense on a report with two
            setWideLayout();
            const parentReportID = 'report_multi_table';
            const threadReportID = 'thread_for_t1';
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.BETAS]: [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW],
                    [ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW]: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {reportID: parentReportID, type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 2});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    a1: {reportActionID: 'a1', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, childReportID: threadReportID, originalMessage: {IOUTransactionID: 't1'}},
                });
            });
            await waitForBatchedUpdatesWithAct();
            mockUseRecentlyAddedData.mockReturnValue({
                transactions: [{...ROW_1, reportID: parentReportID, snapshotTransaction: {...ROW_1_TRANSACTION, reportID: parentReportID}}],
                isAwaitingFirstResult: false,
            });

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // When the user opens that expense from Home
            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            // Then its thread opens as before, because a report with several expenses always shows a table
            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: threadReportID, backTo: ROUTES.HOME, anchorTransactionID: ROW_1.transactionID}));
        });

        it('seeds the prev/next carousel with the IDs and a lazy descriptor for every recently added expense', async () => {
            setWideLayout();
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1, ROW_2], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            const seededIDs = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            const seededDescriptors = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(seededIDs).toEqual([ROW_1.transactionID, ROW_2.transactionID]);
            // The seeded value is the cheap descriptor (parent reportID + transaction), NOT a resolved thread
            // reportID — resolution is deferred to navigation time so opening the list creates no threads.
            expect(seededDescriptors).toEqual({
                [ROW_1.transactionID]: expect.objectContaining({reportID: ROW_1.reportID, transaction: expect.objectContaining({transactionID: ROW_1.transactionID})}),
                [ROW_2.transactionID]: expect.objectContaining({reportID: ROW_2.reportID, transaction: expect.objectContaining({transactionID: ROW_2.transactionID})}),
            });
        });

        it('seeds a pending-delete expense without a descriptor so the carousel follows its live transaction', async () => {
            // Given an expense deleted offline, which stays in the list with strikethrough
            setWideLayout();
            const pendingDeleteRow: RecentlyAddedItem = {...ROW_1, snapshotTransaction: {...ROW_1_TRANSACTION, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}};
            mockUseRecentlyAddedData.mockReturnValue({transactions: [pendingDeleteRow, ROW_2], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            // When the user opens the expense next to it
            fireEvent.press(screen.getByTestId('recentlyAddedRow-t2'));
            await waitForBatchedUpdatesWithAct();

            const seededIDs = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });
            const seededDescriptors = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            // Then the deleted expense keeps its ID, so the carousel can bring it back if the delete rolls back,
            // but gets no descriptor, so nothing keeps it in the arrows once the delete syncs and its live copy is gone
            expect(seededIDs).toEqual([ROW_1.transactionID, ROW_2.transactionID]);
            expect(seededDescriptors).not.toHaveProperty(ROW_1.transactionID);
            expect(seededDescriptors).toHaveProperty(ROW_2.transactionID);
        });

        it('resolves only the tapped expense and creates no threads for siblings (lazy carousel)', async () => {
            setWideLayout();
            const parentReportID = 'report_multi_lazy';
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {reportID: parentReportID, type: CONST.REPORT.TYPE.EXPENSE, transactionCount: 2});
                // Neither sibling has an existing thread (no childReportID), so resolving a sibling requires creating one.
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    a1: {reportActionID: 'a1', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, originalMessage: {IOUTransactionID: 't1'}},
                    a2: {reportActionID: 'a2', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, originalMessage: {IOUTransactionID: 't2'}},
                });
            });
            await waitForBatchedUpdatesWithAct();

            mockUseRecentlyAddedData.mockReturnValue({
                transactions: [
                    {...ROW_1, reportID: parentReportID},
                    {...ROW_2, reportID: parentReportID},
                ],
                isAwaitingFirstResult: false,
            });

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByTestId('recentlyAddedRow-t1'));
            await waitForBatchedUpdatesWithAct();

            // Exactly one thread is created (for the tapped expense), never one per sibling.
            expect(mockCreateTransactionThreadReport).toHaveBeenCalledTimes(1);
            expect(mockCreateTransactionThreadReport).toHaveBeenCalledWith(expect.objectContaining({transaction: expect.objectContaining({transactionID: 't1'})}));
        });
    });

    describe('overflow menu', () => {
        it('renders the ellipsis overflow menu when there are expenses', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('recentlyAddedOverflowMenu')).toBeOnTheScreen();
        });

        it('routes to the Expenses page (SEARCH_ROOT) when the overflow menu action is selected', async () => {
            mockUseRecentlyAddedData.mockReturnValue({transactions: [ROW_1], isAwaitingFirstResult: false});

            renderRecentlyAddedSection();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByTestId('recentlyAddedOverflowMenu'));
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('homePage.recentlyAddedSection.viewAll'));
            await waitForBatchedUpdatesWithAct();

            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(expect.stringContaining(ROUTES.SEARCH_ROOT.route));
        });
    });
});
