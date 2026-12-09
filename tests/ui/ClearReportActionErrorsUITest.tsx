import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';

import useReportsParentHierarchy from '@hooks/useReportsParentHierarchy';

import * as ClearReportActionErrorsActions from '@libs/actions/ClearReportActionErrors';
import * as DeleteMoneyRequestActions from '@libs/actions/IOU/DeleteMoneyRequest';
import {setHasRadio} from '@libs/NetworkState';
import {getIOUActionForReportID} from '@libs/ReportActionsUtils';
import {buildOptimisticIOUReportAction} from '@libs/ReportUtils';

import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import * as ReportActionUtils from '@src/libs/ReportActionsUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, ReportActions, Transaction} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import * as NativeNavigation from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomTransaction from '../utils/collections/transaction';
import getOnyxValue from '../utils/getOnyxValue';
import {createMockReport, getFakeReportAction} from '../utils/ReportTestUtils';
import {getCurrencyDecimalsLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('@react-navigation/native');

const ACTOR_ACCOUNT_ID = 123456789;
const ACTOR_EMAIL = 'test@test.com';
const REPORT_ID = '12345';
const REPORT_ACTION_ID = '99999';
const CHILD_REPORT_ID = '67890';
const CHILD_REPORT_ACTION_ID = '88888';
const PARENT_REPORT_ACTION_ID = '55555';
const GRANDPARENT_REPORT_ID = '44444';
const GRANDPARENT_REPORT_ACTION_ID = '33333';
const UNRELATED_REPORT_ID = '22222';
const SPLIT_CHILD_TRANSACTION_ID = '77777';
const SPLIT_CONTAINER_TRANSACTION_ID = '66666';
const SEND_MONEY_TRANSACTION_ID = '11111';

const DEFAULT_ERROR_TIMESTAMP = Date.now() * 1000;
const DEFAULT_ERRORS = {[DEFAULT_ERROR_TIMESTAMP]: 'Something went wrong. Please try again.'};

function getReportActionsFromOnyx(reportID: string): Promise<ReportActions | undefined> {
    return new Promise((resolve) => {
        const connection = Onyx.connect({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value ?? undefined);
            },
        });
    });
}

