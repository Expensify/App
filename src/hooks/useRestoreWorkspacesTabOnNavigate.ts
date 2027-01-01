import getPlatform from '@libs/getPlatform';
import {getPreservedNavigatorState} from '@libs/Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState';
import getActiveTabName from '@libs/Navigation/helpers/getActiveTabName';
import {isWorkspaceNavigatorRouteName} from '@libs/Navigation/helpers/isNavigatorName';
import {getWorkspacesTabStateFromSessionStorage} from '@libs/Navigation/helpers/lastVisitedTabPathUtils';
import navigateToWorkspacesPage from '@libs/Navigation/helpers/navigateToWorkspacesPage';
import {getTabState} from '@libs/Navigation/helpers/tabNavigatorUtils';
import {markWorkspaceOpen, startWorkspaceOpen} from '@libs/Navigation/helpers/workspaceOpenDiagnostics';
import navigationRef from '@libs/Navigation/navigationRef';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';

import {authTokenTypeSelector} from '@selectors/Session';
import Onyx from 'react-native-onyx';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useResponsiveLayout from './useResponsiveLayout';

/**
 * The Workspaces tab can show three things: the workspaces list, a specific workspace page,
 * or a specific domain page. When the user navigates away and comes back to the tab,
 * this hook ensures they return to whichever of those they had open last — not always the list.
 *
 * It resolves the last visited route from navigation state, fetches the matching policy/domain
 * from Onyx (to verify it's still accessible), and returns a callback that performs the navigation.
 *
 * Nav state, the policy and the domain are all read at click time, so the hook has no subscriptions to them.
 * The tab bar that uses it is always mounted, so it doesn't re-render on unrelated navigations or on every workspace update.
 */
function useRestoreWorkspacesTabOnNavigate() {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();

    return async () => {
        const pressTime = __DEV__ ? performance.now() : 0;
        // Find the last route the user had open in the Workspaces tab (workspace, domain, or list).
        // Priority: live nav state (root level) -> inside TabNavigator -> preserved state -> session storage.
        const rootState = navigationRef.isReady() ? navigationRef.getRootState() : undefined;
        const lastTabNavigatorRoute = rootState?.routes?.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR);
        const lastWorkspacesTabNavigatorRoute = (() => {
            if (lastTabNavigatorRoute) {
                const workspaceNavigatorRoute = getTabState(lastTabNavigatorRoute)?.routes?.find((route) => route.name === NAVIGATORS.WORKSPACE_NAVIGATOR);
                const workspaceNavigatorState = workspaceNavigatorRoute?.state ?? (workspaceNavigatorRoute?.key ? getPreservedNavigatorState(workspaceNavigatorRoute.key) : undefined);
                const lastWorkspaceRoute = workspaceNavigatorState?.routes?.findLast((route) => isWorkspaceNavigatorRouteName(route.name));
                if (lastWorkspaceRoute) {
                    return lastWorkspaceRoute;
                }
            }

            // Fall back to session storage. Shape mirrors the live nav state: TabNavigator -> WorkspaceNavigator -> WorkspaceSplitNavigator.
            const sessionTabNavigatorRoute = getWorkspacesTabStateFromSessionStorage()?.routes?.findLast((route) => route.name === NAVIGATORS.TAB_NAVIGATOR);
            const sessionWorkspaceNavigatorRoute = sessionTabNavigatorRoute?.state?.routes?.find((route) => route.name === NAVIGATORS.WORKSPACE_NAVIGATOR);
            return sessionWorkspaceNavigatorRoute?.state?.routes?.findLast((route) => isWorkspaceNavigatorRouteName(route.name));
        })();

        // If the last route was a specific workspace or domain, extract its ID from params
        const params = lastWorkspacesTabNavigatorRoute?.state?.routes?.at(0)?.params;
        const paramsPolicyID = params && 'policyID' in params && typeof params.policyID === 'string' ? params.policyID : undefined;
        // A domainAccountID parsed from the URL is a string, while one passed in navigation params is a number
        const paramsDomainAccountID =
            params && 'domainAccountID' in params && (typeof params.domainAccountID === 'string' || typeof params.domainAccountID === 'number') ? params.domainAccountID : undefined;

        if (
            __DEV__ &&
            getPlatform() === CONST.PLATFORM.WEB &&
            shouldUseNarrowLayout &&
            getActiveTabName(lastTabNavigatorRoute) === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR &&
            lastWorkspacesTabNavigatorRoute?.name === NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR
        ) {
            startWorkspaceOpen(pressTime);
            markWorkspaceOpen('readStart');
        }
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the tab bar never renders inside a Search scope, so no snapshot redirect applies here
        const [allPolicies, allDomains, session] = await Onyx.multiGet([ONYXKEYS.COLLECTION.POLICY, ONYXKEYS.COLLECTION.DOMAIN, ONYXKEYS.SESSION]);
        markWorkspaceOpen('readEnd');

        // Fetch the policy/domain to verify it's still accessible (not deleted/hidden) before restoring
        const lastViewedPolicy =
            lastWorkspacesTabNavigatorRoute?.name === NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR && paramsPolicyID ? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${paramsPolicyID}`] : undefined;
        const lastViewedDomain =
            lastWorkspacesTabNavigatorRoute?.name === NAVIGATORS.DOMAIN_SPLIT_NAVIGATOR && paramsDomainAccountID
                ? allDomains?.[`${ONYXKEYS.COLLECTION.DOMAIN}${paramsDomainAccountID}`]
                : undefined;

        navigateToWorkspacesPage({
            shouldUseNarrowLayout,
            currentUserLogin,
            policy: lastViewedPolicy,
            domain: lastViewedDomain,
            lastWorkspacesTabNavigatorRoute,
            lastTabNavigatorRoute,
            session: authTokenTypeSelector(session),
        });
    };
}

export default useRestoreWorkspacesTabOnNavigate;
