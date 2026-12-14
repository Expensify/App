import getUserSecurityGroup from '@libs/getUserSecurityGroup';

import ONYXKEYS from '@src/ONYXKEYS';
import {emailSelector} from '@src/selectors/Session';
import type SecurityGroup from '@src/types/onyx/SecurityGroup';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

type UseUserSecurityGroupResult = {
    /** The resolved security group for the user's primary domain, if any */
    securityGroup: OnyxEntry<SecurityGroup>;
};

/**
 * Resolves the current user's domain security group.
 *
 * The security group is a sharedNVP owned by the domain account, so it lives under SHARED_NVP_SECURITY_GROUP keyed as
 * `<securityGroupID>_<ownerAccountID>`. The MY_DOMAIN_SECURITY_GROUPS map provides both IDs for the user's domain.
 */
function useUserSecurityGroup(): UseUserSecurityGroupResult {
    const [myDomainSecurityGroups] = useOnyx(ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS);
    const [securityGroups] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP);
    const [email] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});

    return {
        securityGroup: getUserSecurityGroup(email, myDomainSecurityGroups, securityGroups),
    };
}

export default useUserSecurityGroup;
