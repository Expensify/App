import MultiAccountAvatar from '@components/Avatar/connected/MultiAccountAvatar';
import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetailsWithoutSnapshots} from '@hooks/usePersonalDetails';
import {useReportIDToNameMapForReportIDs} from '@hooks/useReportIDToNameMap';
import useSidePanelActions from '@hooks/useSidePanelActions';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateToAndOpenChildReport, navigateToSupportTicket} from '@libs/actions/Report';
import {getParticipantsPersonalDetails} from '@libs/PersonalDetailsUtils';
import {isCreatedSupportTicketReportAction} from '@libs/ReportActionsUtils';
import {getMentionedReportIDsInReportActions} from '@libs/ReportIDToNameMapUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {personalDetailsListSelector} from '@src/selectors/PersonalDetails';
import type {Report, ReportAction} from '@src/types/onyx';

import type {GestureResponderEvent} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusWithStoredFlagSelector} from '@selectors/Onboarding';
import {getStableReportSelector} from '@selectors/Report';
import React from 'react';
import {View} from 'react-native';

type ReportActionItemThreadProps = {
    report: OnyxEntry<Report>;
    reportAction: ReportAction;

    /** Whether the thread item / message is being hovered */
    isHovered: boolean;

    /** The function that should be called when the thread is LongPressed or right-clicked */
    onSecondaryInteraction: (event: GestureResponderEvent | MouseEvent) => void;

    /** True when this message is edited inline on a wide layout; right-aligns the reaction row under the composer. */
    isEditingInline: boolean;

    /** Whether the thread item / message is active */
    isActive?: boolean;

    /** Account IDs of agents (e.g. Concierge) still processing a reply in the thread, if any */
    processingAgentIDs?: number[];
};

function ReportActionItemThread({report, reportAction, isHovered, onSecondaryInteraction, isEditingInline, isActive, processingAgentIDs}: ReportActionItemThreadProps) {
    const styles = useThemeStyles();
    const isInSidePanel = useIsInSidePanel();
    const {openSidePanel} = useSidePanelActions();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {translate, datetimeToCalendarTime} = useLocalize();
    const [childReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`, {selector: getStableReportSelector});
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusWithStoredFlagSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`, {selector: getStableReportSelector});
    // A thread that isn't loaded is created optimistically and named after this action, so it needs live names of the rooms the action mentions
    const reportIDToName = useReportIDToNameMapForReportIDs(childReport ? [] : getMentionedReportIDsInReportActions([reportAction]), true);
    const participantAccountIDs = [currentUserAccountID, Number(reportAction.actorAccountID)];
    const [personalDetails] = useAllPersonalDetailsWithoutSnapshots(personalDetailsListSelector(participantAccountIDs));

    const isAgentProcessingInThread = !!processingAgentIDs?.length;

    // While an agent is still replying, the server can report zero replies, so count the in-progress reply
    const numberOfReplies = isAgentProcessingInThread ? Math.max(reportAction.childVisibleActionCount ?? 0, 1) : (reportAction.childVisibleActionCount ?? 0);
    // A thread with no replies yet has an empty `childOldestFourAccountIDs`, which must give an empty list so the processing agents are shown
    const childAccountIDs = (reportAction.childOldestFourAccountIDs ?? '')
        .split(',')
        .filter(Boolean)
        .map((accountID) => Number(accountID))
        .filter((accountID) => !Number.isNaN(accountID) && accountID !== CONST.DEFAULT_NUMBER_ID);
    const accountIDs = childAccountIDs.length === 0 && processingAgentIDs ? processingAgentIDs : childAccountIDs;
    const mostRecentReply = `${reportAction.childLastVisibleActionCreated}`;

    const numberOfRepliesText = numberOfReplies > CONST.MAX_THREAD_REPLIES_PREVIEW ? `${CONST.MAX_THREAD_REPLIES_PREVIEW}+` : `${numberOfReplies}`;
    const replyText = numberOfReplies === 1 ? translate('threads.reply') : translate('threads.replies');

    const timeStamp = reportAction.childLastVisibleActionCreated ? datetimeToCalendarTime(mostRecentReply, false) : '';
    const wrapperStyle = isEditingInline ? styles.chatItemReactionsDraftRight : {};

    return (
        <View style={wrapperStyle}>
            <View style={[styles.chatItemMessage]}>
                <PressableWithSecondaryInteraction
                    onPress={() => {
                        if (isCreatedSupportTicketReportAction(reportAction)) {
                            navigateToSupportTicket(childReport?.reportID ?? reportAction.childReportID);
                            return;
                        }
                        const participantsPersonalDetails = getParticipantsPersonalDetails(participantAccountIDs, personalDetails);
                        navigateToAndOpenChildReport(
                            childReport,
                            reportAction,
                            report,
                            currentUserAccountID,
                            introSelected,
                            participantsPersonalDetails,
                            guidedSetupAndTourStatus?.isSelfTourViewed,
                            conciergeChat,
                            // The stored flag, not the selector value, which answers `true` for an NVP with no flag and would skip the guided setup
                            guidedSetupAndTourStatus?.storedHasCompletedGuidedSetupFlow,
                            undefined,
                            isInSidePanel ? (threadReportID) => openSidePanel({reportID: threadReportID}) : undefined,
                            reportIDToName,
                        );
                    }}
                    role={CONST.ROLE.BUTTON}
                    accessibilityLabel={`${numberOfReplies} ${replyText}`}
                    onSecondaryInteraction={onSecondaryInteraction}
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.REPORT_ACTION_ITEM_THREAD}
                >
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.mt2]}>
                        <MultiAccountAvatar
                            size={CONST.AVATAR_SIZE.SMALL}
                            accountIDs={accountIDs}
                            horizontalOptions={{
                                isHovered,
                                isActive,
                            }}
                            sortBy={[CONST.REPORT_ACTION_AVATARS.SORT_BY.NAME]}
                            isInReportAction
                        />
                        <View style={[styles.flex1, styles.flexRow, styles.lh140Percent, styles.alignItemsEnd]}>
                            <Text
                                style={[styles.link, styles.ml2, styles.h4, styles.noWrap, styles.userSelectNone]}
                                dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                            >
                                {`${numberOfRepliesText} ${replyText}`}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={[styles.ml2, styles.textMicroSupporting, styles.flex1, styles.userSelectNone]}
                                dataSet={{[CONST.SELECTION_SCRAPER_HIDDEN_ELEMENT]: true}}
                            >
                                {timeStamp}
                            </Text>
                        </View>
                    </View>
                </PressableWithSecondaryInteraction>
            </View>
        </View>
    );
}

export default ReportActionItemThread;
