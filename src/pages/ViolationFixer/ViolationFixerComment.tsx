import UserAvatar from '@components/Avatar/UserAvatar';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getDisplayNameForParticipant} from '@libs/ReportUtils';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type ThreadComment = {
    reportActionID: string;
    actorAccountID: number | undefined;
    created: string;
    text: string;
};

type ViolationFixerCommentProps = {
    comment: ThreadComment;
};

/** One comment on a violation fixer card: its author's avatar and name, when it was posted, and its text. */
function ViolationFixerComment({comment}: ViolationFixerCommentProps) {
    const styles = useThemeStyles();
    const {translate, datetimeToCalendarTime, formatPhoneNumber} = useLocalize();
    const personalDetails = usePersonalDetails();
    const actorDetails = comment.actorAccountID ? personalDetails?.[comment.actorAccountID] : undefined;

    return (
        <View style={[styles.flexRow, styles.mb4]}>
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
                <Text style={styles.chatItemMessage}>{comment.text}</Text>
            </View>
        </View>
    );
}

export default ViolationFixerComment;
export type {ThreadComment};
