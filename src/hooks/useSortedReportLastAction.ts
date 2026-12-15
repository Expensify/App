import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {getReportSortedActionsResult} from '@selectors/SortedReportActions';

import useNetwork from './useNetwork';
import useOnyxState from './useOnyxState';

/**
 * Returns the newest action of a report, merged with its one-transaction thread's actions, the same action
 * `useSortedReportActionsData` gives in `lastActions`. It reads only this report's keys, its chat report and its
 * transaction thread's actions, so a list row doesn't rerun on writes to other reports.
 */
function useSortedReportLastAction(reportID: string | undefined): OnyxEntry<ReportAction> {
    const {isOffline} = useNetwork();
    return useOnyxState(
        (state) => {
            if (!reportID) {
                return undefined;
            }
            const report = state[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
            const chatReport = report?.chatReportID ? state[`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`] : undefined;
            const actions = state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];
            return getReportSortedActionsResult(actions, report, chatReport, (id) => state[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${id}`], isOffline)?.lastAction;
        },
        {selectorEquality: Object.is, shouldUseLiveData: true},
    );
}

export default useSortedReportLastAction;
