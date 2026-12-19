/** Gives Spend > Bills and Home the current user's bills. Users without the newDotBillPay beta have none. */
import type {BillPayCounts} from '@libs/BillPayUtils';
import {getBillPayCounts, getNoBillPayCounts, hasBillReports} from '@libs/BillPayUtils';

import CONST from '@src/CONST';

import useOnyxState from './useOnyxState';
import usePermissions from './usePermissions';

// The bills are the user's own, so the Search screen must not swap in its snapshot.
const LIVE_DATA_OPTIONS = {shouldUseLiveData: true};

const hasNoBills = () => false;

/** Returns whether the user has bills and how many the user can approve or pay. */
function useBillPayCounts(): BillPayCounts {
    const {isBetaEnabled} = usePermissions();
    return useOnyxState(isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY) ? getBillPayCounts : getNoBillPayCounts, LIVE_DATA_OPTIONS);
}

/** Returns whether the user has bills, without the counts, for always mounted menus that don't show them. */
function useHasBills(): boolean {
    const {isBetaEnabled} = usePermissions();
    return useOnyxState(isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY) ? hasBillReports : hasNoBills, LIVE_DATA_OPTIONS);
}

export default useBillPayCounts;
export {useHasBills};
