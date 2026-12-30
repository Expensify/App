/**
 * A single-expense report shows its expense through the expense's thread report. Offline, that thread may not be in Onyx
 * (e.g. after Clear cache), so the report body stays empty. This writes the same minimal thread that pressing an expense row
 * writes, which is enough to show the expense until the real thread loads.
 */
import {setOptimisticTransactionThread} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

function hasReportSelector(report: OnyxEntry<Report>) {
    return !!report?.reportID;
}

function useOptimisticTransactionThreadOffline(report: OnyxEntry<Report>, reportActions: ReportAction[], transactionThreadReportID: string | undefined) {
    const {isOffline} = useNetwork();
    const [hasTransactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {selector: hasReportSelector});

    // An expense without a thread uses the fake ID, and the report page creates that thread itself.
    const missingTransactionThreadReportID =
        isOffline && !!transactionThreadReportID && transactionThreadReportID !== CONST.FAKE_REPORT_ID && !hasTransactionThreadReport ? transactionThreadReportID : undefined;
    const parentReportActionID = missingTransactionThreadReportID ? reportActions.find((action) => action.childReportID === missingTransactionThreadReportID)?.reportActionID : undefined;
    const reportID = report?.reportID;
    const policyID = report?.policyID;

    useEffect(() => {
        if (!missingTransactionThreadReportID || !reportID || !parentReportActionID) {
            return;
        }
        setOptimisticTransactionThread(missingTransactionThreadReportID, reportID, parentReportActionID, policyID);
    }, [missingTransactionThreadReportID, reportID, parentReportActionID, policyID]);
}

export default useOptimisticTransactionThreadOffline;
