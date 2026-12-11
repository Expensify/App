import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {WorkspaceRowData} from '@components/Tables/WorkspaceListTable';
import WorkspaceRowThreeDotsMenu from '@components/Tables/WorkspaceListTable/WorkspaceRowThreeDotsMenu';

import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type TestParamList = {
    Workspaces: undefined;
    Domains: undefined;
};

// Stands in for the menu, so the test only sees the row's own focus handling
jest.mock('@components/ThreeDotsMenu', () => {
    function MockThreeDotsMenu() {
        return null;
    }
    return MockThreeDotsMenu;
});

const Stack = createPlatformStackNavigator<TestParamList>();
const navigationRef = createNavigationContainerRef<TestParamList>();

const hidePopoverMenu = jest.fn();
// Reported as not visible, so the row's bill-loading effect, which closes a visible menu, stays out of these tests
const threeDotsMenuRef = {current: {hidePopoverMenu, isPopupMenuVisible: false}};

const item: WorkspaceRowData = {
    keyForList: 'policy',
    title: 'Workspace',
    isDefault: false,
    isDeleted: false,
    isArchived: false,
    isJoinRequestPending: false,
    shouldAnimateInHighlight: false,
    policyID: 'ABCDEF0123456789',
    type: CONST.POLICY.TYPE.TEAM,
    role: CONST.POLICY.ROLE.USER,
    isEligibleToCopy: false,
    iconType: CONST.ICON_TYPE_ICON,
    action: () => {},
    dismissError: () => {},
};

function WorkspacesScreen() {
    return (
        <WorkspaceRowThreeDotsMenu
            item={item}
            onDeleteWorkspace={() => {}}
            onArchiveWorkspace={() => {}}
            threeDotsMenuRef={threeDotsMenuRef}
        />
    );
}

function DomainsScreen() {
    return null;
}

const renderRow = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator initialRouteName="Workspaces">
                    <Stack.Screen
                        name="Workspaces"
                        component={WorkspacesScreen}
                    />
                    <Stack.Screen
                        name="Domains"
                        component={DomainsScreen}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );

const leaveWorkspacesScreen = () =>
    act(() => {
        navigationRef.navigate('Domains');
    });

describe('WorkspaceRowThreeDotsMenu', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('closes the menu when its screen loses focus', async () => {
        // Given a row on the focused Workspaces screen
        renderRow();
        await waitForBatchedUpdatesWithAct();

        // When the user navigates to another screen
        leaveWorkspacesScreen();

        // Then the menu is closed, so it can't stay open over the other screen
        expect(hidePopoverMenu).toHaveBeenCalledTimes(1);
    });
});
