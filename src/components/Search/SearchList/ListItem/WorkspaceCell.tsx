import useReportWorkspaceIcon from '@components/Avatar/connected/useReportWorkspaceIcon';
import WorkspaceAvatar from '@components/Avatar/WorkspaceAvatar';
import TextWithTooltip from '@components/TextWithTooltip';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

type WorkspaceCellProps = {
    policyID?: string;
    report?: Report;
};

function WorkspaceCell({policyID, report}: WorkspaceCellProps) {
    const styles = useThemeStyles();
    const icon = useReportWorkspaceIcon(report);

    if (report?.type !== CONST.REPORT.TYPE.EXPENSE && report?.type !== CONST.REPORT.TYPE.INVOICE) {
        return null;
    }

    const name = icon.name ?? '';

    if (!name) {
        return null;
    }

    return (
        <View style={[styles.flexRow, styles.gap2, styles.flex1, styles.alignItemsCenter]}>
            <WorkspaceAvatar
                imageStyles={styles.alignSelfCenter}
                size={CONST.AVATAR_SIZE.XXX_SMALL}
                source={icon.source}
                avatarID={policyID ?? CONST.DEFAULT_NUMBER_ID}
                name={name}
            />
            <TextWithTooltip
                text={name}
                shouldShowTooltip
                style={[styles.flex1, styles.flexGrow1]}
                isSelectable
            />
        </View>
    );
}

export default WorkspaceCell;
