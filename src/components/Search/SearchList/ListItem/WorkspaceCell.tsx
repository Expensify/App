import WorkspaceAvatar from '@components/Avatar/WorkspaceAvatar';
import TextWithTooltip from '@components/TextWithTooltip';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getWorkspaceIcon} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';
// eslint-disable-next-line no-restricted-imports -- Need the original useOnyx so the workspace avatar and name come from live policy data, not the Search snapshot.
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

type WorkspaceCellProps = {
    policyID?: string;
    report?: Report;
};

function WorkspaceCell({policyID, report}: WorkspaceCellProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    // Read live: under SearchScopeProvider useOnyx would serve the policy out of the search snapshot, so a renamed
    // workspace or a new avatar would stay stale here until the search re-runs.
    const [policy] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);

    if (report?.type !== CONST.REPORT.TYPE.EXPENSE && report?.type !== CONST.REPORT.TYPE.INVOICE) {
        return null;
    }

    // `icon.name` is the workspace name getWorkspaceIcon already resolved, so it never disagrees with the avatar.
    const icon = getWorkspaceIcon(report, translate, policy);
    const name = icon.name;

    if (!icon || !name) {
        return null;
    }

    return (
        <View style={[styles.flexRow, styles.gap2, styles.flex1, styles.alignItemsCenter]}>
            <WorkspaceAvatar
                imageStyles={styles.alignSelfCenter}
                size={CONST.AVATAR_SIZE.XXX_SMALL}
                source={icon.source}
                avatarID={policyID ?? CONST.DEFAULT_NUMBER_ID}
                name={name ?? ''}
            />
            <TextWithTooltip
                text={name ?? ''}
                shouldShowTooltip
                style={[styles.flex1, styles.flexGrow1]}
                isSelectable
            />
        </View>
    );
}

export default WorkspaceCell;