describe('ClearReportActionErrors UI', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        initOnyxDerivedValues();
        jest.spyOn(NativeNavigation, 'useRoute').mockReturnValue({key: '', name: ''});
        jest.spyOn(ReportActionUtils, 'getIOUActionForReportID').mockImplementation(getIOUActionForReportID);
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        setHasRadio(true);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [ACTOR_ACCOUNT_ID]: {
                    accountID: ACTOR_ACCOUNT_ID,
                    avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/default-avatar_9.png',
                    displayName: ACTOR_EMAIL,
                    login: ACTOR_EMAIL,
                },
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    function ReportActionItemWithHierarchy({action, report}: {action: ReportAction; report: Report}) {
        const reportsParentHierarchy = useReportsParentHierarchy(report.reportID);
        return (
            <ReportActionItem
                report={report}
                chatReport={undefined}
                transactionThreadReport={undefined}
                parentReportAction={undefined}
                action={action}
                displayAsGroup={false}
                shouldDisplayNewMarker={false}
                isFirstVisibleReportAction={false}
                reportsParentHierarchy={reportsParentHierarchy}
            />
        );
    }

    function renderReportActionItem(action: ReportAction, report: Report) {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, HTMLEngineProvider]}>
                <ScreenWrapper testID="test">
                    <PortalProvider>
                        <ReportActionItemWithHierarchy
                            action={action}
                            report={report}
                        />
                    </PortalProvider>
                </ScreenWrapper>
            </ComposeProviders>,
        );
    }

    describe('Error display and dismissal', () => {
        it('should display error message when action has errors', async () => {
            // Given a report action with errors stored in Onyx
            const action = getFakeReportAction(Number(REPORT_ACTION_ID), {actorAccountID: ACTOR_ACCOUNT_ID, errors: DEFAULT_ERRORS});
            const report = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: action,
                });
            });
            await waitForBatchedUpdatesWithAct();

            // When the ReportActionItem component is rendered
            renderReportActionItem(action, report);
            await waitForBatchedUpdatesWithAct();

            // Then the error message should be visible on screen
            expect(screen.getByText('Something went wrong. Please try again.')).toBeOnTheScreen();
        });

        it('should call clearAllRelatedReportActionErrors when error is dismissed', async () => {
            // Given a rendered report action with errors and a spy on the clear function
            const action = getFakeReportAction(Number(REPORT_ACTION_ID), {actorAccountID: ACTOR_ACCOUNT_ID, errors: DEFAULT_ERRORS});
            const report = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});
            const spy = jest.spyOn(ClearReportActionErrorsActions, 'clearAllRelatedReportActionErrors');

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: action,
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(action, report);
            await waitForBatchedUpdatesWithAct();

            // When the user presses the dismiss button and the report actions read on press resolve
            const dismissButton = screen.getByLabelText('Dismiss');
            fireEvent.press(dismissButton);
            await waitForBatchedUpdatesWithAct();

            // Then clearAllRelatedReportActionErrors should be called with correct arguments, including the live report actions it walks
            expect(spy).toHaveBeenCalledTimes(1);
            const callParams = spy.mock.calls.at(0)?.at(0);
            expect(callParams?.reportID).toBe(REPORT_ID);
            expect(callParams?.reportAction?.reportActionID).toBe(REPORT_ACTION_ID);
            expect(callParams?.originalReportID).toBe(REPORT_ID);
            expect(callParams?.isOffline).toBe(false);
            expect(callParams?.reports).toBeDefined();
            expect(callParams?.reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]?.[REPORT_ACTION_ID]).toBeDefined();
            spy.mockRestore();
        });

        it('should clear error from Onyx when dismissed', async () => {
            // Given a rendered report action with a visible error message
            const errorTimestamp = Date.now() * 1000;
            const action = getFakeReportAction(Number(REPORT_ACTION_ID), {
                actorAccountID: ACTOR_ACCOUNT_ID,
                errors: {[errorTimestamp]: 'Test error message'},
            });
            const report = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: action,
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(action, report);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Test error message')).toBeOnTheScreen();

            // When the user presses the dismiss button
            const dismissButton = screen.getByLabelText('Dismiss');
            fireEvent.press(dismissButton);

            await waitForBatchedUpdatesWithAct();

            // Then the error should be removed from Onyx
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[REPORT_ACTION_ID]?.errors).toBeUndefined();
        });
    });

    describe('Context menu with errors', () => {
        /** Native views are mocked in Jest, and their measureInWindow never calls back, so count the calls instead */
        function countMeasureInWindowCalls() {
            let count = 0;
            for (const node of screen.UNSAFE_root.findAll(() => true)) {
                const instance: unknown = node.instance;
                if (typeof instance === 'object' && instance !== null && 'measureInWindow' in instance && jest.isMockFunction(instance.measureInWindow)) {
                    count += instance.measureInWindow.mock.calls.length;
                }
            }
            return count;
        }

        it('keeps the context menu for an action whose only error is a nested error map', async () => {
            // Given an action whose only error is a per-field error map, which the error row does not show as a message
            const action = getFakeReportAction(Number(REPORT_ACTION_ID), {
                actorAccountID: ACTOR_ACCOUNT_ID,
                errors: {[DEFAULT_ERROR_TIMESTAMP]: {amount: 'Field error'}},
            });
            const report = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: action,
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(action, report);
            await waitForBatchedUpdatesWithAct();
            const measureCallsBeforePress = countMeasureInWindowCalls();

            // When the user long presses the message
            fireEvent(screen.getByHintText('Chat message'), 'longPress', {preventDefault: () => {}});
            await waitForBatchedUpdatesWithAct();

            // Then the menu starts to open by measuring its anchor, which a blocked menu never does, so the action is not left without a menu or a Dismiss
            expect(countMeasureInWindowCalls()).toBeGreaterThan(measureCallsBeforePress);
        });
    });

    describe('Parent/child error propagation', () => {
        it('should clear errors on child actions when parent error is dismissed', async () => {
            // Given a parent action with a child report, both having errors with matching keys
            const sharedErrorTimestamp = Date.now() * 1000;
            const sharedError = {[sharedErrorTimestamp]: 'Shared error message'};

            const parentAction = getFakeReportAction(Number(REPORT_ACTION_ID), {
                actorAccountID: ACTOR_ACCOUNT_ID,
                childReportID: CHILD_REPORT_ID,
                errors: sharedError,
            });

            const childAction = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {
                actorAccountID: ACTOR_ACCOUNT_ID,
                errors: sharedError,
            });

            const parentReport = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});
            const childReport = createMockReport({
                reportID: CHILD_REPORT_ID,
                parentReportID: REPORT_ID,
                parentReportActionID: REPORT_ACTION_ID,
                ownerAccountID: ACTOR_ACCOUNT_ID,
            });

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, parentReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, childReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: parentAction,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {
                    [CHILD_REPORT_ACTION_ID]: childAction,
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(parentAction, parentReport);
            await waitForBatchedUpdatesWithAct();

            // When the user dismisses the error on the parent action
            const dismissButton = screen.getByLabelText('Dismiss');
            fireEvent.press(dismissButton);

            await waitForBatchedUpdatesWithAct();

            // Then both parent and child errors should be cleared
            const parentReportActions = await getReportActionsFromOnyx(REPORT_ID);
            const childReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);

            expect(parentReportActions?.[REPORT_ACTION_ID]?.errors).toBeUndefined();
            expect(childReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toEqual({});
        });

        it('should clear errors on every ancestor action when a thread action error is dismissed', async () => {
            // Given a thread -> parent -> grandparent chain where each level's linking action has the same error key,
            // plus an unrelated report, so the component must resolve the whole ancestor chain from Onyx
            const sharedError = {[DEFAULT_ERROR_TIMESTAMP]: 'Shared error message'};
            const threadAction = getFakeReportAction(Number(CHILD_REPORT_ACTION_ID), {actorAccountID: ACTOR_ACCOUNT_ID, errors: sharedError});
            const parentAction = getFakeReportAction(Number(PARENT_REPORT_ACTION_ID), {actorAccountID: ACTOR_ACCOUNT_ID, childReportID: CHILD_REPORT_ID, errors: sharedError});
            const grandparentAction = getFakeReportAction(Number(GRANDPARENT_REPORT_ACTION_ID), {actorAccountID: ACTOR_ACCOUNT_ID, childReportID: REPORT_ID, errors: sharedError});

            const grandparentReport = createMockReport({reportID: GRANDPARENT_REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});
            const parentReport = createMockReport({
                reportID: REPORT_ID,
                parentReportID: GRANDPARENT_REPORT_ID,
                parentReportActionID: GRANDPARENT_REPORT_ACTION_ID,
                ownerAccountID: ACTOR_ACCOUNT_ID,
            });
            const threadReport = createMockReport({
                reportID: CHILD_REPORT_ID,
                parentReportID: REPORT_ID,
                parentReportActionID: PARENT_REPORT_ACTION_ID,
                ownerAccountID: ACTOR_ACCOUNT_ID,
            });
            const unrelatedReport = createMockReport({reportID: UNRELATED_REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});
            const spy = jest.spyOn(ClearReportActionErrorsActions, 'clearAllRelatedReportActionErrors');

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${GRANDPARENT_REPORT_ID}`, grandparentReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, parentReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`, threadReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${UNRELATED_REPORT_ID}`, unrelatedReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${GRANDPARENT_REPORT_ID}`, {[GRANDPARENT_REPORT_ACTION_ID]: grandparentAction});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[PARENT_REPORT_ACTION_ID]: parentAction});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`, {[CHILD_REPORT_ACTION_ID]: threadAction});
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(threadAction, threadReport);
            await waitForBatchedUpdatesWithAct();

            // When the user dismisses the error on the thread action
            fireEvent.press(screen.getByLabelText('Dismiss'));
            await waitForBatchedUpdatesWithAct();

            // Then the ancestor links read by the hook reach the action, so the walk does not depend on the module-level fallback
            const suppliedReports = spy.mock.calls.at(0)?.at(0)?.reports;
            expect(suppliedReports?.[`${ONYXKEYS.COLLECTION.REPORT}${CHILD_REPORT_ID}`]).toMatchObject({parentReportID: REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID});
            expect(suppliedReports?.[`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`]).toMatchObject({
                parentReportID: GRANDPARENT_REPORT_ID,
                parentReportActionID: GRANDPARENT_REPORT_ACTION_ID,
            });

            // And the actions of every level of the chain are supplied too, so neither part of the walk reads the module-level fallback
            const suppliedReportActions = spy.mock.calls.at(0)?.at(0)?.reportActions;
            expect(suppliedReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${CHILD_REPORT_ID}`]?.[CHILD_REPORT_ACTION_ID]).toBeDefined();
            expect(suppliedReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]?.[PARENT_REPORT_ACTION_ID]).toBeDefined();
            expect(suppliedReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${GRANDPARENT_REPORT_ID}`]?.[GRANDPARENT_REPORT_ACTION_ID]).toBeDefined();
            spy.mockRestore();

            // And the matching error is cleared at every level of the chain
            const threadReportActions = await getReportActionsFromOnyx(CHILD_REPORT_ID);
            const parentReportActions = await getReportActionsFromOnyx(REPORT_ID);
            const grandparentReportActions = await getReportActionsFromOnyx(GRANDPARENT_REPORT_ID);
            expect(threadReportActions?.[CHILD_REPORT_ACTION_ID]?.errors).toBeUndefined();
            expect(parentReportActions?.[PARENT_REPORT_ACTION_ID]?.errors).toEqual({});
            expect(grandparentReportActions?.[GRANDPARENT_REPORT_ACTION_ID]?.errors).toEqual({});
        });
    });

    describe('Split container error propagation', () => {
        it('should clear both the split child and the hidden container errors when dismissed', async () => {
            // Given a money request action for a split child whose transaction points back to the hidden split
            // container, with an error on each of them
            const action = {
                ...getFakeReportAction(Number(REPORT_ACTION_ID), {actorAccountID: ACTOR_ACCOUNT_ID, errors: DEFAULT_ERRORS}),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                originalMessage: {
                    IOUTransactionID: SPLIT_CHILD_TRANSACTION_ID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            } as ReportAction;
            const report = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: action,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${SPLIT_CHILD_TRANSACTION_ID}`, {
                    transactionID: SPLIT_CHILD_TRANSACTION_ID,
                    reportID: REPORT_ID,
                    amount: 1000,
                    currency: 'USD',
                    merchant: 'Test Merchant',
                    comment: {originalTransactionID: SPLIT_CONTAINER_TRANSACTION_ID},
                    errors: {[DEFAULT_ERROR_TIMESTAMP]: 'child error'},
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${SPLIT_CONTAINER_TRANSACTION_ID}`, {
                    transactionID: SPLIT_CONTAINER_TRANSACTION_ID,
                    reportID: CONST.REPORT.SPLIT_REPORT_ID,
                    errors: {[DEFAULT_ERROR_TIMESTAMP]: 'container error'},
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(action, report);
            await waitForBatchedUpdatesWithAct();

            // When the user dismisses the error
            fireEvent.press(screen.getByLabelText('Dismiss'));
            await waitForBatchedUpdatesWithAct();

            // Then the child's error and the error on its hidden container are both cleared
            const childTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${SPLIT_CHILD_TRANSACTION_ID}`);
            const containerTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${SPLIT_CONTAINER_TRANSACTION_ID}`);

            expect(childTransaction?.errors).toBeFalsy();
            expect(containerTransaction?.errors).toBeFalsy();
        });
    });

    describe('Send money error dismissal', () => {
        it('should pass the report actions and transactions read on press to cleanUpMoneyRequest when a failed payment is dismissed', async () => {
            // Given a failed send-money payment action with its transaction on the report, and a stubbed cleanup so the test does not navigate away
            const action: ReportAction = {
                ...buildOptimisticIOUReportAction({
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                    type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    amount: 1000,
                    currency: CONST.CURRENCY.USD,
                    comment: '',
                    participants: [],
                    transactionID: SEND_MONEY_TRANSACTION_ID,
                    iouReportID: REPORT_ID,
                    isSendMoneyFlow: true,
                    reportActionID: REPORT_ACTION_ID,
                }),
                errors: DEFAULT_ERRORS,
            };
            const report = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});
            const transaction: Transaction = {...createRandomTransaction(1), transactionID: SEND_MONEY_TRANSACTION_ID, reportID: REPORT_ID};
            const spy = jest.spyOn(DeleteMoneyRequestActions, 'cleanUpMoneyRequest').mockImplementation(() => {});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: action,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${SEND_MONEY_TRANSACTION_ID}`, transaction);
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(action, report);
            await waitForBatchedUpdatesWithAct();

            // When the user dismisses the error
            fireEvent.press(screen.getByLabelText('Dismiss'));
            await waitForBatchedUpdatesWithAct();

            // Then the cleanup receives the live report actions, which its error-clearing walk reads instead of the module-level fallback,
            // and the report's transactions, which it needs to decide whether the report goes away with the payment
            expect(spy).toHaveBeenCalledTimes(1);
            const callParams = spy.mock.calls.at(0)?.at(0);
            expect(callParams?.transactionID).toBe(SEND_MONEY_TRANSACTION_ID);
            expect(callParams?.relatedReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]?.[REPORT_ACTION_ID]).toBeDefined();
            expect(callParams?.iouReportTransactions.map(({transactionID}) => transactionID)).toEqual([SEND_MONEY_TRANSACTION_ID]);
            spy.mockRestore();
        });
    });

    describe('Optimistic action deletion', () => {
        it('should delete optimistic action instead of clearing errors', async () => {
            // Given an optimistic report action (pendingAction='add' and isOptimisticAction=true) with errors
            const action = getFakeReportAction(Number(REPORT_ACTION_ID), {
                actorAccountID: ACTOR_ACCOUNT_ID,
                errors: DEFAULT_ERRORS,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                isOptimisticAction: true,
            });
            const report = createMockReport({reportID: REPORT_ID, ownerAccountID: ACTOR_ACCOUNT_ID});

            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                    [REPORT_ACTION_ID]: action,
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderReportActionItem(action, report);
            await waitForBatchedUpdatesWithAct();

            // When the user dismisses the error
            const dismissButton = screen.getByLabelText('Dismiss');
            fireEvent.press(dismissButton);

            await waitForBatchedUpdatesWithAct();

            // Then the entire report action should be deleted from Onyx (not just errors cleared)
            const reportActions = await getReportActionsFromOnyx(REPORT_ID);
            expect(reportActions?.[REPORT_ACTION_ID]).toBeUndefined();
        });
    });
});
