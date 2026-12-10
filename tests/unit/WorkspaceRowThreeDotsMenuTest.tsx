import {act, fireEvent, render, screen} from '@testing-library/react-native';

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

type MockThreeDotsMenuProps = {onModalShow?: () => void};

// Stands in for the menu, so a test can report the moment its modal is on the screen
jest.mock('@components/ThreeDotsMenu', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- jest.requireActual returns an untyped module; standard RN-mock pattern in this repo.
    const {Text: RNText} = jest.requireActual('react-native');
    function MockThreeDotsMenu({onModalShow}: MockThreeDotsMenuProps) {
        return <RNText onPress={onModalShow}>Modal shown</RNText>;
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

    it.each([
        {name: 'keeps a menu that opens on its focused screen', shouldLeaveScreenBeforeMenuShows: false, expectedHideCount: 0},
        {name: 'closes a menu that finishes opening after its screen lost focus', shouldLeaveScreenBeforeMenuShows: true, expectedHideCount: 1},
    ])('$name', async ({shouldLeaveScreenBeforeMenuShows, expectedHideCount}) => {
        // Given a row whose menu is still opening, which waits for the keyboard to close and the anchor to be measured
        renderRow();
        await waitForBatchedUpdatesWithAct();

        // When the user leaves the screen before the menu's modal shows, or stays on it
        if (shouldLeaveScreenBeforeMenuShows) {
            leaveWorkspacesScreen();
            hidePopoverMenu.mockClear();
        }
        fireEvent.press(screen.getByText('Modal shown', {includeHiddenElements: true}));

        // Then only a menu that shows on an unfocused screen is closed, since the blur listener already ran before it opened
        expect(hidePopoverMenu).toHaveBeenCalledTimes(expectedHideCount);
    });
});
