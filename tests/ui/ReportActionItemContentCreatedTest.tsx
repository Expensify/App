import {act, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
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

const renderExpenseThreadTop = (shouldHideThreadDividerLine: boolean, hasActionsAfterCreated: boolean, context = contextMenuState) =>
    render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <ShowContextMenuStateContext.Provider value={context}>
                    <ShowContextMenuActionsContext.Provider value={contextMenuActions}>
                        <OfflineWithFeedback
                            pendingAction={context.report?.pendingFields?.createReport ?? context.report?.pendingFields?.reportName}
                            errors={context.report?.errorFields?.createReport ?? context.report?.errors}
                        >
                            <ReportActionItemContentCreated
                                parentReportAction={expenseAction}
                                transactionID="transaction1"
                                draftMessage={undefined}
                                shouldHideThreadDividerLine={shouldHideThreadDividerLine}
                                hasActionsAfterCreated={hasActionsAfterCreated}
                            />
                        </OfflineWithFeedback>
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
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        {hasReport: false, hasAction: false, hasErrors: false},
        {hasReport: false, hasAction: true, hasErrors: false},
        {hasReport: true, hasAction: false, hasErrors: false},
        {hasReport: true, hasAction: true, hasErrors: false},
        {hasReport: true, hasAction: false, hasErrors: true},
        {hasReport: true, hasAction: true, hasErrors: true},
    ])('does not double dim with report=$hasReport, action=$hasAction and errors=$hasErrors', async ({hasReport, hasAction, hasErrors}) => {
        // Given a moved expense thread under optional report and action feedback
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}transaction1`, {pendingFields: {reportID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}});
        });
        const context = {
            ...contextMenuState,
            report: {...threadReport, pendingFields: hasReport ? {reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : {}, errors: hasErrors ? {submit: 'Submit failed'} : undefined},
            action: hasAction ? {...expenseAction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE} : undefined,
        };

        // When standalone expense details render
        const view = renderExpenseThreadTop(false, false, context);
        await waitForBatchedUpdatesWithAct();

        // Then genuine report or action feedback owns opacity exactly once, never the report move marker
        const hasPendingOpacity = (hasReport && !hasErrors) || hasAction;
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
        expect(dimmedAncestors).toBe(hasPendingOpacity ? 1 : 0);
        expect(view.UNSAFE_getByType(MoneyRequestView).props.hasParentPendingAction).toBe(hasPendingOpacity);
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
