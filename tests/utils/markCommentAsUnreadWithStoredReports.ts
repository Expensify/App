import {markCommentAsUnread} from '@libs/actions/Report';
import {getOneTransactionThreadReportID} from '@libs/ReportActionsUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import getOnyxValue from './getOnyxValue';

/**
 * Marks a comment unread with the report and its one-transaction thread read from Onyx,
 * the same reports the report action context menu passes.
 */
async function markCommentAsUnreadWithStoredReports(reportID: string, reportActions: OnyxEntry<ReportActions>, reportAction: ReportAction, currentUserAccountID: number) {
    const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const chatReport = report?.chatReportID ? await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.chatReportID}`) : undefined;
    const oneTransactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, reportActions ?? [], false);
    const oneTransactionThreadReport = oneTransactionThreadReportID ? await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${oneTransactionThreadReportID}`) : undefined;
    markCommentAsUnread({reportID, report, oneTransactionThreadReport, reportActions, reportAction, currentUserAccountID});
}

export default markCommentAsUnreadWithStoredReports;
