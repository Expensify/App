/**
 * Finds the admin workspaces that have failed exports to offer again, for the Home "Time sensitive" section.
 */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useNetwork from '@hooks/useNetwork';
import useOnyxState from '@hooks/useOnyxState';

import {getWorkingConnectionName, hasFailedExportsToRetry} from '@libs/FailedExportRetryUtils';
import {getActivePolicies, isPolicyAdmin, shouldShowPolicy} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

type WorkspaceWithFailedExports = {
    policyID: string;
    policyName: string;
    integrationName: string;
};

function useTimeSensitiveFailedExports(): WorkspaceWithFailedExports[] {
    const {login} = useCurrentUserPersonalDetails();
    const {isOffline} = useNetwork();

    return useOnyxState(
        (state) => {
            const workspacesWithFailedExports: WorkspaceWithFailedExports[] = [];
            for (const policy of getActivePolicies(state[ONYXKEYS.COLLECTION.POLICY], login)) {
                const connectionName = getWorkingConnectionName(policy);
                if (!connectionName || !shouldShowPolicy(policy, isOffline, login) || !isPolicyAdmin(policy, login) || !hasFailedExportsToRetry(policy, state)) {
                    continue;
                }
                workspacesWithFailedExports.push({policyID: policy.id, policyName: policy.name, integrationName: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]});
            }
            return workspacesWithFailedExports;
        },
        {shouldUseLiveData: true},
    );
}

export default useTimeSensitiveFailedExports;
