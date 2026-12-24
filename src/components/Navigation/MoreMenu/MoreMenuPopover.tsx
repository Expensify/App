/**
 * The menu the More item of the flat nav tab bar opens: Accounting, Saved, Insights and Workspaces, with the one the
 * user is on highlighted. It floats as a card just above the bar, drawn over the tabs rather than in a modal, so the bar
 * stays in view and takes taps while the menu is open.
 */
import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';
import FocusableMenuItem from '@components/FocusableMenuItem';
import {DEFAULT_INSIGHTS_TAB_ROUTE} from '@components/Navigation/NavigationTabBar/getInsightsTabRoute';
import getTabAccessibilityLabel from '@components/Navigation/NavigationTabBar/getTabAccessibilityLabel';
import getTabIconFill from '@components/Navigation/NavigationTabBar/getTabIconFill';
import useInsightsTabNavigation from '@components/Navigation/NavigationTabBar/useInsightsTabNavigation';
import useSignedInLinkRoute from '@components/Navigation/NavigationTabBar/useSignedInLinkRoute';
import {PressableWithoutFeedback} from '@components/Pressable';
import ScrollView from '@components/ScrollView';

import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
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
import {getTabBarHorizontalInset, getTabBarTop} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions';
import type {FlatNavSection} from '@libs/Navigation/FlatNav/types';
import useActiveFlatNavItem from '@libs/Navigation/FlatNav/useActiveFlatNavItem';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import useFlatNavSections from '@libs/Navigation/FlatNav/useFlatNavSections';
import openSearchFromTabBar from '@libs/Navigation/FlatNavTabBar/openSearchFromTabBar';
import getMoreMenuAreaSideInsets from '@libs/Navigation/MoreMenu/getMoreMenuAreaSideInsets';
import getMoreMenuItems from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import type {MoreMenuItem} from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import isVerticalBarOnLeft from '@libs/Navigation/MoreMenu/isVerticalBarOnLeft';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';

import type {ThemeColors} from '@styles/theme/types';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef} from 'react';
import type {LayoutChangeEvent} from 'react-native';

