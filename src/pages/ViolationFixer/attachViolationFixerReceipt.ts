/**
 * Opens the receipt step for a violation fixer card's expense. The step needs the expense's thread, so when the expense
 * has none yet it is created first.
 */
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import type {ViolationFixerCardData} from './useViolationFixerCardData';

import navigateWithViolationFixerThread from './navigateWithViolationFixerThread';

function attachViolationFixerReceipt({transaction, ensureThread}: ViolationFixerCardData) {
    const transactionID = transaction?.transactionID;
    if (!transactionID) {
        return;
    }
    navigateWithViolationFixerThread(ensureThread, (threadReportID) =>
        createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SCAN.getRoute(CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SUBMIT, transactionID, threadReportID)),
    );
}

export default attachViolationFixerReceipt;
