/**
 * The menu the More item of the flat nav native bar opens: Accounting, Saved, Insights and Workspaces, with the one the
 * user is on highlighted. It floats as a card just above the bar, or just under a bar at the top of the window, drawn over
 * the tabs rather than in a modal, so the bar stays in view and takes taps while the menu is open.
 */
import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';
import FocusableMenuItem from '@components/FocusableMenuItem';
import getTabAccessibilityLabel from '@components/Navigation/NavigationTabBar/getTabAccessibilityLabel';
import getTabIconFill from '@components/Navigation/NavigationTabBar/getTabIconFill';
import useInsightsTabNavigation from '@components/Navigation/NavigationTabBar/useInsightsTabNavigation';
import {PressableWithoutFeedback} from '@components/Pressable';

import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRestoreWorkspacesTabOnNavigate from '@hooks/useRestoreWorkspacesTabOnNavigate';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerticalBarEdge from '@hooks/useVerticalBarEdge';
import useWindowDimensions from '@hooks/useWindowDimensions';
import useWorkspacesTabIndicatorStatus from '@hooks/useWorkspacesTabIndicatorStatus';

import {willAlertModalBecomeVisible} from '@libs/actions/Modal';
import isTabHostFullWidth from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/isTabHostFullWidth';
import {getTabBarHorizontalInset, getTabBarTop, getTopTabBarFrame} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions';
import useActiveFlatNavItem from '@libs/Navigation/FlatNav/useActiveFlatNavItem';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import useFlatNavSections from '@libs/Navigation/FlatNav/useFlatNavSections';
import openSearchFromTabBar from '@libs/Navigation/FlatNavTabBar/openSearchFromTabBar';
import getMoreMenuAreaSideInsets from '@libs/Navigation/MoreMenu/getMoreMenuAreaSideInsets';
import getMoreMenuItems from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import type {MoreMenuItem} from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';

import type {ThemeColors} from '@styles/theme/types';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useState} from 'react';
// Animated comes from 'react-native' for its native driver. A Reanimated shared value updates the view through a commit
// per frame, which Reanimated pauses while React commits, so the exit stalled while the tab a bar press opens rendered.
// eslint-disable-next-line no-restricted-imports
import {BackHandler, Animated as NativeDrivenAnimated, StyleSheet, View} from 'react-native';

import type {MoreMenuCardVisibility} from './moreMenuCardMotion';

import {getMoreMenuCardMotionStyles, startMoreMenuCardEntry} from './moreMenuCardMotion';
import MoreMenuItemIcon from './MoreMenuItemIcon';

type MoreMenuPopoverProps = {
    isVisible: boolean;
    onClose: () => void;

    /**
     * Called when the user picks an entry, in place of onClose, with the function that opens the entry: the menu starts
     * closing and then calls it. An entry that navigates after a lookup returns a promise that settles once it has navigated
     */
    onItemPicked: (openItem: () => Promise<void> | void) => void;

    /** How far the card has come in and gone out. The menu runs its entry as it mounts, and the opener runs its exit with the native driver as soon as the menu closes */
    visibility: MoreMenuCardVisibility;

    /** The focused route of the tab navigator, which decides the highlighted entry */
    focusedTabRouteName: string | undefined;

    /** Width of the icon of each item in the tab bar, which the card takes its width from where the bar is sized to its items */
    tabBarItemIconWidths: number[];
};

const SENTRY_LABELS: Record<MoreMenuItem['id'], SentryLabel> = {
    [MORE_MENU.ITEM.INVOICES]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.INVOICES,
    [MORE_MENU.ITEM.ACCOUNTING]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.ACCOUNTING,
    [MORE_MENU.ITEM.SAVED]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.SAVED,
    [MORE_MENU.ITEM.INSIGHTS]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.INSIGHTS,
    [MORE_MENU.ITEM.WORKSPACES]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.WORKSPACES,
};

/** The row's background, which the dot on its icon is cut out of */
function getMoreMenuRowBackgroundColor(isActive: boolean, isPressed: boolean, theme: ThemeColors) {
    if (isActive) {
        return theme.activeComponentBG;
    }
    return isPressed ? theme.highlightBG : theme.componentBG;
}

type MoreMenuBackdropProps = {
    style: StyleProp<ViewStyle>;
    onClose: () => void;

    /** Whether screen readers reach this part. The parts beside the tab bar only take taps, so the backdrop is announced once. */
    accessible?: boolean;
};

/** A part of the area around the card that closes the menu. The area has several where the tab bar is inside it. */
function MoreMenuBackdrop({style, onClose, accessible = true}: MoreMenuBackdropProps) {
    const {translate} = useLocalize();
    return (
        <PressableWithoutFeedback
            style={style}
            // Closes on touch down, as the backdrop of a modal does.
            onPressIn={onClose}
            accessible={accessible}
            accessibilityLabel={translate('modal.backdropLabel')}
            sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU_BACKDROP}
        />
    );
}

