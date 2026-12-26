/**
 * The link that sends a member whose approver was set by hand back to the manager their HR integration syncs,
 * so the sync keeps their approver up to date again.
 */
import TextLink from '@components/TextLink';

import useLocalize from '@hooks/useLocalize';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import useThemeStyles from '@hooks/useThemeStyles';

import {resetMemberApproverToHR} from '@libs/actions/Workflow';
import {getConnectedHRProvider} from '@libs/merge/HRUtils';

import CONST from '@src/CONST';
import type {PersonalDetails, Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React from 'react';

type MemberUseHRManagerLinkProps = {
    policy: OnyxEntry<Policy>;
    memberLogin: string;
};

const displayNameSelector = (details: PersonalDetails | undefined) => details?.displayName;

function MemberUseHRManagerLink({policy, memberLogin}: MemberUseHRManagerLinkProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const hrApprover = policy?.employeeList?.[memberLogin]?.hrApprover ?? undefined;
    const hrApproverDisplayName = usePersonalDetailByLogin(hrApprover, displayNameSelector);
    const hrApproverName = hrApproverDisplayName ?? hrApprover;

    return (
        <TextLink
            style={[styles.link, styles.mt1]}
            onPress={() => resetMemberApproverToHR(policy, memberLogin)}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_USE_HR_MANAGER}
        >
            {translate('workflowsPage.useProviderManager', {
                provider: getConnectedHRProvider(policy)?.displayName ?? '',
                managerName: hrApproverName && Str.isSMSLogin(hrApproverName) ? formatPhoneNumber(hrApproverName) : hrApproverName,
            })}
        </TextLink>
    );
}

export default MemberUseHRManagerLink;
