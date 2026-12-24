import FloatingCameraButton from '@components/FloatingCameraButton';
import FloatingGPSButton from '@components/FloatingGPSButton';
import Hoverable from '@components/Hoverable';
import ImageSVG from '@components/ImageSVG';
import DebugTabView from '@components/Navigation/DebugTabView';
import {PressableWithFeedback} from '@components/Pressable';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';

import NavigationTabBarAvatar from '@pages/inbox/sidebar/NavigationTabBarAvatar';
import NavigationTabBarFloatingActionButton from '@pages/inbox/sidebar/NavigationTabBarFloatingActionButton';
import SupportalSwitcherButton from '@pages/inbox/sidebar/SupportalSwitcherButton';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {LayoutChangeEvent} from 'react-native';
import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import FlatNavTabBarItems from './FlatNavTabBarItems';
import HomeTabButton from './HomeTabButton';
import InboxTabButton from './InboxTabButton';
import InsightsTabButton from './InsightsTabButton';
import LeftNavigationTabBarScrollView from './LeftNavigationTabBarScrollView';
import NAVIGATION_TABS from './NAVIGATION_TABS';
import SearchTabButton from './SearchTabButton';
import TabBarItem from './TabBarItem';
import useHomeTabNavigation from './useHomeTabNavigation';
import useIsNavigationTabBarCompact from './useIsNavigationTabBarCompact';
import WorkspacesTabButton from './WorkspacesTabButton';

/** Rows in the wide-layout tab bar at full height: the logo and the six tabs. Keep it in sync with the rows below. */
const WIDE_LAYOUT_ROW_COUNT = 7;

type NavigationTabBarProps = {
    selectedTab: ValueOf<typeof NAVIGATION_TABS>;
    shouldShowFloatingButtons?: boolean;

    /** Called with the layout of the narrow bar, which the More menu takes its width from */
    onNarrowBarLayout?: (event: LayoutChangeEvent) => void;
};

