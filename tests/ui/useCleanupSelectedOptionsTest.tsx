import {act, render} from '@testing-library/react-native';

import useCleanupSelectedOptions from '@hooks/useCleanupSelectedOptions';

import {turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {WorkspaceNavigatorParamList} from '@libs/Navigation/types';

import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {InitialState} from '@react-navigation/native';

import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {getOnyxData} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const Stack = createPlatformStackNavigator<WorkspaceNavigatorParamList>();
const navigationRef = createNavigationContainerRef<WorkspaceNavigatorParamList>();
const clearSelection = jest.fn();

function ScreenWithSelection() {
    useCleanupSelectedOptions(clearSelection);
    return null;
}

const renderStack = (initialState?: InitialState) =>
    render(
        <NavigationContainer
            ref={navigationRef}
            initialState={initialState}
        >
            <Stack.Navigator initialRouteName={SCREENS.WORKSPACES_LIST}>
                <Stack.Screen
                    name={SCREENS.WORKSPACES_LIST}
                    component={() => null}
                />
                <Stack.Screen
                    name={SCREENS.DOMAINS_LIST}
                    component={ScreenWithSelection}
                />
            </Stack.Navigator>
        </NavigationContainer>,
    );

const getIsSelectionModeEnabled = async () => {
    let isEnabled: boolean | undefined;
    await getOnyxData({
        key: ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE,
        callback: (value) => {
            isEnabled = value;
        },
    });
    return !!isEnabled;
};

describe('useCleanupSelectedOptions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('turns selection mode off as soon as the screen that used it is left', async () => {
        // Given a screen in selection mode, opened from the previous one
        renderStack();
        await waitForBatchedUpdatesWithAct();
        act(() => navigationRef.navigate(SCREENS.DOMAINS_LIST));
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            turnOnMobileSelectionMode();
        });

        // When the user goes back, for example with an iOS swipe that skips the header back button
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then selection mode is off, so the previous screen never shows it
        expect(await getIsSelectionModeEnabled()).toBe(false);
    });

    it('leaves selection mode alone when the screen mounts in the background', async () => {
        // Given another screen is in selection mode
        await act(async () => {
            turnOnMobileSelectionMode();
        });

        // When the screen using the hook mounts below the focused screen
        renderStack({index: 1, routes: [{name: SCREENS.DOMAINS_LIST}, {name: SCREENS.WORKSPACES_LIST}]});
        await waitForBatchedUpdatesWithAct();

        // Then selection mode stays on, because it belongs to the focused screen
        expect(await getIsSelectionModeEnabled()).toBe(true);
    });

    it('leaves selection mode alone when it is turned on again after the screen was left', async () => {
        // Given the user opened another screen on top of the one using the hook
        renderStack({index: 0, routes: [{name: SCREENS.DOMAINS_LIST}]});
        await waitForBatchedUpdatesWithAct();
        act(() => navigationRef.navigate(SCREENS.WORKSPACES_LIST, {}));
        await waitForBatchedUpdatesWithAct();

        // When the focused screen turns selection mode on
        await act(async () => {
            turnOnMobileSelectionMode();
        });
        await waitForBatchedUpdatesWithAct();

        // Then it stays on, because the screen in the background only turns it off once, as it loses focus
        expect(await getIsSelectionModeEnabled()).toBe(true);
    });
});
