import {act, render, screen} from '@testing-library/react-native';

import OfflineWithFeedback from '@components/OfflineWithFeedback';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import type {ShowContextMenuActionsContextType, ShowContextMenuStateContextType} from '@components/ShowContextMenuContext';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';

import MoneyReportContentCreated from '@pages/inbox/report/MoneyReportContentCreated';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';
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

// MoneyRequestView is irrelevant to this test (it only renders in the combined branch)
jest.mock('@components/ReportActionItem/MoneyRequestView', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="money-request-view" />;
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

const renderWithProps = (props: Partial<React.ComponentProps<typeof MoneyReportContentCreated>>, withReportFeedback = false) => {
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

    return render(
        <OnyxListItemProvider>
            <ShowContextMenuStateContext.Provider value={noopState}>
                <ShowContextMenuActionsContext.Provider value={noopActions}>
                    {withReportFeedback ? (
                        <OfflineWithFeedback
                            pendingAction={merged.report?.pendingFields?.createReport ?? merged.report?.pendingFields?.reportName}
                            errors={merged.report?.errorFields?.createReport ?? merged.report?.errors}
                        >
                            <MoneyReportContentCreated {...merged} />
                        </OfflineWithFeedback>
                    ) : (
                        <MoneyReportContentCreated {...merged} />
                    )}
                </ShowContextMenuActionsContext.Provider>
            </ShowContextMenuStateContext.Provider>
        </OnyxListItemProvider>,
    );
};

describe('MoneyReportContentCreated', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    afterEach(async () => {
        mockMoneyReportView.mockClear();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('does not promote a report move to combined expense feedback', async () => {
        // Given an existing expense moved offline into a single-expense report
        const report = buildExpenseReport();
        const transaction: OnyxTypes.Transaction = {
            ...LHNTestUtils.getFakeTransaction(report.reportID, 1500),
            created: '2026-11-24',
            merchant: 'Merchant',
            pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });

        // When the combined expense view renders
        const view = renderWithProps({report, transaction, transactionThreadReport: buildExpenseReport({reportID: 'thread_1'})});
        await waitForBatchedUpdatesWithAct();

        // Then only the Report field inside the expense owns the move feedback
        expect(view.UNSAFE_getByType(OfflineWithFeedback).props.pendingAction).toBeUndefined();
        expect(view.UNSAFE_getByType(MoneyRequestView).props.hasParentPendingAction).toBe(false);
        const expense = screen.getByTestId('money-request-view');
        expect(expense).toBeTruthy();
    });

    it.each([
        {reportField: undefined, hasMove: false, hasAction: false},
        {reportField: undefined, hasMove: true, hasAction: false},
        {reportField: 'reportName', hasMove: false, hasAction: false},
        {reportField: 'reportName', hasMove: true, hasAction: false},
        {reportField: 'createReport', hasMove: false, hasAction: false},
        {reportField: 'createReport', hasMove: true, hasAction: false},
        {reportField: undefined, hasMove: true, hasAction: true},
        {reportField: 'reportName', hasMove: true, hasAction: true},
        {reportField: 'createReport', hasMove: true, hasAction: true},
    ] as const)('does not double dim with report=$reportField, move=$hasMove and action=$hasAction', async ({reportField, hasMove, hasAction}) => {
        // Given report feedback surrounding the combined view, as ReportScreen renders it
        const report = buildExpenseReport({
            pendingFields: reportField ? {[reportField]: reportField === 'createReport' ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : {},
        });
        const transaction: OnyxTypes.Transaction = {
            ...LHNTestUtils.getFakeTransaction(report.reportID, 1500),
            created: '2026-11-24',
            merchant: 'Merchant',
            pendingFields: hasMove ? {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : {},
        };
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });

        // When the expense is shown under report feedback and its own move feedback
        const action = hasAction ? {...LHNTestUtils.getFakeReportAction(), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : undefined;
        const view = renderWithProps({report, transaction, action, transactionThreadReport: buildExpenseReport({reportID: 'thread_1'})}, true);
        await waitForBatchedUpdatesWithAct();

        // Then exactly one native ancestor dims pending content, and descendants defer their own opacity
        let ancestor = screen.getByTestId('money-request-view').parent;
        let dimmedAncestors = 0;
        while (ancestor) {
            // React Test Renderer leaves props untyped, including style on nodes already identified as native Views.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            if (ancestor.type === View && StyleSheet.flatten<ViewStyle>(ancestor.props.style)?.opacity === 0.5) {
                dimmedAncestors += 1;
            }
            ancestor = ancestor.parent;
        }
        const hasPendingFeedback = !!reportField || hasAction;
        expect(dimmedAncestors).toBe(hasPendingFeedback ? 1 : 0);
        expect(view.UNSAFE_getByType(MoneyRequestView).props.hasParentPendingAction).toBe(hasPendingFeedback);
    });

    it.each([false, true])('does not claim opacity for an errored report rename with pending expense action=%s', async (hasAction) => {
        // Given a report renamed offline after a failed submit left an error that is still visible
        const report = buildExpenseReport({pendingFields: {reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}, errors: {submit: 'Submit failed'}});
        const transaction = {
            ...LHNTestUtils.getFakeTransaction(report.reportID, 1500),
            created: '2026-11-24',
            merchant: 'Merchant',
            pendingFields: {merchant: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });

        // When expense details render under the report's real error-aware feedback
        const action = hasAction ? {...LHNTestUtils.getFakeReportAction(), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : undefined;
        const view = renderWithProps({report, transaction, action, transactionThreadReport: buildExpenseReport({reportID: 'thread_1'})}, true);
        await waitForBatchedUpdatesWithAct();

        // Then only a pending expense action can own ancestor opacity; otherwise fields retain their local feedback
        expect(view.UNSAFE_getByType(MoneyRequestView).props.hasParentPendingAction).toBe(hasAction);
        let ancestor = screen.getByTestId('money-request-view').parent;
        let dimmedAncestors = 0;
        while (ancestor) {
            // React Test Renderer leaves native View styles untyped.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
            if (ancestor.type === View && StyleSheet.flatten<ViewStyle>(ancestor.props.style)?.opacity === 0.5) {
                dimmedAncestors += 1;
            }
            ancestor = ancestor.parent;
        }
        expect(dimmedAncestors).toBe(hasAction ? 1 : 0);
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
});
