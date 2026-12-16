import ActivityIndicator from '@components/ActivityIndicator';
import NavigatorTabBarVisibilityProvider from '@components/Navigation/TabBarBottomContent/NavigatorTabBarVisibilityProvider';

import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {bottomTabScreenLayoutWrapper} from '@libs/Navigation/PlatformStackNavigation/ScreenLayout';
import type {TabNavigatorParamList} from '@libs/Navigation/types';
import {Scheduler} from '@libs/Scheduler';
import {getSpan} from '@libs/telemetry/activeSpans';

import FreezeWrapper from '@navigation/AppNavigator/FreezeWrapper';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

/**
 * Tab Navigator containing Home, Inbox (Reports), Search, Insights, Settings, and Workspaces pages.
 */
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';

import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import React, {useEffect} from 'react';
import {View} from 'react-native';

// Do not lazy load Search navigator for performance reasons
import SearchFullscreenNavigator from './SearchFullscreenNavigator';
import TabNavigatorBar from './TabNavigatorBar';
import TabRootGestureController from './TabRootGestureController';
import withSuspenseAndPreload from './withSuspenseAndPreload';

type LazyFallbackProps = {
    /** Sentry span to tag when this fallback renders. */
    tabSpanName?: string;
};

function LazyFallback({tabSpanName}: LazyFallbackProps) {
    const styles = useThemeStyles();

    // Lets Sentry split slow tab navigations into "lazy chunk fetch" vs "screen render" buckets.
    useEffect(() => {
        if (!tabSpanName) {
            return;
        }
        getSpan(tabSpanName)?.setAttribute(CONST.TELEMETRY.ATTRIBUTE_LAZY_TAB_FALLBACK_SHOWN, true);
    }, [tabSpanName]);

    return (
        <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter, styles.appBG]}>
            <ActivityIndicator size="large" />
        </View>
    );
}

const {Screen: HomePageWithSuspense, preload: preloadHomePage} = withSuspenseAndPreload(() => import('@pages/home/HomePage'), <LazyFallback />);

// Outside the Suspense so the lazy chunk load still shows LazyFallback instead of suspending into Freeze.
function HomePageScreen() {
    return (
        <FreezeWrapper>
            <HomePageWithSuspense />
        </FreezeWrapper>
    );
}
const {Screen: ReportsSplitNavigatorScreen} = withSuspenseAndPreload(() => import('./ReportsSplitNavigator'), <LazyFallback tabSpanName={CONST.TELEMETRY.SPAN_NAVIGATE_TO_INBOX_TAB} />);
const {Screen: SettingsSplitNavigatorScreen, preload: preloadSettingsSplitNavigator} = withSuspenseAndPreload(() => import('./SettingsSplitNavigator'), <LazyFallback />);
const {Screen: WorkspaceNavigatorScreen, preload: preloadWorkspaceNavigator} = withSuspenseAndPreload(() => import('./WorkspaceNavigator'), <LazyFallback />);
const {Screen: InsightsPageScreen, preload: preloadInsightsPage} = withSuspenseAndPreload(
    () => import('@pages/Insights/InsightsPage'),
    <LazyFallback tabSpanName={CONST.TELEMETRY.SPAN_NAVIGATE_TO_INSIGHTS_TAB} />,
);

// Inbox is left out because AuthScreensInitHandler already mounts it in the background, which loads its chunk.
const TAB_SCREEN_PRELOADS = [preloadHomePage, preloadInsightsPage, preloadWorkspaceNavigator, preloadSettingsSplitNavigator];

/** Loads the chunks one at a time, because together they hold up the Inbox chunk on a slow connection and its first open shows the spinner. */
async function preloadTabScreens() {
    for (const preload of TAB_SCREEN_PRELOADS) {
        // eslint-disable-next-line no-await-in-loop -- loading one chunk at a time is the point, see the doc comment above
        await preload();
    }
}

/** Loads the lazy tab chunks at idle priority once the app is loaded. Its own component, so the Onyx read re-renders only this. */
function TabScreensPreload() {
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);

    useEffect(() => {
        if (isLoadingApp !== false) {
            return;
        }
        const task = Scheduler.scheduleWhenIdle(
            () => {
                preloadTabScreens();
            },
            {shouldUseFallbackTimer: false},
        );
        return () => task.cancel();
    }, [isLoadingApp]);

    return null;
}

const renderTabBar = ({state}: BottomTabBarProps) => <TabNavigatorBar state={state} />;

const Tab = createBottomTabNavigator<TabNavigatorParamList>();

const TAB_SCREEN_OPTIONS_BASE = {
    headerShown: false,
    lazy: true,
    animation: 'none' as const,
    freezeOnBlur: true,
} as const;

function TabNavigator() {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const theme = useTheme();

    const screenOptions = {
        ...TAB_SCREEN_OPTIONS_BASE,
        sceneStyle: {flex: 1, backgroundColor: theme.appBG},
        tabBarPosition: shouldUseNarrowLayout ? ('bottom' as const) : ('left' as const),
    };

    return (
        <NavigatorTabBarVisibilityProvider>
            <TabRootGestureController />
            <TabScreensPreload />
            <Tab.Navigator
                backBehavior="fullHistory"
                tabBar={renderTabBar}
                screenOptions={screenOptions}
                screenLayout={bottomTabScreenLayoutWrapper}
            >
                <Tab.Screen
                    name={SCREENS.HOME}
                    component={HomePageScreen}
                />
                <Tab.Screen
                    name={NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}
                    component={ReportsSplitNavigatorScreen}
                />
                <Tab.Screen
                    name={NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR}
                    component={SearchFullscreenNavigator}
                />
                <Tab.Screen
                    name={SCREENS.INSIGHTS}
                    component={InsightsPageScreen}
                />
                <Tab.Screen
                    name={NAVIGATORS.WORKSPACE_NAVIGATOR}
                    component={WorkspaceNavigatorScreen}
                />
                <Tab.Screen
                    name={NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR}
                    component={SettingsSplitNavigatorScreen}
                />
            </Tab.Navigator>
        </NavigatorTabBarVisibilityProvider>
    );
}

export default TabNavigator;
