import {act, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import MoneyRequestView from '@components/ReportActionItem/MoneyRequestView';
import type {ShowContextMenuActionsContextType, ShowContextMenuStateContextType} from '@components/ShowContextMenuContext';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';

import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import ReportActionItemContentCreated from '@pages/inbox/report/ReportActionItemContentCreated';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import type {ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet, View} from 'react-native';
import Onyx from 'react-native-onyx';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Only what renders between the expense and its comments matters here, so the expense and the "New" line are stand-ins.
jest.mock('@components/ReportActionItem/MoneyRequestView', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="money-request-view" />;
});
jest.mock('@components/UnreadActionIndicator', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="unread-indicator" />;
});

const threadReport: OnyxTypes.Report = {...LHNTestUtils.getFakeReport(), parentReportID: 'expenseReport1'};
const expenseAction: OnyxTypes.ReportAction = buildOptimisticIOUReportAction({
    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
    amount: 5000,
    currency: CONST.CURRENCY.USD,
    comment: '',
    participants: [],
    transactionID: 'transaction1',
    iouReportID: 'expenseReport1',
    getCurrencyDecimals: () => 2,
});

const contextMenuState: ShowContextMenuStateContextType = {
    anchor: null,
    report: threadReport,
    action: undefined,
    transactionThreadReport: undefined,
    isDisabled: true,
    shouldDisplayContextMenu: false,
};
const contextMenuActions: ShowContextMenuActionsContextType = {
    checkIfContextMenuActive: () => {},
    onShowContextMenu: () => {},
};

const renderExpenseThreadTop = (shouldHideThreadDividerLine: boolean, hasActionsAfterCreated: boolean, action?: OnyxTypes.ReportAction) =>
    render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <ShowContextMenuStateContext.Provider value={{...contextMenuState, action}}>
                    <ShowContextMenuActionsContext.Provider value={contextMenuActions}>
                        <ReportActionItemContentCreated
                            parentReportAction={expenseAction}
                            transactionID="transaction1"
                            draftMessage={undefined}
                            shouldHideThreadDividerLine={shouldHideThreadDividerLine}
                            hasActionsAfterCreated={hasActionsAfterCreated}
                        />
                    </ShowContextMenuActionsContext.Provider>
                </ShowContextMenuStateContext.Provider>
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );

describe('ReportActionItemContentCreated below an expense', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await act(async () => Onyx.clear());
    });

    it('does not dim an existing expense when its thread is created during an offline move', async () => {
        // Given a moved expense with a newly created transaction thread but no expense-wide pending action
        const transaction = {
            ...LHNTestUtils.getFakeTransaction('expenseReport1', 5000),
            transactionID: 'transaction1',
            pendingAction: null,
            pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        };
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}transaction1`, transaction);
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });

        // When the thread's pending CREATED action renders the expense detail
        const view = renderExpenseThreadTop(false, false, {...LHNTestUtils.getFakeReportAction(), pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});
        await waitForBatchedUpdatesWithAct();

        // Then the Report field can own move feedback without the entire detail being dimmed
        expect(view.UNSAFE_getByType(MoneyRequestView).props.hasParentPendingAction).toBe(false);
        let ancestor = screen.getByTestId('money-request-view').parent;
        while (ancestor) {
            if (ancestor.type === View) {
                // React Test Renderer leaves native View styles untyped.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
                expect(StyleSheet.flatten<ViewStyle>(ancestor.props.style)?.opacity).not.toBe(0.5);
            }
            ancestor = ancestor.parent;
        }
    });

    it('separates the expense from its read comments with a rule and a heading', async () => {
        // Given an expense whose comments have all been read
        // When the top of its thread renders
        renderExpenseThreadTop(false, true);
        await waitForBatchedUpdatesWithAct();

        // Then a rule and the "Comments" heading sit between the expense and the comments, with no "New" line
        expect(screen.getByTestId('expense-comments-rule')).toBeOnTheScreen();
        expect(screen.getByText('Comments')).toBeOnTheScreen();
        expect(screen.queryByTestId('unread-indicator')).not.toBeOnTheScreen();
    });

    it('keeps the rule above the heading when the first comment is unread', async () => {
        // Given an expense whose first comment has not been read
        // When the top of its thread renders
        renderExpenseThreadTop(true, true);
        await waitForBatchedUpdatesWithAct();

        // Then the "New" line marks the unread comment under the heading, and the rule still separates the expense from
        // its comments, so the section doesn't lose its top edge when a comment is marked unread
        expect(screen.getByTestId('unread-indicator')).toBeOnTheScreen();
        expect(screen.getByText('Comments')).toBeOnTheScreen();
        expect(screen.getByTestId('expense-comments-rule')).toBeOnTheScreen();

        // And they render in that order: the rule first, then the heading, then the "New" line
        const tree = JSON.stringify(screen.toJSON());
        expect(tree.indexOf('expense-comments-rule')).toBeLessThan(tree.indexOf('"Comments"'));
        expect(tree.indexOf('"Comments"')).toBeLessThan(tree.indexOf('unread-indicator'));
    });

    it('shows no heading while the expense has nothing below it', async () => {
        // Given an expense with no comments or system messages yet
        // When the top of its thread renders
        renderExpenseThreadTop(false, false);
        await waitForBatchedUpdatesWithAct();

        // Then there is nothing to head, so neither the heading nor the rule shows
        expect(screen.queryByText('Comments')).not.toBeOnTheScreen();
        expect(screen.queryByTestId('expense-comments-rule')).not.toBeOnTheScreen();
    });
});
