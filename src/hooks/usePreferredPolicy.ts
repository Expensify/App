import {getPreferredPolicyRestriction} from '@libs/PolicyUtils';

import useUserSecurityGroup from './useUserSecurityGroup';

/**
 * Hook to get the preferred policy settings from the user's domain security group
 */
function usePreferredPolicy() {
    const {securityGroup} = useUserSecurityGroup();

    return getPreferredPolicyRestriction(securityGroup);
}

export default usePreferredPolicy;
