import Navigation from '@libs/Navigation/Navigation';

import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import createDynamicRoute from './dynamicRoutesUtils/createDynamicRoute';

/**
 * Opens the invite flow of a workspace from the Create menu. The invite pages hang off the workspace's Members page,
 * but the person stays on the page they started from, so the Members page is not opened under the panel.
 */
function navigateToInviteMembers(policyID: string) {
    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_INVITE.getRoute(true), ROUTES.WORKSPACE_MEMBERS.getRoute(policyID)), {skipMatchingFullScreenRoute: true});
}

export default navigateToInviteMembers;
