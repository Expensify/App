import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import {useMentionedReportIDToNameMap} from '@hooks/useReportIDToNameMap';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    getOriginalMessage,
    getReportActionMessage,
    getReportActionMessageFragments,
    isAddCommentAction,
    isApprovedOrSubmittedReportAction as isApprovedOrSubmittedReportActionUtils,
    isThreadParentMessage,
} from '@libs/ReportActionsUtils';

import ReportActionItemFragment from '@pages/inbox/report/ReportActionItemFragment';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import type {ReactElement} from 'react';
import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type ReportActionMessageContentProps = {
    action: ReportAction;

    /** Should the comment have the appearance of being grouped with the previous comment? */
    displayAsGroup: boolean;

    /** Additional styles to add after local styles. */
    style?: StyleProp<ViewStyle & TextStyle>;

    /** Whether or not the message is hidden by moderation */
    isHidden?: boolean;

    reportID: string | undefined;

    /** Optional IOU display message passed into each fragment */
    iouMessage?: string;

    /** Whether this action belongs to a support ticket */
    isSupportTicketReport?: boolean;
};

function ReportActionMessageContent({action, displayAsGroup, reportID, style, isHidden = false, iouMessage, isSupportTicketReport = false}: ReportActionMessageContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isApprovedOrSubmittedReportAction = isApprovedOrSubmittedReportActionUtils(action);
    const isHoldReportAction = [CONST.REPORT.ACTIONS.TYPE.HOLD, CONST.REPORT.ACTIONS.TYPE.UNHOLD].some((type) => type === action.actionName);
    // A cleared workspace description falls back to the changelog's own message, which is converted to text before it renders,
    // so the rooms it mentions need names. Other actions pass no HTML, so they don't subscribe to any report.
    const reportActionMessage = getReportActionMessage(action);
    const workspaceDescriptionChangeLogHtml =
        action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION ? reportActionMessage?.html || reportActionMessage?.text : undefined;
    const reportIDToName = useMentionedReportIDToNameMap(workspaceDescriptionChangeLogHtml);
    const fragments = getReportActionMessageFragments(translate, action, isSupportTicketReport, reportIDToName);

    const renderReportActionItemFragments = (shouldWrapInText: boolean): ReactElement | ReactElement[] => {
        const reportActionItemFragments = fragments.map((fragment, index) => (
            <ReportActionItemFragment
                // Message fragments don't have stable unique IDs, so index is the best available key
                /* eslint-disable-next-line react/no-array-index-key */
                key={`actionFragment-${action.reportActionID}-${index}`}
                reportActionID={action.reportActionID}
                fragment={fragment}
                iouMessage={iouMessage}
                isThreadParentMessage={isThreadParentMessage(action, reportID)}
                pendingAction={action.pendingAction}
                actionName={action.actionName}
                source={isAddCommentAction(action) ? getOriginalMessage(action)?.source : ''}
                accountID={action.actorAccountID ?? CONST.DEFAULT_NUMBER_ID}
                style={style}
                displayAsGroup={displayAsGroup}
                isApprovedOrSubmittedReportAction={isApprovedOrSubmittedReportAction}
                isHoldReportAction={isHoldReportAction}
                // Since system messages from Old Dot begin with the person who performed the action,
                // the first fragment will contain the person's display name and their email. We'll use this
                // to decide if the fragment should be from left to right for RTL display names e.g. Arabic for proper
                // formatting.
                isFragmentContainingDisplayName={index === 0}
                moderationDecision={reportActionMessage?.moderationDecision?.decision}
            />
        ));

        // Approving or submitting reports in oldDot results in system messages made up of multiple fragments of `TEXT` type
        // which we need to wrap in `<Text>` to prevent them rendering on separate lines.
        return shouldWrapInText ? <Text style={styles.ltr}>{reportActionItemFragments}</Text> : reportActionItemFragments;
    };

    return (
        <View style={[styles.chatItemMessage, style]}>
            {!isHidden ? (
                renderReportActionItemFragments(isApprovedOrSubmittedReportAction)
            ) : (
                <Text style={[styles.textLabelSupporting, styles.lh20]}>{translate('moderation.flaggedContent')}</Text>
            )}
        </View>
    );
}

export default ReportActionMessageContent;
