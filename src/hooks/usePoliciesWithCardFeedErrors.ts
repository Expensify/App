import {isPolicyAdmin, shouldCheckPolicyForErrors} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {CardFeedErrors} from '@src/types/onyx/DerivedValues';

import type {OnyxCollection} from 'react-native-onyx';

import {emailSelector} from '@selectors/Session';

import useCardFeedErrors from './useCardFeedErrors';
import useOnyx from './useOnyx';

/** The policies checked for errors whose workspace card feeds show an RBR, in the order the card feed errors list the workspaces. */
function getPoliciesWithCardFeedErrors(cleanPolicies: Policy[], shouldShowRbrForWorkspaceAccountID: CardFeedErrors['shouldShowRbrForWorkspaceAccountID']): Policy[] {
    const policiesWithCardFeedErrors: Policy[] = [];
    for (const [workspaceAccountID, hasErrors] of Object.entries(shouldShowRbrForWorkspaceAccountID)) {
        if (!hasErrors) {
            continue;
        }

        const policyWithCardFeedErrors = cleanPolicies.find((policy) => policy?.policyAccountID === Number(workspaceAccountID));
        if (!policyWithCardFeedErrors) {
            continue;
        }

        policiesWithCardFeedErrors.push(policyWithCardFeedErrors);
    }
    return policiesWithCardFeedErrors;
}

/** Whether the current user administers one of the workspaces whose card feeds show an RBR. */
function usePoliciesWithCardFeedErrors() {
    const [currentUserLogin] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const {shouldShowRbrForWorkspaceAccountID} = useCardFeedErrors();

    // Reduced to a boolean in the selector, so a write to a policy field the check doesn't read doesn't render the tab bar
    const [isAdminOfPolicyWithCardFeedErrors] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies: OnyxCollection<Policy>) => {
            // Most accounts have no card feed errors, so skip scanning the policies on every policy write
            if (!Object.values(shouldShowRbrForWorkspaceAccountID).some(Boolean)) {
                return false;
            }
            return getPoliciesWithCardFeedErrors(Object.values(policies ?? {}).filter(shouldCheckPolicyForErrors), shouldShowRbrForWorkspaceAccountID).some((policy) =>
                isPolicyAdmin(policy, currentUserLogin),
            );
        },
    });

    return {
        isPolicyAdmin: !!isAdminOfPolicyWithCardFeedErrors,
    };
}

export default usePoliciesWithCardFeedErrors;
export {getPoliciesWithCardFeedErrors};
