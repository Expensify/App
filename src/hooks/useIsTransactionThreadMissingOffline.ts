/**
 * Tells whether the app is offline and the thread report of a report's only expense isn't in Onyx.
 * The single-expense layout reads that thread, so reports in this state fall back to the table view.
 */
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

function hasReportSelector(report: OnyxEntry<Report>) {
    return !!report;
}

function useIsTransactionThreadMissingOffline(transactionThreadReportID: string | undefined) {
    const {isOffline} = useNetwork();
    const [hasTransactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {
        selector: hasReportSelector,
    });

    // An expense without a thread uses the fake ID until the report page creates the thread optimistically, so it isn't missing.
    const hasTransactionThread = !!transactionThreadReportID && transactionThreadReportID !== CONST.FAKE_REPORT_ID;

    return isOffline && hasTransactionThread && !hasTransactionThreadReport;
}

export default useIsTransactionThreadMissingOffline;