function NavigationTabBar({selectedTab, shouldShowFloatingButtons = true, onNarrowBarLayout}: NavigationTabBarProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['ExpensifyAppIcon', 'Home']);

    const {shouldUseNarrowLayout, isInLandscapeMode} = useResponsiveLayout();
    const {isBetaEnabled} = usePermissions();
    const isFlatNavEnabled = isBetaEnabled(CONST.BETAS.FLAT_NAV);

    const StyleUtils = useStyleUtils();

    const navigateToNewDotHome = useHomeTabNavigation(selectedTab === NAVIGATION_TABS.HOME);

    const navigateToSettings = async () => {
        if (selectedTab === NAVIGATION_TABS.SETTINGS) {
            return;
        }
        const session = await Onyx.get(ONYXKEYS.SESSION);
        interceptAnonymousUser(() => {
            Navigation.navigate(ROUTES.SETTINGS);
        }, session);
    };

    const {isCompact, updateTabListHeight} = useIsNavigationTabBarCompact(WIDE_LAYOUT_ROW_COUNT);

    // shouldShowFloatingButtons is false for the swipe-back duplicate tab bar rendered via
    // bottomContent — gating the debug view on it prevents it from appearing in that copy too.
    const shouldShowDebugTabView = !!isDebugModeEnabled && shouldShowFloatingButtons;

    if (!shouldUseNarrowLayout) {
        // Built outside the Hoverable callback so hovering the sidebar doesn't re-render every tab.
        // Rows shrink on short windows, then scroll between the fixed logo and floating buttons if they still don't fit.
        const sidebarTabs = (
            <View
                style={styles.flex1}
                onLayout={updateTabListHeight}
            >
                <PressableWithFeedback
                    role={CONST.ROLE.LINK}
                    accessibilityLabel={translate('common.home')}
                    accessible
                    testID="ExpensifyLogoButton"
                    onPress={navigateToNewDotHome}
                    linkRoute={ROUTES.HOME}
                    wrapperStyle={styles.leftNavigationTabBarItem}
                    sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.EXPENSIFY_LOGO}
                >
                    <ImageSVG
                        style={StyleUtils.getAvatarStyle(CONST.AVATAR_SIZE.DEFAULT)}
                        src={expensifyIcons.ExpensifyAppIcon}
                        aria-hidden
                    />
                </PressableWithFeedback>
                <LeftNavigationTabBarScrollView>
                    <PressableWithFeedback
                        onPress={navigateToNewDotHome}
                        linkRoute={ROUTES.HOME}
                        role={CONST.ROLE.TAB}
                        accessibilityLabel={translate('common.home')}
                        style={({hovered}) => [styles.leftNavigationTabBarItem, isCompact && styles.leftNavigationTabBarItemCompact, hovered && styles.navigationTabBarItemHovered]}
                        sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.HOME}
                    >
                        {({hovered}) => (
                            <TabBarItem
                                icon={expensifyIcons.Home}
                                label={translate('common.home')}
                                isSelected={selectedTab === NAVIGATION_TABS.HOME}
                                isHovered={hovered}
                            />
                        )}
                    </PressableWithFeedback>
                    <InboxTabButton
                        selectedTab={selectedTab}
                        isWideLayout
                        isCompact={isCompact}
                    />
                    <SearchTabButton
                        selectedTab={selectedTab}
                        isWideLayout
                        isCompact={isCompact}
                    />
                    <InsightsTabButton
                        selectedTab={selectedTab}
                        isWideLayout
                        isCompact={isCompact}
                    />
                    <WorkspacesTabButton
                        selectedTab={selectedTab}
                        isWideLayout
                        isCompact={isCompact}
                    />
                    <NavigationTabBarAvatar
                        style={[styles.leftNavigationTabBarItem, isCompact && styles.leftNavigationTabBarItemCompact]}
                        isSelected={selectedTab === NAVIGATION_TABS.SETTINGS}
                        onPress={navigateToSettings}
                    />
                </LeftNavigationTabBarScrollView>
            </View>
        );
        const floatingActionButton = <NavigationTabBarFloatingActionButton />;

        return (
            <>
                {shouldShowDebugTabView && <DebugTabView selectedTab={selectedTab} />}
                <Hoverable shouldUseNativeHoverEvents>
                    {(isSidebarHovered) => (
                        <View
                            style={styles.leftNavigationTabBarContainer}
                            testID="NavigationTabBar"
                        >
                            {sidebarTabs}
                            <View style={[styles.leftNavigationTabBarFAB, styles.flexShrink0]}>
                                <SupportalSwitcherButton isSidebarHovered={isSidebarHovered} />
                                {floatingActionButton}
                            </View>
                        </View>
                    )}
                </Hoverable>
            </>
        );
    }

    return (
        <>
            {shouldShowDebugTabView && <DebugTabView selectedTab={selectedTab} />}
            <View
                style={[styles.navigationTabBarContainer, isInLandscapeMode && styles.navigationTabBarContainerLandscape]}
                onLayout={onNarrowBarLayout}
                testID="NavigationTabBar"
            >
                {isFlatNavEnabled ? (
                    <FlatNavTabBarItems selectedTab={selectedTab} />
                ) : (
                    <>
                        <HomeTabButton selectedTab={selectedTab} />
                        <InboxTabButton
                            selectedTab={selectedTab}
                            isWideLayout={false}
                        />
                        <SearchTabButton
                            selectedTab={selectedTab}
                            isWideLayout={false}
                        />
                        <InsightsTabButton
                            selectedTab={selectedTab}
                            isWideLayout={false}
                        />
                        <WorkspacesTabButton
                            selectedTab={selectedTab}
                            isWideLayout={false}
                        />
                    </>
                )}
            </View>

            {shouldShowFloatingButtons && (
                <>
                    <View style={[styles.navigationTabBarFABItem, styles.ph0, styles.floatingActionButtonPosition, isInLandscapeMode && styles.floatingActionButtonPositionLandscape]}>
                        <NavigationTabBarFloatingActionButton />
                    </View>
                    <FloatingGPSButton />
                    <FloatingCameraButton />
                </>
            )}
        </>
    );
}

export default NavigationTabBar;
