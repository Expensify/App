/**
 * The menu the More item of the flat nav native bar opens: Accounting, Saved, Insights and Workspaces, with the one the
 * user is on highlighted. It floats as a card just above the bar, drawn over the tabs rather than in a modal, so the bar
 * stays in view and takes taps while the menu is open.
 */
import FloatingButtonGlass, {isFloatingButtonGlassAvailable} from '@components/FloatingButtonGlass';
import FocusableMenuItem from '@components/FocusableMenuItem';
import {EASING_CONTROL_POINTS} from '@components/Modal/ReanimatedModal/utils';
import IconWithStatusIndicator from '@components/Navigation/IconWithStatusIndicator';
import getTabAccessibilityLabel from '@components/Navigation/NavigationTabBar/getTabAccessibilityLabel';
import getTabIconFill from '@components/Navigation/NavigationTabBar/getTabIconFill';
import useInsightsTabNavigation from '@components/Navigation/NavigationTabBar/useInsightsTabNavigation';
import StatusIndicator from '@components/Navigation/StatusIndicator';
import {PressableWithoutFeedback} from '@components/Pressable';

import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useRestoreWorkspacesTabOnNavigate from '@hooks/useRestoreWorkspacesTabOnNavigate';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useVerticalBarEdge from '@hooks/useVerticalBarEdge';
import useWorkspacesTabIndicatorStatus from '@hooks/useWorkspacesTabIndicatorStatus';

import isTabHostFullWidth from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/isTabHostFullWidth';
import {getTabBarTop} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions';
import useActiveFlatNavItem from '@libs/Navigation/FlatNav/useActiveFlatNavItem';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import useFlatNavSections from '@libs/Navigation/FlatNav/useFlatNavSections';
import openSearchFromTabBar from '@libs/Navigation/FlatNavTabBar/openSearchFromTabBar';
import getMoreMenuAreaSideInsets from '@libs/Navigation/MoreMenu/getMoreMenuAreaSideInsets';
import getMoreMenuItems from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import type {MoreMenuItem} from '@libs/Navigation/MoreMenu/getMoreMenuItems';
import MORE_MENU from '@libs/Navigation/MoreMenu/MORE_MENU';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect} from 'react';
// Animated comes from 'react-native' for its native driver. A Reanimated shared value updates the view through a commit
// per frame, which Reanimated pauses while React commits, so the exit stalled while the tab a bar press opens rendered.
// eslint-disable-next-line no-restricted-imports
import {BackHandler, Easing as NativeDrivenEasing, Animated as NativeDrivenAnimated, StyleSheet, View} from 'react-native';

type MoreMenuPopoverProps = {
    isVisible: boolean;
    onClose: () => void;

    /** How far the card is shown, from 1 while open to 0 once closed, which the opener animates with the native driver as soon as the menu closes */
    visibility: NativeDrivenAnimated.Value;

    /** The focused route of the tab navigator, which decides the highlighted entry */
    focusedTabRouteName: string | undefined;
};

const SENTRY_LABELS: Record<MoreMenuItem['id'], SentryLabel> = {
    [MORE_MENU.ITEM.ACCOUNTING]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.ACCOUNTING,
    [MORE_MENU.ITEM.SAVED]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.SAVED,
    [MORE_MENU.ITEM.INSIGHTS]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.INSIGHTS,
    [MORE_MENU.ITEM.WORKSPACES]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.WORKSPACES,
};

// The visibility runs linearly in time, so the modal curve is applied where it is read, and the native driver samples it there.
const CARD_MOTION_EASING = NativeDrivenEasing.bezier(...EASING_CONTROL_POINTS);

// iOS hides the blur of liquid glass under a parent that is not fully opaque, so a fading glass card showed the rows of
// the screen through its own. The glass grows from smaller and fades only at the very start of the entry and the very
// end of the exit, while its rows are already gone, so they never show over a see-through card.
const CARD_HIDDEN_SCALE = isFloatingButtonGlassAvailable ? variables.moreMenuCardGlassHiddenScale : variables.moreMenuCardHiddenScale;
const CARD_FADE_SHARE = isFloatingButtonGlassAvailable ? variables.moreMenuCardGlassFadeShare : variables.moreMenuCardFadeShare;

