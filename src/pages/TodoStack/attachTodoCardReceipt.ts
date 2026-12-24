/**
 * Opens the receipt step for a to-do card's expense. The step needs the expense's thread, so when the expense
 * has none yet it is created first.
 */
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import type {TodoCardData} from './useTodoCardData';

import navigateWithTransactionThread from './navigateWithTransactionThread';

function attachTodoCardReceipt({transaction, ensureThread}: TodoCardData) {
    const transactionID = transaction?.transactionID;
    if (!transactionID) {
        return;
    }
    navigateWithTransactionThread(ensureThread, (threadReportID) =>
        createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SCAN.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SUBMIT, transactionID, threadReportID)),
    );
}

export default attachTodoCardReceipt;