function MoreMenuPopover({isVisible, onClose, onItemPicked, visibility, focusedTabRouteName, tabBarItemIconWidths}: MoreMenuPopoverProps) {
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {top: topInset, bottom: bottomInset, left: leftInset, right: rightInset} = useSafeAreaInsets();
    // A bar laid out as a column sits beside the content, so the card only clears the home indicator then.
    const hasVerticalBar = useHasVerticalBar();
    const {windowWidth} = useWindowDimensions();
    const {isInLandscapeMode} = useResponsiveLayout();
    const tabBarHorizontalInset = getTabBarHorizontalInset({windowWidth, isInLandscapeMode, isTabBarVertical: hasVerticalBar, itemIconWidths: tabBarItemIconWidths});
    // A tab host that is not full width already sits inside the horizontal safe area.
    const cardLeftInset = isTabHostFullWidth ? leftInset : 0;
    const cardRightInset = isTabHostFullWidth ? rightInset : 0;
    const verticalBarEdge = useVerticalBarEdge();
    const areaSideInsets = getMoreMenuAreaSideInsets(verticalBarEdge, leftInset, rightInset);
    // A bar drawn at the top of the window is inside the menu's area, so the backdrop goes around it and the card hangs from it.
    const topTabBarFrame = hasVerticalBar ? undefined : getTopTabBarFrame({windowWidth, topInset, itemCount: tabBarItemIconWidths.length});
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const isSearchFocused = focusedTabRouteName === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR;
    // The sections stay frozen while the menu animates closed.
    const sections = useFlatNavSections({isActive: isVisible});
    const activeFlatNavSectionID = useActiveFlatNavItem(sections, isSearchFocused)?.sectionID;
    const {indicatorColor: workspacesIndicatorColor, status: workspacesIndicatorStatus} = useWorkspacesTabIndicatorStatus();
    const {navigateToSection} = useFlatNavNavigation();
    const navigateToInsights = useInsightsTabNavigation(focusedTabRouteName === SCREENS.INSIGHTS);
    const navigateToWorkspaces = useRestoreWorkspacesTabOnNavigate();

    const items = getMoreMenuItems({
        sections,
        focusedTabRouteName,
        activeFlatNavSectionID,
        workspacesDotColor: workspacesIndicatorStatus ? workspacesIndicatorColor : undefined,
    });
    const icons = useMemoizedLazyExpensifyIcons(items.map((item) => item.iconName));

    const openItem = (item: MoreMenuItem): Promise<void> | void => {
        switch (item.id) {
            case MORE_MENU.ITEM.INSIGHTS:
                navigateToInsights();
                return;
            case MORE_MENU.ITEM.WORKSPACES:
                return navigateToWorkspaces();
            default:
                openSearchFromTabBar(() => navigateToSection(item.section), isSearchFocused, session);
        }
    };

    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({initialFocusedIndex: -1, maxIndex: items.length - 1, isActive: isVisible});
    // A pressed entry looks like a hovered row of the wide layout until the press ends.
    const [pressedItemID, setPressedItemID] = useState<MoreMenuItem['id']>();

    const selectItem = (item: MoreMenuItem) => onItemPicked(() => openItem(item));

    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.ENTER,
        () => {
            const item = items.at(focusedIndex);
            if (!item) {
                return;
            }
            selectItem(item);
        },
        {isActive: isVisible && focusedIndex !== -1},
    );

    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ESCAPE, onClose, {isActive: isVisible});

    useEffect(() => {
        if (!isVisible) {
            return;
        }
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            onClose();
            return true;
        });
        return () => subscription.remove();
    }, [isVisible, onClose]);

    // The card is not a modal, so it reports itself as an open popover the way one does. Product training tooltips hide
    // while one is reported, and a tap where a tooltip was reaches the area that closes the menu.
    useEffect(() => {
        if (!isVisible) {
            return;
        }
        willAlertModalBecomeVisible(true, true);
        return () => willAlertModalBecomeVisible(false);
    }, [isVisible]);

    // The card comes in as it mounts, and the opener takes it out when the menu closes.
    useEffect(() => {
        startMoreMenuCardEntry(visibility);
    }, [visibility]);
    const {cardStyle, rowsStyle} = getMoreMenuCardMotionStyles(visibility, isFloatingButtonGlassAvailable, !!topTabBarFrame);
    const rowStyle = styles.moreMenuRow(isFloatingButtonGlassAvailable);

    return (
        // The area ends above the bar, or beside it when the bar is a column, so a tap on the bar reaches it: the tab opens and the menu closes.
        // A bar at the top of the window is inside the area, which then starts the card under it.
        <View
            style={[
                styles.moreMenuArea(hasVerticalBar || !!topTabBarFrame ? 0 : getTabBarTop(bottomInset), areaSideInsets.left, areaSideInsets.right),
                !!topTabBarFrame && styles.justifyContentStart,
            ]}
            pointerEvents="box-none"
            testID="MoreMenuArea"
        >
            {isVisible && !topTabBarFrame && (
                <MoreMenuBackdrop
                    style={StyleSheet.absoluteFill}
                    onClose={onClose}
                />
            )}
            {isVisible && !!topTabBarFrame && (
                <>
                    <MoreMenuBackdrop
                        style={styles.moreMenuBackdropBelowTopTabBar(topTabBarFrame.bottom)}
                        onClose={onClose}
                    />
                    <MoreMenuBackdrop
                        style={styles.moreMenuBackdropBesideTopTabBar('left', topTabBarFrame.left - areaSideInsets.left, topTabBarFrame.bottom)}
                        onClose={onClose}
                        accessible={false}
                    />
                    <MoreMenuBackdrop
                        style={styles.moreMenuBackdropBesideTopTabBar('right', topTabBarFrame.right - areaSideInsets.right, topTabBarFrame.bottom)}
                        onClose={onClose}
                        accessible={false}
                    />
                </>
            )}
            {/* The exit runs on the native driver, which starts on the UI thread before React renders the tab a bar
                press opens. A closing card takes no touches and is hidden from screen readers, so the screen under it
                takes them again. */}
            <NativeDrivenAnimated.View
                pointerEvents={isVisible ? 'box-none' : 'none'}
                accessibilityElementsHidden={!isVisible}
                importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
                testID="MoreMenuCard"
            >
                <NativeDrivenAnimated.View
                    style={[
                        styles.moreMenuCard(hasVerticalBar ? bottomInset : 0, tabBarHorizontalInset, cardLeftInset, cardRightInset, areaSideInsets.left, areaSideInsets.right),
                        styles.moreMenuCardTransformOrigin,
                        isFloatingButtonGlassAvailable && styles.moreMenuCardGlass,
                        styles.p2,
                        cardStyle,
                        !!topTabBarFrame && styles.moreMenuCardBelowTopTabBar(topTabBarFrame.bottom, topTabBarFrame.left - areaSideInsets.left, topTabBarFrame.right - areaSideInsets.right),
                    ]}
                    testID="MoreMenuCardSurface"
                >
                    {/* The card above the glass bar is made of the same material as the bar and the floating buttons. */}
                    <FloatingButtonGlass
                        tintColor={theme.componentBG}
                        tintOpacity={variables.moreMenuCardGlassTintOpacity}
                        style={styles.moreMenuCardGlass}
                        isInteractive={false}
                    />
                    <NativeDrivenAnimated.View style={rowsStyle}>
                        {items.map((item, index) => {
                            const indicatorColor = 'indicatorColor' in item ? item.indicatorColor : undefined;
                            const text = translate(item.translationPath);
                            const isFocused = focusedIndex === index;
                            const isPressed = !item.isActive && pressedItemID === item.id;
                            return (
                                <FocusableMenuItem
                                    key={item.id}
                                    title={text}
                                    accessibilityLabel={getTabAccessibilityLabel(text, !!indicatorColor, translate)}
                                    // The highlight and the bold title only show the active entry to the eye.
                                    accessibilityState={{selected: item.isActive}}
                                    role={CONST.ROLE.BUTTON}
                                    focused={isFocused}
                                    onFocus={() => setFocusedIndex(index)}
                                    // The icon is drawn by the row itself, with the dot the bar draws on its tab and the bar's selected color.
                                    leftComponent={
                                        <MoreMenuItemIcon
                                            itemID={item.id}
                                            src={icons[item.iconName]}
                                            fill={getTabIconFill(item.isActive, isPressed, theme)}
                                            indicatorColor={indicatorColor}
                                            backgroundColor={getMoreMenuRowBackgroundColor(item.isActive, isPressed, theme)}
                                            testID={`MoreMenuItemStatusIndicator-${item.id}`}
                                        />
                                    }
                                    innerContainerStyle={styles.alignItemsCenter}
                                    wrapperStyle={[
                                        rowStyle,
                                        isPressed
                                            ? styles.highlightBG
                                            : StyleUtils.getItemBackgroundColorStyle(item.isActive, isFocused, false, theme.activeComponentBG, theme.hoverComponentBG),
                                    ]}
                                    shouldRemoveHoverBackground={item.isActive}
                                    onPressIn={() => setPressedItemID(item.id)}
                                    onPressOut={() => setPressedItemID((previousItemID) => (previousItemID === item.id ? undefined : previousItemID))}
                                    shouldShowBasicTitle={!item.isActive}
                                    titleStyle={[styles.flex1, !item.isActive && !isPressed && styles.textSupporting]}
                                    badgeText={'badgeText' in item ? item.badgeText : undefined}
                                    // The badge is a todo count, which is green everywhere else it is shown.
                                    isBadgeSuccess
                                    sentryLabel={SENTRY_LABELS[item.id]}
                                    onPress={() => selectItem(item)}
                                />
                            );
                        })}
                    </NativeDrivenAnimated.View>
                </NativeDrivenAnimated.View>
            </NativeDrivenAnimated.View>
        </View>
    );
}

export default MoreMenuPopover;
