/**
 * The menu the More item of the flat nav native bar opens: Accounting, Saved, Insights and Workspaces, with the one the
 * user is on highlighted. It floats as a card just above the bar, drawn over the tabs rather than in a modal, so the bar
 * stays in view and takes taps while the menu is open.
 */
import FocusableMenuItem from '@components/FocusableMenuItem';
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
import useWorkspacesTabIndicatorStatus from '@hooks/useWorkspacesTabIndicatorStatus';

import {getTabBarTop} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useNativeTabBarOptions';
import useActiveFlatNavItem from '@libs/Navigation/FlatNav/useActiveFlatNavItem';
import useFlatNavNavigation from '@libs/Navigation/FlatNav/useFlatNavNavigation';
import useFlatNavSections from '@libs/Navigation/FlatNav/useFlatNavSections';
import openSearchFromTabBar from '@libs/Navigation/FlatNavTabBar/openSearchFromTabBar';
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
import {BackHandler, StyleSheet, View} from 'react-native';
import Animated, {FadeInDown, FadeOut} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

type MoreMenuPopoverProps = {
    isVisible: boolean;
    onClose: () => void;

    /** Called once the card has finished animating out */
    onModalHide: () => void;

    /** The focused route of the tab navigator, which decides the highlighted entry */
    focusedTabRouteName: string | undefined;
};

const SENTRY_LABELS: Record<MoreMenuItem['id'], SentryLabel> = {
    [MORE_MENU.ITEM.ACCOUNTING]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.ACCOUNTING,
    [MORE_MENU.ITEM.SAVED]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.SAVED,
    [MORE_MENU.ITEM.INSIGHTS]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.INSIGHTS,
    [MORE_MENU.ITEM.WORKSPACES]: CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU.WORKSPACES,
};

function MoreMenuPopover({isVisible, onClose, onModalHide, focusedTabRouteName}: MoreMenuPopoverProps) {
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {bottom: bottomInset, left: leftInset, right: rightInset} = useSafeAreaInsets();
    // A bar laid out as a column sits beside the content, so the card only clears the home indicator then.
    const hasVerticalBar = useHasVerticalBar();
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

    const exiting = FadeOut.duration(CONST.MODAL.ANIMATION_TIMING.FAB_OUT).withCallback(() => {
        'worklet';

        scheduleOnRN(onModalHide);
    });

    return (
        // The area ends above the bar, so a tap on the bar reaches it: the tab opens and the menu closes.
        <View
            style={styles.moreMenuArea(hasVerticalBar ? 0 : getTabBarTop(bottomInset))}
            pointerEvents="box-none"
        >
            {isVisible && (
                <>
                    <PressableWithoutFeedback
                        style={StyleSheet.absoluteFill}
                        onPressIn={onClose}
                        accessibilityLabel={translate('modal.backdropLabel')}
                        sentryLabel={CONST.SENTRY_LABEL.NAVIGATION_TAB_BAR.MORE_MENU_BACKDROP}
                    />
                    <Animated.View
                        entering={FadeInDown.duration(CONST.MODAL.ANIMATION_TIMING.FAB_IN)}
                        exiting={exiting}
                        style={[styles.moreMenuCard(hasVerticalBar ? bottomInset : 0, leftInset, rightInset), styles.p2]}
                    >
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
                    </Animated.View>
                </>
            )}
        </View>
    );
}

export default MoreMenuPopover;
