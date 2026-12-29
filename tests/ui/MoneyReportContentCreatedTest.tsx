import {act, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {ShowContextMenuActionsContextType, ShowContextMenuStateContextType} from '@components/ShowContextMenuContext';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';

import MoneyReportContentCreated from '@pages/inbox/report/MoneyReportContentCreated';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Capture the `isTotalPending` prop forwarded to MoneyReportView. The component itself
// is heavy (theme, currency, breakdown logic); the value we care about for this test
// is whether the parent computes the pending flag correctly.
// Prefix `mock` so jest allows the variable inside the factory below.
const mockMoneyReportView = jest.fn<null, [Record<string, unknown>]>(() => null);
jest.mock('@components/ReportActionItem/MoneyReportView', () => ({
    __esModule: true,
    default: (props: Record<string, unknown>) => mockMoneyReportView(props),
}));

// MoneyRequestView only renders in the combined branch. It counts its mounts, because a remount drops what the user typed in its fields
const mockMoneyRequestViewMount = jest.fn();
jest.mock('@components/ReportActionItem/MoneyRequestView', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    const {useEffect} = jest.requireActual<typeof React>('react');
    return () => {
        useEffect(() => {
            mockMoneyRequestViewMount();
        }, []);
        return <RN.View testID="money-request-view" />;
    };
});

jest.mock('@pages/inbox/report/AnimatedEmptyStateBackground', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="animated-bg" />;
});

const buildExpenseReport = (overrides: Partial<OnyxTypes.Report> = {}): OnyxTypes.Report => ({
    ...LHNTestUtils.getFakeReport([1, 2]),
    type: CONST.REPORT.TYPE.EXPENSE,
    currency: CONST.CURRENCY.USD,
    total: 0,
    ...overrides,
});

const mockCreatedAction = {
    reportActionID: 'created',
    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
    created: '2024-01-01 09:00:00.000',
} as OnyxTypes.ReportAction;

const noopState: ShowContextMenuStateContextType = {
    anchor: null,
    report: undefined,
    action: undefined,
    transactionThreadReport: undefined,
    isDisabled: true,
    shouldDisplayContextMenu: false,
};
const noopActions: ShowContextMenuActionsContextType = {
    checkIfContextMenuActive: () => {},
    onShowContextMenu: () => {},
};

const buildElement = (props: Partial<React.ComponentProps<typeof MoneyReportContentCreated>>) => {
    const merged: React.ComponentProps<typeof MoneyReportContentCreated> = {
        report: undefined,
        policy: undefined,
        transaction: undefined,
        transactionThreadReport: undefined,
        action: undefined,
        shouldHideThreadDividerLine: false,
        threadDivider: null,
        ...props,
    };

    return (
        <OnyxListItemProvider>
            <ShowContextMenuStateContext.Provider value={noopState}>
                <ShowContextMenuActionsContext.Provider value={noopActions}>
                    <MoneyReportContentCreated {...merged} />
                </ShowContextMenuActionsContext.Provider>
            </ShowContextMenuStateContext.Provider>
        </OnyxListItemProvider>
    );
};

const renderWithProps = (props: Partial<React.ComponentProps<typeof MoneyReportContentCreated>>) => render(buildElement(props));

