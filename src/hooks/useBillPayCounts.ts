/** Gives Spend > Bills and Home the current user's bills. Users without the newDotBillPay beta have none. */
import type {BillPayCounts} from '@libs/BillPayUtils';
import {getBillPayCounts, getNoBillPayCounts, hasBillReports} from '@libs/BillPayUtils';

import CONST from '@src/CONST';

import {useState} from 'react';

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

/**
 * Returns whether the user has bills, without the counts, for always mounted menus that do not show them.
 *
 * When `shouldWatch` is false, it stops scanning the report collection on background report writes and keeps
 * the last computed result. Pass `shouldStayIdleWhileNotWatching: true` to stay idle from mount until watching starts.
 */
function useHasBills(shouldWatch = true, shouldStayIdleWhileNotWatching = false): boolean {
    const {isBetaEnabled} = usePermissions();
    const isBillPayEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);
    const [frozen, setFrozen] = useState<boolean | null>(null);
    const isIdle = !shouldWatch && (shouldStayIdleWhileNotWatching || frozen !== null);
    const hasBills = useOnyxState(isBillPayEnabled && !isIdle ? hasBillReports : hasNoBills, LIVE_DATA_OPTIONS);

    if (!isBillPayEnabled) {
        return false;
    }

    if (isIdle) {
        return frozen ?? false;
    }

    // Store the latest value so the hook can keep returning it after it unsubscribes while unfocused.
    if (frozen !== hasBills) {
        setFrozen(hasBills);
    }

    return hasBills;
}

export default useBillPayCounts;
export {useHasBills};
