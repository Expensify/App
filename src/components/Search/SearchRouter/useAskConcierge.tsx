import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useOnyx from '@hooks/useOnyx';
import useOpenConciergeAnywhere from '@hooks/useOpenConciergeAnywhere';
import usePermissions from '@hooks/usePermissions';
import useSidePanelReportID from '@hooks/useSidePanelReportID';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {generateReportID} from '@libs/ReportUtils';

import {useConciergeChatHistoryActions} from '@pages/inbox/ConciergeChatHistoryContext';

import {addAttachmentWithComment, addComment} from '@userActions/Report';
import {createTaskFromMarkdown} from '@userActions/Task';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SidePanelContext} from '@src/types/onyx';
import type {FileObject} from '@src/types/utils/Attachment';

import {isConciergeDescendantSelector} from '@selectors/Report';
import Onyx from 'react-native-onyx';

/**
 * Returns a callback that opens the side panel (or Concierge chat on native)
 * and sends the provided search query as a message.
 * When Concierge answers in a thread, the side panel shows that thread rather than the Concierge chat.
 * Also returns a flag indicating whether the Ask Concierge item is ready to be displayed.
 *
 * @param forceConcierge Always target the Concierge report, ignoring the report the side panel currently maps to.
 */
function useAskConcierge({forceConcierge = false}: {forceConcierge?: boolean} = {}) {
    const sidePanelReportID = useSidePanelReportID();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const {openConciergeAnywhere, isInSidePanel} = useOpenConciergeAnywhere();
    const [isSidePanelOnConciergeThread = false] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: isConciergeDescendantSelector(!forceConcierge && isInSidePanel ? sidePanelReportID : undefined, conciergeReportID),
    });
    const targetReportID = !forceConcierge && isInSidePanel && sidePanelReportID && !isSidePanelOnConciergeThread ? sidePanelReportID : conciergeReportID;
    const [targetReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(targetReportID)}`);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {timezone, accountID: currentUserAccountID} = currentUserPersonalDetails;
    const delegateAccountID = useDelegateAccountID();
    const {setShowFullHistory} = useConciergeChatHistoryActions(isInSidePanel);
    const shouldShowAskConcierge = !!targetReportID && !!targetReport;

    const shouldRespondInThread = targetReportID === conciergeReportID;
    const {isBetaEnabled} = usePermissions();
    // With the Concierge page, each message in the DM stays unread until the user opens it
    const shouldReadNewAction = !(shouldRespondInThread && isBetaEnabled(CONST.BETAS.FLAT_NAV));
    const openThreadInSidePanel = isInSidePanel ? (threadReportID: string) => openConciergeAnywhere({forceConcierge, reportID: threadReportID}) : undefined;

    const askConcierge = async (searchQuery: string, sidePanelContext?: SidePanelContext) => {
        const trimmedQuery = searchQuery.trim();
        if (!trimmedQuery || !shouldShowAskConcierge) {
            return;
        }
        const quickAction = await Onyx.get(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
        const isTask = createTaskFromMarkdown({text: trimmedQuery, parentReport: targetReport, currentUserPersonalDetails, quickAction, delegateAccountID});
        if (isTask) {
            if (shouldRespondInThread) {
                setShowFullHistory(true);
            }
            // The task lands in the Concierge chat, so Help has to leave the thread it is showing
            openConciergeAnywhere({forceConcierge: forceConcierge || isSidePanelOnConciergeThread});
            return;
        }
        const conciergeThreadReportID = shouldRespondInThread ? generateReportID() : undefined;
        addComment({
            report: targetReport,
            notifyReportID: targetReportID,
            ancestors: [],
            text: trimmedQuery,
            timezoneParam: timezone ?? CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID,
            shouldPlaySound: true,
            isInSidePanel,
            sidePanelContext,
            delegateAccountID,
            conciergeReportID,
            conciergeThreadReportID,
            openInSidePanel: openThreadInSidePanel,
            shouldReadNewAction,
        });
        if (!conciergeThreadReportID) {
            openConciergeAnywhere({forceConcierge});
        }
    };

    const askConciergeWithAttachment = (attachments: FileObject | FileObject[], searchQuery: string) => {
        if (!shouldShowAskConcierge) {
            return;
        }

        const conciergeThreadReportID = shouldRespondInThread ? generateReportID() : undefined;
        addAttachmentWithComment({
            report: targetReport,
            notifyReportID: targetReportID,
            ancestors: [],
            attachments,
            currentUserAccountID,
            text: searchQuery.trim(),
            timezone: timezone ?? CONST.DEFAULT_TIME_ZONE,
            shouldPlaySound: true,
            isInSidePanel,
            delegateAccountID,
            conciergeReportID,
            conciergeThreadReportID,
            openInSidePanel: openThreadInSidePanel,
            shouldReadNewAction,
        });
        if (!conciergeThreadReportID) {
            openConciergeAnywhere({forceConcierge});
        }
    };

    return {askConcierge, askConciergeWithAttachment, shouldShowAskConcierge, conciergeTargetReportID: targetReportID};
}

export default useAskConcierge;
