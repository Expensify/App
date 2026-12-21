/**
 * Opens the place where an admin adds company cards: the Company cards page of their only workspace, turning the feature on if needed,
 * or the workspaces list when they admin several workspaces and have to pick one.
 */
import {getActiveAdminWorkspaces} from '@libs/PolicyUtils';

import Navigation from '@navigation/Navigation';

import {enableCompanyCards} from '@userActions/Policy/Policy';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';

type SingleAdminPolicy = {
    policyID: string;
    areCompanyCardsEnabled: boolean;
};

function useOpenCompanyCardFlow() {
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const [singleAdminPolicy] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies: OnyxCollection<Policy>): SingleAdminPolicy | undefined => {
            const activeAdminPolicies = getActiveAdminWorkspaces(policies, currentUserLogin);
            const policy = activeAdminPolicies.length === 1 ? activeAdminPolicies.at(0) : undefined;
            return policy ? {policyID: policy.id, areCompanyCardsEnabled: !!policy.areCompanyCardsEnabled} : undefined;
        },
    });

    const openCompanyCardFlow = () => {
        if (!singleAdminPolicy) {
            Navigation.navigate(ROUTES.WORKSPACES_LIST.route);
            return;
        }
        if (!singleAdminPolicy.areCompanyCardsEnabled) {
            enableCompanyCards(singleAdminPolicy.policyID, true, false);
        }
        Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(singleAdminPolicy.policyID));
    };

    return {openCompanyCardFlow, hasSinglePolicy: !!singleAdminPolicy};
}

export default useOpenCompanyCardFlow;
