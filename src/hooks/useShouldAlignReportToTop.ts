import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isConciergePageThread} from '@libs/isInConciergeConversation';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useConciergePageReportID from './useConciergePageReportID';
import useIsFinancialReportOrExpenseThread from './useIsFinancialReportOrExpenseThread';
import useIsInConciergePage from './useIsInConciergePage';
import useOnyx from './useOnyx';

/** Whether the report opens at its first message: financial reports, expense threads, and the threads on the Concierge page, nested ones included. */
function useShouldAlignReportToTop(reportID: string | undefined): boolean {
    const isFinancialReportOrExpenseThread = useIsFinancialReportOrExpenseThread(reportID);
    const conciergePageReportID = useConciergePageReportID();
    const isConciergePageThreadSelector = (report: OnyxEntry<Report>) => isConciergePageThread(report, conciergePageReportID);
    const [isOnConciergePage = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: isConciergePageThreadSelector});
    const isInConciergePage = useIsInConciergePage();
    const isNestedConciergeThread = isInConciergePage && !!conciergePageReportID && reportID !== conciergePageReportID;
    return isFinancialReportOrExpenseThread || isOnConciergePage || isNestedConciergeThread;
}

export default useShouldAlignReportToTop;
