/** One comment on a to-do card: its author's avatar and name, when it was posted, and its text. */
import UserAvatar from '@components/Avatar/UserAvatar';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import type {OnyxDataWithErrors} from '@libs/ErrorUtils';
import {getLatestErrorMessageField} from '@libs/ErrorUtils';
import {getModerationFlagState, getReportActionMessageText, getVisibleReportActionErrors} from '@libs/ReportActionsUtils';
import {getDisplayNameForParticipant} from '@libs/ReportUtils';

import {clearAllRelatedReportActionErrors} from '@userActions/ClearReportActionErrors';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

type TodoCardCommentProps = {
    /** The expense's thread, which the comment is on */
    reportID: string;

    comment: ReportAction;
};

function TodoCardComment({reportID, comment}: TodoCardCommentProps) {
    const styles = useThemeStyles();
    const {translate, datetimeToCalendarTime, formatPhoneNumber} = useLocalize();
    const {isOffline} = useNetwork();
    const [personalDetails] = usePersonalDetailsByIDs([comment.actorAccountID]);
    const actorDetails = comment.actorAccountID ? personalDetails?.[comment.actorAccountID] : undefined;
    // The chat hides a flagged comment's text behind a notice, so the card does too.
    const {hasBeenFlagged} = getModerationFlagState(comment);

    // Dismissing the error of a comment that didn't post removes the comment, as in the chat.
    const dismissError = () => clearAllRelatedReportActionErrors({reportID, reportAction: comment, originalReportID: reportID, isOffline, reports: undefined, reportActions: undefined});

    return (
        <OfflineWithFeedback
            pendingAction={comment.pendingAction}
            // Report action errors are typed `Errors | ErrorFields`, but getLatestErrorMessageField only accepts `Errors`, as in the chat.
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            errors={getLatestErrorMessageField({errors: getVisibleReportActionErrors(comment)} as OnyxDataWithErrors)}
            onClose={dismissError}
            style={styles.mb4}
            // Lined up with the comment's text, past its avatar.
            errorRowStyles={styles.ml10}
        >
            <View style={styles.flexRow}>
                <UserAvatar
                    source={actorDetails?.avatar}
                    size={CONST.AVATAR_SIZE.SMALL}
                    accountID={comment.actorAccountID ?? CONST.DEFAULT_NUMBER_ID}
                    // Centered on the name and the first line of the comment, which are 40 tall together.
                    containerStyles={[styles.mr3, styles.mt1Half]}
                />
                <View style={styles.flex1}>
                    <View style={[styles.flexRow, styles.alignItemsCenter]}>
                        <Text
                            variant="labelStrong"
                            numberOfLines={1}
                            style={[styles.flexShrink1, styles.mr2]}
                        >
                            {/* The name the chat shows: the login for an author without a display name, and "Hidden" for one the user can't see. */}
                            {getDisplayNameForParticipant({
                                accountID: comment.actorAccountID,
                                personalDetailsData: personalDetails ?? undefined,
                                formatPhoneNumber,
                                hiddenTranslation: translate('common.hidden'),
                            })}
                        </Text>
                        <Text style={styles.chatItemMessageHeaderTimestamp}>{datetimeToCalendarTime(comment.created, false)}</Text>
                    </View>
                    {hasBeenFlagged ? (
                        <Text style={[styles.textLabelSupporting, styles.lh20]}>{translate('moderation.flaggedContent')}</Text>
                    ) : (
                        <Text style={styles.chatItemMessage}>{getReportActionMessageText(comment)}</Text>
                    )}
                </View>
            </View>
        </OfflineWithFeedback>
    );
}

export default TodoCardComment;
