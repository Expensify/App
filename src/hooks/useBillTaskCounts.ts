/** Gives Home the number of bills that wait for the current user to approve or pay. Users without the newDotBillPay beta have none. */
import type {BillTaskCounts} from '@libs/BillTaskUtils';
import {getBillTaskCounts, getNoBillTaskCounts} from '@libs/BillTaskUtils';

import CONST from '@src/CONST';

import useOnyxState from './useOnyxState';
import usePermissions from './usePermissions';

// The bills are the user's own, so the Search screen must not swap in its snapshot.
const LIVE_DATA_OPTIONS = {shouldUseLiveData: true};

/** Returns how many bills the user can approve and pay. */
function useBillTaskCounts(): BillTaskCounts {
    const {isBetaEnabled} = usePermissions();
    return useOnyxState(isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY) ? getBillTaskCounts : getNoBillTaskCounts, LIVE_DATA_OPTIONS);
}

export default useBillTaskCounts;
