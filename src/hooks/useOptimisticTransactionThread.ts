/**
 * A single-expense report shows its expense through the expense's thread report. That thread may not be in Onyx (e.g. the report was
 * never opened here, or after Clear cache), so the report body stays empty until OpenReport brings it. This writes the same minimal
 * thread that pressing an expense row writes, which is enough to show the expense until the real thread loads.
 */
import {setOptimisticTransactionThread} from '@libs/actions/Report';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getPlatform from '@libs/getPlatform';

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

function useOptimisticTransactionThread(report: OnyxEntry<Report>, reportActions: ReportAction[], transactionThreadReportID: string | undefined) {
    const {isOffline} = useNetwork();
    const platform = getPlatform();
    // On Android a filled expense jumps once when the first answer arrives. Online, the native apps keep waiting for that answer, as before.
    const canWriteThread = isOffline || (platform !== CONST.PLATFORM.ANDROID && platform !== CONST.PLATFORM.IOS);
    const [hasTransactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transactionThreadReportID)}`, {selector: hasReportSelector});

    // An expense without a thread uses the fake ID, and the report page creates that thread itself.
    const missingTransactionThreadReportID =
        canWriteThread && !!transactionThreadReportID && transactionThreadReportID !== CONST.FAKE_REPORT_ID && !hasTransactionThreadReport ? transactionThreadReportID : undefined;
    const parentReportAction = missingTransactionThreadReportID ? reportActions.find((action) => action.childReportID === missingTransactionThreadReportID) : undefined;
    const parentReportActionID = parentReportAction?.reportActionID;
    const parentReportActionCreated = parentReportAction?.created;
    const reportID = report?.reportID;
    const policyID = report?.policyID;

    useEffect(() => {
        if (!missingTransactionThreadReportID || !reportID || !parentReportActionID) {
            return;
        }
        setOptimisticTransactionThread(missingTransactionThreadReportID, reportID, parentReportActionID, policyID, parentReportActionCreated);
    }, [missingTransactionThreadReportID, reportID, parentReportActionID, policyID, parentReportActionCreated]);
}

export default useOptimisticTransactionThread;
