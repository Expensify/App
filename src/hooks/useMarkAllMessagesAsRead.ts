import markAllMessagesAsRead from '@libs/actions/Report/MarkAllMessageAsRead';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAttributesDerivedValue, Session} from '@src/types/onyx';

import type {ReportNameValuePairsArchivedState} from '@selectors/ReportNameValuePairs';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/** Reads the reports when the user marks all as read, since a subscription in the action is still empty on its first call on native, where modules load on first use. */
function useMarkAllMessagesAsRead() {
    return (
        reportNameValuePairs: OnyxCollection<ReportNameValuePairsArchivedState>,
        reportIDs: string[] | undefined,
        reportAttributesDerived: ReportAttributesDerivedValue['reports'] | undefined,
        session: OnyxEntry<Session>,
    ) => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a module-level Onyx.connect used only by handlers, never read a snapshot
        Onyx.multiGet([ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_ACTIONS]).then(([allReports, allReportActions]) =>
            markAllMessagesAsRead(reportNameValuePairs, reportIDs, reportAttributesDerived, session, allReports, allReportActions),
        );
    };
}

export default useMarkAllMessagesAsRead;
