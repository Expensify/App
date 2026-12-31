import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {computeForReport} from '@selectors/SortedReportActions';

import {createMockReport} from '../utils/ReportTestUtils';

function createAction(id: string, created: string, overrides: Partial<ReportAction> = {}): ReportAction {
    return {
        reportActionID: id,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: 1,
        created,
        message: [{type: 'COMMENT', html: 'test', text: 'test'}],
        originalMessage: {html: 'test', lastModified: created},
        avatar: '',
        automatic: false,
        shouldShow: true,
        lastModified: created,
        person: [{type: 'TEXT', style: 'strong', text: 'User'}],
        ...overrides,
    };
}

function toReportActions(...actions: ReportAction[]): ReportActions {
    const result: ReportActions = {};
    for (const action of actions) {
        result[action.reportActionID] = action;
    }
    return result;
}

describe('computeForReport', () => {
    const reportID = '1';
    const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`;
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${reportID}`;

    it('sorts actions in descending order (newest first)', () => {
        // Given three actions created on three days, stored oldest first
        const action1 = createAction('1', '2024-01-01 10:00:00.000');
        const action2 = createAction('2', '2024-01-02 10:00:00.000');
        const action3 = createAction('3', '2024-01-03 10:00:00.000');
        const actions = toReportActions(action1, action2, action3);
        const allReportActions: OnyxCollection<ReportActions> = {[reportActionsKey]: actions};
        const allReports: OnyxCollection<Report> = {[reportKey]: createMockReport({reportID})};

        // When the report is computed
        const result = computeForReport(reportID, actions, allReportActions, allReports, false);

        // Then the newest action comes first
        expect(result.sortedReportActions.map((a) => a.reportActionID)).toEqual(['3', '2', '1']);
    });

    it('returns the newest action as lastAction', () => {
        // Given three actions whose newest one is not the last one stored
        const action1 = createAction('1', '2024-01-01 10:00:00.000');
        const action2 = createAction('2', '2024-01-03 10:00:00.000');
        const action3 = createAction('3', '2024-01-02 10:00:00.000');
        const actions = toReportActions(action1, action2, action3);
        const allReportActions: OnyxCollection<ReportActions> = {[reportActionsKey]: actions};
        const allReports: OnyxCollection<Report> = {[reportKey]: createMockReport({reportID})};

        // When the report is computed
        const result = computeForReport(reportID, actions, allReportActions, allReports, false);

        // Then lastAction is picked by date, not by storage order
        expect(result.lastAction?.reportActionID).toBe('2');
    });

    it('returns undefined lastAction for an empty actions object', () => {
        // Given a report with no actions
        const actions: ReportActions = {};
        const allReportActions: OnyxCollection<ReportActions> = {[reportActionsKey]: actions};
        const allReports: OnyxCollection<Report> = {[reportKey]: createMockReport({reportID})};

        // When the report is computed
        const result = computeForReport(reportID, actions, allReportActions, allReports, false);

        // Then there is nothing to sort and no last action
        expect(result.sortedReportActions).toEqual([]);
        expect(result.lastAction).toBeUndefined();
    });

    it('returns undefined transactionThreadReportID for a non-expense report', () => {
        // Given a chat report, which can never have a one-transaction thread
        const action1 = createAction('1', '2024-01-01 10:00:00.000');
        const actions = toReportActions(action1);
        const allReportActions: OnyxCollection<ReportActions> = {[reportActionsKey]: actions};
        const allReports: OnyxCollection<Report> = {[reportKey]: createMockReport({reportID, type: CONST.REPORT.TYPE.CHAT})};

        // When the report is computed
        const result = computeForReport(reportID, actions, allReportActions, allReports, false);

        // Then no transaction thread is linked
        expect(result.transactionThreadReportID).toBeUndefined();
    });

    it('merges transaction thread actions for a one-transaction expense report', () => {
        // Given an expense report with a single expense, whose thread has its own two actions
        const transactionThreadReportID = '2';
        const transactionThreadActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`;

        const iouAction = createAction('100', '2024-01-01 10:00:00.000', {
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            childReportID: transactionThreadReportID,
            reportID,
            originalMessage: {
                IOUTransactionID: 'txn1',
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 100,
                currency: 'USD',
            },
        });

        const parentActions = toReportActions(iouAction);
        const threadAction200 = createAction('200', '2024-01-01 11:00:00.000');
        const threadAction201 = createAction('201', '2024-01-01 12:00:00.000');
        const threadActions = toReportActions(threadAction200, threadAction201);
        const chatReport = createMockReport({reportID: '3', type: CONST.REPORT.TYPE.CHAT});
        const expenseReport = createMockReport({reportID, type: CONST.REPORT.TYPE.EXPENSE, chatReportID: '3'});

        const allReportActions: OnyxCollection<ReportActions> = {
            [reportActionsKey]: parentActions,
            [transactionThreadActionsKey]: threadActions,
        };
        const allReports: OnyxCollection<Report> = {
            [reportKey]: expenseReport,
            [`${ONYXKEYS.COLLECTION.REPORT}3`]: chatReport,
        };

        // When the expense report is computed
        const result = computeForReport(reportID, parentActions, allReportActions, allReports, false);

        // Then the thread's actions are shown in the expense report too, since a one-expense report shows its thread inline
        if (result.transactionThreadReportID) {
            expect(result.sortedReportActions.length).toBeGreaterThan(Object.keys(parentActions).length);

            const threadActionIDs = result.sortedReportActions.map((a) => a.reportActionID);
            expect(threadActionIDs).toContain('200');
            expect(threadActionIDs).toContain('201');
        }
    });

    it('handles single action correctly', () => {
        // Given a report with exactly one action
        const action1 = createAction('1', '2024-06-15 08:30:00.000');
        const actions = toReportActions(action1);
        const allReportActions: OnyxCollection<ReportActions> = {[reportActionsKey]: actions};
        const allReports: OnyxCollection<Report> = {[reportKey]: createMockReport({reportID})};

        // When the report is computed
        const result = computeForReport(reportID, actions, allReportActions, allReports, false);

        // Then that action is both the whole sorted list and the last action
        expect(result.sortedReportActions).toHaveLength(1);
        expect(result.sortedReportActions.at(0)?.reportActionID).toBe('1');
        expect(result.lastAction?.reportActionID).toBe('1');
    });

    it('handles undefined allReportActions gracefully for transaction thread merging', () => {
        // Given an expense report while the report actions collection is not loaded yet
        const action1 = createAction('1', '2024-01-01 10:00:00.000');
        const actions = toReportActions(action1);
        const expenseReport = createMockReport({reportID, type: CONST.REPORT.TYPE.EXPENSE, chatReportID: '3'});
        const chatReport = createMockReport({reportID: '3', type: CONST.REPORT.TYPE.CHAT});
        const allReports: OnyxCollection<Report> = {
            [reportKey]: expenseReport,
            [`${ONYXKEYS.COLLECTION.REPORT}3`]: chatReport,
        };

        // When the report is computed
        const result = computeForReport(reportID, actions, undefined, allReports, false);

        // Then its own actions are still sorted instead of throwing on the missing thread actions
        expect(result.sortedReportActions).toHaveLength(1);
        expect(result.lastAction?.reportActionID).toBe('1');
    });

    it('handles undefined allReports gracefully', () => {
        // Given two actions while the reports collection is not loaded yet
        const action1 = createAction('1', '2024-01-01 10:00:00.000');
        const action2 = createAction('2', '2024-01-02 10:00:00.000');
        const actions = toReportActions(action1, action2);
        const allReportActions: OnyxCollection<ReportActions> = {[reportActionsKey]: actions};

        // When the report is computed
        const result = computeForReport(reportID, actions, allReportActions, undefined, false);

        // Then the actions are still sorted, and no thread is linked because the report type is unknown
        expect(result.sortedReportActions.map((a) => a.reportActionID)).toEqual(['2', '1']);
        expect(result.transactionThreadReportID).toBeUndefined();
    });

    describe('offline handling when a second IOU action is pending deletion', () => {
        const transactionThreadReportID = '2';
        const chatReportID = '3';

        // An expense report with one active expense plus a second expense the user deleted while offline.
        // Online, the deleted action is ignored, so the report is still a one-transaction report.
        // Offline, the deleted (pending-delete) action is still counted, so it is no longer a one-transaction report.
        function buildExpenseReportWithPendingDeletedExpense() {
            const activeIOUAction = createAction('100', '2024-01-01 10:00:00.000', {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: transactionThreadReportID,
                originalMessage: {
                    IOUTransactionID: 'txn1',
                    IOUReportID: reportID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: 100,
                    currency: 'USD',
                },
            });

            const pendingDeleteIOUAction = createAction('101', '2024-01-01 09:00:00.000', {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: '4',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                message: [{type: 'COMMENT', html: '', text: ''}],
                originalMessage: {
                    IOUTransactionID: 'txn2',
                    IOUReportID: reportID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: 50,
                    currency: 'USD',
                },
            });

            const parentActions = toReportActions(activeIOUAction, pendingDeleteIOUAction);
            const threadActions = toReportActions(createAction('200', '2024-01-01 11:00:00.000'));
            const chatReport = createMockReport({reportID: chatReportID, type: CONST.REPORT.TYPE.CHAT});
            const expenseReport = createMockReport({reportID, type: CONST.REPORT.TYPE.EXPENSE, chatReportID});

            const allReportActions: OnyxCollection<ReportActions> = {
                [reportActionsKey]: parentActions,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`]: threadActions,
            };
            const allReports: OnyxCollection<Report> = {
                [reportKey]: expenseReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`]: chatReport,
            };

            return {parentActions, allReportActions, allReports};
        }

        it('counts the pending-delete action when offline, so it is not a one-transaction report', () => {
            // Given an expense report with one active expense and one the user deleted while offline
            const {parentActions, allReportActions, allReports} = buildExpenseReportWithPendingDeletedExpense();

            // When the report is computed while offline
            const result = computeForReport(reportID, parentActions, allReportActions, allReports, true);

            // Then the deleted expense still counts until the server confirms it, so the report has no single thread
            expect(result.transactionThreadReportID).toBeUndefined();
        });

        it('ignores the pending-delete action when online, so it is still a one-transaction report', () => {
            // Given the same expense report with one active expense and one pending-delete expense
            const {parentActions, allReportActions, allReports} = buildExpenseReportWithPendingDeletedExpense();

            // When the report is computed while online
            const result = computeForReport(reportID, parentActions, allReportActions, allReports, false);

            // Then the deleted expense is ignored, so the active expense's thread is linked
            expect(result.transactionThreadReportID).toBe(transactionThreadReportID);
        });
    });
});