describe('MoneyReportContentCreated', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    afterEach(async () => {
        mockMoneyReportView.mockClear();
        mockMoneyRequestViewMount.mockClear();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('forwards isTotalPending=true when the report has exactly one transaction and the thread report is missing', async () => {
        const report = buildExpenseReport();
        const transaction = LHNTestUtils.getFakeTransaction(report.reportID, 1500);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        });

        renderWithProps({report, transactionThreadReport: undefined});
        await waitForBatchedUpdatesWithAct();

        const lastCall = mockMoneyReportView.mock.calls.at(-1)?.at(0);
        expect(lastCall?.isTotalPending).toBe(true);
    });

    it('forwards isTotalPending=false when the thread report is already present (combined branch)', async () => {
        const report = buildExpenseReport();
        const transaction = LHNTestUtils.getFakeTransaction(report.reportID, 1500);
        const threadReport = buildExpenseReport({reportID: 'thread_1'});

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        });

        renderWithProps({report, transactionThreadReport: threadReport});
        await waitForBatchedUpdatesWithAct();

        // In the combined branch the inline `MoneyReportView` is invoked with `isCombinedReport`
        // and never with `isTotalPending=true`. Assert against every call to be safe.
        const calls = mockMoneyReportView.mock.calls.map((c) => c[0]);
        expect(calls.every((p) => p?.isTotalPending !== true)).toBe(true);
    });

    it('shows no empty-state background above a one-expense report, which opens on the expense fields', async () => {
        // Given a report holding one expense, whose thread is loaded so the report shows that expense's fields
        const report = buildExpenseReport();
        const transaction = LHNTestUtils.getFakeTransaction(report.reportID, 1500);
        const threadReport = buildExpenseReport({reportID: 'thread_1'});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        });

        // When the top of the report renders
        renderWithProps({report, transactionThreadReport: threadReport});
        await waitForBatchedUpdatesWithAct();

        // Then the chat's empty-state illustration doesn't peek through above the fields
        expect(screen.queryByTestId('animated-bg')).not.toBeOnTheScreen();
    });

    it('forwards isTotalPending=false when there are zero transactions', async () => {
        const report = buildExpenseReport();

        renderWithProps({report, transactionThreadReport: undefined});
        await waitForBatchedUpdatesWithAct();

        const lastCall = mockMoneyReportView.mock.calls.at(-1)?.at(0);
        expect(lastCall?.isTotalPending).toBe(false);
    });

    it('forwards isTotalPending=false when there are multiple transactions on the report', async () => {
        const report = buildExpenseReport();
        const t1 = LHNTestUtils.getFakeTransaction(report.reportID, 1500);
        const t2 = LHNTestUtils.getFakeTransaction(report.reportID, 2500);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${t1.transactionID}`, t1);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${t2.transactionID}`, t2);
        });

        renderWithProps({report, transactionThreadReport: undefined});
        await waitForBatchedUpdatesWithAct();

        const lastCall = mockMoneyReportView.mock.calls.at(-1)?.at(0);
        expect(lastCall?.isTotalPending).toBe(false);
    });

    it('forwards isTotalPending=false when the only transaction belongs to a different report', async () => {
        const report = buildExpenseReport();
        const otherReportTransaction = LHNTestUtils.getFakeTransaction('some_other_report', 1500);

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${otherReportTransaction.transactionID}`, otherReportTransaction);
        });

        renderWithProps({report, transactionThreadReport: undefined});
        await waitForBatchedUpdatesWithAct();

        const lastCall = mockMoneyReportView.mock.calls.at(-1)?.at(0);
        expect(lastCall?.isTotalPending).toBe(false);
    });

    it('keeps the expense fields mounted when the first load replaces the CREATED action of the report', async () => {
        // Given a one-expense report shown before its first load, with the CREATED action the app made up for it
        const report = buildExpenseReport();
        const threadReport = buildExpenseReport({reportID: 'thread_1', parentReportID: report.reportID});
        const view = renderWithProps({report, transactionThreadReport: threadReport, action: {...mockCreatedAction, reportActionID: 'created-made-up'}});
        await waitForBatchedUpdatesWithAct();
        expect(mockMoneyRequestViewMount).toHaveBeenCalledTimes(1);

        // When the load brings the CREATED action of the server
        view.rerender(buildElement({report, transactionThreadReport: threadReport, action: {...mockCreatedAction, reportActionID: 'created-server'}}));
        await waitForBatchedUpdatesWithAct();

        // Then the fields stay mounted, because a remount would drop what the user already typed in them
        expect(mockMoneyRequestViewMount).toHaveBeenCalledTimes(1);
    });

    it('mounts new expense fields for the expense of another report', async () => {
        // Given the fields of one report's expense
        const report = buildExpenseReport();
        const threadReport = buildExpenseReport({reportID: 'thread_1', parentReportID: report.reportID});
        const view = renderWithProps({report, transactionThreadReport: threadReport, action: mockCreatedAction});
        await waitForBatchedUpdatesWithAct();

        // When the same row shows another report with its own expense
        const otherReport = buildExpenseReport();
        const otherThreadReport = buildExpenseReport({reportID: 'thread_2', parentReportID: otherReport.reportID});
        view.rerender(buildElement({report: otherReport, transactionThreadReport: otherThreadReport, action: {...mockCreatedAction, reportActionID: 'created-other'}}));
        await waitForBatchedUpdatesWithAct();

        // Then the fields mount again, so nothing typed for the first expense shows in the second
        expect(mockMoneyRequestViewMount).toHaveBeenCalledTimes(2);
    });
});
