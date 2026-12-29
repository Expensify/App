import ONYXKEYS from '@src/ONYXKEYS';
import type SecurityGroup from '@src/types/onyx/SecurityGroup';
import type {DomainSecurityGroupMembership} from '@src/types/onyx/SecurityGroup';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';

/**
 * Resolves the current user's domain security group from Onyx data.
 */
function getUserSecurityGroup(
    email: string | undefined,
    myDomainSecurityGroups: OnyxEntry<Record<string, DomainSecurityGroupMembership>>,
    securityGroups: OnyxCollection<SecurityGroup>,
): OnyxEntry<SecurityGroup> {
    const userDomain = email ? Str.extractEmailDomain(email) : undefined;

    const groupMembership = userDomain ? myDomainSecurityGroups?.[userDomain] : undefined;

    if (!groupMembership?.securityGroupID) {
        return undefined;
    }

    // The security group is a sharedNVP owned by the domain account, keyed under SHARED_NVP_SECURITY_GROUP as `<securityGroupID>_<ownerAccountID>`.
    return securityGroups?.[`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${groupMembership.securityGroupID}_${groupMembership.ownerAccountID}`];
}

export default getUserSecurityGroup;