import React, {useEffect, useRef, useState} from 'react';
// Animated comes from 'react-native' for its native driver. A Reanimated shared value updates the view through a commit
// per frame, which Reanimated pauses while React commits, so the exit stalled while the tab a bar press opens rendered.
// eslint-disable-next-line no-restricted-imports
import {BackHandler, Animated as NativeDrivenAnimated, StyleSheet, View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {MoreMenuCardVisibility} from './moreMenuCardMotion';

import {getMoreMenuCardMotionStyles, startMoreMenuCardEntry} from './moreMenuCardMotion';
import MoreMenuItemIcon from './MoreMenuItemIcon';
import useEndPressOnContextMenu from './useEndPressOnContextMenu';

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

    /** Width of a bar sized to its items that starts at the left inset, as the JS bar of narrow web in landscape, which the card takes as its own */
    tabBarWidth?: number;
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

function MoreMenuPopover({isVisible, onClose, onItemPicked, visibility, focusedTabRouteName, tabBarItemIconWidths, tabBarWidth}: MoreMenuPopoverProps) {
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
    const isSearchFocused = focusedTabRouteName === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR;
    // The sections stay frozen while the menu animates closed.
    const sections = useFlatNavSections({isActive: isVisible});
    const activeFlatNavSectionID = useActiveFlatNavItem(sections, isSearchFocused)?.sectionID;
    const {indicatorColor: workspacesIndicatorColor, status: workspacesIndicatorStatus} = useWorkspacesTabIndicatorStatus();
    const {navigateToSection, getSectionRoute} = useFlatNavNavigation();
    const getSignedInLinkRoute = useSignedInLinkRoute();
    const navigateToInsights = useInsightsTabNavigation(focusedTabRouteName === SCREENS.INSIGHTS);
    const navigateToWorkspaces = useRestoreWorkspacesTabOnNavigate();

    const items = getMoreMenuItems({
        sections,
        focusedTabRouteName,
        activeFlatNavSectionID,
        workspacesDotColor: workspacesIndicatorStatus ? workspacesIndicatorColor : undefined,
    });
    const icons = useMemoizedLazyExpensifyIcons(items.map((item) => item.iconName));

    const openSection = async (section: FlatNavSection) => {
        const session = await Onyx.get(ONYXKEYS.SESSION);
        openSearchFromTabBar(() => navigateToSection(section), isSearchFocused, session);
    };

    const openItem = (item: MoreMenuItem): Promise<void> | void => {
        switch (item.id) {
            case MORE_MENU.ITEM.INSIGHTS:
                return navigateToInsights();
            case MORE_MENU.ITEM.WORKSPACES:
                return navigateToWorkspaces();
            default:
                return openSection(item.section);
        }
    };

    /** The route the entry links to on web, which is the page a press on it opens. Undefined for anonymous users. */
    const getItemLinkRoute = (item: MoreMenuItem): Route | undefined => {
        switch (item.id) {
            case MORE_MENU.ITEM.INSIGHTS:
                return getSignedInLinkRoute(DEFAULT_INSIGHTS_TAB_ROUTE);
            case MORE_MENU.ITEM.WORKSPACES:
                return getSignedInLinkRoute(ROUTES.WORKSPACES_LIST.route);
            default: {
                const sectionRoute = getSectionRoute(item.section);
                return sectionRoute ? getSignedInLinkRoute(sectionRoute) : undefined;
            }
        }
    };

    // The scroll view and the rows are laid out in no set order, so the active row is scrolled into view once both are.
    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const scrollViewHeightRef = useRef<number>(undefined);
    const rowBottomsRef = useRef<Partial<Record<MoreMenuItem['id'], number>>>({});
    const scrollRowIntoView = (item: MoreMenuItem | undefined) => {
        const rowBottom = item ? rowBottomsRef.current[item.id] : undefined;
        if (scrollViewHeightRef.current === undefined || rowBottom === undefined) {
            return;
        }
        // The rows view pads its bottom by the card padding (pv2), so the row shows with that padding under it.
        const offset = rowBottom + variables.moreMenuCardPadding - scrollViewHeightRef.current;
        scrollViewRef.current?.scrollTo({y: Math.max(offset, 0), animated: false});
    };
    const scrollActiveRowIntoView = () => scrollRowIntoView(items.find((item) => item.isActive));

    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({
        initialFocusedIndex: -1,
        maxIndex: items.length - 1,
        isActive: isVisible,
        // Native rows take no focus, so nothing else scrolls the row the arrow keys reach into view.
        onFocusedIndexChange: (index, shouldScrollHint) => {
            if (!shouldScrollHint || index < 0) {
                return;
            }
            scrollRowIntoView(items.at(index));
        },
    });
    // A pressed entry looks like a hovered row of the wide layout until the press ends.
    const [pressedItemID, setPressedItemID] = useState<MoreMenuItem['id']>();
    // The browser's context menu takes a long press over, and a link row it opens on is focused without the keyboard.
    useEndPressOnContextMenu(isVisible, () => {
        setPressedItemID(undefined);
        setFocusedIndex(-1);
    });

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
    const {cardStyle, rowsStyle} = getMoreMenuCardMotionStyles(visibility, isFloatingButtonGlassAvailable);

    const rowStyle = styles.moreMenuRow(isFloatingButtonGlassAvailable);

    return (
        // The area ends above the bar, or beside it when the bar is a column, so a tap on the bar reaches it: the tab opens and the menu closes.
        <View
            style={styles.moreMenuArea(topInset, hasVerticalBar ? 0 : getTabBarTop(bottomInset, false, isInLandscapeMode), areaSideInsets.left, areaSideInsets.right)}
            pointerEvents="box-none"
            testID="MoreMenuArea"
        >
            {isVisible && (
                <PressableWithoutFeedback
                    style={StyleSheet.absoluteFill}
                    // Closes on touch down, as the backdrop of a modal does.
                    onPressIn={onClose}
                    accessibilityLabel={translate('modal.backdropLabel')}
                    sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU_BACKDROP}
                />
            )}
            {/* The exit runs on the native driver, which starts on the UI thread before React renders the tab a bar
                press opens. A closing card takes no touches and is hidden from screen readers, so the screen under it
                takes them again. */}
            <NativeDrivenAnimated.View
                style={styles.flexShrink1}
                pointerEvents={isVisible ? 'box-none' : 'none'}
                accessibilityElementsHidden={!isVisible}
                importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
                testID="MoreMenuCard"
            >
                <NativeDrivenAnimated.View
                    style={[
                        styles.moreMenuCard(hasVerticalBar ? bottomInset : 0, tabBarHorizontalInset, cardLeftInset, cardRightInset, areaSideInsets.left, areaSideInsets.right),
                        tabBarWidth !== undefined && StyleUtils.getWidthStyle(tabBarWidth),
                        styles.moreMenuCardTransformOrigin(isVerticalBarOnLeft(verticalBarEdge)),
                        styles.flexShrink1,
                        isFloatingButtonGlassAvailable && styles.moreMenuCardGlass,
                        styles.ph2,
                        styles.overflowHidden,
                        cardStyle,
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
                    {/* Where the rows do not fit above the bar, as in landscape, the card shrinks to the area and the rows scroll
                        to its edges. iOS bounces a vertical scroll view even when its content fits, so bouncing is off. */}
                    <ScrollView
                        ref={scrollViewRef}
                        bounces={false}
                        onLayout={(event) => {
                            scrollViewHeightRef.current = event.nativeEvent.layout.height;
                            scrollActiveRowIntoView();
                        }}
                    >
                        <NativeDrivenAnimated.View style={[styles.pv2, rowsStyle]}>
                            {items.map((item, index) => {
                                const indicatorColor = 'indicatorColor' in item ? item.indicatorColor : undefined;
                                const text = translate(item.translationPath);
                                const isFocused = focusedIndex === index;
                                const isPressed = !item.isActive && pressedItemID === item.id;
                                return (
                                    <View
                                        key={item.id}
                                        testID={`MoreMenuRow-${item.id}`}
                                        onLayout={(event: LayoutChangeEvent) => {
                                            const {y, height} = event.nativeEvent.layout;
                                            rowBottomsRef.current[item.id] = y + height;
                                            if (!item.isActive) {
                                                return;
                                            }
                                            scrollActiveRowIntoView();
                                        }}
                                    >
                                        <FocusableMenuItem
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
                                            linkRoute={getItemLinkRoute(item)}
                                        />
                                    </View>
                                );
                            })}
                        </NativeDrivenAnimated.View>
                    </ScrollView>
                </NativeDrivenAnimated.View>
            </NativeDrivenAnimated.View>
        </View>
    );
}

export default MoreMenuPopover;
