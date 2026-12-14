import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getOneTransactionThreadReportID} from '@libs/ReportActionsUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

function useOneTransactionThreadReportID(reportID: string | undefined) {
    const {isOffline} = useNetwork();
    const reportKeySuffix = getNonEmptyStringOnyxID(reportID);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportKeySuffix}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.chatReportID)}`);
    const [oneTransactionThreadReportID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportKeySuffix}`, {
        selector: (actions) => getOneTransactionThreadReportID(report, chatReport, actions, isOffline),
    });

    return oneTransactionThreadReportID;
}

export default useOneTransactionThreadReportID;
