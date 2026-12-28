import OfflineWithFeedback from '@components/OfflineWithFeedback';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportRecipientLocalTime from '@hooks/useReportRecipientLocalTime';
import useThemeStyles from '@hooks/useThemeStyles';

import {getReportOfflinePendingActionAndErrors, getReportRecipientAccountIDs} from '@libs/ReportUtils';

import ParticipantLocalTime from '@pages/inbox/report/ParticipantLocalTime';

import ONYXKEYS from '@src/ONYXKEYS';
import {getStableReportSelector} from '@src/selectors/Report';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';

import {useComposerState} from './ComposerContext';

function ComposerLocalTime() {
    const styles = useThemeStyles();
    const {reportID} = useComposerState();
    const [isComposerFullSize = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {selector: getStableReportSelector});
    const canShowRecipientLocalTime = useReportRecipientLocalTime({report});
    const shouldShow = canShowRecipientLocalTime && !isComposerFullSize;
    const reportRecipientAccountID = getReportRecipientAccountIDs(report, currentUserAccountID).at(0);
    const [reportRecipient] = usePersonalDetail(shouldShow ? reportRecipientAccountID : undefined);

    if (!shouldShow || isEmptyObject(reportRecipient) || reportRecipient?.isCustomAgent) {
        return null;
    }

    const {reportPendingAction: pendingAction} = getReportOfflinePendingActionAndErrors(report);

    return (
        <OfflineWithFeedback
            pendingAction={pendingAction}
            style={styles.appBG}
        >
            <ParticipantLocalTime participant={reportRecipient} />
        </OfflineWithFeedback>
    );
}

export default ComposerLocalTime;
