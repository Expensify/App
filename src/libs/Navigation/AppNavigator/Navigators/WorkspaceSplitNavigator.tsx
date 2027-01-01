import FocusTrapForScreens from '@components/FocusTrap/FocusTrapForScreen';

import useIsWorkspacesTabFocused from '@hooks/useIsWorkspacesTabFocused';
import useThemeStyles from '@hooks/useThemeStyles';

import createSplitNavigator from '@libs/Navigation/AppNavigator/createSplitNavigator';
import useSplitNavigatorScreenOptions from '@libs/Navigation/AppNavigator/useSplitNavigatorScreenOptions';
import withAgentAccessDenied from '@libs/Navigation/AppNavigator/withAgentAccessDenied';
import Animations from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceNavigatorParamList, WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';

import type NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';
import ObjectUtils from '@src/types/utils/ObjectUtils';
import type ReactComponentModule from '@src/types/utils/ReactComponentModule';

import React from 'react';
import {View} from 'react-native';

type Screens = Partial<Record<keyof WorkspaceSplitNavigatorParamList, () => React.ComponentType>>;

const loadWorkspaceInitialPage = () => require<ReactComponentModule>('../../../../pages/workspace/WorkspaceInitialPage').default;

const CENTRAL_PANE_WORKSPACE_SCREENS = {
    [SCREENS.WORKSPACE.PROFILE]: () => require<ReactComponentModule>('../../../../pages/workspace/WorkspaceOverviewPage').default,
    [SCREENS.WORKSPACE.WORKFLOWS]: () => require<ReactComponentModule>('../../../../pages/workspace/workflows/WorkspaceWorkflowsPageRevamp').default,
    [SCREENS.WORKSPACE.INVOICES]: () => require<ReactComponentModule>('../../../../pages/workspace/invoices/WorkspaceInvoicesPage').default,
    [SCREENS.WORKSPACE.MEMBERS]: () => require<ReactComponentModule>('../../../../pages/workspace/WorkspaceMembersPage').default,
    [SCREENS.WORKSPACE.AGENTS]: withAgentAccessDenied(() => require<ReactComponentModule>('../../../../pages/workspace/WorkspaceAgentsPage').default),
    [SCREENS.WORKSPACE.ROOMS]: () => require<ReactComponentModule>('../../../../pages/workspace/rooms/WorkspaceRoomsPage').default,
    [SCREENS.WORKSPACE.ACCOUNTING.ROOT]: () => require<ReactComponentModule>('../../../../pages/workspace/connections/WorkspaceConnectionsPage').default,
    [SCREENS.WORKSPACE.HR]: () => require<ReactComponentModule>('../../../../pages/workspace/connections/WorkspaceConnectionsPage').default,
    [SCREENS.WORKSPACE.RECRUITING]: () => require<ReactComponentModule>('../../../../pages/workspace/connections/WorkspaceConnectionsPage').default,
    [SCREENS.WORKSPACE.CONNECTIONS]: () => require<ReactComponentModule>('../../../../pages/workspace/connections/WorkspaceConnectionsPage').default,
    [SCREENS.WORKSPACE.CATEGORIES]: () => require<ReactComponentModule>('../../../../pages/workspace/categories/WorkspaceCategoriesPage').default,
    [SCREENS.WORKSPACE.VENDORS]: () => require<ReactComponentModule>('../../../../pages/workspace/vendors/WorkspaceVendorsPage').default,
    [SCREENS.WORKSPACE.MORE_FEATURES]: () => require<ReactComponentModule>('../../../../pages/workspace/WorkspaceMoreFeaturesPage').default,
    [SCREENS.WORKSPACE.TAGS]: () => require<ReactComponentModule>('../../../../pages/workspace/tags/WorkspaceTagsPage').default,
    [SCREENS.WORKSPACE.TAXES]: () => require<ReactComponentModule>('../../../../pages/workspace/taxes/WorkspaceTaxesPage').default,
    [SCREENS.WORKSPACE.REPORTS]: () => require<ReactComponentModule>('../../../../pages/workspace/reports/WorkspaceReportsPage').default,
    [SCREENS.WORKSPACE.EXPENSIFY_CARD]: () => require<ReactComponentModule>('../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardPage').default,
    [SCREENS.WORKSPACE.COMPANY_CARDS]: () => require<ReactComponentModule>('../../../../pages/workspace/companyCards/WorkspaceCompanyCardsPage').default,
    [SCREENS.WORKSPACE.PER_DIEM]: () => require<ReactComponentModule>('../../../../pages/workspace/perDiem/WorkspacePerDiemPage').default,
    [SCREENS.WORKSPACE.MCP]: () => require<ReactComponentModule>('../../../../pages/workspace/connections/WorkspaceConnectionsPage').default,
    [SCREENS.WORKSPACE.RECEIPT_PARTNERS]: () => require<ReactComponentModule>('../../../../pages/workspace/connections/WorkspaceConnectionsPage').default,
    [SCREENS.WORKSPACE.DISTANCE_RATES]: () => require<ReactComponentModule>('../../../../pages/workspace/distanceRates/PolicyDistanceRatesPage').default,
    [SCREENS.WORKSPACE.TRAVEL]: () => require<ReactComponentModule>('../../../../pages/workspace/travel/PolicyTravelPage').default,
    [SCREENS.WORKSPACE.RULES]: () => require<ReactComponentModule>('../../../../pages/workspace/rules/PolicyRulesPageRevamp').default,
    [SCREENS.WORKSPACE.TIME_TRACKING]: () => require<ReactComponentModule>('../../../../pages/workspace/timeTracking/WorkspaceTimeTrackingPage').default,
} satisfies Screens;

const Split = createSplitNavigator<WorkspaceSplitNavigatorParamList>();

function WorkspaceSplitNavigator({route}: PlatformStackScreenProps<WorkspaceNavigatorParamList, typeof NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR>) {
    const {centralScreen, sidebarScreen} = useSplitNavigatorScreenOptions();
    const isWorkspacesTabFocused = useIsWorkspacesTabFocused();
    const styles = useThemeStyles();

    // The web stack uses the departing screen's last options when it pops. Disable its slide while
    // the tab is hidden so navigateToWorkspacesPage can reveal the menu without flashing the old page.
    const screenOptions = isWorkspacesTabFocused ? centralScreen : {...centralScreen, web: {...centralScreen.web, animation: Animations.NONE}};

    return (
        <FocusTrapForScreens>
            <View style={styles.flex1}>
                <Split.Navigator
                    persistentScreens={[SCREENS.WORKSPACE.INITIAL]}
                    sidebarScreen={SCREENS.WORKSPACE.INITIAL}
                    defaultCentralScreen={SCREENS.WORKSPACE.PROFILE}
                    parentRoute={route}
                    screenOptions={screenOptions}
                >
                    <Split.Screen
                        name={SCREENS.WORKSPACE.INITIAL}
                        getComponent={loadWorkspaceInitialPage}
                        options={sidebarScreen}
                    />
                    {ObjectUtils.typedEntries(CENTRAL_PANE_WORKSPACE_SCREENS).map(([screenName, componentGetter]) => (
                        <Split.Screen
                            key={screenName}
                            name={screenName}
                            getComponent={componentGetter}
                        />
                    ))}
                </Split.Navigator>
            </View>
        </FocusTrapForScreens>
    );
}

export default WorkspaceSplitNavigator;