function MoreMenuPopover({isVisible, onClose, visibility, focusedTabRouteName}: MoreMenuPopoverProps) {
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {bottom: bottomInset, left: leftInset, right: rightInset} = useSafeAreaInsets();
    // A bar laid out as a column sits beside the content, so the card only clears the home indicator then.
    const hasVerticalBar = useHasVerticalBar();
    // A tab host that is not full width already sits inside the horizontal safe area.
    const cardLeftInset = isTabHostFullWidth ? leftInset : 0;
    const cardRightInset = isTabHostFullWidth ? rightInset : 0;
    const verticalBarEdge = useVerticalBarEdge();
    const areaSideInsets = getMoreMenuAreaSideInsets(verticalBarEdge, leftInset, rightInset);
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

    const openItem = (item: MoreMenuItem) => {
        switch (item.id) {
            case MORE_MENU.ITEM.INSIGHTS:
                navigateToInsights();
                return;
            case MORE_MENU.ITEM.WORKSPACES:
                navigateToWorkspaces();
                return;
            default:
                openSearchFromTabBar(() => navigateToSection(item.section), isSearchFocused, session);
        }
    };

    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({initialFocusedIndex: -1, maxIndex: items.length - 1, isActive: isVisible});

    const selectItem = (item: MoreMenuItem) => {
        onClose();
        openItem(item);
    };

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

    // The card comes in as it mounts, and the opener runs the same value back down when the menu closes, so the exit plays
    // the entry backwards. The fade takes the start of the entry and the end of the exit, since a slide and scale that run
    // while the card is still faint can't be seen in so short an animation.
    useEffect(() => {
        NativeDrivenAnimated.timing(visibility, {toValue: 1, duration: variables.moreMenuCardInDuration, easing: NativeDrivenEasing.linear, useNativeDriver: true}).start();
    }, [visibility]);
    const cardFadeStyle = {opacity: visibility.interpolate({inputRange: [0, CARD_FADE_SHARE, 1], outputRange: [0, 1, 1]})};
    const rowsFadeStyle = {opacity: visibility.interpolate({inputRange: [0, variables.moreMenuCardGlassFadeShare, variables.moreMenuCardFadeShare, 1], outputRange: [0, 0, 1, 1]})};
    const motionStyle = {
        transform: [
            {translateY: visibility.interpolate({inputRange: [0, 1], outputRange: [variables.moreMenuCardHiddenOffset, 0], easing: CARD_MOTION_EASING})},
            {scale: visibility.interpolate({inputRange: [0, 1], outputRange: [CARD_HIDDEN_SCALE, 1], easing: CARD_MOTION_EASING})},
        ],
    };

    return (
        // The area ends above the bar, or beside it when the bar is a column, so a tap on the bar reaches it: the tab opens and the menu closes.
        <View
            style={styles.moreMenuArea(hasVerticalBar ? 0 : getTabBarTop(bottomInset), areaSideInsets.left, areaSideInsets.right)}
            pointerEvents="box-none"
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
                pointerEvents={isVisible ? 'box-none' : 'none'}
                accessibilityElementsHidden={!isVisible}
                importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
                testID="MoreMenuCard"
            >
                <NativeDrivenAnimated.View
                    style={[
                        styles.moreMenuCard(hasVerticalBar ? bottomInset : 0, cardLeftInset, cardRightInset, areaSideInsets.left, areaSideInsets.right),
                        styles.moreMenuCardTransformOrigin,
                        isFloatingButtonGlassAvailable && styles.moreMenuCardGlass,
                        styles.p2,
                        motionStyle,
                        cardFadeStyle,
                    ]}
                >
                    {/* The card above the glass bar is made of the same material as the bar and the floating buttons. */}
                    <FloatingButtonGlass
                        tintColor={theme.componentBG}
                        tintOpacity={variables.moreMenuCardGlassTintOpacity}
                        style={styles.moreMenuCardGlass}
                        isInteractive={false}
                    />
                    <NativeDrivenAnimated.View style={isFloatingButtonGlassAvailable && rowsFadeStyle}>
                        {items.map((item, index) => {
                            const indicatorColor = 'indicatorColor' in item ? item.indicatorColor : undefined;
                            const text = translate(item.translationPath);
                            const isFocused = focusedIndex === index;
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
                                        <IconWithStatusIndicator
                                            src={icons[item.iconName]}
                                            fill={getTabIconFill(item.isActive, false, theme)}
                                            size={variables.iconSizeNormal}
                                        >
                                            {!!indicatorColor && (
                                                <StatusIndicator
                                                    color={indicatorColor}
                                                    borderColor={item.isActive ? theme.activeComponentBG : theme.componentBG}
                                                    testID={`MoreMenuItemStatusIndicator-${item.id}`}
                                                />
                                            )}
                                        </IconWithStatusIndicator>
                                    }
                                    innerContainerStyle={styles.alignItemsCenter}
                                    wrapperStyle={[styles.br3, StyleUtils.getItemBackgroundColorStyle(item.isActive, isFocused, false, theme.activeComponentBG, theme.hoverComponentBG)]}
                                    shouldRemoveHoverBackground={item.isActive}
                                    // The default pressed background is darker than the active entry's, so a pressed row read as a second active one.
                                    pressedStyle={styles.hoveredComponentBG}
                                    shouldShowBasicTitle={!item.isActive}
                                    titleStyle={[styles.flex1, !item.isActive && styles.textSupporting]}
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
