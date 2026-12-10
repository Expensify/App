/** Reads the workspace the Handled by setup rows change and works out which of them to offer. */
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import usePolicy from '@hooks/usePolicy';

import type {InsightsHandledByStage} from '@pages/Insights/dashboardSpecs';

import type {HandledBySetupRow} from './getHandledBySetupRows';

import getHandledBySetupRows from './getHandledBySetupRows';

type HandledBySetupRows = {
    setupRows: HandledBySetupRow[];

    /** The workspace the rows change, set only when the Workspace filter picks exactly one */
    setupPolicyID: string | undefined;
};

function useHandledBySetupRows(policyIDs: string[], stage: InsightsHandledByStage): HandledBySetupRows {
    const {login} = useCurrentUserPersonalDetails();
    // Setup rows change one workspace, so only the workspace picked alone is read
    const setupPolicyID = policyIDs.length === 1 ? policyIDs.at(0) : undefined;
    const setupPolicy = usePolicy(setupPolicyID);
    const setupRows = getHandledBySetupRows({policyIDs, policy: setupPolicy, login, stage});
    return {setupRows, setupPolicyID};
}

export default useHandledBySetupRows;
