import * as React from 'react';
import {createStackNavigator} from '@react-navigation/stack';
import {useOnyx} from 'react-native-onyx';
import CONST from '../../constants';
import {refreshInboxUnreadCount} from '../ReportActionsUtils';

const Stack = createStackNavigator();

let navigationRef = null;

/**
 * Handle deep link navigation and reset stale UI state (e.g. inbox badge).
 * @param {object} navigation
 * @param {string} deepLinkPath
 */
export function handleDeepLinkNavigation(navigation, deepLinkPath) {
    // Trigger inbox badge recalculation after deep link resolves
    refreshInboxUnreadCount(navigation);

    if (deepLinkPath && navigationRef?.current) {
        navigationRef.current.navigate(deepLinkPath);
    }
}

/**
 * Get the navigation ref (for deep linking).
 * @returns {object|null}
 */
export function getNavigationRef() {
    return navigationRef;
}

/**
 * Set up navigation with deep link support.
 * @param {object} params
 * @returns {JSX.Element}
 */
export function setupNavigation({screens, initialRouteName}) {
    return (
        <Stack.Navigator initialRouteName={initialRouteName}>
            {screens.map((screen) => (
                <Stack.Screen key={screen.name} name={screen.name} component={screen.component} />
            ))}
        </Stack.Navigator>
    );
}
