/**
 * The note under a member's Approver row while an admin's choice overrides the approver their HR integration syncs.
 * Children render under the note, such as the link back to the member's HR manager for admins who can change it.
 */
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getConnectedHRProvider, isMergeHRManagerMode} from '@libs/merge/HRUtils';

import type {Policy} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type MemberManualApproverHelpProps = PropsWithChildren<{
    policy: OnyxEntry<Policy>;
    memberLogin: string;
}>;

function MemberManualApproverHelp({policy, memberLogin, children}: MemberManualApproverHelpProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    if (!isMergeHRManagerMode(policy) || !policy?.employeeList?.[memberLogin]?.isApproverManual) {
        return null;
    }

    const provider = getConnectedHRProvider(policy)?.displayName ?? '';
    return (
        <View style={[styles.ph5, styles.pb3]}>
            <Text style={styles.textLabelSupporting}>{translate('workflowsPage.manualApproverHelp', {provider})}</Text>
            {children}
        </View>
    );
}

export default MemberManualApproverHelp;
