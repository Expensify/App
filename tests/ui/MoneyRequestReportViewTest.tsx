/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import {act, render, screen} from '@testing-library/react-native';

import MoneyRequestReportActionsList from '@components/MoneyRequestReportView/MoneyRequestReportActionsList';
import MoneyRequestReportView from '@components/MoneyRequestReportView/MoneyRequestReportView';
import OneTransactionThreadCommentRedirectHandler from '@components/MoneyRequestReportView/OneTransactionThreadCommentRedirectHandler';
import ReportActionsSkeletonView from '@components/ReportActionsSkeletonView';
import ReportHeaderSkeletonView from '@components/ReportHeaderSkeletonView';

import {useIsAppLoadPending, useIsReportLoadPending} from '@hooks/useInFlightRequests';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {deletePendingNewTransactionFlags} from '@libs/actions/IOU/PendingNewTransactions';
import * as MoneyRequestReportUtils from '@libs/MoneyRequestReportUtils';
import {buildPendingNewTransactionFlagKey} from '@libs/PendingNewTransactionFlags';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';

import ReportActionsList from '@pages/inbox/report/ReportActionsList';
import UserTypingEventListener from '@pages/inbox/report/UserTypingEventListener';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent} from 'react-native';

import {pendingNewTransactionsSelector} from '@selectors/ReportMetaData';
import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '777';
const MEMBER_EMAIL = 'member@example.com';

jest.mock('@hooks/useRunAfterTransitions', () => (ready: boolean) => ready);
jest.mock('@hooks/useNetwork', () => jest.fn());
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/usePaginatedReportActions', () => jest.fn());
jest.mock('@hooks/useReportTransactionsCollection', () => jest.fn());
jest.mock('@hooks/useInFlightRequests', () => ({
    useIsAppLoadPending: jest.fn(),
    useIsReportLoadPending: jest.fn(),
}));

// useThemeStyles throws without a <ThemeStylesProvider>; return empty styles for most keys and
// a fixed header height for the app-loading layout assertion.
jest.mock('@hooks/useThemeStyles', () => {
    const styleProxy = new Proxy({}, {get: (_target, key) => (key === 'headerBarHeight' ? {height: 80} : {})});
    return jest.fn(() => styleProxy);
});

// The children whose mounting we assert on are mocked so these tests observe only MoneyRequestReportView's
// branch decision (table view vs. chat body + typing listener), not the children's internals.
jest.mock('@components/MoneyRequestReportView/MoneyRequestReportActionsList', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/ReportActionsList', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/UserTypingEventListener', () => jest.fn(() => null));
jest.mock('@components/MoneyRequestReportView/OneTransactionThreadCommentRedirectHandler', () => jest.fn(() => null));

