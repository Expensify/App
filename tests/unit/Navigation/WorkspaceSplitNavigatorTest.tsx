import {act, render, screen} from '@testing-library/react-native';

import useIsWorkspacesTabFocused from '@hooks/useIsWorkspacesTabFocused';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import WorkspaceSplitNavigator from '@libs/Navigation/AppNavigator/Navigators/WorkspaceSplitNavigator';
import navigationRef from '@libs/Navigation/navigationRef';
import type * as PlatformStack from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigatorComponent';
import Animations from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import type * as SlideFromRight from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation/slideFromRight';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View as MockView} from 'react-native';

import createMock from '../../utils/createMock';

// Jest normally resolves the native stack. Exercise the web stack that keeps closing cards mounted.
jest.mock('@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigatorComponent', () =>
    jest.requireActual<typeof PlatformStack>('@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigatorComponent/index.tsx'),
);
jest.mock('@libs/Navigation/PlatformStackNavigation/navigationOptions/animation/slideFromRight', () =>
    jest.requireActual<typeof SlideFromRight>('@libs/Navigation/PlatformStackNavigation/navigationOptions/animation/slideFromRight/index.ts'),
);
jest.mock('@libs/getIsNarrowLayout', () => () => true);
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useIsWorkspacesTabFocused', () => jest.fn());
jest.mock('@pages/workspace/WorkspaceInitialPage', () => ({default: () => null}));
jest.mock('@pages/workspace/WorkspaceMembersPage', () => ({default: () => <MockView testID="members" />}));

it('drops the hidden Members card immediately but keeps the slide while Workspaces is visible', () => {
    // Given a narrow workspace with Members open, normal back navigation should still animate.
    jest.mocked(useResponsiveLayout).mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout: true});
    jest.mocked(useIsWorkspacesTabFocused).mockReturnValue(true);
    const props = createMock<PlatformStackScreenProps<WorkspaceNavigatorParamList, typeof NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR>>({
        route: {key: 'workspace', name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR},
    });
    const renderWorkspace = () => (
        <NavigationContainer
            ref={navigationRef}
            initialState={{index: 1, routes: [{name: SCREENS.WORKSPACE.INITIAL}, {name: SCREENS.WORKSPACE.MEMBERS}]}}
        >
            <WorkspaceSplitNavigator {...props} />
        </NavigationContainer>
    );
    const {rerender} = render(renderWorkspace());
    expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.WORKSPACE.MEMBERS);
    expect(screen.getByTestId('members', {includeHiddenElements: true})).toBeTruthy();
    expect(navigationRef.getCurrentOptions()).toMatchObject({animation: Animations.SLIDE_FROM_RIGHT});

    // When the user leaves for Spend and the tab press resets the hidden stack
    jest.mocked(useIsWorkspacesTabFocused).mockReturnValue(false);
    rerender(renderWorkspace());
    expect(navigationRef.getCurrentOptions()).toMatchObject({animation: Animations.NONE});
    act(() => navigationRef.dispatch(StackActions.popToTop()));

    // Then no outgoing card remains to flash over the menu when the tab is revealed.
    expect(navigationRef.getCurrentRoute()?.name).toBe(SCREENS.WORKSPACE.INITIAL);
    expect(screen.queryByTestId('members', {includeHiddenElements: true})).toBeNull();
});
