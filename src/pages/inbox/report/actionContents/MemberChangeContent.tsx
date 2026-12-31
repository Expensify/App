import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail, usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import {useReportName} from '@hooks/useReportNames';
import useThemeStyles from '@hooks/useThemeStyles';

import {getMemberChangeMessageFragment, getOriginalMessage, isMemberChangeAction} from '@libs/ReportActionsUtils';
import {getReportName} from '@libs/ReportNameUtils';

import TextCommentFragment from '@pages/inbox/report/comment/TextCommentFragment';

import type CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

type MemberChangeContentProps = {
    action: ReportAction<ValueOf<typeof CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG | typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG>>;
};

function MemberChangeContent({action}: MemberChangeContentProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const memberChangeLogReportActionMessage = isMemberChangeAction(action) ? getOriginalMessage(action) : undefined;
    const [actorDetails] = usePersonalDetail(action.actorAccountID);
    const [targetAccountDetailsList] = usePersonalDetailsByIDs(memberChangeLogReportActionMessage?.targetAccountIDs);
    const [memberChangeLogRoomReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${memberChangeLogReportActionMessage?.reportID}`);
    const derivedMemberChangeLogRoomReportName = useReportName(memberChangeLogRoomReport?.reportID);
    const memberChangeLogRoomReportName = getReportName(memberChangeLogRoomReport, derivedMemberChangeLogRoomReportName) || memberChangeLogReportActionMessage?.roomName;
    const fragment = getMemberChangeMessageFragment(translate, formatPhoneNumber, action, actorDetails, targetAccountDetailsList, memberChangeLogRoomReportName);

    return (
        <View style={[styles.chatItemMessage]}>
            <TextCommentFragment
                style={undefined}
                fragment={fragment}
                source=""
                displayAsGroup={false}
                styleAsDeleted={false}
            />
        </View>
    );
}

export default MemberChangeContent;