// Header / footer / receipt children are stubbed to keep the render lightweight; OfflineWithFeedback must
// pass its children through because the chat body is mounted inside it.
jest.mock('@libs/actions/IOU/PendingNewTransactions', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/IOU/PendingNewTransactions'),
    deletePendingNewTransactionFlags: jest.fn(),
}));
jest.mock('@components/MoneyReportHeader', () => jest.fn(() => null));
jest.mock('@components/MoneyRequestHeader', () => jest.fn(() => null));
jest.mock('@components/CollapsibleHeaderOnKeyboard', () => jest.fn(() => null));
jest.mock('@components/ReportActionItem/MoneyRequestReceiptView', () => jest.fn(() => null));
jest.mock('@components/ReportActionsSkeletonView', () => jest.fn(() => null));
jest.mock('@components/ReportHeaderSkeletonView', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/ReportFooter', () => jest.fn(() => null));
jest.mock('@components/OfflineWithFeedback', () => {
    const reactModule = jest.requireActual<typeof React>('react');
    return jest.fn(({children}: {children: React.ReactNode}) => reactModule.createElement(reactModule.Fragment, null, children));
});

const mockUseNetwork = useNetwork as jest.MockedFunction<typeof useNetwork>;
const mockUseIsAppLoadPending = jest.mocked(useIsAppLoadPending);
const mockUseIsReportLoadPending = jest.mocked(useIsReportLoadPending);
const mockUseOnyx = useOnyx as jest.MockedFunction<typeof useOnyx>;
const mockUseResponsiveLayout = useResponsiveLayout as jest.MockedFunction<typeof useResponsiveLayout>;
const mockUsePaginatedReportActions = usePaginatedReportActions as jest.MockedFunction<typeof usePaginatedReportActions>;
const mockUseReportTransactionsCollection = useReportTransactionsCollection as jest.MockedFunction<typeof useReportTransactionsCollection>;
const mockMoneyRequestReportActionsList = MoneyRequestReportActionsList as jest.MockedFunction<typeof MoneyRequestReportActionsList>;
const mockReportActionsListBody = ReportActionsList as jest.MockedFunction<typeof ReportActionsList>;
const mockReportActionsSkeletonView = jest.mocked(ReportActionsSkeletonView);
const mockUserTypingEventListener = UserTypingEventListener as jest.MockedFunction<typeof UserTypingEventListener>;
const mockOneTransactionThreadCommentRedirectHandler = jest.mocked(OneTransactionThreadCommentRedirectHandler);
const mockOnCommentRedirectHandlerUnmount = jest.fn();

function MockCommentRedirectHandlerWithUnmount() {
    useEffect(() => mockOnCommentRedirectHandlerUnmount, []);
    return null;
}

const defaultPaginatedReportActionsResult: ReturnType<typeof usePaginatedReportActions> = {
    reportActions: [],
    linkedAction: undefined,
    oldestUnreadReportAction: undefined,
    sortedAllReportActions: undefined,
    hasNewerActions: false,
    hasOlderActions: false,
    report: undefined,
};

const mockReport: OnyxTypes.Report = {
    reportID: REPORT_ID,
    reportName: 'Money Request Report',
    chatReportID: '888',
    ownerAccountID: 1,
    policyID: 'policy',
    lastVisibleActionCreated: '2024-01-01',
    total: 0,
};

const mockReportLoadingState: OnyxTypes.ReportLoadingState = {
    isLoadingInitialReportActions: false,
    isLoadingOlderReportActions: false,
    hasLoadingOlderReportActionsError: false,
    isLoadingNewerReportActions: false,
    hasLoadingNewerReportActionsError: false,
    hasOnceLoadedReportActions: true,
};

// A single non-empty action so the component clears its "no actions yet" skeleton and reaches the branch.
const mockReportActions: OnyxTypes.ReportAction[] = [
    {
        reportActionID: 'a1',
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2024-01-01',
        actorAccountID: 1,
        message: [{type: 'COMMENT', html: 'Hi', text: 'Hi'}],
        originalMessage: {},
        shouldShow: true,
        person: [{type: 'TEXT', style: 'strong', text: 'User'}],
        pendingAction: null,
        errors: {},
    },
];

const getReportView = (onLayout: (event: LayoutChangeEvent) => void) => (
    <MoneyRequestReportView
        report={mockReport}
        reportIDFromRoute={mockReport.reportID}
        reportLoadingState={mockReportLoadingState}
        shouldDisplayReportFooter={false}
        backToRoute={undefined}
        onLayout={onLayout}
    />
);

const renderMoneyRequestReportView = (onLayout: (event: LayoutChangeEvent) => void) => render(getReportView(onLayout));

describe('MoneyRequestReportView', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        mockOneTransactionThreadCommentRedirectHandler.mockImplementation(() => null);

        mockUseNetwork.mockReturnValue({isOffline: false});
        mockUseIsAppLoadPending.mockReturnValue(false);
        mockUseIsReportLoadPending.mockReturnValue(false);
        mockUsePaginatedReportActions.mockReturnValue(defaultPaginatedReportActionsResult);
        mockUseReportTransactionsCollection.mockReturnValue({});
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
        mockUseOnyx.mockImplementation((key: string) => {
            if (key === ONYXKEYS.IS_LOADING_APP) {
                return [false, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        // Drive the branch deterministically: no transactions, a resolved transaction-thread id (so the
        // report isn't treated as empty), and a non-empty filtered action set.
        jest.spyOn(MoneyRequestReportUtils, 'getAllNonDeletedTransactions').mockReturnValue([]);
        jest.spyOn(MoneyRequestReportUtils, 'shouldWaitForTransactions').mockReturnValue(false);
        jest.spyOn(MoneyRequestReportUtils, 'shouldDisplayReportTableView').mockReturnValue(false);
        jest.spyOn(ReportActionsUtils, 'getFilteredReportActionsForReportView').mockReturnValue(mockReportActions);
        jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportAction').mockReturnValue(
            createMock<OnyxTypes.ReportAction<'IOU'>>({childReportID: 'thread-1', reportActionID: 'iou-1'}),
        );
    });

    afterEach(async () => {
        await waitForBatchedUpdatesWithAct();
        await Onyx.clear();
    });

    it.each([
        ['complete cached expense', {}, true],
        ['regular employee opening their own report', {}, true, {ownerAccountID: 2, role: CONST.POLICY.ROLE.USER}],
        ['non-owner admin opening their own report', {}, true, {ownerAccountID: 2}],
        ['member with approval-only access', {}, false, {ownerAccountID: 2, type: CONST.POLICY.TYPE.CORPORATE, role: CONST.POLICY.ROLE.APPROVE_ONLY}],
        ['membership recorded only in the employee list', {}, true, {ownerAccountID: 2, role: undefined, employeeList: {[MEMBER_EMAIL]: {role: CONST.POLICY.ROLE.USER}}}],
        ['pending workspace deletion', {}, false, {ownerAccountID: 2, role: CONST.POLICY.ROLE.USER, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}],
        ['archived workspace', {}, false, {archivedDate: '2026-01-01'}],
        ['lost access', {}, false, {role: undefined}],
        ['different viewer', {}, false],
        ['failed thread', {}, false],
        ['existing thread', {}, false],
        ['different action', {}, false],
        ['missing thread', {}, false],
        ['missing merchant', {merchant: ''}, false],
        ['blank merchant', {merchant: '   '}, false],
        ['pending edit', {pendingFields: {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}, false],
        ['electronic receipt', {hasEReceipt: true}, false],
        ['different report', {reportID: 'other'}, false],
        ['unsynced expense', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}, false],
        ['receipt', {receipt: {receiptID: 42}}, false],
        ['split', {comment: {source: CONST.IOU.TYPE.SPLIT}}, false],
        ['managed card', {managedCard: true}, false],
    ] as const)('checks early draft display for %s', async (scenario, overrides, expected, policyOverrides: Partial<OnyxTypes.Policy> = {}) => {
        // Given a first visit while the report is loading and the workspace role is available locally
        mockUseIsReportLoadPending.mockReturnValue(true);
        const action = jest.spyOn(ReportActionsUtils, 'getOneTransactionThreadReportAction');
        const linked = createMock<OnyxTypes.ReportAction<'IOU'>>({childReportID: 'thread-1', reportActionID: 'iou-1'});
        action.mockReturnValue(scenario === 'existing thread' ? linked : createMock<OnyxTypes.ReportAction<'IOU'>>({reportActionID: 'iou-1'}));
        await Onyx.set(ONYXKEYS.SESSION, {accountID: scenario === 'different viewer' ? 2 : 1, email: MEMBER_EMAIL});
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.POLICY}policy`,
            createMock<OnyxTypes.Policy>({
                id: 'policy',
                type: CONST.POLICY.TYPE.TEAM,
                role: CONST.POLICY.ROLE.ADMIN,
                ownerAccountID: 1,
                ...policyOverrides,
            }),
        );
        const expense = createMock<OnyxTypes.Transaction>({transactionID: '1', reportID: REPORT_ID, merchant: 'Taxi', currency: 'USD', amount: 100, ...overrides});
        jest.spyOn(MoneyRequestReportUtils, 'getAllNonDeletedTransactions').mockReturnValue([expense]);
        mockUseOnyx.mockImplementation((key) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}thread-1` && scenario !== 'missing thread') {
                return [{reportID: 'thread-1', parentReportID: REPORT_ID, parentReportActionID: scenario === 'different action' ? 'other' : 'iou-1'}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
        const onLayout = jest.fn();
        const view = renderMoneyRequestReportView(onLayout);
        action.mockReturnValue(linked);
        view.rerender(getReportView(jest.fn()));
        expect(mockReportActionsListBody.mock.calls.at(-1)?.at(0)?.canShowCachedExpense).toBe(false);

        // When this visit starts creating a thread or that creation has already failed
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}thread-1`, {
                hasOnceLoadedReportActions: false,
                isLoadingInitialReportActions: scenario !== 'failed thread',
            });
        });

        // Then only the submitter with expense access can see their complete, synced expense early
        expect(mockReportActionsListBody.mock.calls.at(-1)?.at(0)?.canShowCachedExpense).toBe(expected);
        view.unmount();
    });

    it('passes report pending state to transaction readiness', () => {
        renderMoneyRequestReportView(jest.fn());

        expect(MoneyRequestReportUtils.shouldWaitForTransactions).toHaveBeenLastCalledWith(mockReport, [], mockReportLoadingState, false, false);
    });

    it('uses the bottom-padded cover while the report is waiting for transactions', () => {
        jest.spyOn(MoneyRequestReportUtils, 'shouldWaitForTransactions').mockReturnValue(true);

        renderMoneyRequestReportView(jest.fn());

        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
        expect(mockReportActionsSkeletonView.mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({shouldAnimate: true}));
        expect(mockReportActionsListBody).not.toHaveBeenCalled();
        expect(mockMoneyRequestReportActionsList).not.toHaveBeenCalled();
    });

    it('uses a static bottom-padded cover while report actions are empty', () => {
        jest.spyOn(ReportActionsUtils, 'getFilteredReportActionsForReportView').mockReturnValue([]);

        renderMoneyRequestReportView(jest.fn());

        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
        expect(mockReportActionsSkeletonView.mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({shouldAnimate: false}));
        expect(mockReportActionsListBody).not.toHaveBeenCalled();
        expect(mockMoneyRequestReportActionsList).not.toHaveBeenCalled();
    });

    it('uses the bottom-padded cover while the app is loading', () => {
        mockUseIsAppLoadPending.mockReturnValue(true);

        renderMoneyRequestReportView(jest.fn());

        expect(screen.getByTestId('ReportActionsSkeletonCover')).toBeTruthy();
        expect(screen.UNSAFE_getByType(ReportHeaderSkeletonView).parent).toHaveStyle({height: 80});
        expect(mockReportActionsSkeletonView.mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({shouldAnimate: true}));
        expect(mockReportActionsListBody).not.toHaveBeenCalled();
        expect(mockMoneyRequestReportActionsList).not.toHaveBeenCalled();
    });

    it('mounts the chat list body and the typing listener (not the table view) for a transaction-thread report', () => {
        const onLayout = jest.fn();

        renderMoneyRequestReportView(onLayout);

        expect(mockMoneyRequestReportActionsList).not.toHaveBeenCalled();
        expect(mockReportActionsListBody).toHaveBeenCalled();
        // The body is fed the report's own id and the warm-timing onLayout is forwarded through.
        expect(mockReportActionsListBody.mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({reportID: REPORT_ID, onLayout}));
        // Typing is preserved in the transaction-thread view by mounting the listener as a sibling of the body.
        expect(mockUserTypingEventListener).toHaveBeenCalled();
        expect(mockUserTypingEventListener.mock.calls.at(-1)?.at(0)).toEqual(expect.objectContaining({report: mockReport}));
    });

    it('mounts the money-request table view (not the chat body or typing listener) when a table view should display', () => {
        jest.spyOn(MoneyRequestReportUtils, 'shouldDisplayReportTableView').mockReturnValue(true);

        renderMoneyRequestReportView(jest.fn());

        expect(mockMoneyRequestReportActionsList).toHaveBeenCalled();
        expect(mockReportActionsListBody).not.toHaveBeenCalled();
        expect(mockUserTypingEventListener).not.toHaveBeenCalled();
    });

    it('passes the table only the second expense as new when a one-expense report gains another and switches to the table', () => {
        // Given a one-expense report, which shows the single-expense view instead of the table, with the real transaction and layout rules
        jest.mocked(MoneyRequestReportUtils.getAllNonDeletedTransactions).mockRestore();
        jest.mocked(MoneyRequestReportUtils.shouldDisplayReportTableView).mockRestore();
        const expenseReport: OnyxTypes.Report = {...mockReport, type: CONST.REPORT.TYPE.EXPENSE};
        const firstTransaction = {transactionID: 'first', reportID: REPORT_ID, amount: 100, currency: 'USD', created: '2024-01-01'} as OnyxTypes.Transaction;
        const secondTransaction = {transactionID: 'second', reportID: REPORT_ID, amount: 200, currency: 'USD', created: '2024-01-02'} as OnyxTypes.Transaction;
        const renderReportView = () => (
            <MoneyRequestReportView
                report={expenseReport}
                reportIDFromRoute={REPORT_ID}
                reportLoadingState={mockReportLoadingState}
                shouldDisplayReportFooter={false}
                backToRoute={undefined}
                onLayout={jest.fn()}
            />
        );
        mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: mockReportActions});
        mockUseReportTransactionsCollection.mockReturnValue({[`${ONYXKEYS.COLLECTION.TRANSACTION}first`]: firstTransaction});
        const {rerender} = render(renderReportView());
        expect(mockMoneyRequestReportActionsList).not.toHaveBeenCalled();

        // When a second expense arrives, for example from another device, which switches the report to the table
        mockUseReportTransactionsCollection.mockReturnValue({
            [`${ONYXKEYS.COLLECTION.TRANSACTION}first`]: firstTransaction,
            [`${ONYXKEYS.COLLECTION.TRANSACTION}second`]: secondTransaction,
        });
        rerender(renderReportView());

        // Then the table gets the second expense as new, since this view stayed mounted and already knew the first one
        const tableProps = mockMoneyRequestReportActionsList.mock.calls.at(-1)?.at(0);
        expect(tableProps?.newTransactions.map((transaction) => transaction.transactionID)).toEqual(['second']);
    });

    it('keeps the new expense flags until the table shows its rows', () => {
        jest.useFakeTimers();
        try {
            // Given a report showing the single-expense view whose expense is still flagged as new
            const transaction = {transactionID: 'flagged', reportID: REPORT_ID, amount: 100, currency: 'USD', created: '2024-01-01'} as OnyxTypes.Transaction;
            const flagKey = buildPendingNewTransactionFlagKey('flagged', Date.now());
            jest.spyOn(MoneyRequestReportUtils, 'getAllNonDeletedTransactions').mockReturnValue([transaction]);
            mockUseReportTransactionsCollection.mockReturnValue({[`${ONYXKEYS.COLLECTION.TRANSACTION}flagged`]: transaction});
            mockUsePaginatedReportActions.mockReturnValue({...defaultPaginatedReportActionsResult, reportActions: mockReportActions});
            const pendingNewTransactions = pendingNewTransactionsSelector({pendingNewTransactionIDs: {[flagKey]: true}});
            mockUseOnyx.mockImplementation((key) => {
                if (key === `${ONYXKEYS.COLLECTION.REPORT_METADATA}${REPORT_ID}`) {
                    return [pendingNewTransactions, {status: 'loaded'}];
                }
                return [key === ONYXKEYS.IS_LOADING_APP ? false : undefined, {status: 'loaded'}];
            });
            const {rerender} = renderMoneyRequestReportView(jest.fn());

            // When the deletion delay passes while the table is hidden
            act(() => {
                jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_DELETION_DELAY);
            });

            // Then the flag is kept, since no table row could show its highlight yet
            expect(deletePendingNewTransactionFlags).not.toHaveBeenCalled();

            // When the report switches to the table and the deletion delay passes
            jest.spyOn(MoneyRequestReportUtils, 'shouldDisplayReportTableView').mockReturnValue(true);
            rerender(
                <MoneyRequestReportView
                    report={mockReport}
                    reportIDFromRoute={mockReport.reportID}
                    reportLoadingState={mockReportLoadingState}
                    shouldDisplayReportFooter={false}
                    backToRoute={undefined}
                    onLayout={jest.fn()}
                />,
            );
            act(() => {
                jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_DELETION_DELAY);
            });

            // Then the flag is deleted, since the table has shown the row it marks
            expect(deletePendingNewTransactionFlags).toHaveBeenCalledWith(REPORT_ID, [flagKey]);
        } finally {
            jest.useRealTimers();
        }
    });

    it('keeps the comment redirect handler mounted while an added expense turns the report into a table', () => {
        // Given a report with one expense, which shows the comments of the expense's thread
        mockOneTransactionThreadCommentRedirectHandler.mockImplementation(MockCommentRedirectHandlerWithUnmount);
        jest.spyOn(MoneyRequestReportUtils, 'getAllNonDeletedTransactions').mockReturnValue([{transactionID: '1', reportID: REPORT_ID} as OnyxTypes.Transaction]);
        const {rerender} = renderMoneyRequestReportView(jest.fn());
        expect(mockReportActionsListBody).toHaveBeenCalled();

        // When a second expense is added, so the report lists its expenses in a table
        jest.spyOn(MoneyRequestReportUtils, 'getAllNonDeletedTransactions').mockReturnValue([
            {transactionID: '1', reportID: REPORT_ID} as OnyxTypes.Transaction,
            {transactionID: '2', reportID: REPORT_ID} as OnyxTypes.Transaction,
        ]);
        jest.spyOn(MoneyRequestReportUtils, 'shouldDisplayReportTableView').mockReturnValue(true);
        rerender(
            <MoneyRequestReportView
                report={mockReport}
                reportIDFromRoute={mockReport.reportID}
                reportLoadingState={mockReportLoadingState}
                shouldDisplayReportFooter={false}
                backToRoute={undefined}
                onLayout={jest.fn()}
            />,
        );

        // Then the handler gets the table without remounting, so it still knows the comment was shown inline
        expect(mockMoneyRequestReportActionsList).toHaveBeenCalled();
        expect(mockOneTransactionThreadCommentRedirectHandler.mock.calls.at(-1)?.at(0)).toEqual({isReportShownAsTable: true, hasOneExpense: false, hasPendingAddedExpense: false});
        expect(mockOnCommentRedirectHandlerUnmount).not.toHaveBeenCalled();
    });

    it.each([
        {layout: 'its one expense with the comments of its thread', isReportShownAsTable: false, transactionIDs: ['1'], hasOneExpense: true, pendingAddTransactionID: undefined},
        {layout: 'a table chosen for its one expense', isReportShownAsTable: true, transactionIDs: ['1'], hasOneExpense: true, pendingAddTransactionID: undefined},
        {layout: 'a table of several expenses', isReportShownAsTable: true, transactionIDs: ['1', '2'], hasOneExpense: false, pendingAddTransactionID: undefined},
        {layout: 'a table with an expense still being added', isReportShownAsTable: true, transactionIDs: ['1', '2'], hasOneExpense: false, pendingAddTransactionID: '2'},
    ])('tells the comment redirect handler that the report shows $layout', ({isReportShownAsTable, transactionIDs, hasOneExpense, pendingAddTransactionID}) => {
        // Given a report with these expenses, one of them maybe still being added from this device, shown in this layout
        jest.spyOn(MoneyRequestReportUtils, 'getAllNonDeletedTransactions').mockReturnValue(
            transactionIDs.map(
                (transactionID) =>
                    ({
                        transactionID,
                        reportID: REPORT_ID,
                        pendingAction: transactionID === pendingAddTransactionID ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : undefined,
                    }) as OnyxTypes.Transaction,
            ),
        );
        jest.spyOn(MoneyRequestReportUtils, 'shouldDisplayReportTableView').mockReturnValue(isReportShownAsTable);

        // When the report is rendered
        renderMoneyRequestReportView(jest.fn());

        // Then the handler gets the rendered layout, whether there is one expense and whether one is still being added, to tell a chosen table from added expenses
        expect(mockOneTransactionThreadCommentRedirectHandler.mock.calls.at(-1)?.at(0)).toEqual({isReportShownAsTable, hasOneExpense, hasPendingAddedExpense: !!pendingAddTransactionID});
    });
});
