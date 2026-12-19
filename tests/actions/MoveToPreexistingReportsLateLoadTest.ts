import {flushQueue, queueOnyxUpdates} from '@libs/actions/QueuedOnyxUpdates';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import appSetup from '@src/setup';

import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Navigation/Navigation', () => ({
    getActiveRoute: jest.fn(() => ''),
    navigationRef: {
        isReady: () => false,
    },
}));

describe('moving the data of optimistic reports during startup', () => {
    it('moves the messages when the queue drains before the replacement module loads', async () => {
        // Given the app has started, and an optimistic chat has an expense that is still being created
        appSetup();
        const reportID = '7300000000000001';
        const preexistingReportID = '7300000000000002';
        const expense = {...createRandomReportAction(1), reportActionID: '501', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD};
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {...createRandomReport(1, undefined), reportID, parentReportID: undefined, parentReportActionID: undefined});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[expense.reportActionID]: expense});
        await waitForBatchedUpdates();

        // When the queue of the last session drains during the splash screen
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>([
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {preexistingReportID}},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[expense.reportActionID]: {pendingAction: null}}},
        ]);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the expense is in the preexisting chat and no longer pending
        const actions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${preexistingReportID}`);
        expect(Object.keys(actions ?? {})).toEqual([expense.reportActionID]);
        expect(actions?.[expense.reportActionID]?.pendingAction).toBeUndefined();

        // When the module loads after the splash screen
        await import('@src/libs/actions/replaceOptimisticReportWithActualReport');
        await waitForBatchedUpdates();

        // Then nothing is left under the optimistic ID, because the chat is replaced with the messages already moved
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeUndefined();
    });
});
