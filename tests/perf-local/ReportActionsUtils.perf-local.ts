import {getIOUActionForTransactionID, getIOUActionsByTransactionID, getSortedReportActionsForDisplay} from '@libs/ReportActionsUtils';
import {getLastVisibleAction, getLastVisibleActionMessage} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportActions, ReportActionsCollectionDataSet} from '@src/types/onyx/ReportAction';
import type ReportAction from '@src/types/onyx/ReportAction';

import {getLastClosedReportAction} from '@selectors/ReportAction';
import Onyx from 'react-native-onyx';
import {measureFunction} from 'reassure';

import createCollection from '../utils/collections/createCollection';
import createRandomReportAction from '../utils/collections/reportActions';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type ActionsToMerge = NonNullable<Parameters<typeof getLastVisibleAction>[2]>;

const getMockedReportActionsMap = (reportsLength = 10, actionsPerReportLength = 100): ReportActionsCollectionDataSet => {
    const mockReportActions: ReportActions = {};
    for (let actionIndex = 1; actionIndex <= actionsPerReportLength; actionIndex++) {
        mockReportActions[actionIndex] = createRandomReportAction(actionIndex);
    }

    const reportActionsMap: ReportActionsCollectionDataSet = {};
    for (let reportIndex = 1; reportIndex <= reportsLength; reportIndex++) {
        const reportActions: ReportActions = {};
        for (const [actionKey, reportAction] of Object.entries(mockReportActions)) {
            reportActions[actionKey] = reportAction;
        }
        reportActionsMap[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportIndex}`] = reportActions;
    }

    return reportActionsMap;
};

const mockedReportActionsMap: ReportActionsCollectionDataSet = getMockedReportActionsMap(2, 10000);

const reportActions = createCollection<ReportAction>(
    (item) => `${item.reportActionID}`,
    (index) => createRandomReportAction(index),
);

const reportId = '1';

/** One IOU action per expense, the way an expense report holds them. */
const getIOUReportActions = (transactionCount: number): ReportAction[] =>
    Array.from({length: transactionCount}, (_, index) => ({
        ...createRandomReportAction(index),
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: `transaction${index}`, amount: 100, currency: CONST.CURRENCY.USD},
    }));

describe('ReportActionsUtils', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });

        Onyx.multiSet(mockedReportActionsMap);
    });

    afterAll(() => {
        Onyx.clear();
    });

    /**
     * This function will be executed 20 times and the average time will be used on the comparison.
     * It will fail based on the CI configuration around Reassure:
     * @see /.github/workflows/reassurePerformanceTests.yml
     *
     * Max deviation on the duration is set to 20% at the time of writing.
     *
     * More on the measureFunction API:
     * @see https://callstack.github.io/reassure/docs/api#measurefunction-function
     */
    test('[ReportActionsUtils] getLastVisibleAction on 10k reportActions', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() => getLastVisibleAction(reportId));
    });

    test('[ReportActionsUtils] getLastVisibleAction on 10k reportActions with actionsToMerge', async () => {
        const parentReportActionId = '1';
        const fakeParentAction = reportActions[parentReportActionId];
        const actionsToMerge: ActionsToMerge = {
            [parentReportActionId]: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                previousMessage: fakeParentAction.message,
                message: [
                    {
                        translationKey: '',
                        type: 'COMMENT',
                        html: '',
                        text: '',
                        isEdited: true,
                        isDeletedParentAction: true,
                    },
                ],
                errors: null,
                linkMetadata: [],
            },
        };

        await waitForBatchedUpdates();
        await measureFunction(() => getLastVisibleAction(reportId, true, actionsToMerge));
    });

    test('[ReportUtils] getLastVisibleActionMessage on 10k ReportActions', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() => getLastVisibleActionMessage(reportId));
    });

    test('[ReportUtils] getLastVisibleActionMessage on 10k ReportActions with actionsToMerge', async () => {
        const parentReportActionId = '1';
        const fakeParentAction = reportActions[parentReportActionId];
        const actionsToMerge: ActionsToMerge = {
            [parentReportActionId]: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                previousMessage: fakeParentAction.message,
                message: [
                    {
                        translationKey: '',
                        type: 'COMMENT',
                        html: '',
                        text: '',
                        isEdited: true,
                        isDeletedParentAction: true,
                    },
                ],
                errors: null,
                linkMetadata: [],
            },
        };

        await waitForBatchedUpdates();
        await measureFunction(() => getLastVisibleActionMessage(reportId, true, actionsToMerge));
    });

    test('[ReportActionsUtils] getSortedReportActionsForDisplay on 10k ReportActions', async () => {
        await waitForBatchedUpdates();
        // Arrays skip the cache, so every run sorts
        const reportActionsList = Object.values(reportActions);
        await measureFunction(() => getSortedReportActionsForDisplay(reportActionsList));
    });

    test('[ReportActionsUtils] getLastClosedReportAction on 10k ReportActions', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() => getLastClosedReportAction(reportActions));
    });

    describe('IOU action lookup for every expense of a report', () => {
        test.each([100, 1000, 5000])('getIOUActionForTransactionID per expense with %i expenses', async (transactionCount) => {
            // Given a report with one IOU action per expense, as the baseline for the indexed lookup below
            const iouActions = getIOUReportActions(transactionCount);
            const transactionIDs = Array.from({length: transactionCount}, (_, index) => `transaction${index}`);
            // When looking up every expense with a scan of all actions
            // Then the time should grow quadratically with the number of expenses
            await measureFunction(() => transactionIDs.map((transactionID) => getIOUActionForTransactionID(iouActions, transactionID, true)));
        });

        test.each([100, 1000, 5000])('getIOUActionsByTransactionID with %i expenses', async (transactionCount) => {
            // Given the same report, because bulk hold, edit, move and delete look up every selected expense
            const iouActions = getIOUReportActions(transactionCount);
            const transactionIDs = Array.from({length: transactionCount}, (_, index) => `transaction${index}`);
            // When indexing the actions once and looking up every expense
            // Then the time should grow linearly with the number of expenses
            await measureFunction(() => {
                const iouActionsByTransactionID = getIOUActionsByTransactionID(iouActions, true);
                return transactionIDs.map((transactionID) => iouActionsByTransactionID.get(transactionID));
            });
        });
    });
});
