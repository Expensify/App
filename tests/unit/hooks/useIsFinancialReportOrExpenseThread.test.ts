import {act, renderHook} from '@testing-library/react-native';

import useIsFinancialReportOrExpenseThread from '@hooks/useIsFinancialReportOrExpenseThread';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import {getFakeReportAction} from '../../utils/ReportTestUtils';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

describe('useIsFinancialReportOrExpenseThread', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    it('rerenders only when the report or parent action changes the classification', async () => {
        // Given a chat thread under an expense action
        const reportID = '1';
        const parentReportID = '2';
        const expenseAction = getFakeReportAction(3, {
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
        });
        const parentActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}` as const;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {reportID, type: CONST.REPORT.TYPE.CHAT, parentReportID, parentReportActionID: expenseAction.reportActionID});
        await Onyx.set(parentActionsKey, {[expenseAction.reportActionID]: expenseAction});
        const onRender = jest.fn();
        const {result} = renderHook(() => {
            onRender();
            return useIsFinancialReportOrExpenseThread(reportID);
        });
        expect(result.current).toBe(true);
        const initialRenderCount = onRender.mock.calls.length;

        // When only the parent action's reply count changes
        await act(async () => {
            await Onyx.merge(parentActionsKey, {[expenseAction.reportActionID]: {childVisibleActionCount: 1}});
            await waitForBatchedUpdates();
        });

        // Then the classification stays true without a rerender
        expect(result.current).toBe(true);
        expect(onRender).toHaveBeenCalledTimes(initialRenderCount);

        // When the parent is a sent-money action instead
        await act(async () => {
            await Onyx.merge(parentActionsKey, {
                [expenseAction.reportActionID]: {originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUDetails: {amount: 100, comment: '', currency: 'USD'}}},
            });
            await waitForBatchedUpdates();
        });

        // Then the hook switches to ordinary chat behavior
        expect(result.current).toBe(false);
    });
});
